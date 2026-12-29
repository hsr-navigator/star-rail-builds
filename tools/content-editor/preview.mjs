import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const issue = (message) => Object.assign(new Error(message), { status: 400 });
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const validID = (id) => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
export function draftRoute(target, locale) {
    if (!['character', 'lightCone', 'relic'].includes(target?.kind) || !validID(target?.id) || !/^[a-z]+$/.test(locale)) throw issue('Choose an entry and a valid preview language.');
    return '/preview/' + locale + '/' + (target.kind === 'character' ? target.id : target.kind === 'lightCone' ? 'light-cones' : 'relics') + '/';
}
export function createDraftPreview(root) {
    let directory, processHandle, port, ready = false, closed = false, queue = Promise.resolve();
    let logs = '', overlayPaths = new Set(), sequence = 0;
    const onLog = (chunk) => { logs = (logs + chunk.toString()).slice(-16000); };
    async function initialize() {
        if (closed) throw issue('Preview is closed. Restart the editor.');
        const astro = path.join(root, 'node_modules/astro/bin/astro.mjs');
        try { await fs.access(astro); } catch { throw issue('Live preview needs the website dependencies. Run npm ci in the repository, then try again.'); }
        directory = await fs.mkdtemp(path.join(os.tmpdir(), 'hsr-site-preview-'));
        for (const folder of ['src', 'public', 'scripts']) {
            await fs.cp(path.join(root, folder), path.join(directory, folder), {
                recursive: true,
                filter: async source => !(await fs.lstat(source)).isSymbolicLink(),
            });
        }
        for (const filename of ['package.json', 'astro.config.mjs', 'tsconfig.json', 'webcore.config.scss']) {
            try { await fs.copyFile(path.join(root, filename), path.join(directory, filename)); }
            catch (e) { if (e.code !== 'ENOENT') throw e; }
        }
        await fs.symlink(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
        const reservation = net.createServer();
        await new Promise((resolve, reject) => { reservation.once('error', reject); reservation.listen(0, '127.0.0.1', resolve); });
        port = reservation.address().port;
        await new Promise(resolve => reservation.close(resolve));
        await fs.writeFile(path.join(directory, 'editor-preview.config.mjs'), `
import config from './astro.config.mjs';
export default {
    ...config,
    base: '/preview/',
    server: { ...config.server, host: '127.0.0.1', port: ${port} },
    vite: { ...config.vite, server: { ...config.vite?.server, strictPort: true, hmr: false } },
};
`);
        processHandle = spawn(process.execPath, [astro, 'dev', '--root', directory, '--config', 'editor-preview.config.mjs', '--host', '127.0.0.1', '--port', String(port)], {
            cwd: directory, shell: false, windowsHide: true,
            env: { ...process.env, NODE_ENV: 'development', ASTRO_TELEMETRY_DISABLED: '1', ASTRO_DEV_BACKGROUND: '1', VERCEL: '0' },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        processHandle.stdout.on('data', onLog); processHandle.stderr.on('data', onLog);
        processHandle.on('error', e => onLog(e.message));
        ready = false;
        // Avoid a long blocking request while the dev server boots.
        for (let attempt = 0; attempt < 200; attempt++) {
            if (closed) throw issue('Preview was stopped.');
            if (processHandle.exitCode !== null) throw issue('Preview could not start. ' + logs);
            try {
                const response = await fetch('http://127.0.0.1:' + port + '/preview/', { redirect: 'manual', signal: AbortSignal.timeout(1000) });
                await response.body?.cancel();
                if (response.status < 500) { ready = true; return; }
            } catch { /* Dev server is still booting. */ }
            await delay(200);
        }
        throw issue('Preview startup timed out. ' + logs);
    }
    async function resetPath(relative) {
        const destination = path.join(directory, relative);
        try {
            const text = await fs.readFile(path.join(root, relative));
            await fs.mkdir(path.dirname(destination), { recursive: true });
            await fs.writeFile(destination, text);
        } catch (e) { if (e.code === 'ENOENT') await fs.rm(destination, { force: true }); else throw e; }
    }
    async function update(groups, target, locale) {
        const route = draftRoute(target, locale);
        try { await fs.access(path.join(root, 'src/i18n', locale)); } catch { throw issue('Unknown preview language.'); }
        if (!ready) {
            if (directory) { processHandle?.kill(); await fs.rm(directory, { recursive: true, force: true }); directory = undefined; }
            await initialize();
        }
        for (const relative of overlayPaths) await resetPath(relative);
        overlayPaths = new Set(groups.map(group => group.path));
        for (const group of groups) {
            const destination = path.join(directory, group.path);
            await fs.mkdir(path.dirname(destination), { recursive: true });
            await fs.writeFile(destination, group.after);
        }
        let hiddenPreview = false;
        if (target.kind === 'character') {
            // Only the selected character is made routable in the temporary copy.
            // The real metadata, draft Hidden checkbox, and published site are unchanged.
            const content = path.join(directory, 'src/content');
            for (const type of await fs.readdir(content, { withFileTypes: true })) {
                if (!type.isDirectory() || type.name === 'site') continue;
                for (const rarity of ['4', '5']) {
                    const relative = ['src/content', type.name, rarity, target.id, 'metadata.json'].join('/');
                    try {
                        const metadata = JSON.parse(await fs.readFile(path.join(directory, relative), 'utf8'));
                        if (metadata.hidden || String(metadata.last_updated).toUpperCase() === 'WIP') hiddenPreview = true;
                        delete metadata.hidden;
                        if (String(metadata.last_updated).toUpperCase() === 'WIP') metadata.last_updated = metadata.version_released ?? 'Draft';
                        await fs.writeFile(path.join(directory, relative), JSON.stringify(metadata, null, 4));
                        overlayPaths.add(relative);
                    } catch (e) { if (e.code !== 'ENOENT') throw e; }
                }
            }
        }
        // Vite's watcher needs a moment to invalidate changed content before reload.
        await delay(250);
        return { url: route + '?editorPreview=' + (++sequence), hiddenPreview };
    }
    return {
        update(groups, target, locale) {
            const task = queue.then(() => update(groups, target, locale));
            queue = task.catch(() => {});
            return task;
        },
        proxy(req, res) {
            if (!ready || !port) {
                res.writeHead(503, { 'Content-Type': 'text/plain' }); res.end('Start the live preview from the editor.'); return;
            }
            let upstreamPath = req.url;
            const requested = new URL(upstreamPath, 'http://localhost');
            const modulePath = decodeURIComponent(requested.pathname).replace(/^\/preview(?=\/)/, '');
            if (modulePath.startsWith('/@fs/')) {
                const file = modulePath.slice('/@fs/'.length);
                const absolute = process.platform === 'win32' ? file : '/' + file;
                const normalized = path.resolve(absolute);
                const inside = base => normalized.startsWith(path.resolve(base) + path.sep);
                const safeExtension = /\.(astro|[cm]?[jt]sx?|json|css|scss|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf)$/i.test(normalized);
                const compiledAstro = !normalized.endsWith('.astro') || (requested.searchParams.has('astro') && ['script','style'].includes(requested.searchParams.get('type')));
                if (!(inside(path.join(directory,'src')) || inside(path.join(root,'node_modules'))) || !safeExtension || !compiledAstro) {
                    res.writeHead(404); res.end('Not found.'); return;
                }
            }
            // Astro development script/style URLs sometimes omit the configured base.
            if (!upstreamPath.startsWith('/preview/')) upstreamPath = '/preview' + upstreamPath;
            const upstream = http.request({
                hostname: '127.0.0.1', port, path: upstreamPath, method: 'GET',
                headers: { ...req.headers, host: '127.0.0.1:' + port, 'accept-encoding': 'identity' },
            }, response => {
                const headers = { ...response.headers };
                delete headers['content-security-policy'];
                headers['content-security-policy'] = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'";
                headers['cache-control'] = 'no-store';
                if (headers.location?.startsWith('http://127.0.0.1:' + port)) headers.location = headers.location.replace('http://127.0.0.1:' + port, '');
                res.writeHead(response.statusCode, headers); response.pipe(res);
            });
            upstream.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' }); res.end('Preview server stopped. Restart the editor.'); });
            res.on('close', () => { if (!res.writableEnded) upstream.destroy(); });
            upstream.end();
        },
        async close() {
            closed = true;
            processHandle?.kill();
            await queue;
            if (processHandle && processHandle.exitCode === null) {
                await Promise.race([new Promise(resolve => processHandle.once('exit', resolve)), delay(3000)]);
            }
            if (directory) await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
        },
    };
}

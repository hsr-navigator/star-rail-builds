#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { createDraftPreview } from './preview.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TYPES = ['physical', 'fire', 'ice', 'lightning', 'wind', 'quantum', 'imaginary'];
const PATHS = ['destruction', 'hunt', 'erudition', 'harmony', 'nihility', 'preservation', 'abundance', 'remembrance', 'elation'];
const BUILD_FILES = ['build-notes', 'light-cones', 'recommended-stats', 'relic-mainstats', 'relic-substats', 'relic-sets', 'traces'];
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const hash = (text) => text === null ? null : crypto.createHash('sha256').update(text).digest('hex');
const json = (data) => JSON.stringify(data, null, 4) + '\n';
const error = (message, status = 400) => Object.assign(new Error(message), { status });
const slugOK = (slug) => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !forbidden.has(slug);
function checkKeys(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
        if (forbidden.has(key)) throw error('Unsupported property: ' + key);
        checkKeys(child);
    }
}
async function directories(dir) {
    try { return (await fs.readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory() && !e.isSymbolicLink()).map(e => e.name); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
async function files(dir) {
    try { return (await fs.readdir(dir, { withFileTypes: true })).filter(e => e.isFile() && e.name.endsWith('.json')).map(e => e.name); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
async function read(dir, fallback = {}) {
    try { return JSON.parse((await fs.readFile(dir, 'utf8')).replace(/^\uFEFF/, '')); }
    catch (e) { if (e.code === 'ENOENT') return fallback; throw e; }
}

export async function createEditor({ root = path.resolve(HERE, '../..'), port = 4310 } = {}) {
    root = await fs.realpath(root);
    await fs.access(path.join(root, 'src/data/characters'));
    await fs.access(path.join(root, 'scripts/validate-content.mjs'));
    const token = crypto.randomBytes(32).toString('hex');
    const plans = new Map();
    let saving = false;
    const preview = createDraftPreview(root);

    async function safeFile(relative) {
        if (typeof relative !== 'string' || relative.includes('\\') || relative.includes('\0')) throw error('Invalid path.');
        const segments = relative.split('/');
        if (segments.some(s => !s || s === '.' || s === '..' || forbidden.has(s))) throw error('Invalid path.');
        const allowed =
            /^src\/data\/characters\/[a-z0-9-]+\.json$/.test(relative) ||
            /^src\/data\/light-cones\/[a-z0-9-]+\.json$/.test(relative) ||
            relative === 'src/data/relics/relic_sets.json' ||
            /^src\/i18n\/[a-z]+\/(characters|light-cones|relic-sets)\.json$/.test(relative) ||
            /^src\/i18n\/[a-z]+\/character-kits\/[a-z0-9-]+\.json$/.test(relative) ||
            /^src\/content\/(physical|fire|ice|lightning|wind|quantum|imaginary)\/[45]\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.json$/.test(relative);
        if (!allowed) throw error('This file is outside the editor content folders.');
        if (relative.startsWith('src/content/')) {
            const base = path.basename(relative, '.json');
            if (!['metadata', ...BUILD_FILES].includes(base)) throw error('Unsupported content file.');
        }
        let cursor = root;
        for (const part of segments) {
            cursor = path.join(cursor, part);
            try {
                const stat = await fs.lstat(cursor);
                if (stat.isSymbolicLink()) throw error('Symlinks are not editable.');
            } catch (e) { if (e.code !== 'ENOENT') throw e; }
        }
        return path.join(root, ...segments);
    }

    async function document(relative, key, label) {
        if (key && !slugOK(key)) throw error('Invalid entry ID.');
        const file = await safeFile(relative);
        let text = null;
        try { text = await fs.readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
        const data = text === null ? {} : JSON.parse(text.replace(/^\uFEFF/, ''));
        const exists = key ? Object.hasOwn(data, key) : text !== null;
        return { path: relative, ...(key ? { key } : {}), label, revision: hash(text), exists, value: key ? (data[key] ?? '') : data };
    }

    async function catalog() {
        const locales = await directories(path.join(root, 'src/i18n'));
        const cn = await read(path.join(root, 'src/i18n/en/characters.json'));
        const ln = await read(path.join(root, 'src/i18n/en/light-cones.json'));
        const rn = await read(path.join(root, 'src/i18n/en/relic-sets.json'));
        const characters = [];
        const seen = new Set();
        for (const type of TYPES) for (const rarity of ['4', '5']) {
            const folder = path.join(root, 'src/content', type, rarity);
            for (const id of await directories(folder)) {
                const metadata = await read(path.join(folder, id, 'metadata.json'));
                characters.push({ id, name: cn[id] ?? id, type, rarity, path: metadata.path ?? '', hidden: metadata.hidden === true, folder: 'src/content/' + type + '/' + rarity + '/' + id });
                seen.add(id);
            }
        }
        for (const filename of await files(path.join(root, 'src/data/characters'))) {
            const id = filename.slice(0, -5);
            if (seen.has(id)) continue;
            const kit = await read(path.join(root, 'src/data/characters', filename));
            characters.push({ id, name: cn[id] ?? kit.name ?? id, type: kit.type, rarity: String(kit.rarity), path: kit.path, folder: null });
        }
        const lightCones = [];
        for (const filename of await files(path.join(root, 'src/data/light-cones'))) {
            const data = await read(path.join(root, 'src/data/light-cones', filename));
            for (const [id, item] of Object.entries(data)) lightCones.push({ id, name: ln[id] ?? id, path: filename.slice(0, -5), rarity: item.rarity, file: 'src/data/light-cones/' + filename });
        }
        const relics = Object.entries(await read(path.join(root, 'src/data/relics/relic_sets.json')))
            .map(([id, item]) => ({ id, name: rn[id] ?? id, type: item.type, rarity: item.rarity }));
        const sort = (xs) => xs.sort((a, b) => a.name.localeCompare(b.name));
        return { characters: sort(characters), lightCone: sort(lightCones), relic: sort(relics), locales, stats: await read(path.join(root, 'src/i18n/en/stats.json')), types: TYPES, paths: PATHS, buildFiles: BUILD_FILES, sources: Object.keys(await read(path.join(root, 'src/i18n/en/light-cone-sources.json'))), root };
    }

    async function bundle(kind, id) {
        const cat = await catalog();
        const list = kind === 'character' ? cat.characters : cat[kind];
        const entity = list?.find(x => x.id === id);
        if (!entity) throw error('Entry not found.', 404);
        const docs = [];
        if (kind === 'character') {
            docs.push(await document('src/data/characters/' + id + '.json', null, 'Character kit'));
            if (entity.folder) {
                docs.push(await document(entity.folder + '/metadata.json', null, 'Visibility & versions'));
                for (const name of await files(path.join(root, entity.folder))) if (name !== 'metadata.json' && BUILD_FILES.includes(name.slice(0, -5))) docs.push(await document(entity.folder + '/' + name, null, 'Shared build defaults · ' + name));
                for (const build of await directories(path.join(root, entity.folder))) {
                    for (const name of await files(path.join(root, entity.folder, build))) {
                        if (BUILD_FILES.includes(name.slice(0, -5))) docs.push(await document(entity.folder + '/' + build + '/' + name, null, build + ' · ' + name));
                    }
                }
            }
        } else if (kind === 'lightCone') docs.push(await document(entity.file, id, 'Light Cone data'));
        else if (kind === 'relic') docs.push(await document('src/data/relics/relic_sets.json', id, 'Relic set data'));
        else throw error('Unknown category.');
        const dict = { character: 'characters', lightCone: 'light-cones', relic: 'relic-sets' }[kind];
        for (const locale of cat.locales) {
            const doc = await document('src/i18n/' + locale + '/' + dict + '.json', id, locale + ' · Display name');
            if (doc.exists || locale === 'en') docs.push(doc);
            if (kind === 'character') {
                const translation = await document('src/i18n/' + locale + '/character-kits/' + id + '.json', null, locale + ' · Kit translation');
                if (translation.exists) docs.push(translation);
            }
        }
        return { entity, docs };
    }

    async function prepare(changes) {
        if (!Array.isArray(changes) || !changes.length || changes.length > 100) throw error('Choose between 1 and 100 changed documents.');
        const grouped = new Map();
        for (const change of changes) {
            checkKeys(change.value);
            const file = await safeFile(change.path);
            if (change.key !== undefined && !slugOK(change.key)) throw error('Invalid entry ID.');
            let group = grouped.get(change.path);
            if (!group) {
                let before = null;
                try { before = await fs.readFile(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
                group = { path: change.path, file, before, data: before === null ? {} : JSON.parse(before.replace(/^\uFEFF/, '')), keys: new Set() };
                grouped.set(change.path, group);
            }
            if (hash(group.before) !== change.revision) throw error('File changed outside the editor: ' + change.path + '. Reload the entry before saving.', 409);
            const key = change.key ?? '';
            if (group.keys.has(key) || group.keys.has('') || (key === '' && group.keys.size)) throw error('Overlapping edits in ' + change.path);
            group.keys.add(key);
            if (change.key) group.data[change.key] = change.value;
            else group.data = change.value;
            if (!group.data || typeof group.data !== 'object' || Array.isArray(group.data)) throw error('Content files must contain JSON objects.');
        }
        return [...grouped.values()].filter(group => {
            const original = group.before === null ? null : JSON.parse(group.before.replace(/^\uFEFF/, ''));
            if (JSON.stringify(original) === JSON.stringify(group.data)) return false;
            group.after = json(group.data);
            return true;
        });
    }

    async function validate(groups) {
        // Run the existing project validator against a temporary content snapshot.
        const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'hsr-editor-'));
        try {
            for (const dir of ['src/content', 'src/data', 'src/i18n']) {
                await fs.cp(path.join(root, dir), path.join(temp, dir), { recursive: true, filter: async (source) => !(await fs.lstat(source)).isSymbolicLink() });
            }
            for (const group of groups) {
                const dest = path.join(temp, group.path);
                await fs.mkdir(path.dirname(dest), { recursive: true });
                await fs.writeFile(dest, group.after);
                basicChecks(group.path, group.data);
            }
            const report = await new Promise((resolve, reject) => {
                const child = spawn(process.execPath, [path.join(root, 'scripts/validate-content.mjs')], { cwd: temp, windowsHide: true, shell: false });
                let output = '';
                child.stdout.on('data', x => { output = (output + x).slice(-100000); });
                child.stderr.on('data', x => { output = (output + x).slice(-100000); });
                const timer = setTimeout(() => { child.kill(); reject(error('Validation timed out.')); }, 45000);
                child.on('error', e => { clearTimeout(timer); reject(e); });
                child.on('close', code => { clearTimeout(timer); resolve({ passed: code === 0, output }); });
            });
            return report;
        } finally { await fs.rm(temp, { recursive: true, force: true }); }
    }

    function basicChecks(relative, data) {
        if (relative.startsWith('src/data/characters/')) {
            if (data.hidden_kit_sections !== undefined && (!Array.isArray(data.hidden_kit_sections) || data.hidden_kit_sections.some(id => typeof id !== 'string' || !id.trim()))) throw error('Hidden kit sections must be a list of section IDs.');
            if (data.custom_sections !== undefined) {
                if (!data.custom_sections || typeof data.custom_sections !== 'object' || Array.isArray(data.custom_sections)) throw error('Custom sections must be an object.');
                for (const section of Object.values(data.custom_sections)) {
                    if (section?.after !== undefined && !['level_80_stats','abilities','global_passives','major_traces','affinitive_eidolon','eidolons'].includes(section.after)) throw error('Choose a major section for Display after.');
                    if (!section || typeof section.title !== 'string' || !section.title.trim() || !section.entries || typeof section.entries !== 'object' || Array.isArray(section.entries)) throw error('Each custom section needs a heading and an Entries object.');
                    for (const effect of Object.values(section.entries)) {
                        if (!effect || typeof effect.name !== 'string' || typeof effect.description !== 'string') throw error('Each custom entry needs a name and description.');
                    }
                }
            }
            if (data.id !== path.basename(relative, '.json')) throw error('Kit ID must match its filename.');
            if (!data.name || !TYPES.includes(data.type) || !PATHS.includes(data.path) || ![4, 5].includes(Number(data.rarity))) throw error('Complete the character name, element, Path, and rarity.');
            if (!data.abilities || !Array.isArray(data.eidolons) || !data.major_traces || !Array.isArray(data.stat_bonuses)) throw error('Kit needs abilities, major traces, stat bonuses, and Eidolons.');
        }
        const walk = (value) => {
            if (!value || typeof value !== 'object') return;
            if (value.description_template && !value.scaling && !value.description) throw error('A description template needs scaling. Use Description for fixed text.');
            if (value.description_template && value.scaling) {
                for (const match of value.description_template.matchAll(/\{\{([a-zA-Z0-9_-]+)\}\}/g)) {
                    if (!Array.isArray(value.scaling[match[1]]) || !value.scaling[match[1]].length) throw error('Missing scaling values for ' + match[1]);
                }
            }
            Object.values(value).forEach(walk);
        };
        walk(data);
    }

    async function save(plan) {
        if (saving) throw error('Another save is in progress.', 409);
        saving = true;
        const written = [];
        let backup;
        try {
            for (const g of plan.groups) {
                await safeFile(g.path);
                let current = null;
                try { current = await fs.readFile(g.file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
                if (hash(current) !== hash(g.before)) throw error('File changed after review: ' + g.path + '. Review again.', 409);
            }
            backup = new Date().toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomBytes(3).toString('hex');
            const backupRoot = path.join(root, '.local-editor/backups', backup);
            for (const relative of ['.local-editor', '.local-editor/backups']) {
                try {
                    if ((await fs.lstat(path.join(root, relative))).isSymbolicLink()) throw error('Backup folders cannot be symlinks.');
                } catch (e) { if (e.code !== 'ENOENT') throw e; }
            }
            await fs.mkdir(backupRoot, { recursive: true });
            await fs.writeFile(path.join(backupRoot, 'manifest.json'), json(plan.groups.map(g => ({ path: g.path, existed: g.before !== null, afterHash: hash(g.after) }))));
            for (const g of plan.groups) {
                if (g.before !== null) {
                    const dest = path.join(backupRoot, g.path);
                    await fs.mkdir(path.dirname(dest), { recursive: true });
                    await fs.writeFile(dest, g.before);
                }
            }
            for (const g of plan.groups) {
                await fs.mkdir(path.dirname(g.file), { recursive: true });
                const temporary = g.file + '.editor-' + crypto.randomBytes(5).toString('hex');
                try {
                    await fs.writeFile(temporary, g.after, { flag: 'wx' });
                    await fs.rename(temporary, g.file);
                    written.push(g);
                } finally { await fs.rm(temporary, { force: true }); }
            }
            return { saved: plan.groups.map(g => g.path), backup };
        } catch (e) {
            const failures = [];
            for (const g of written.reverse()) {
                try {
                    if (g.before === null) await fs.rm(g.file, { force: true });
                    else await fs.writeFile(g.file, g.before);
                } catch { failures.push(g.path); }
            }
            if (failures.length) throw error('Save failed; restore these files from backup ' + backup + ': ' + failures.join(', '), 500);
            throw e;
        } finally { saving = false; }
    }

    const server = http.createServer(async (req, res) => {
        const send = (status, data, type = 'application/json') => {
            res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
            res.end(type === 'application/json' ? JSON.stringify(data) : data);
        };
        try {
            const address = server.address();
            const host = '127.0.0.1:' + address.port;
            if (req.headers.host !== host) throw error('Use http://' + host, 403);
            if (req.headers.origin && req.headers.origin !== 'http://' + host) throw error('Cross-origin requests are blocked.', 403);
            if (req.headers['sec-fetch-site'] === 'cross-site') throw error('Cross-site requests are blocked.', 403);
            const url = new URL(req.url, 'http://' + host);
            const route = url.pathname;
            if (req.method === 'GET') {
                if (route.startsWith('/preview/') || route.startsWith('/@fs/') || route.startsWith('/src/') || route.startsWith('/@vite/') || route.startsWith('/@id/') || route.startsWith('/node_modules/')) return preview.proxy(req, res);
                if (route === '/api/session') return send(200, { token, visualEditing: true });
                if (route === '/api/catalog') return send(200, await catalog());
                if (route === '/api/bundle') return send(200, await bundle(url.searchParams.get('kind'), url.searchParams.get('id')));
                if (route === '/api/document') return send(200, await document(url.searchParams.get('path'), url.searchParams.get('key') || undefined, url.searchParams.get('label') || 'Document'));
                const assets = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/visual-editor.js': ['visual-editor.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
                if (assets[route]) {
                    const filename = assets[route][0];
                    return send(200, await fs.readFile(path.join(HERE, 'public', filename), 'utf8'), assets[route][1]);
                }
                throw error('Not found.', 404);
            }
            if (req.method !== 'POST' || req.headers['x-editor-token'] !== token) throw error('Invalid editor session.', 403);
            let size = 0; const chunks = [];
            for await (const chunk of req) {
                size += chunk.length;
                if (size > 8 * 1024 * 1024) throw error('Request exceeds 8 MB.', 413);
                chunks.push(chunk);
            }
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (route === '/api/preview') {
                const groups = Array.isArray(body.changes) && body.changes.length ? await prepare(body.changes) : [];
                return send(200, await preview.update(groups, body.target, body.locale ?? 'en'));
            }
            if (route === '/api/review') {
                const groups = await prepare(body.changes);
                if (!groups.length) throw error('No changes to save.');
                const validation = await validate(groups);
                if (!validation.passed) return send(422, { error: 'Project validation failed. Fix the draft before saving.', validation });
                for (const [id, plan] of plans) if (Date.now() - plan.created > 15 * 60000) plans.delete(id);
                const id = crypto.randomBytes(24).toString('hex');
                plans.set(id, { groups, created: Date.now() });
                return send(200, { id, validation, files: groups.map(g => ({ path: g.path, before: g.before, after: g.after })) });
            }
            if (route === '/api/save') {
                const plan = plans.get(body.id);
                if (!plan || Date.now() - plan.created > 15 * 60000) throw error('Review expired. Review changes again.', 409);
                plans.delete(body.id);
                return send(200, await save(plan));
            }
            throw error('Not found.', 404);
        } catch (e) { send(e.status ?? 500, { error: e.message }); }
    });
    server.on('close', () => { preview.close().catch(() => {}); });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
    return { server, token, url: 'http://127.0.0.1:' + server.address().port, root };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    const option = (key, fallback) => {
        const index = process.argv.indexOf(key);
        return index === -1 ? fallback : process.argv[index + 1];
    };
    createEditor({ root: path.resolve(option('--repo', path.resolve(HERE, '../..'))), port: Number(option('--port', 4310)) })
        .then(editor => {
            console.log('\nStar Rail Builds · Local Content Editor\n' + editor.url + '\nRepository: ' + editor.root + '\nOnly local files are edited. Nothing is committed or published.\nPress Ctrl+C to stop.\n');
            for (const signal of ['SIGINT', 'SIGTERM']) {
                process.once(signal, () => {
                    editor.server.close();
                    editor.server.closeAllConnections();
                });
            }
            if (process.argv.includes('--open')) {
                const [command, args] = process.platform === 'win32' ? ['explorer.exe', [editor.url]] : process.platform === 'darwin' ? ['open', [editor.url]] : ['xdg-open', [editor.url]];
                spawn(command, args, { stdio: 'ignore', shell: false }).on('error', () => {});
            }
        })
        .catch(e => { console.error('Could not start editor: ' + e.message); process.exitCode = 1; });
}

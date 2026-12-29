#!/usr/bin/env node
import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

const kind = process.argv[2];
const lightConePaths = [
    'abundance',
    'destruction',
    'elation',
    'erudition',
    'harmony',
    'hunt',
    'nihility',
    'preservation',
    'remembrance',
];

function findSplashUrl(page) {
    if (typeof page?.header_img_url === 'string' && page.header_img_url) {
        return page.header_img_url;
    }

    for (const mod of page?.modules ?? []) {
        for (const component of mod?.components ?? []) {
            if (typeof component?.data !== 'string' || !component.data) continue;
            let parsed;
            try {
                parsed = JSON.parse(component.data);
            } catch {
                continue;
            }
            if (
                component.component_id === 'gallery_character' &&
                Array.isArray(parsed?.list)
            ) {
                const firstImg = parsed.list.find(
                    (item) => typeof item?.img === 'string' && item.img,
                );
                if (firstImg) return firstImg.img;
            }
            if (typeof parsed?.img === 'string' && parsed.img) {
                return parsed.img;
            }
        }
    }

    return '';
}

const configs = {
    character: {
        noun: 'character',
        plural: 'characters',
        menuNames: ['characters', 'character'],
        referer: 'https://wiki.hoyolab.com/pc/hsr/aggregate/character',
        namesFile: path.join('src', 'i18n', 'en', 'characters.json'),
        pageLimit: 20,
        nameAliases: {
            'march-7th-hunt': ['march-7th-the-hunt'],
            'trailblazer-destruction': ['trailblazer-the-destruction'],
            'trailblazer-harmony': ['trailblazer-the-harmony'],
            'trailblazer-preservation': ['trailblazer-the-preservation'],
        },
        async loadLocal() {
            const dir = path.join('src', 'data', 'characters');
            const files = (await readdir(dir)).filter((file) =>
                (file) => file.endsWith('.json') && !file.startsWith('trailblazer-'),
            );
            const entries = new Map();
            for (const file of files) {
                const key = path.basename(file, '.json');
                const data = await readJson(path.join(dir, file));
                entries.set(key, {
                    key,
                    displayName: data.name ?? '',
                    type: String(data.type ?? data.element ?? '').toLowerCase(),
                    rarity: String(data.rarity ?? ''),
                });
            }
            return entries;
        },
        assets(entry, wikiEntry, requestedAsset) {
            if (!entry.type || !entry.rarity) {
                throw new Error(
                    `Character "${entry.key}" is missing type/element or rarity in src/data/characters/${entry.key}.json.`,
                );
            }
            const dir = path.join(
                'src',
                'assets',
                'character-assets',
                entry.type,
                entry.rarity,
                entry.key,
            );
            const targets = [
                {
                    slot: 'portrait',
                    sourceUrl: entry.overrides.portrait ?? wikiEntry?.icon_url ?? '',
                    outputBase: path.join(dir, 'portrait'),
                }
            ];
            return requestedAsset === 'both'
                ? targets
                : targets.filter((target) => target.slot === requestedAsset);
        },
        needsFullPage(wikiEntry, requestedAsset) {
            if (requestedAsset === 'portrait') return !wikiEntry?.icon_url;
            return !findSplashUrl(wikiEntry);
        },
    },
    'light-cone': {
        noun: 'light cone',
        plural: 'light cones',
        menuNames: ['light cones', 'light cone'],
        referer: 'https://wiki.hoyolab.com/pc/hsr/aggregate/lightcone',
        namesFile: path.join('src', 'i18n', 'en', 'light-cones.json'),
        pageLimit: 30,
        async loadLocal() {
            const entries = new Map();
            for (const lcPath of lightConePaths) {
                const data = await readJson(
                    path.join('src', 'data', 'light-cones', `${lcPath}.json`),
                );
                for (const key of Object.keys(data)) {
                    if (entries.has(key)) {
                        throw new Error(`Duplicate light cone key: ${key}`);
                    }
                    entries.set(key, { key, lcPath });
                }
            }
            return entries;
        },
        assets(entry, wikiEntry) {
            return [
                {
                    slot: 'icon',
                    sourceUrl: entry.overrides.default ?? wikiEntry?.icon_url ?? '',
                    outputBase: path.join(
                        'src',
                        'assets',
                        'item-assets',
                        'light-cones',
                        entry.lcPath,
                        entry.key,
                    ),
                },
            ];
        },
        needsFullPage(wikiEntry) {
            return !wikiEntry?.icon_url;
        },
    },
    relic: {
        noun: 'relic set',
        plural: 'relic sets',
        menuNames: ['relics', 'relic', 'relic sets'],
        referer: 'https://wiki.hoyolab.com/pc/hsr/aggregate/relic',
        namesFile: path.join('src', 'i18n', 'vn', 'relic-sets.json'),
        pageLimit: 15,
        icon(entry) {
            if (entry?.icon_url) return entry.icon_url;
            const displayField = entry?.display_field;
            if (displayField && typeof displayField === 'object') {
                const iconEntry = Object.entries(displayField).find(
                    ([key, value]) =>
                        key.endsWith('_icon_url') && typeof value === 'string' && value,
                );
                if (iconEntry) return iconEntry[1];
            }
            return '';
        },
        async loadLocal() {
            const data = await readJson(
                path.join('src', 'data', 'relics', 'relic_sets.json'),
            );
            return new Map(Object.keys(data).map((key) => [key, { key }]));
        },
        assets(entry, wikiEntry) {
            return [
                {
                    slot: 'icon',
                    sourceUrl: entry.overrides.default ?? this.icon(wikiEntry),
                    outputBase: path.join(
                        'src',
                        'assets',
                        'item-assets',
                        'relics',
                        entry.key,
                    ),
                },
            ];
        },
        needsFullPage(wikiEntry) {
            return !this.icon(wikiEntry);
        },
    },
};

const config = configs[kind];
if (!config) {
    throw new Error('Expected asset kind: character, light-cone, or relic.');
}

const { values, positionals } = parseArgs({
    args: process.argv.slice(3),
    allowPositionals: true,
    options: {
        all: { type: 'boolean', default: false },
        file: { type: 'string', multiple: true, default: [] },
        force: { type: 'boolean', default: false },
        'dry-run': { type: 'boolean', default: false },
        'menu-id': { type: 'string' },
        asset: { type: 'string', default: 'both' },
        help: { type: 'boolean', short: 'h', default: false },
    },
});

const validCharacterAssets = new Set(['portrait', 'splash_art', 'both']);
if (kind === 'character' && !validCharacterAssets.has(values.asset)) {
    throw new Error('Expected --asset to be portrait, splash_art, or both.');
}

const usage = `Usage:
  npm run download:${kind}-assets -- <key> [key...]
  npm run download:${kind}-assets -- --file keys.txt
  npm run download:${kind}-assets -- --all

Options:
  --all              Download every local ${config.noun}.
  --file <path>      Read keys from a whitespace/comma/newline-separated file.
  --menu-id <id>     Override the auto-detected HoYoWiki menu_id.
  --asset <type>     For character only: portrait, splash_art, or both (default: both).
  --force            Overwrite existing files.
  --dry-run          Resolve keys and URLs without writing files.
  --help             Show this help.

Overrides:
  light-cone / relic:  key=url
  character:           key=portrait:url  or  key=splash_art:url
                       (or key=url when --asset is portrait or splash_art)`;

if (values.help) {
    console.log(usage);
    process.exit(0);
}

const assetLang = 'vi-vn';
const menusUrl =
    'https://sg-wiki-api.hoyolab.com/hoyowiki/wapi/get_menus?lang=en-us';
const listUrl =
    'https://sg-wiki-api.hoyolab.com/hoyowiki/wapi/get_entry_page_list?lang=en-us';
const searchUrl =
    'https://sg-wiki-api.hoyolab.com/hoyowiki/wapi/search?lang=en-us&keyword=';
const entryUrl = `https://sg-wiki-api.hoyolab.com/hoyowiki/wapi/entry_page?lang=${assetLang}&entry_page_id=`;

function normalizeName(name) {
    return name
        .toLowerCase()
        .replace(/\u00e2\u0080\u0099/g, '')
        .replace(/[\u2019']/g, '')
        .replaceAll('&', ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

async function readJson(filePath) {
    return JSON.parse(await readFile(filePath, 'utf8'));
}

async function readOptionalJson(filePath) {
    try {
        return await readJson(filePath);
    } catch {
        return {};
    }
}

async function fetchJson(url, init = {}, lang = 'en-us') {
    const response = await fetch(url, {
        ...init,
        headers: {
            referer: config.referer,
            'x-rpc-wiki_app': 'hsr',
            'x-rpc-language': lang,
            'x-rpc-client_type': '4',
            ...(init.headers ?? {}),
        },
    });
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
    }

    const json = await response.json();
    if (json.retcode !== 0) throw new Error(`${json.retcode}: ${json.message}`);
    return json.data;
}

function flattenMenus(nodes, out = [], seen = new Set()) {
    if (!Array.isArray(nodes)) return out;
    for (const node of nodes) {
        if (!node || typeof node !== 'object' || seen.has(node)) continue;
        seen.add(node);
        const id = node.menu_id ?? node.id;
        if (id != null && node.name) {
            out.push({ id: String(id), name: String(node.name) });
        }
        for (const value of Object.values(node)) {
            if (Array.isArray(value)) flattenMenus(value, out, seen);
        }
    }
    return out;
}

async function resolveMenuId() {
    if (values['menu-id']) return String(values['menu-id']);

    const data = await fetchJson(menusUrl);
    const menus = flattenMenus(data?.menus ?? data?.list ?? []);
    const match =
        menus.find((menu) =>
            config.menuNames.includes(menu.name.trim().toLowerCase()),
        ) ??
        menus.find((menu) => {
            const lower = menu.name.trim().toLowerCase();
            return config.menuNames.some((name) => lower.includes(name));
        });
    if (!match) {
        const available = menus.map((m) => `${m.id}: ${m.name}`).join(', ');
        throw new Error(
            `Could not auto-detect menu_id for ${config.plural}. Pass --menu-id <id>. Available: ${available || 'none'}`,
        );
    }
    return match.id;
}

function getWebpUrl(imageUrl) {
    if (!imageUrl || imageUrl.includes('x-oss-process=')) return imageUrl ?? '';
    if (/bbs(-test)?\.(hoyolab|hoyoverse)\.com/.test(imageUrl)) {
        return `https://wiki.hoyolab.com/_ipx/f_webp/${encodeURI(imageUrl)}`;
    }
    if (/\.webp($|\?)/.test(imageUrl)) return imageUrl;

    const url = new URL(imageUrl);
    url.searchParams.append('x-oss-process', 'image/format,webp');
    return url.href;
}

async function fetchAllWikiEntries(menuId) {
    const entries = [];
    for (let page = 1; page <= config.pageLimit; page += 1) {
        const data = await fetchJson(listUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                menu_id: menuId,
                page_num: page,
                page_size: 30,
                use_es: true,
                filters: [],
            }),
        });
        const list = data?.list ?? [];
        if (!list.length) break;
        entries.push(...list);
        if (entries.length >= Number(data?.total ?? 0)) break;
    }
    return entries;
}

async function fetchFullPage(entryPageId) {
    const dataEntry = await fetchJson(
        `${entryUrl}${encodeURIComponent(entryPageId)}`,
        {},
        assetLang,
    );
    return dataEntry?.page ?? undefined;
}

async function findBySearch(key, displayName, menuId, aliases = []) {
    if (!displayName) return undefined;

    const data = await fetchJson(
        `${searchUrl}${encodeURIComponent(displayName)}`,
    );
    const results = data?.list ?? [];
    const candidateKeys = new Set([
        key,
        ...aliases,
        normalizeName(displayName),
    ]);
    const sameMenu = results.filter(
        (item) => item.menu_id != null && String(item.menu_id) === String(menuId),
    );
    const pools = sameMenu.length ? [sameMenu, results] : [results];
    const trimmedName = displayName.trim();

    for (const pool of pools) {
        const match =
            pool.find((item) => candidateKeys.has(normalizeName(item.name ?? ''))) ??
            pool.find((item) => (item.name ?? '').trim() === trimmedName);
        if (match) return match;
    }

    return undefined;
}

function parseOverride(rawOverride) {
    if (kind !== 'character') return { default: rawOverride };
    if (rawOverride.startsWith('portrait:')) {
        return { portrait: rawOverride.slice('portrait:'.length) };
    }
    if (rawOverride.startsWith('splash_art:')) {
        return { splash_art: rawOverride.slice('splash_art:'.length) };
    }
    if (values.asset === 'portrait' || values.asset === 'splash_art') {
        return { [values.asset]: rawOverride };
    }
    throw new Error(
        'For character overrides with --asset both, prefix with portrait: or splash_art:.',
    );
}

async function requestedEntries(localEntries) {
    const rawEntries = [...positionals];
    for (const file of values.file) {
        rawEntries.push(
            ...(await readFile(file, 'utf8'))
                .split(/[\s,]+/)
                .map((token) => token.trim())
                .filter((token) => token && !token.startsWith('#')),
        );
    }
    if (values.all) rawEntries.push(...localEntries.keys());
    if (!rawEntries.length) throw new Error('Pass a key, --file, or --all.');

    const entries = new Map();
    for (const rawEntry of rawEntries) {
        const separator = rawEntry.indexOf('=');
        const rawKey = separator === -1 ? rawEntry : rawEntry.slice(0, separator);
        const key = normalizeName(rawKey);
        if (!localEntries.has(key)) {
            throw new Error(`Unknown local ${config.noun} key: ${rawKey}`);
        }
        const existing = entries.get(key) ?? {
            ...localEntries.get(key),
            overrides: {},
        };
        if (separator !== -1) {
            Object.assign(
                existing.overrides,
                parseOverride(rawEntry.slice(separator + 1)),
            );
        }
        entries.set(key, existing);
    }
    return [...entries.values()];
}

async function hasExistingAsset(outputBasePath) {
    for (const ext of ['.webp', '.png']) {
        try {
            await readFile(`${outputBasePath}${ext}`);
            return true;
        } catch {
            // Check next extension.
        }
    }
    return false;
}

async function downloadWebp(url, outputPath) {
    const response = await fetch(url, { headers: { referer: config.referer } });
    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`);
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.subarray(8, 12).toString('ascii') !== 'WEBP') {
        throw new Error('Downloaded response is not a WebP file.');
    }

    await mkdir(path.dirname(outputPath), { recursive: true });
    const tempPath = `${outputPath}.${process.pid}.${Date.now()}.download`;
    try {
        await writeFile(tempPath, bytes);
        await rename(tempPath, outputPath);
    } catch (error) {
        await rm(tempPath, { force: true });
        throw error;
    }
}

async function main() {
    const localEntries = await config.loadLocal();
    const names = await readOptionalJson(config.namesFile);
    const requested = await requestedEntries(localEntries);
    const menuId = await resolveMenuId();
    const wikiEntries = await fetchAllWikiEntries(menuId);
    const wikiByKey = new Map(
        wikiEntries.map((entry) => [normalizeName(entry.name ?? ''), entry]),
    );
    const failures = [];
    let downloaded = 0;
    let skipped = 0;

    for (const entry of requested) {
        try {
            const displayName = entry.displayName || names[entry.key];
            const aliases = config.nameAliases?.[entry.key] ?? [];
            const lookupKeys = [
                entry.key,
                ...(displayName ? [normalizeName(displayName)] : []),
                ...aliases,
            ];
            let wikiEntry =
                lookupKeys.map((lookupKey) => wikiByKey.get(lookupKey)).find(Boolean) ??
                (await findBySearch(entry.key, displayName, menuId, aliases));

            if (
                wikiEntry?.entry_page_id &&
                (assetLang !== 'en-us' ||
                    config.needsFullPage(wikiEntry, values.asset))
            ) {
                const fullPage = await fetchFullPage(wikiEntry.entry_page_id);
                if (fullPage) wikiEntry = { ...wikiEntry, ...fullPage };
            }

            const targets = config.assets(entry, wikiEntry, values.asset);
            for (const target of targets) {
                const label =
                    kind === 'character' ? `${entry.key}/${target.slot}` : entry.key;
                try {
                    if (!target.sourceUrl) {
                        throw new Error(`HoYoWiki has no ${target.slot} URL.`);
                    }
                    const webpUrl = getWebpUrl(target.sourceUrl);
                    if (values['dry-run']) {
                        console.log(`dry-run    ${label} -> ${webpUrl}`);
                        continue;
                    }
                    if (!values.force && (await hasExistingAsset(target.outputBase))) {
                        skipped += 1;
                        continue;
                    }

                    await downloadWebp(webpUrl, `${target.outputBase}.webp`);
                    downloaded += 1;
                    console.log(`downloaded ${label}`);
                } catch (error) {
                    const message =
                        error instanceof Error ? error.message : String(error);
                    failures.push({ key: label, message });
                    console.error(`failed     ${label}: ${message}`);
                }
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            failures.push({ key: entry.key, message });
            console.error(`failed     ${entry.key}: ${message}`);
        }
    }

    console.log(
        `\nDone. downloaded=${downloaded} skipped=${skipped} failed=${failures.length}`,
    );
    if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});

import { mountPreviewEditor } from './visual-editor.js';
const $ = (selector) => document.querySelector(selector);
const clone = (x) => structuredClone(x);
const state = { category: 'character', catalog: null, bundle: null, docs: [], current: 0, token: '', review: null, rawDirty: false, visualPath: null };
const labels = { character: 'Character', lightCone: 'Light Cone', relic: 'Relic set' };
const dicts = { character: 'characters', lightCone: 'light-cones', relic: 'relic-sets' };
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const pretty = (x) => JSON.stringify(x, null, 4);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const slugify = (x) => x.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const validID = (id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && !forbidden.has(id);
let statusTimer;
function notify(text, bad = false) {
    clearTimeout(statusTimer); $('#status').textContent = text; $('#status').classList.toggle('error', bad);
    if (!bad) statusTimer = setTimeout(() => { $('#status').textContent = ''; }, 7000);
}
async function api(url, body) {
    const response = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Editor-Token': state.token }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) {
        const e = new Error(data.error ?? 'Request failed.');
        e.validation = data.validation;
        throw e;
    }
    return data;
}
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}
function button(text, action, className = 'quiet') {
    const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', action); return b;
}
function dirtyDocs() { return state.docs.filter(doc => !same(doc.value, doc.original)); }
function hasDraft() { return dirtyDocs().length > 0 || state.rawDirty; }
function changed() {
    state.review = null;
    const count = dirtyDocs().length;
    $('#draft-count').textContent = count ? count + ' changed document' + (count === 1 ? '' : 's') : 'No unsaved changes';
    $('#review').disabled = !count || state.rawDirty;
    renderDocuments();
    schedulePreview();
}
function options(select, values, current) {
    for (const v of values) { const option = el('option', '', v); option.value = v; select.append(option); }
    select.value = String(current ?? '');
}
async function reloadCatalog() {
    state.catalog = await api('/api/catalog');
    $('#repo-location').textContent = state.catalog.root;
    const lists = { character: state.catalog.characters, lightCone: state.catalog.lightCone, relic: state.catalog.relic };
    for (const [kind, entries] of Object.entries(lists)) {
        const target = $('#known-' + (kind === 'character' ? 'characters' : kind));
        target.replaceChildren();
        entries.forEach(item => { const option = el('option', '', item.name); option.value = item.id; target.append(option); });
    }
    const suggestions = {
        'known-stats': Object.keys(state.catalog.stats ?? {}),
        'known-abilities': ['basic','skill','ultimate','talent','technique','elation'],
        'known-sources': state.catalog.sources ?? [],
        'known-tags': ['Single Target','Blast','AoE','Enhance','Support','Restore','Impair','Bounce','Defense'],
    };
    for (const [id, values] of Object.entries(suggestions)) {
        const list = $('#' + id); list.replaceChildren();
        for (const value of values) { const option = el('option'); option.value = value; option.textContent = id === 'known-stats' ? state.catalog.stats[value] : value; list.append(option); }
    }
    renderLibrary();
}
function renderLibrary() {
    $('#categories').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.kind === state.category));
    $('#new-entry').textContent = '＋ Add ' + labels[state.category].toLowerCase();
    const entries = state.category === 'character' ? state.catalog.characters : state.catalog[state.category];
    const query = $('#library-search').value.trim().toLowerCase();
    const shown = entries.filter(x => (x.name + ' ' + x.id).toLowerCase().includes(query));
    $('#entity-count').textContent = shown.length + ' entries';
    const container = $('#entities'); container.replaceChildren();
    for (const item of shown) {
        const b = button('', () => loadEntry(item.id), 'entity');
        b.classList.toggle('selected', state.bundle?.entity.id === item.id && state.bundle.kind === state.category);
        b.append(el('strong', '', item.name), el('small', '', [item.rarity ? item.rarity + '★' : '', item.path ?? item.type, item.hidden ? 'Hidden' : ''].filter(Boolean).join(' · ')));
        container.append(b);
    }
}
function draftConfirm() { return !hasDraft() || confirm('Discard the current unsaved draft and open another entry?'); }
function docKey(doc) { return doc.path + '#' + (doc.key ?? ''); }
function addDocument(doc, value = doc.value) {
    const existing = state.docs.findIndex(d => docKey(d) === docKey(doc));
    if (existing !== -1) { state.current = existing; return; }
    state.docs.push({ ...doc, original: doc.exists ? clone(doc.value) : undefined, value: clone(value) });
    state.current = state.docs.length - 1;state.visualPath=null;
}
let entryRequest = 0;
async function loadEntry(id) {
    if (!draftConfirm()) return;
    const request = ++entryRequest;
    const category = state.category;
    try {
        const data = await api('/api/bundle?kind=' + category + '&id=' + encodeURIComponent(id));
        if (request !== entryRequest || category !== state.category) return;
        state.bundle = { ...data, kind: category };
        state.docs = data.docs.map(doc => ({ ...doc, original: doc.exists ? clone(doc.value) : undefined, value: clone(doc.value) }));
        state.current = 0; state.rawDirty = false; state.review = null;
        $('#raw-panel').hidden = true;
        showEntry();
    } catch (e) { if (request === entryRequest) notify(e.message, true); }
}
function showEntry() {
    $('#welcome').hidden = true; $('#editor').hidden = false;
    $('#entry-kind').textContent = labels[state.bundle.kind].toUpperCase() + ' / LOCAL DRAFT';
    $('#entry-name').textContent = state.bundle.entity.name;
    $('#entry-id').textContent = state.bundle.entity.id;
    $('#add-build').hidden = state.bundle.kind !== 'character';
    if (typeof updateBuildAction === 'function') updateBuildAction();
    state.visualPath = null;
    $('#main').classList.remove('drawer-open');
    $('#preview-entry-title').textContent = state.bundle.entity.name;
    $('#edit-hidden-sections').hidden=state.bundle.kind!=='character';
    $('#edit-page-settings').textContent=state.bundle.kind==='character'?'Page settings':'Entry settings';
    $('#visual-welcome').hidden = true;
    $('#site-preview-frame').inert=true;$('#site-preview-frame').hidden=true;
    changed(); renderLibrary(); renderDocument();
    refreshSitePreview();
}
function renderDocuments() {
    const select=$('#document-select');select.replaceChildren();
    state.docs.forEach((doc,i)=>{const option=el('option','',doc.label+(!same(doc.value,doc.original)?' ●':''));option.value=String(i);select.append(option);});
    select.value=String(state.current);
}
function currentDoc() { return state.docs[state.current]; }
function renderDocument() {
    const doc = currentDoc(); if (!doc) return;
    renderDocuments();
    if ($('#status').classList.contains('error')) { $('#status').textContent = ''; $('#status').classList.remove('error'); }
    $('#doc-title').textContent = doc.label;
    $('#doc-path').textContent = doc.path + (doc.key ? ' → ' + doc.key : '');
    $('#doc-help').textContent = doc.path.includes('build-notes') ? 'Notes support Markdown and existing inline tokens such as [[character:jing-yuan]]. Add translated text under its language code. English is the fallback.' :
        doc.path.includes('character-kits') ? 'Use the same ability IDs, variant order, and effect IDs as the base kit. Missing translated fields fall back to the base kit. Visibility is controlled in the base kit.' :
        doc.path.includes('metadata') ? 'Hidden controls roster and route visibility. Last updated = WIP has different behavior. Existing character IDs, element folders, and rarity folders are not moved by this editor.' :
        doc.path.includes('light-cones') && !doc.path.includes('content/') ? 'Passive text uses {{value}} placeholders in order. Each S1–S5 row supplies the corresponding values. Names are edited in the display-name documents.' :
        doc.path.includes('relic_sets') ? 'Use 2p / 4p for cavern sets and 2p for planar sets. Set effect text is translated inside the same object.' :
        'Edit the fields below. Larger kit groups can be collapsed. Add fields or entries as needed. Description is fixed text; Description template is for {{scaling_name}} values. All existing fields are preserved unless you remove them.';
    const root = $('#form-root');
    const previousSections = new Map([...root.querySelectorAll('details[data-section]')].map(node => [node.dataset.section, node.open]));
    root.replaceChildren();
    const selected = state.visualPath;
    $('#main').classList.toggle('scoped-inspector',Boolean(selected));
    const selectedValue = selected?.reduce((value,key)=>value?.[key],doc.value);
    $('#field-scope').hidden = !selected;
    if(selected) {
        $('#inspector-title').textContent = selected.map(labelFor).join(' / ');
        $('#field-scope').replaceChildren(el('p','field-hint','Editing '+(doc.label==='Character kit'?'the base kit (English)':doc.label)+'. These are draft changes.'),button('All fields in this document',()=>{state.visualPath=null;renderDocument();}));
        if(selectedValue !== undefined) renderValue(root,selectedValue,selected,value=>{
            const parent=selected.slice(0,-1).reduce((value,key)=>value[key],doc.value);parent[selected.at(-1)]=value;
        });
        else root.append(el('p','field-hint','This field is not present in this document. Choose the base kit or add it through All fields.'));
    } else {
        $('#inspector-title').textContent = doc.label;
        renderValue(root, doc.value, [], value => { doc.value = value; });
    }
    for (const detail of root.querySelectorAll('details[data-section]')) {
        if (previousSections.has(detail.dataset.section)) detail.open = previousSections.get(detail.dataset.section);
    }
    $('#raw-json').value = pretty(doc.value);
    renderPreview();
}
const fieldLabels = {
    level_80_stats: 'Level 80 stats', max_energy: 'Maximum energy', min_level: 'Minimum level', max_level: 'Maximum level',
    default_level: 'Default level', description_template: 'Description template', major_traces: 'Ascension traces',
    stat_bonuses: 'Stat bonuses', global_passives: 'Exclusive effects', aha_buffs: 'Aha effects', affinitive_eidolon: 'Affinitive Eidolon',
    custom_sections: 'Custom sections', after: 'Display after', hidden_kit_sections: 'Hidden kit sections', energy_gain: 'Energy gain', energy_cost: 'Energy cost',
    version_released: 'Release version', last_updated: 'Last updated version', level_1: 'Level 1 stats',
    level_max: 'Maximum level stats', '2p': '2-piece effect', '4p': '4-piece effect', '1p': '1-piece effect',
    featured_note: 'Featured build note', main_stats: 'Main stats', substats_priority: 'Substat priority', light_cones: 'Light Cone rankings',
    recommended: 'Recommended value', variants: 'Alternate variants', scaling: 'Scaling values by level', 'note-group': 'Note group ID',
};
const labelFor = (key) => typeof key === 'number' ? 'Value ' + (key + 1) : (fieldLabels[String(key)] ?? String(key ?? '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase()));
const longText = (key) => ['description','description_template','en','ru','cht','vn','fr','de','es','it','pt','detail','details','summary','recommended','note','passive','overview'].includes(key);
function schemaKeys(path, value) {
    const key = path.at(-1) ?? '';
    const doc = currentDoc();
    if (!path.length) {
        if (doc.path.includes('/character-kits/') || doc.path.includes('/data/characters/')) return ['id','name','rarity','type','path','version_released','max_energy','level_80_stats','abilities','memosprite','elation','major_traces','stat_bonuses','eidolons','global_passives','aha_buffs','affinitive_eidolon','custom_sections','hidden_kit_sections'];
        if (doc.path.endsWith('/metadata.json')) return ['path','last_updated','version_released','hidden'];
        if (doc.path.endsWith('/build-notes.json')) return ['best','name','featured_note','notes','overview','calculations','credits'];
        if (doc.path.includes('/data/light-cones/')) return ['rarity','version_released','source','passive','s1','s2','s3','s4','s5','level_1','level_max'];
        if (doc.path.endsWith('/relic_sets.json')) return ['type','rarity','version_released','tags','1p','2p','4p'];
    }
    if (['abilities','skills'].includes(key)) return ['basic','skill','ultimate','talent','technique'];
    if (['basic','skill','ultimate','talent','technique'].includes(key) || path.includes('variants')) return ['type','name','tag','description','description_template','energy_gain','energy_cost','break','break_main','break_adjacent','break_aoe','break_total','min_level','max_level','default_level','scaling','variants','variant_selector'];
    if (['level_80_stats','level_1','level_max'].includes(key)) return ['hp','atk','def','spd'];
    if (key === 'overview') return ['summary','investment_priority'];
    if (key === 'investment_priority') return ['priority','details'];
    if (key === 'main_stats') return ['body','feet','planar_sphere','link_rope'];
    if (key === 'affinitive_eidolon') return ['name','tag','description'];
    if (path[0] === 'custom_sections' && path.length === 2) return doc.path.includes('/data/characters/') ? ['title','after','entries'] : ['title','entries'];
    if (path.length >= 4 && path.includes('entries') && path[0] === 'custom_sections') return ['name','tag','description'];
    if (key === 'memosprite') return ['name','initial_spd','hp_source','skills'];
    if (key === 'elation') return ['skills'];
    if (['note','name','passive','summary','details','featured_note','2p','4p','1p'].includes(key) && value && typeof value === 'object') return state.catalog.locales;
    if (path.includes('eidolons')) return ['level','name','description'];
    if (path.includes('major_traces') || path.includes('global_passives') || path.includes('aha_buffs')) return ['name','tag','description'];
    if (path.includes('stats')) return ['name','recommended','note','note-group'];
    if (path.includes('items')) return ['name','pieces','superimposition','note','note-group'];
    return [];
}
function defaultField(key, path) {
    if (key === 'after') return 'global_passives';
    if (key === 'best' || key === 'hidden') return false;
    if (key === 'rarity') return 5;
    if (key === 'min_level') return 1;
    if (key === 'max_level') return 12;
    if (key === 'default_level') return 10;
    if (['max_energy','hp','atk','def','spd','level','energy_gain','energy_cost'].includes(key) || key.startsWith('break')) return 0;
    if (['variants','eidolons','stat_bonuses','tags','hidden_kit_sections','notes','s1','s2','s3','s4','s5','traces','light_cones','relic_sets','planar_ornaments','stats','substats_priority','body','feet','planar_sphere','link_rope','items','groups'].includes(key)) return [];
    if (['abilities','major_traces','global_passives','aha_buffs','custom_sections','entries','scaling','skills'].includes(key)) return {};
    if (['level_80_stats','level_1','level_max'].includes(key)) return { hp: 0, atk: 0, def: 0, ...(key === 'level_80_stats' ? { spd: 0 } : {}) };
    if (['passive','note','featured_note','2p','4p','1p'].includes(key)) return { en: '' };
    if (key === 'name' && currentDoc().path.includes('build-notes')) return { en: '' };
    if (key === 'overview') return { summary: { en: '' }, investment_priority: { priority: { en: '' }, details: { en: '' } } };
    if (key === 'affinitive_eidolon') return { name: '', tag: '', description: '' };
    if (key === 'memosprite') return { name: '', skills: {} };
    if (key === 'elation') return { skills: {} };
    if (key === 'main_stats') return { body: [], feet: [], planar_sphere: [], link_rope: [] };
    if (path.at(-1) === 'scaling') return [];
    if (['abilities','skills'].includes(path.at(-1))) return { type: labelFor(key === 'basic' ? 'Basic ATK' : key), name: '', tag: '', description: '' };
    if (path.at(-1) === 'custom_sections') return {title: labelFor(key), after: 'global_passives', entries: {effect: {name: '', description: ''}}};
    if (path[0] === 'custom_sections' && path.at(-1) === 'entries') return {name:'',tag:'',description:''};
    if (['major_traces','global_passives','aha_buffs'].includes(path.at(-1))) return { name: '', description: '' };
    return '';
}
function defaultItem(path, values) {
    const key = path.at(-1);
    if (values.length) {
        const template = clone(values[values.length - 1]);
        if (template && typeof template === 'object' && !Array.isArray(template)) {
            // Keep structural fields and recognizable IDs; text and notes start blank.
            if ('description' in template) template.description = '';
            if ('description_template' in template) template.description_template = '';
            if ('name' in template && typeof template.name === 'string') template.name = '';
            if ('note' in template) delete template.note;
            if ('recommended' in template) template.recommended = '';
            if ('items' in template) template.items = [];
            if ('groups' in template) template.groups = [];
            return template;
        }
        return emptyLike(template);
    }
    if (key === 'eidolons') return { level: 1, name: '', description: '' };
    if (key === 'stat_bonuses') return { stat: 'atk%', value: '' };
    if (key === 'variants') return { type: '', name: '', tag: '', description: '' };
    if (key === 'notes') return { en: '' };
    if (key === 'stats') return { name: 'atk', recommended: '' };
    if (['s1','s2','s3','s4','s5'].includes(key) || path.includes('scaling')) return 0;
    if (['light_cones','traces'].includes(key)) return { items: [] };
    if (['relic_sets','planar_ornaments'].includes(key)) return { groups: [] };
    if (key === 'groups') return { items: [] };
    if (key === 'items') {
        if (currentDoc().path.endsWith('/light-cones.json')) return { name: '', superimposition: 1 };
        if (currentDoc().path.endsWith('/relic-sets.json')) return { name: '', pieces: 4 };
        return { name: '' };
    }
    return '';
}
function emptyLike(value) {
    if (typeof value === 'string') return '';
    if (typeof value === 'number') return 0;
    if (typeof value === 'boolean') return false;
    if (Array.isArray(value)) return [];
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, emptyLike(v)]));
    return null;
}
function enumValues(key, path) {
    if (key === 'after' && path[0] === 'custom_sections') return Object.keys(sectionPositions);
    if (key === 'path') return state.catalog.paths;
    if (key === 'type' && !path.includes('custom_sections') && !path.includes('abilities') && !path.includes('skills') && !path.includes('variants')) return currentDoc().path.includes('relic_sets') ? ['cavern','planar'] : state.catalog.types;
    if (key === 'source') return state.catalog.sources;
    if (key === 'tag') return ['Single Target','Blast','AoE','Enhance','Support','Restore','Impair','Bounce','Defense'];
    return null;
}
function primitiveControl(value, path, update) {
    const key = path.at(-1) ?? '';
    if (typeof value === 'boolean') {
        const box = el('input'); box.type = 'checkbox'; box.checked = value;
        box.addEventListener('change', () => { update(box.checked); changed(); renderPreview(); });
        return box;
    }
    let input;
    const enums = enumValues(key, path);
    if (enums && key !== 'tag' && key !== 'source') {
        input = el('select');
        options(input, [...new Set(['', ...enums, ...(value ? [String(value)] : [])])], value);
        if(key==='after')for(const option of input.options)option.textContent=sectionPositions[option.value]??option.value;
    } else if (longText(key) || (typeof value === 'string' && value.length > 100)) {
        input = el('textarea'); input.rows = value?.length > 500 ? 7 : 3; input.value = value ?? '';
    } else {
        input = el('input'); input.value = value ?? ''; input.type = typeof value === 'number' ? 'number' : 'text';
        if (input.type === 'number') input.step = 'any';
        if (key === 'name' && path.includes('items')) {
            input.setAttribute('list', currentDoc().path.endsWith('/light-cones.json') ? 'known-lightCone' : currentDoc().path.endsWith('/relic-sets.json') ? 'known-relic' : 'known-abilities');
        }
        if ((key === 'name' && path.includes('stats')) || key === 'stat' || path.includes('main_stats') || path.includes('substats_priority')) input.setAttribute('list', 'known-stats');
        if (key === 'source') input.setAttribute('list', 'known-sources');
        if (key === 'tag') input.setAttribute('list', 'known-tags');
    }
    input.addEventListener('input', () => {
        if (typeof value === 'number' && (input.value === '' || !Number.isFinite(Number(input.value)))) { input.setCustomValidity('Enter a number.'); return; }
        input.setCustomValidity('');
        if(key==='after'&&path[0]==='custom_sections')pendingPreviewFocus=path[1];
        update(typeof value === 'number' ? Number(input.value) : input.value);
        changed(); renderPreview();
    });
    return input;
}
function renderValue(container, value, path, replace) {
    if (path.at(-1) === 'hidden_kit_sections' && Array.isArray(value)) {
        const kit = currentDoc().value;
        const choices = new Map([
            ['level_80_stats', 'Level 80 stats'], ['abilities', 'Abilities'], ['memosprite', 'Memosprite'], ['elation', 'Elation abilities'],
            ['major_traces', 'Ascension traces'], ['stat_bonuses', 'Stat bonuses'],
            ['global_passives', 'Exclusive effects'], ['aha_buffs', 'Aha effects'],
            ['affinitive_eidolon', 'Affinitive Eidolon'], ['eidolons', 'Eidolons'],
            ['custom_sections', 'All custom sections'],
        ]);
        for (const root of ['abilities', 'major_traces', 'global_passives', 'aha_buffs']) {
            for (const [id, item] of Object.entries(kit[root] ?? {})) choices.set(root + '.' + id, labelFor(root) + ' / ' + (item.name || id));
        }
        for (const root of ['memosprite', 'elation']) {
            for (const [id, item] of Object.entries(kit[root]?.skills ?? {})) choices.set(root + '.skills.' + id, labelFor(root) + ' / ' + (item.name || id));
        }
        for (const item of kit.eidolons ?? []) choices.set('eidolons.' + item.level, 'Eidolon ' + item.level + (item.name ? ' / ' + item.name : ''));
        for (const [id, section] of Object.entries(kit.custom_sections ?? {})) {
            const title = section.title || id;
            choices.set('custom_sections.' + id, 'Custom / ' + title);
            for (const [entry, item] of Object.entries(section.entries ?? {})) choices.set('custom_sections.' + id + '.entries.' + entry, title + ' / ' + (item.name || entry));
        }
        for (const id of value) if (!choices.has(id)) choices.set(id, id);
        container.append(el('p', 'field-hint', 'Choose sections to hide on the site. A whole section also hides its contents. These choices apply to every language; you can keep editing the hidden content here.'));
        const search = el('input'); search.type = 'search'; search.placeholder = 'Find a section or effect…'; search.setAttribute('aria-label', 'Find a section to hide');
        const picker = el('div', 'hidden-section-picker'); picker.setAttribute('role','group'); picker.setAttribute('aria-label','Hidden kit sections');
        for (const [id, name] of choices) {
            const row = el('label','boolean hidden-section-choice'); row.dataset.search = (name + ' ' + id).toLowerCase();
            const box = el('input'); box.type = 'checkbox'; box.checked = value.includes(id); box.dataset.hiddenSection = id;
            box.addEventListener('change', () => {
                const index = value.indexOf(id);
                if (box.checked && index === -1) value.push(id);
                else if (!box.checked && index !== -1) value.splice(index,1);
                replace(value); changed(); renderPreview();
            });
            row.append(box,el('span','',name)); picker.append(row);
        }
        search.addEventListener('input',()=>{for(const row of picker.children)row.hidden=!row.dataset.search.includes(search.value.toLowerCase());});
        container.append(search,picker);
        return;
    }
    if (value === null || typeof value !== 'object') {
        const field = el('div', 'field');
        const label = el('label', '', path.length ? labelFor(path.at(-1)) : 'Display name');
        const input = primitiveControl(value, path, replace);
        const id = 'field-' + crypto.randomUUID(); input.id = id; label.htmlFor = id;
        if (typeof value === 'boolean') { const row = el('div','boolean'); row.append(input,label); field.append(row); }
        else field.append(label,input);
        container.append(field); return;
    }
    if (Array.isArray(value)) {
        if (!value.length) container.append(el('div','empty','No entries yet.'));
        value.forEach((item, index) => {
            const block = el('div','array-item' + (item === null || typeof item !== 'object' ? ' scalar-item' : ''));
            const bar = el('div','array-controls'); const controls = el('div');
            bar.append(el('span','',String(index + 1).padStart(2,'0') + (item?.name ? ' · ' + (typeof item.name === 'string' ? item.name : item.name.en ?? '') : '')));
            controls.append(
                button('↑', () => { if (!index) return; [value[index-1],value[index]]=[value[index],value[index-1]]; changed(); renderDocument(); }),
                button('↓', () => { if (index === value.length-1) return; [value[index+1],value[index]]=[value[index],value[index+1]]; changed(); renderDocument(); }),
                button('Duplicate', () => { value.splice(index+1,0,clone(item)); changed(); renderDocument(); }),
                button('Remove', () => { if (!confirm('Remove this entry from the draft?')) return; value.splice(index,1); changed(); renderDocument(); },'delete')
            );
            bar.append(controls); block.append(bar);
            renderValue(block,item,[...path,index],v=>{ value[index]=v; });
            container.append(block);
        });
        container.append(button('＋ Add entry',()=>{ const item = defaultItem(path,value); if(path.at(-1)==='eidolons')item.level=value.length+1; value.push(item); changed(); renderDocument(); },'add-button'));
        return;
    }
    for (const [key, child] of Object.entries(value)) {
        const isObject = child && typeof child === 'object';
        const largeKitSection = !path.length && ['abilities', 'eidolons', 'major_traces', 'global_passives', 'aha_buffs', 'memosprite', 'elation'].includes(key);
        const largeAbility = path.length === 1 && ['abilities', 'skills'].includes(path[0]);
        const collapsible = isObject && (largeKitSection || largeAbility);
        const wrapper = el(isObject ? (collapsible ? 'details' : 'section') : 'div', isObject ? 'nested' + (collapsible ? '' : ' flat-section') : '');
        if (isObject) {
            if (collapsible) { wrapper.open = true; wrapper.dataset.section = JSON.stringify([...path, key]); }
            const heading = el(collapsible ? 'summary' : 'h3', '', labelFor(key));
            const inner = el('div', 'nested-body');
            const toolbar = el('div', 'entry-toolbar');
            toolbar.append(button('Remove section', () => removeProperty(value,key), 'delete'));
            renderValue(inner,child,[...path,key],v=>{value[key]=v;});
            inner.append(toolbar);
            wrapper.append(heading,inner);
        } else {
            renderValue(wrapper,child,[...path,key],v=>{value[key]=v;});
            wrapper.querySelector('.field')?.append(button('Remove field',()=>removeProperty(value,key),'delete'));
        }
        container.append(wrapper);
    }
    if (!path.length && currentDoc().path.includes('/data/characters/') && !Object.hasOwn(value, 'hidden_kit_sections')) {
        const box = el('section', 'nested flat-section');
        box.append(el('h3', '', 'Hidden kit sections'));
        const inner = el('div', 'nested-body');
        renderValue(inner, [], ['hidden_kit_sections'], selection => { value.hidden_kit_sections = selection; });
        box.append(inner); container.append(box);
    }
    if(path[0]==='custom_sections' && path.length===2 && currentDoc().path.includes('/data/characters/') && !Object.hasOwn(value,'after')) {
        const field=el('div','field'), label=el('label','','Display after');
        const input=primitiveControl('global_passives',[...path,'after'],position=>{value.after=position;});
        input.id='field-'+crypto.randomUUID();label.htmlFor=input.id;field.append(label,input);container.append(field);
    }
    const add = el('div','add-property');
    const keyInput = el('input'); keyInput.placeholder = path.length ? 'Field or entry ID' : 'Add a field';
    keyInput.setAttribute('aria-label','New property name');
    const known = schemaKeys(path,value).filter(key=>!Object.hasOwn(value,key));
    const list = el('datalist'); list.id='keys-'+crypto.randomUUID();
    known.forEach(k=>{const o=el('option');o.value=k;list.append(o);});keyInput.setAttribute('list',list.id);
    const type = el('select'); type.setAttribute('aria-label','New field type');options(type,['Auto','Text','Number','Boolean','Object','List'],'Auto');
    add.append(keyInput,type,button('＋ Add',()=>{
        const key=keyInput.value.trim();
        if(!key || forbidden.has(key) || Object.hasOwn(value,key)){notify('Enter a unique field name or entry ID.',true);return;}
        const defaults={Text:'',Number:0,Boolean:false,Object:{},List:[]};
        value[key]=type.value==='Auto'?defaultField(key,path):clone(defaults[type.value]);
        changed();renderDocument();
    },'secondary'),list);
    const advanced = el('details', 'add-field-tools');
    advanced.append(el('summary', '', 'Add optional field / entry'), add);
    container.append(advanced);
    if (!path.length && currentDoc().path.includes('/data/characters/')) {
        const extras=el('div','entry-toolbar');
        extras.append(button('＋ Ability',()=>addKitEffect('abilities','ability'),'secondary'),
            button('＋ Exclusive effect',()=>addKitEffect('global_passives','effect'),'secondary'),
            button('＋ Aha effect',()=>addKitEffect('aha_buffs','effect'),'secondary'),
            button('＋ Custom section',addCustomSection,'secondary'));
        container.append(extras);
    }
}
function removeProperty(value,key){
    if(!confirm('Remove "'+key+'" from this draft?'))return;
    delete value[key];changed();renderDocument();
}
const sectionPositions = {level_80_stats:'Level 80 stats',abilities:'Abilities',global_passives:'Global Passives',major_traces:'Ascension Traces',affinitive_eidolon:'Affinitive Eidolon',eidolons:'Eidolons'};
function kitDocIndex() { return state.docs.findIndex(doc=>doc.path==='src/data/characters/'+state.bundle?.entity.id+'.json'); }
function openFields(index, path = null) {
    if(state.rawDirty){notify('Apply the JSON edits before choosing another section.',true);return;}
    if(index<0 || !state.docs[index]){notify('No editable document is available for this section.',true);return;}
    state.current=index;state.visualPath=path;$('#raw-panel').hidden=true;
    $('#main').classList.add('drawer-open');renderDocument();
}
function addCustomSection(after = 'global_passives') {
    if(state.rawDirty){notify('Apply the JSON edits before adding a section.',true);return;}
    if(kitDocIndex()<0){notify('Select a character kit first.',true);return;}
    $('#section-form').reset();$('#section-after').replaceChildren();
    for(const [id,name] of Object.entries(sectionPositions)){const option=el('option','',name);option.value=id;$('#section-after').append(option);}
    $('#section-after').value=typeof after==='string'&&sectionPositions[after]?after:'global_passives';
    delete $('#section-id').dataset.manual;$('#section-dialog').showModal();$('#section-title').focus();
}
$('#section-title').addEventListener('input',()=>{if(!$('#section-id').dataset.manual)$('#section-id').value=slugify($('#section-title').value);});
$('#section-id').addEventListener('input',()=>{$('#section-id').dataset.manual='true';});
$('#section-form').addEventListener('submit',event=>{
    event.preventDefault();const id=$('#section-id').value.trim(),title=$('#section-title').value.trim(),index=kitDocIndex();
    if(!validID(id)||!title||index<0){notify('Enter a heading and a lowercase section ID.',true);return;}
    const kit=state.docs[index].value;
    if(kit.custom_sections&&Object.hasOwn(kit.custom_sections,id)){notify('That section ID already exists.',true);return;}
    pendingPreviewFocus=id;
    kit.custom_sections??={};kit.custom_sections[id]={title,after:$('#section-after').value,entries:{effect:{name:'',tag:'',description:''}}};
    $('#section-dialog').close();openFields(index,['custom_sections',id]);changed();
});
$('#close-inspector').addEventListener('click',()=>{$('#main').classList.remove('drawer-open');});
$('#document-select').addEventListener('change',event=>{const selected=Number(event.target.value);if(state.rawDirty){notify('Apply the JSON edits before choosing another document.',true);event.target.value=String(state.current);return;}openFields(selected);});
$('#edit-page-settings').addEventListener('click',()=>{const index=state.docs.findIndex(doc=>doc.path.endsWith('/metadata.json'));openFields(index<0?0:index);});
$('#edit-hidden-sections').addEventListener('click',()=>{const index=kitDocIndex();if(index<0)return;const kit=state.docs[index].value;
    // The empty picker does not create a saved change until a box is changed.
    if(!Object.hasOwn(kit,'hidden_kit_sections')){openFields(index);$('#form-root .hidden-section-picker')?.scrollIntoView({block:'center'});}
    else openFields(index,['hidden_kit_sections']);
});
$('#edit-documents').addEventListener('click',()=>openFields(state.current));
function editBuildDocument(file,slug){
    const folder=state.bundle?.entity.folder;let index=state.docs.findIndex(doc=>doc.path===folder+'/'+slug+'/'+file+'.json');
    if(index<0)index=state.docs.findIndex(doc=>doc.path===folder+'/'+file+'.json');
    if(index<0){openFields(kitDocIndex());notify('This build has no '+file+'.json yet. Use Add build document in the drawer to create it.',true);return;}
    openFields(index);
}
function installVisualControls(doc){
    mountPreviewEditor({doc,
        onEdit:path=>openFields(kitDocIndex(),path),
        onAdd:addCustomSection,
        onHide:path=>{if(state.rawDirty){notify('Apply the JSON edits before hiding a section.',true);return;}const index=kitDocIndex();if(index<0)return;const kit=state.docs[index].value;kit.hidden_kit_sections??=[];if(!kit.hidden_kit_sections.includes(path))kit.hidden_kit_sections.push(path);changed();if($('#main').classList.contains('drawer-open'))renderDocument();},
        onBuild:editBuildDocument,onEntry:()=>openFields(0),
    });
}
function addKitEffect(section,type){
    const kit=currentDoc().value;
    const id=prompt('Stable '+type+' ID (for example: '+(type==='ability'?'skill':'innate-trace')+')');
    if(!id)return;
    if(!validID(id)){notify('Use lowercase letters, numbers, and hyphens.',true);return;}
    kit[section]??={};
    if(Object.hasOwn(kit[section],id)){notify('That ID already exists.',true);return;}
    kit[section][id]=type==='ability'?{type:'Skill',name:'',tag:'',description:''}:{name:'',description:''};
    changed();renderDocument();
}
function renderPreview() {
    const root=$('#content-preview');root.replaceChildren();
    const walk=(value,key='')=>{
        if(value===null||value===undefined)return;
        if(typeof value==='object'){
            if(value.name && typeof value.name==='string')root.append(el('h3','',value.name));
            for(const [k,v] of Object.entries(value)){
                if(k==='name')continue;
                if(['description','description_template','en'].includes(k)&&typeof v==='string')root.append(el('p','',v));
                else if(v&&typeof v==='object')walk(v,k);
            }
        }else if(typeof value==='string')root.append(el('p','',value));
    };
    walk(currentDoc()?.value);
    if(!root.childNodes.length)root.append(el('p','empty','The JSON view shows the full data for this document.'));
}
function newKit(id,name,type,path,rarity,version){
    const ability=(type)=>({type,name:'',tag:'',description:''});
    return {id,name,type,path,rarity:Number(rarity),version_released:version,max_energy:0,level_80_stats:{hp:0,atk:0,def:0,spd:0},
        abilities:{basic:ability('Basic ATK'),skill:ability('Skill'),ultimate:ability('Ultimate'),talent:ability('Talent'),technique:ability('Technique')},
        major_traces:{'2':{name:'',description:''},'4':{name:'',description:''},'6':{name:'',description:''}},
        stat_bonuses:[],eidolons:Array.from({length:6},(_,i)=>({level:i+1,name:'',description:''})),hidden_kit_sections:[]};
}
async function freshDocument(path,key,label,value){
    const doc=await api('/api/document?'+new URLSearchParams({path,...(key?{key}:{}),label}));
    addDocument(doc,value??doc.value);
}
async function createEntry(event){
    event.preventDefault();
    if(!draftConfirm())return;
    const kind=state.category,id=$('#new-id').value,name=$('#new-name').value.trim(),type=$('#new-type').value,path=$('#new-path').value,rarity=$('#new-rarity').value,version=$('#new-version').value.trim();
    if(!validID(id)||!name){notify('Enter a name and a lowercase hyphenated ID.',true);return;}
    const entries=kind==='character'?state.catalog.characters:state.catalog[kind];
    if(entries.some(x=>x.id===id)){notify('That ID already exists. Select it from the library.',true);return;}
    const old={bundle:state.bundle,docs:state.docs,current:state.current};
    try{
        state.bundle={kind,entity:{id,name,type,path,rarity,folder:kind==='character'?'src/content/'+type+'/'+rarity+'/'+id:null}};
        state.docs=[];state.rawDirty=false;$('#raw-panel').hidden=true;
        if(kind==='character'){
            await freshDocument('src/data/characters/'+id+'.json',null,'Character kit',newKit(id,name,type,path,rarity,version));
            await freshDocument(state.bundle.entity.folder+'/metadata.json',null,'Visibility & versions',{path,last_updated:version,version_released:version,hidden:true});
        }else if(kind==='lightCone'){
            await freshDocument('src/data/light-cones/'+path+'.json',id,'Light Cone data',{rarity:Number(rarity),version_released:version,source:'limited-warp',passive:{en:''},s1:[],s2:[],s3:[],s4:[],s5:[],level_1:{hp:0,atk:0,def:0},level_max:{hp:0,atk:0,def:0}});
        }else await freshDocument('src/data/relics/relic_sets.json',id,'Relic set data',{type,rarity:Number(rarity),version_released:version,tags:[],'2p':{en:''},...(type==='cavern'?{'4p':{en:''}}:{})});
        await freshDocument('src/i18n/en/'+dicts[kind]+'.json',id,'en · Display name',name);
        state.current=0;$('#wizard').close();showEntry();
        if(kind==='character')notify('Draft created. New characters start hidden; publish by changing Hidden in Visibility & versions.');
    }catch(e){state.bundle=old.bundle;state.docs=old.docs;state.current=old.current;notify(e.message,true);}
}
function openWizard(){
    const kind=state.category;
    $('#wizard-title').textContent='Add '+labels[kind].toLowerCase();
    $('#wizard-form').reset();
    $('#new-type').replaceChildren();options($('#new-type'),kind==='relic'?['cavern','planar']:state.catalog.types,kind==='relic'?'cavern':'physical');
    $('#new-type-label').firstChild.textContent=kind==='relic'?'Set category':'Element';
    $('#new-type-label').hidden=kind==='lightCone';
    $('#new-path-label').hidden=kind==='relic';
    $('#new-path').replaceChildren();options($('#new-path'),state.catalog.paths,'destruction');
    $('#wizard').showModal();
}
async function addBuild(){
    const entity=state.bundle.entity;
    if(!entity.folder){notify('This character has no metadata folder yet. Create its metadata before adding builds.',true);return;}
    const id=prompt('Build ID (for example: support, main-dps, break-dps)');
    if(!id)return;
    if(!validID(id)){notify('Use lowercase letters, numbers, and hyphens.',true);return;}
    const prefix=entity.folder+'/'+id+'/';
    if(state.docs.some(doc=>doc.path.startsWith(prefix))){notify('That build is already in the document list.',true);return;}
    const name=prompt('Displayed build name',id.replaceAll('-',' '));
    if(name===null)return;
    const templates={
        'build-notes':{best:false,name:{en:name},notes:[],overview:{summary:{en:''},investment_priority:{priority:{en:''},details:{en:''}}}},
        'light-cones':{light_cones:[]},
        'recommended-stats':{stats:[]},
        'relic-mainstats':{main_stats:{body:[],feet:[],planar_sphere:[],link_rope:[]}},
        'relic-substats':{substats_priority:[]},
        'relic-sets':{relic_sets:[],planar_ornaments:[]},
        'traces':{traces:[]},
    };
    try{
        // Create notes only. Optional build files inherit character defaults
        // until the author explicitly creates an override.
        await freshDocument(prefix+'build-notes.json',null,id+' · build-notes.json',templates['build-notes']);
        state.bundle.buildTemplates=templates;
        changed();renderDocument();
        notify('Build added. Use “Add build document” below to create recommendation files.');
    }catch(e){notify(e.message,true);}
}
async function addBuildDocument(){
    if(state.bundle?.kind!=='character')return;
    const builds=[...new Set(state.docs.map(d=>d.path.startsWith(state.bundle.entity.folder+'/')?d.path.slice(state.bundle.entity.folder.length+1).split('/'):[]).filter(p=>p.length===2).map(p=>p[0]))];
    const build=prompt('Build ID: '+builds.join(', '),builds[0]??'main-dps');if(!build)return;
    if(!validID(build)||!builds.includes(build)){notify('Add the build first.',true);return;}
    const file=prompt('Document: '+state.catalog.buildFiles.join(', '),'light-cones');if(!file)return;
    if(!state.catalog.buildFiles.includes(file)){notify('Choose one of the listed document names.',true);return;}
    const templates={
        'light-cones':{light_cones:[]},'recommended-stats':{stats:[]},
        'relic-mainstats':{main_stats:{body:[],feet:[],planar_sphere:[],link_rope:[]}},
        'relic-substats':{substats_priority:[]},'relic-sets':{relic_sets:[],planar_ornaments:[]},traces:{traces:[]},
        'build-notes':{best:false,name:{en:build},notes:[]},
    };
    try{await freshDocument(state.bundle.entity.folder+'/'+build+'/'+file+'.json',null,build+' · '+file+'.json',templates[file]);changed();renderDocument();}
    catch(e){notify(e.message,true);}
}
async function addTranslation(){
    const lang=prompt('Language code: '+state.catalog.locales.join(', '),'ru');if(!lang)return;
    if(!state.catalog.locales.includes(lang)){notify('Choose an existing language code.',true);return;}
    const {kind,entity}=state.bundle;
    const type=kind==='character'?prompt('Translate “name” or “kit”?','kit'):'name';if(type===null)return;
    try{
        if(type==='kit'){
            if(kind!=='character')return;
            await freshDocument('src/i18n/'+lang+'/character-kits/'+entity.id+'.json',null,lang+' · Kit translation',{});
        }else if(type==='name')await freshDocument('src/i18n/'+lang+'/'+dicts[kind]+'.json',entity.id,lang+' · Display name',entity.name);
        else{notify('Choose name or kit.',true);return;}
        changed();renderDocument();
    }catch(e){notify(e.message,true);}
}
function applyJSON(){
    try{const value=JSON.parse($('#raw-json').value);currentDoc().value=value;state.rawDirty=false;changed();renderDocument();notify('JSON applied to draft. Review to validate and save.');}
    catch(e){notify('Invalid JSON: '+e.message,true);}
}
async function review(){
    if(state.rawDirty){notify('Apply or discard your JSON edits first.',true);return;}
    const changes=dirtyDocs().map(({path,key,value,revision})=>({path,...(key?{key}:{}),value,revision}));
    if(!changes.length)return;
    $('#review').disabled=true;$('.workspace').inert=true;$('#discard').disabled=true;notify('Validating a temporary copy of the content…');
    try{
        const plan=await api('/api/review',{changes});state.review=plan;
        const root=$('#review-files');root.replaceChildren();
        for(const file of plan.files){
            const section=el('details','change-file');section.append(el('summary','',(file.before===null?'NEW · ':'MODIFIED · ')+file.path));
            const columns=el('div','diff-columns');
            for(const [label,text] of [['Before',file.before??'(New file)'],['After',file.after]]){
                const part=el('div');part.append(el('h4','',label),el('pre','',text));columns.append(part);
            }section.append(columns);root.append(section);
        }
        $('#validation-report').textContent=plan.validation.output;
        $('#review-dialog').showModal();notify('Validation passed. Review the files before saving.');
    }catch(e){notify(e.message+(e.validation?'\n'+e.validation.output.slice(-5000):''),true);}
    finally{$('.workspace').inert=false;$('#discard').disabled=false;$('#review').disabled=!dirtyDocs().length||state.rawDirty;}
}
async function save(){
    if(!state.review)return;
    $('#save').disabled=true;
    try{
        const result=await api('/api/save',{id:state.review.id});
        $('#review-dialog').close();
        const {kind,entity}=state.bundle;state.docs=[];state.rawDirty=false;
        await reloadCatalog();state.category=kind;await loadEntry(entity.id);
        notify('Saved '+result.saved.length+' local file(s). Backup: .local-editor/backups/'+result.backup);
    }catch(e){state.review=null;$('#review-dialog').close();notify(e.message,true);}
    finally{$('#save').disabled=false;}
}
$('#categories').addEventListener('click',event=>{
    const button=event.target.closest('[data-kind]');if(!button||button.dataset.kind===state.category)return;
    if(!draftConfirm())return;
    entryRequest++;
    state.category=button.dataset.kind;state.bundle=null;state.docs=[];state.visualPath=null;state.rawDirty=false;$('#main').classList.remove('drawer-open');$('#visual-welcome').hidden=false;$('#site-preview-frame').hidden=true;
    $('#editor').hidden=true;$('#welcome').hidden=false;$('#library-search').value='';changed();renderLibrary();
});
$('#library-search').addEventListener('input',renderLibrary);
$('#new-entry').addEventListener('click',openWizard);
$('#new-name').addEventListener('input',()=>{if(!$('#new-id').dataset.manual)$('#new-id').value=slugify($('#new-name').value);});
$('#new-id').addEventListener('input',()=>{$('#new-id').dataset.manual='true';});
$('#wizard').addEventListener('close',()=>{delete $('#new-id').dataset.manual;});
$('#wizard-form').addEventListener('submit',createEntry);
$('#add-build').addEventListener('click',addBuild);
$('#add-translation').addEventListener('click',addTranslation);
const addBuildDoc=button('＋ Add build document',addBuildDocument,'document-link');$('.document-sidebar').append(addBuildDoc);
function updateBuildAction(){addBuildDoc.hidden=state.bundle?.kind!=='character';}
new MutationObserver(updateBuildAction).observe($('#editor'),{attributes:true,attributeFilter:['hidden']});
$('#raw-toggle').addEventListener('click',()=>{
    if (!$('#raw-panel').hidden && state.rawDirty) {
        if (!confirm('Discard the unapplied JSON edits?')) return;
        state.rawDirty = false; changed();
    }
    $('#raw-panel').hidden = !$('#raw-panel').hidden;
    if (!$('#raw-panel').hidden) $('#raw-json').value = pretty(currentDoc().value);
});
$('#raw-json').addEventListener('input',()=>{state.rawDirty=true;$('#review').disabled=true;$('#draft-count').textContent='Unapplied JSON edits';});
$('#apply-json').addEventListener('click',applyJSON);
$('#import-json').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    if(file.size>8*1024*1024){notify('Choose a JSON file smaller than 8 MB.',true);return;}
    $('#raw-json').value=await file.text();state.rawDirty=true;applyJSON();event.target.value='';
});
$('#review').addEventListener('click',review);
$('#save').addEventListener('click',save);
$('#discard').addEventListener('click',()=>{
    if(!state.bundle||!draftConfirm())return;
    const id=state.bundle.entity.id;
    const entries=state.bundle.kind==='character'?state.catalog.characters:state.catalog[state.bundle.kind];
    state.docs=[];state.rawDirty=false;
    if(entries.some(item=>item.id===id))loadEntry(id);
    else{state.bundle=null;$('#editor').hidden=true;$('#welcome').hidden=false;changed();renderLibrary();}
});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$('#'+b.dataset.close).close()));
window.addEventListener('beforeunload',event=>{if(hasDraft()){event.preventDefault();event.returnValue='';}});

let previewTimer, previewBusy = false, previewQueued = false;
let previewRevision = 0;
let previewViewState = null;
let pendingPreviewFocus = null;
function previewVisible() { return !$('#live-preview').hidden; }
function schedulePreview() {
    if (!previewVisible() || !state.bundle || !$('#preview-auto').checked) return;
    clearTimeout(previewTimer);
    previewRevision++;
    previewTimer = setTimeout(refreshSitePreview, 900);
}
function fitPreview() {
    const frame = $('#site-preview-frame'), wrap = $('#preview-frame-wrap');
    if (!previewVisible() || !wrap.clientWidth) return;
    const width = Number($('#preview-viewport').value);
    const scale = Math.min(1, wrap.clientWidth / width);
    frame.style.left = Math.max(0,(wrap.clientWidth-width*scale)/2)+'px';
    frame.style.width = width + 'px';
    frame.style.height = Math.max(300, wrap.clientHeight / scale) + 'px';
    frame.style.transform = 'scale(' + scale + ')';
}
async function refreshSitePreview() {
    clearTimeout(previewTimer);
    if (!previewVisible() || !state.bundle) return;
    if (state.rawDirty) { $('#preview-status').textContent = 'Apply your JSON edits to preview them.'; return; }
    if (previewBusy) { previewQueued = true; return; }
    previewBusy = true;
    const revision = previewRevision;
    const bundle = state.bundle;
    $('#preview-status').textContent = 'Preparing draft preview… The first start may take a little longer.';
    $('#refresh-preview').disabled = true;
    try {
        const changes = dirtyDocs().map(({path,key,value,revision})=>({path,...(key?{key}:{}),value,revision}));
        const target = {kind: bundle.kind, id: bundle.entity.id};
        const relative = currentDoc()?.path.startsWith(bundle.entity.folder + '/') ? currentDoc().path.slice(bundle.entity.folder.length + 1).split('/') : [];
        if (relative.length > 1) target.build = relative[0];
        const response = await api('/api/preview', {changes, target, locale: $('#preview-language').value || 'en'});
        if (!previewVisible() || state.bundle !== bundle) return;
        if (revision !== previewRevision) { previewQueued = true; return; }
        const frame = $('#site-preview-frame');
        const viewKey = target.kind + ':' + target.id + ':' + $('#preview-language').value;
        try {
            const doc = frame.contentDocument;
            previewViewState = frame.dataset.viewKey === viewKey && doc ? {
                x: frame.contentWindow.scrollX, y: frame.contentWindow.scrollY,
                build: doc.querySelector('[data-build-panel]:not([hidden])')?.dataset.id,
                levels: [...doc.querySelectorAll('[data-character-ability]')].map(ability => ({id: ability.dataset.characterAbility, level: ability.querySelector('[data-character-level-slider]')?.value})),
            } : null;
        } catch { previewViewState = null; }
        frame.dataset.viewKey = viewKey;
        frame.dataset.kind = target.kind; frame.dataset.id = target.id;
        frame.dataset.build = target.build ?? '';
        frame.dataset.name = bundle.entity.name;
        frame.inert = true;
        frame.hidden = false; frame.src = response.url;
        frame.dataset.readyMessage = response.hiddenPreview
            ? 'Draft preview ready. This character is visible only in the temporary preview; your Hidden setting is unchanged.'
            : 'Draft preview ready · unsaved changes included.';
        $('#preview-status').textContent = 'Loading the site…';
        fitPreview();
    } catch (e) {
        $('#preview-status').textContent = 'Preview: ' + e.message;
    } finally {
        previewBusy = false; $('#refresh-preview').disabled = false;
        if (previewQueued && previewVisible()) { previewQueued = false; refreshSitePreview(); }
    }
}
$('#refresh-preview').addEventListener('click',refreshSitePreview);
$('#preview-language').addEventListener('change',()=>{ previewRevision++; refreshSitePreview(); });
$('#preview-viewport').addEventListener('change',fitPreview);
$('#preview-auto').addEventListener('change',schedulePreview);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fitPreview).observe($('#preview-frame-wrap'));
window.addEventListener('resize',fitPreview);
$('#site-preview-frame').addEventListener('load',()=>{
    const frame=$('#site-preview-frame');
    try {
        const doc=frame.contentDocument;
        const view=frame.contentWindow;
        if (!doc || !view || !state.bundle || frame.dataset.id!==state.bundle.entity.id || frame.dataset.kind!==state.bundle.kind) return;
        if (view.location.pathname !== new URL(frame.src).pathname) {frame.inert=false;$('#preview-status').textContent='Preview navigated to another page. Refresh to return to the selected entry before editing.';return;}
        if (frame.dataset.kind === 'character') {
            const selectedBuild=frame.dataset.build || previewViewState?.build;
            if (selectedBuild) {
                [...doc.querySelectorAll('[data-build-tab]')]
                    .find(button=>button.dataset.id===selectedBuild)?.click();
            }
        } else {
            const input=doc.querySelector('input[name="search"]');
            if (input) {
                input.value=frame.dataset.name;
                input.dispatchEvent(new view.Event('input',{bubbles:true}));
            }
        }
        frame.inert = false;
        $('#preview-status').textContent = frame.dataset.readyMessage || 'Draft preview ready.';
        if (previewViewState) {
            for (const saved of previewViewState.levels) {
                const ability = [...doc.querySelectorAll('[data-character-ability]')].find(node => node.dataset.characterAbility === saved.id);
                const slider = ability?.querySelector('[data-character-level-slider]');
                if (slider && saved.level !== undefined) {
                    slider.value = String(Math.max(Number(slider.min), Math.min(Number(slider.max),Number(saved.level))));
                    slider.dispatchEvent(new view.Event('input',{bubbles:true}));
                }
            }
            view.scrollTo(previewViewState.x,previewViewState.y);
            previewViewState = null;
        }
        installVisualControls(doc);
        if(pendingPreviewFocus){const target=[...doc.querySelectorAll('[data-custom-kit-section]')].find(node=>node.dataset.customKitSection===pendingPreviewFocus);if(target){for(let parent=target.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;view.requestAnimationFrame(()=>target.scrollIntoView({block:'center'}));}pendingPreviewFocus=null;}
        const error=doc.querySelector('astro-error-overlay');
        if(error)$('#preview-status').textContent='The website reported a draft error. Check the preview and your edited fields.';
    } catch { /* Frame navigation can briefly make its DOM unavailable. */ }
});
try {
    const session=await api('/api/session');
    state.token=session.token;
    await reloadCatalog();
    options($('#preview-language'),state.catalog.locales,'en');
} catch(e) { notify('Could not load the local repository: '+e.message,true); }

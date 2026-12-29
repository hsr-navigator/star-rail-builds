import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createEditor } from '../server.mjs';

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
async function fixture(t, options = {}) {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'editor-test-'));
    for (const relative of ['src/content', 'src/data', 'src/i18n', 'scripts/validate-content.mjs']) {
        await fs.mkdir(path.dirname(path.join(root, relative)), { recursive: true });
        await fs.cp(path.join(sourceRoot, relative), path.join(root, relative), { recursive: true });
    }
    const editor = await createEditor({ root, port: 0, ...options });
    t.after(async () => { await new Promise(r => editor.server.close(r)); await fs.rm(root, { recursive: true, force: true }); });
    const api = async (route, body, headers = {}) => {
        const response = await fetch(editor.url + route, body === undefined ? { headers } : {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Editor-Token': editor.token, ...headers }, body: JSON.stringify(body),
        });
        return { status: response.status, data: await response.json() };
    };
    return { ...editor, api };
}
test('catalog and existing bundle load without writing any content', async t => {
    const {api} = await fixture(t);
    const cat = await api('/api/catalog');
    assert.equal(cat.status, 200);
    assert(cat.data.characters.some(x => x.id === 'jing-yuan'));
    assert(cat.data.lightCone.length > 20);
    assert(cat.data.relic.length > 20);
    const bundle = await api('/api/bundle?kind=character&id=jing-yuan');
    assert(bundle.data.docs.some(x => x.label === 'Character kit'));
    assert(bundle.data.docs.some(x => x.path.includes('/main-dps/build-notes.json')));
});
test('entry-scoped save preserves neighbors, creates exact backup, and rejects stale review', async t => {
    const {api,root} = await fixture(t);
    const relative = 'src/i18n/en/characters.json';
    const before = await fs.readFile(path.join(root, relative), 'utf8');
    const doc = (await api('/api/document?path=' + relative + '&key=jing-yuan')).data;
    const plan = await api('/api/review', {changes:[{...doc,value:'Jing Yuan (editor test)'}]});
    assert.equal(plan.status,200,JSON.stringify(plan.data));
    assert.equal((await fs.readFile(path.join(root,relative),'utf8')), before, 'review must not save');
    const saved=await api('/api/save',{id:plan.data.id});
    assert.equal(saved.status,200);
    const after=JSON.parse(await fs.readFile(path.join(root,relative),'utf8'));
    const expected=JSON.parse(before);expected['jing-yuan']='Jing Yuan (editor test)';
    assert.deepEqual(after,expected);
    assert.equal(await fs.readFile(path.join(root,'.local-editor/backups',saved.data.backup,relative),'utf8'),before);
    assert.equal((await api('/api/review',{changes:[{...doc,value:'Stale'}]})).status,409);
    assert.equal((await api('/api/save',{id:plan.data.id})).status,409);
});
test('concurrent edits after review are never overwritten', async t => {
    const {api,root}=await fixture(t);
    const p='src/i18n/en/characters.json';
    const doc=(await api('/api/document?path='+p+'&key=jing-yuan')).data;
    const plan=await api('/api/review',{changes:[{...doc,value:'Planned name'}]});
    assert.equal(plan.status,200,JSON.stringify(plan.data));
    const external=JSON.parse(await fs.readFile(path.join(root,p),'utf8'));external.kafka='External update';
    const text=JSON.stringify(external);
    await fs.writeFile(path.join(root,p),text);
    assert.equal((await api('/api/save',{id:plan.data.id})).status,409);
    assert.equal(await fs.readFile(path.join(root,p),'utf8'),text);
});
test('new hidden character saves kit, metadata, and translated name together', async t => {
    const {api,root}=await fixture(t);
    const make=async(p,key,value)=>({...((await api('/api/document?'+new URLSearchParams({path:p,...(key?{key}:{})}))).data),value});
    const changes=[
        await make('src/data/characters/editor-fixture.json',null,{id:'editor-fixture',name:'Editor Fixture',type:'fire',path:'nihility',rarity:5,abilities:{basic:{type:'Basic ATK',name:'Fixture',description:'Fixed text'}},major_traces:{},stat_bonuses:[],eidolons:[],extension:{keep:'unknown fields'}}),
        await make('src/content/fire/5/editor-fixture/metadata.json',null,{path:'nihility',last_updated:'4.8',version_released:'4.8',hidden:true}),
        await make('src/i18n/en/characters.json','editor-fixture','Editor Fixture'),
    ];
    const plan=await api('/api/review',{changes});
    assert.equal(plan.status,200,JSON.stringify(plan.data));
    assert.equal((await api('/api/save',{id:plan.data.id})).status,200);
    const kit=JSON.parse(await fs.readFile(path.join(root,'src/data/characters/editor-fixture.json'),'utf8'));
    assert.equal(kit.extension.keep,'unknown fields');
});
test('invalid fields, blocked paths, symlinks, cross-origin requests, and missing token fail safely', async t=>{
    const {api,root,url}=await fixture(t);
    for(const p of ['../../package.json','package.json','src/content/fire/5/example/other.json','src/data/characters/../secret.json']){
        assert.equal((await api('/api/document?path='+encodeURIComponent(p))).status,400,p);
    }
    await fs.symlink(os.tmpdir(),path.join(root,'src/data/characters/editor-link.json'));
    assert.equal((await api('/api/document?path=src/data/characters/editor-link.json')).status,400);
    assert.equal((await api('/api/catalog',undefined,{Origin:'https://evil.example'})).status,403);
    assert.equal((await api('/api/catalog',undefined,{'Sec-Fetch-Site':'cross-site'})).status,403);
    const missing=await fetch(url+'/api/review',{method:'POST',body:'{}'});
    assert.equal(missing.status,403);
    const doc=(await api('/api/document?path=src/data/characters/jing-yuan.json')).data;
    doc.value.abilities.basic.description_template='{{missing}}';
    delete doc.value.abilities.basic.scaling;
    delete doc.value.abilities.basic.description;
    assert.equal((await api('/api/review',{changes:[doc]})).status,400);
    const proto=await api('/api/review',{changes:[{path:'src/i18n/en/characters.json',key:'constructor',revision:null,value:'x'}]});
    assert.equal(proto.status,400);
});

test('visual editor serves the overlay module and one preview-first interface', async t => {
    const {api,url}=await fixture(t);
    assert.equal((await api('/api/session')).data.visualEditing,true);
    const css=await (await fetch(url+'/style.css')).text();assert.match(css,/visual-workspace/);
    const module=await fetch(url+'/visual-editor.js');assert.equal(module.status,200);
    assert.match(await module.text(),/mountPreviewEditor/);
    const catalog=(await api('/api/catalog')).data;assert.equal(catalog.stats.ehr,'Effect Hit Rate');
});

test('custom sections and flexible visibility survive review and validation', async t => {
    const {api} = await fixture(t);
    const doc = (await api('/api/document?path=src/data/characters/jing-yuan.json')).data;
    doc.value.custom_sections = { 'new-mechanic': {title:'New mechanic',after:'abilities',entries:{effect:{name:'Extra effect',description:'Description'}}} };
    doc.value.hidden_kit_sections = ['abilities.skill','custom_sections.new-mechanic.entries.effect'];
    const plan = await api('/api/review',{changes:[doc]});
    assert.equal(plan.status,200,JSON.stringify(plan.data));
    const saved = JSON.parse(plan.data.files[0].after);
    assert.equal(saved.custom_sections['new-mechanic'].title,'New mechanic');
    assert.equal(saved.custom_sections['new-mechanic'].after,'abilities');
    doc.value.custom_sections['new-mechanic'].after='unknown-location';
    assert.equal((await api('/api/review',{changes:[doc]})).status,400);
    doc.value.custom_sections['new-mechanic'].after='abilities';
    assert(saved.hidden_kit_sections.includes('abilities.skill'));
    doc.value.custom_sections['new-mechanic'].title = null;
    assert.equal((await api('/api/review',{changes:[doc]})).status,400);
    doc.value.custom_sections = {};
    doc.value.hidden_kit_sections = [12];
    assert.equal((await api('/api/review',{changes:[doc]})).status,400);
});

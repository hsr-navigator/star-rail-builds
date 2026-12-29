import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { draftRoute, createDraftPreview } from '../preview.mjs';

test('preview maps each entry and language to the real site route', () => {
    assert.equal(draftRoute({kind:'character',id:'jing-yuan'}, 'en'), '/preview/en/jing-yuan/');
    assert.equal(draftRoute({kind:'lightCone',id:'before-dawn'}, 'ru'), '/preview/ru/light-cones/');
    assert.equal(draftRoute({kind:'relic',id:'eagle-of-twilight-line'}, 'de'), '/preview/de/relics/');
    for (const target of [null, {}, {kind:'other',id:'thing'}, {kind:'character',id:'../secret'}, {kind:'character',id:12}]) {
        assert.throws(() => draftRoute(target,'en'));
    }
    assert.throws(() => draftRoute({kind:'character',id:'jing-yuan'},'../en'));
});

test('missing site dependencies give an actionable message and leave original files alone', async t => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(),'editor-preview-test-'));
    await fs.mkdir(path.join(root,'src/i18n/en'),{recursive:true});
    await fs.writeFile(path.join(root,'original.json'),'{"untouched":true}');
    const preview = createDraftPreview(root);
    t.after(async()=>{await preview.close();await fs.rm(root,{recursive:true,force:true});});
    await assert.rejects(preview.update([],{kind:'character',id:'jing-yuan'},'en'),/Run npm ci/);
    assert.equal(await fs.readFile(path.join(root,'original.json'),'utf8'),'{"untouched":true}');
});

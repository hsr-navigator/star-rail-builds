// These controls are injected only by the local editor into its temporary preview.
export function mountPreviewEditor({doc, onEdit, onAdd, onHide, onBuild, onEntry}) {
    doc.querySelectorAll('[data-local-editor-control]').forEach(node => node.remove());
    const style = doc.createElement('style'); style.dataset.localEditorControl = '';
    style.textContent = `
        .local-edit-target { position:relative !important; outline:1px dashed transparent; outline-offset:3px; }
        .local-edit-target:hover { outline-color:#dfb85899; }
        .local-edit-tools { position:absolute; top:4px; right:38px; display:flex; gap:4px; z-index:30; }
        .local-edit-tools button, .local-insert button { font:600 13px/1.2 system-ui,sans-serif !important; color:#ffe29b !important; background:#20242b !important; border:1px solid #c69d4c !important; border-radius:5px !important; padding:6px 10px !important; cursor:pointer; box-shadow:0 2px 7px #0006; }
        .local-edit-tools { opacity:.25; transition:opacity .1s; }
        .local-edit-target:hover > .local-edit-tools, .local-edit-tools:focus-within { opacity:1; }
        .local-insert { display:flex !important; justify-content:center; align-items:center; gap:10px; margin:16px 0; min-height:30px; }
        .local-insert::before, .local-insert::after { content:''; height:1px; background:#b18d4855; flex:1; }
        .local-edit-target > summary { padding-right:160px !important; }
        @media (max-width:600px) { .local-edit-tools { position:relative; right:auto; top:auto; justify-content:flex-end; opacity:1; margin:3px; } }
    `;
    doc.head.append(style);
    function makeButton(label, action) {
        const button = doc.createElement('button');button.type='button';button.textContent=label;
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();action();});
        return button;
    }
    function tools(node, actions) {
        node.classList.add('local-edit-target');
        const bar=doc.createElement('div');bar.className='local-edit-tools';bar.dataset.localEditorControl='';
        for(const [label,action] of actions) bar.append(makeButton(label,action));
        // Put controls outside <summary> so they do not toggle its disclosure.
        node.append(bar);
    }
    for(const node of doc.querySelectorAll('[data-kit-section]')) {
        const path=node.dataset.kitSection;
        tools(node,[['Edit',()=>onEdit(path.split('.'))],['Hide',()=>onHide(path)]]);
    }
    for(const node of doc.querySelectorAll('[data-character-ability]')) {
        const id=node.dataset.characterAbility;
        const path=id.startsWith('memosprite:')?['memosprite','skills',id.slice(11)]:id.startsWith('elation:')?['elation','skills',id.slice(8)]:['abilities',id];
        tools(node,[['Edit ability',()=>onEdit(path)]]);
    }
    for(const node of doc.querySelectorAll('[data-kit-entry]')) tools(node,[['Edit effect',()=>onEdit(node.dataset.kitEntry.split('.'))]]);
    const anchorNames={level_80_stats:'Level 80 stats',abilities:'Abilities',global_passives:'Global Passives',major_traces:'Ascension Traces',affinitive_eidolon:'Affinitive Eidolon',eidolons:'Eidolons'};
    for(const point of doc.querySelectorAll('[data-kit-insertion-point]')) {
        if(point.dataset.kitAnchorPresent!=='true')continue;
        point.hidden=false;point.className='local-insert';
        const button=makeButton('＋ Add section',()=>onAdd(point.dataset.kitInsertionPoint));
        button.setAttribute('aria-label','Add section after '+anchorNames[point.dataset.kitInsertionPoint]);
        button.dataset.addAfter=point.dataset.kitInsertionPoint;point.append(button);
    }
    const mappings=[['.weapon-card','light-cones'],['.artifact-sets-card','relic-sets'],['.artifact-stats-card','relic-mainstats'],['.recommended-stats-card','recommended-stats'],['.talent-card','traces'],['.notes-card','build-notes']];
    for(const [selector,file] of mappings)for(const node of doc.querySelectorAll(selector)) {
        const slug=node.closest('[data-build-panel]')?.dataset.id;
        const actions=[['Edit',()=>onBuild(file,slug)]];
        if(file==='relic-mainstats')actions.push(['Substats',()=>onBuild('relic-substats',slug)]);
        tools(node,actions);
    }
    for(const node of doc.querySelectorAll('[data-light-cone-card], [data-relic-card]')) tools(node,[['Edit entry',()=>onEntry()]]);
    return ()=>{
        doc.querySelectorAll('[data-local-editor-control]').forEach(node=>node.remove());
        doc.querySelectorAll('[data-kit-insertion-point]').forEach(node=>{node.hidden=true;node.replaceChildren();});
    };
}

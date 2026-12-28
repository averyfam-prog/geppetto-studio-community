// Bundled only into the local teaching gallery. The normal pack path omits this file.
document.title='Field guide · Geppetto Studio';
const style=document.createElement('style');
style.textContent=`
*{box-sizing:border-box}
body{height:auto;min-height:100dvh;display:block;background:#0e151b;color:#f3ede3;font:15px/1.47 system-ui}
main{max-width:1500px;margin:auto;padding:20px 4vw 42px}
header,nav,.row,label{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header,.row{justify-content:space-between}
header{border-bottom:1px solid #33444c;padding:0 0 16px;margin-bottom:24px}
#finder{position:relative}#finder input{width:100%}
#matches{position:absolute;left:0;top:100%;width:min(350px,80vw);z-index:2;box-shadow:0 8px 24px #0008}
#matches button{display:block;width:100%;text-align:left;padding:12px;font-size:14px;background:#21343f}
#matches span{display:block;font-size:12px;color:#a9cccd}
#matches:empty{display:none}
small,.badge,output,code,label b{font:12px/1.5 ui-monospace,Consolas,monospace;color:#8edccc}
small,.badge{letter-spacing:.1em;text-transform:uppercase}
h1{font:400 clamp(32px,4vw,56px)/1.08 Georgia;margin:8px 0 12px}
h2{font:400 25px Georgia;margin:0 0 15px}p{margin:8px 0 16px;color:#bfccd1}
article{display:grid;grid-template-columns:minmax(0,1fr) minmax(285px,28%);column-gap:28px;row-gap:12px;grid-template-rows:auto 1fr}
aside{padding:21px;background:#16222b;border-radius:16px;align-self:start;grid-column:2;grid-row:1/3}
button,input,select{border:1px solid #435663;background:#172831;color:inherit;padding:9px 12px;font:inherit;border-radius:8px;max-width:100%}
button,select,input[type=range],input[type=color]{cursor:pointer}
button:hover,button:focus-visible,select:focus-visible{border-color:#9be0d1}
#next{background:#b0eedb;color:#103731;border:1px solid #b0eedb}
#families{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 18px}
#families button{font-size:13px;padding:6px 11px}
#families button[aria-pressed=true]{border-color:#8edccc;color:#b0eedb;background:#1d4143}
#transport:not([hidden]){display:flex;align-items:center;gap:12px;margin-top:8px}
#transport input{min-width:40px;flex:1}
input[type=number]{width:114px}label{margin:12px 0 18px;justify-content:space-between;gap:4px}
input[type=range]{width:100%;margin:5px 0;padding:0;accent-color:#91e3c9}input[type=color]{padding:2px;width:52px;height:32px}
#stage{background:#0a121d;border:1px solid #30454f;border-radius:16px;overflow:hidden;aspect-ratio:16/9}
#stage canvas{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#stage{position:relative}
#expand{position:absolute;top:10px;right:10px;z-index:2;font-size:22px;line-height:1;background:#091725ad;color:white;border:1px solid #ffffff55;padding:6px 9px}
#stage.expanded{position:fixed;inset:0;z-index:9;height:100dvh;width:100vw;aspect-ratio:auto;border:none;border-radius:0;display:grid;place-items:center;background:#080e14}
#stage.expanded canvas{width:min(100vw,177.7778dvh);height:auto;aspect-ratio:16/9}
body:has(#stage.expanded){overflow:hidden}
#waterViews .row{justify-content:flex-start;margin-top:10px;gap:7px}
#waterViews button{font-size:13px;padding:7px 10px}
#waterViews label{justify-content:flex-start;gap:12px;margin:10px 0 0}
#brief{margin-top:14px;padding:14px;background:#122933;border-radius:12px;overflow-wrap:anywhere}
#brief p{margin:6px 0 10px;color:#e3eeee}
#brief textarea{display:block;width:100%;min-height:6em;padding:8px;background:#081821;color:inherit;font:inherit;border:1px solid #436573;border-radius:6px}
#brief details{margin:8px 0 0;padding:8px 0 0}
#brief output{display:block;margin-top:5px}
button:disabled{cursor:default;opacity:0.55}
#metrics{padding:9px 0;font:13px/1.6 ui-monospace,Consolas,monospace;color:#b1c0c9}
#params span{font:12px ui-monospace,Consolas,monospace;color:#b1c0c9;margin-left:auto;margin-right:8px}
code{white-space:pre-wrap;word-break:break-word}details{margin:12px 0;padding:12px 0;border-top:1px solid #33444c}
summary{cursor:pointer;color:#f2d4a5}#snippet{display:block;padding:12px;background:#0d171e;border-radius:8px}
#hint{font-size:13px;color:#9faeb7}#limit{color:#eac797}#example{white-space:pre-wrap;overflow-wrap:anywhere}
body>pre{z-index:5;background:#411d29;color:white;padding:15px;position:fixed;white-space:pre-wrap}
@media(max-width:820px){
 article{display:block}main{padding:16px}nav{display:grid;grid-template-columns:auto 1fr auto;gap:7px;width:100%}
 #finder{grid-column:1/4}header{margin-bottom:15px}aside{padding:16px;margin:12px 0 22px}
 section{display:contents}#stage{position:sticky;top:0;z-index:1}
}
@media(max-height:530px){#stage{position:static}}
`;
style.textContent+=waterTheme;
document.head.append(style);
const main=document.createElement('main');
main.innerHTML=`<header><small>Geppetto Studio &nbsp; / &nbsp; Field guide</small>
<nav><div id="finder"><input type="search" id="query" placeholder="Search by use or shape" aria-label="Find assets" autocomplete="off"><div id="matches" aria-live="polite"></div></div>
<button id="prev" aria-label="Previous asset">←</button><select id="choose" aria-label="Choose asset"></select>
<button id="next" aria-label="Next asset">→</button></nav></header>
<div id="families" role="group" aria-label="Resource libraries"></div>
<article><section><div class="badge" id="section"></div><h1></h1><p id="description"></p>
<div id="stage"><button id="expand" aria-label="Expand preview" title="Expand preview">⛶</button></div>
<div id="waterViews" hidden><label>Light <select id="mood">
<option value="natural">Preset</option><option value="dawn">Dawn</option>
<option value="noon">Noon</option><option value="overcast">Overcast</option>
<option value="moonlight">Moonlight</option></select></label><label>Water layer <select id="layer">
<option value="beauty">Final colour</option><option value="reflection">Reflection</option>
<option value="depth">Absorption</option><option value="foam">Foam</option>
<option value="normal">Surface normals</option></select></label>
<div class="row"><button id="drop">Drop a stone</button><button id="clearDrops">Clear ripples</button>
<button id="buoy">Hide buoy</button></div>
<div class="row"><button id="saveLook">Save settings</button><button id="swapLook" disabled>Compare</button>
<output id="savedLook" aria-live="polite"></output></div>
<div id="brief"><small>For Geppetto</small>
<p id="sentence"></p><button id="copyPrompt">Copy prompt</button>
<output id="promptStatus" aria-live="polite"></output>
<details><summary>Restore from prompt</summary>
<p>Paste the water sentence alone. The test buoy and camera angle stay out of the game prompt.</p>
<textarea id="restoreText" aria-label="Water sentence" maxlength="4096"></textarea>
<button id="restore">Apply preset</button>
<output id="restoreStatus" aria-live="polite"></output></details></div></div>
<div id="transport" hidden><button id="pause">Pause</button><input id="seek" type="range" min="0" max="720" step="1" aria-label="Simulation tick"><output id="tick"></output></div>
<div id="metrics"></div><div id="timing"></div>
<div class="row"><span id="hint">Drag to rotate · Scroll to zoom</span><button id="home">Reset view</button></div>
</section>
<aside><div class="row"><h2>Parameters</h2><button id="reset">Defaults</button></div>
<label>Seed <input id="seed" type="number" min="0" max="4294967295" step="1"></label>
<button id="variant">Next seed</button><div id="sound" hidden><label>Sound position <input type="range" min="-4" max="4" step="0.1" value="0" id="pan"></label>
<button id="play">Play sound</button> <button id="stop">Stop</button></div><div id="params"></div>
<small>Scene call</small><div id="includeSetting" hidden><label><input type="checkbox" id="setting" checked>Include landscape and sky</label></div><code id="snippet"></code>
<p id="copyStatus" role="status"></p><button id="copy">Copy call</button></aside>
<div><h2>How it works</h2><p id="lesson"></p><p id="limit"></p>
<details><summary>Generator source</summary><code id="example"></code></details></div></article>`;
document.body.prepend(main);
const el=id=>document.getElementById(id);
if(waterTheme){
  document.title='Water studies · Geppetto Studio';
  main.classList.add('water');
  main.querySelector('header small').textContent='Geppetto Studio   /   Water studies';
}
el('expand').onclick=()=>{
  const on=el('stage').classList.toggle('expanded');
  el('expand').textContent=on?'×':'⛶';
  el('expand').setAttribute('aria-label',on?'Close preview':'Expand preview');
  el('expand').title=el('expand').getAttribute('aria-label');
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&el('stage').classList.contains('expanded')) el('expand').click();
});
const title=s=>s.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
const families={
  Atmosphere:['solar-sky','valley-fog','light-shafts'],
  Landscapes:['river-valley','pollinator-meadow','folded-ridge','spruce-grove','sand-bed','reed-bed','basalt','tidal-arch','chalet'],
  Motion:['vortex-field','wave-spine','shoal','bubbles','current-lines'],
  Water:['alpine-lake','mountain-stream','river-ribbon','forest-pond','glacial-lake','tropical-lagoon',
    'coastal-beach','open-ocean','storm-sea','swamp','waterfall','boat-wake','water-splash','underwater-haze','coral-garden','sun-pool','mirror-lake','planar-mirror'],
  Audio:['glass-ostinato','wind-gust','harbor-bell'],
  Mathematics:['bezier-lab','fourier-lab']
};
const familyOf=id=>Object.keys(families).find(k=>families[k].includes(id))??'Other';
for(const id of [...new Set([...Object.values(families).flat(),...records.map(r=>r.id)])]){
  if(!records.some(r=>r.id===id)) continue;
  const family=familyOf(id);
  let group=document.getElementById('group-'+family);
  if(!group){
    group=document.createElement('optgroup');
    group.label=family;
    group.id='group-'+family;
    el('choose').append(group);
    const button=document.createElement('button');
    button.textContent=family;
    button.onclick=()=>{el('choose').value=id;el('choose').onchange();};
    el('families').append(button);
  }
  group.append(new Option(title(id),id));
}
const query=new URLSearchParams(location.search);
if(waterTheme){
  el('families').replaceChildren();
  for(const option of el('choose').options){
    const button=document.createElement('button');
    button.textContent=option.text;
    button.dataset.id=option.value;
    button.onclick=()=>{el('choose').value=option.value;el('choose').onchange();};
    el('families').append(button);
  }
}
el('seed').value=String(Number(query.get('seed')??42)>>>0);
if(records.some(r=>r.id===query.get('id'))) el('choose').value=query.get('id');

Studio.start(({scene,camera})=>{
  const T=Studio.THREE, canvas=document.querySelector('canvas');
  el('stage').append(canvas);
  scene.background=new T.Color('#0b141e');
  const hemisphere=new T.HemisphereLight(0xf1f7ff,0x9f8394,1.6);
  scene.add(hemisphere);
  const key=new T.DirectionalLight(0xffe0b5,2.6), rim=new T.DirectionalLight(0x9ce9ff,2.1);
  key.position.set(-5,7,4); rim.position.set(3,4,-4);
  scene.add(key,rim);
  const mount=new T.Group();
  scene.add(mount);
  let item,params,model,stats,drag,zoom=1,dirty=false,audio,started;
  let shore,azimuth=0,elevation=0.26,saved,showingStored=false;
  const snapshot=()=>({params:{...params},seed:el('seed').value,mood:el('mood').value});
  el('saveLook').onclick=()=>{
    saved=snapshot();
    showingStored=false;
    el('swapLook').disabled=false;
    el('swapLook').textContent='Compare';
    el('savedLook').textContent='Saved · Change a slider';
  };
  el('swapLook').onclick=()=>{
    const previous=snapshot();
    pause(true);
    el('seed').value=saved.seed;
    el('mood').value=saved.mood;
    for(const input of el('params').querySelectorAll('input')){
      input.value=saved.params[input.dataset.param];
      input.oninput();
    }
    saved=previous;
    showingStored=!showingStored;
    el('savedLook').textContent=showingStored?'Saved settings':'Edited settings';
    el('swapLook').textContent=showingStored?'Show edits':'Compare';
    rebuild();
  };
  el('layer').onchange=()=>model.userData.inspect(el('layer').value);
  el('mood').onchange=()=>rebuild();
  el('drop').onclick=()=>{
    const point=shore.marker.position;
    model.userData.impact(point.x-0.46,point.z,frame,1.8);
    pause(false);
  };
  el('clearDrops').onclick=()=>model.userData.clearImpacts();
  el('buoy').onclick=()=>{
    shore.marker.visible=!shore.marker.visible;
    el('buoy').textContent=shore.marker.visible?'Hide buoy':'Show buoy';
    snippet();
  };
  function aim(){
    const d=4.1/zoom;
    const horizontal=d*Math.cos(elevation);
    camera.position.set(horizontal*Math.sin(azimuth),d*Math.sin(elevation),horizontal*Math.cos(azimuth));
    camera.lookAt(0,0,-0.5);
  }
  let paused=false,frame=0,stopSound;
  const pause=value=>{paused=value;el('pause').textContent=paused?'Resume':'Pause';};
  el('pause').onclick=()=>pause(!paused);
  el('seek').oninput=()=>{pause(true);frame=Number(el('seek').value);};
  el('stop').onclick=()=>{stopSound?.();stopSound=undefined;};
  el('play').onclick=async()=>{
    const instrument=model;
    audio??=new AudioContext();
    await audio.resume();
    if(instrument!==model) return;
    el('stop').click();
    stopSound=instrument.userData.play(audio,[Number(el('pan').value),0,-2]);
    el('stop').hidden=!stopSound;
  };
  function view(){
    zoom=1;
    if(item.category==='water'){
      mount.rotation.set(0,0,0);
      azimuth=0;
      elevation=0.26;
      aim();
      return;
    }
    camera.position.set(0,0,8);
    camera.rotation.set(0,0,0);
    if(item.id==='planar-mirror') mount.rotation.set(0.36,-0.25,0);
    else if(['shader','math','sound','music'].includes(item.category)) mount.rotation.set(0,0,0);
    else mount.rotation.set(0.32,-0.35,0);
    camera.position.z=8;
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];};
  canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointermove=e=>{
    if(!drag) return;
    if(shore){
      azimuth-=(e.clientX-drag[0])*0.009;
      elevation=Math.max(0.14,Math.min(1.48,elevation+(e.clientY-drag[1])*0.006));
      drag=[e.clientX,e.clientY];
      aim();
      return;
    }
    mount.rotation.y+=(e.clientX-drag[0])*0.012;
    mount.rotation.x=Math.max(-1.5,Math.min(1.5,mount.rotation.x+(e.clientY-drag[1])*0.012));
    drag=[e.clientX,e.clientY];
  };
  canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(0.5,Math.min(3,zoom*Math.exp(-e.deltaY/900)));if(shore) aim(); else camera.position.z=8/zoom;};
  el('home').onclick=view;

  function rebuild(){
    dirty=false;
    const seed=Number(el('seed').value)>>>0;
    if(shore && item.id===stats.id && seed===stats.seed &&
       shore.mood===el('mood').value && (params.reflection>0)===(stats.params.reflection>0)){
      model.userData.tune(params);
      model.userData.inspect(el('layer').value);
      model.userData.clearImpacts();
      shore.marker.visible=el('buoy').textContent==='Hide buoy';
      stats.params={...params};
      resetTiming();
      snippet();
      return;
    }
    if(model) {
      el('stop').click();
      mount.remove(model);
      const resources=new Set();
      const retired=[model];
      if(shore && (stats.id!==item.id || stats.seed!==seed || shore.mood!==el('mood').value)){
        mount.remove(shore.group);
        retired.push(shore.group);
        shore=null;
      }
      for(const object of retired) object.traverse(o=>{
        if(o.isInstancedMesh) resources.add(o);
        if(o.geometry) resources.add(o.geometry);
        if(o.material) for(const m of [].concat(o.material)){
          if(m.map) resources.add(m.map);
          resources.add(m);
        }
      });
      resources.forEach(o=>o.dispose());
    }
    el('seed').value=seed;
    const start=performance.now();
    model=Assets.make(item.id,seed,params);
    const buildMs=performance.now()-start;
    model.updateMatrixWorld(true);
    const min=new T.Vector3(Infinity,Infinity,Infinity), max=new T.Vector3(-Infinity,-Infinity,-Infinity);
    let triangles=0,points=0,meshes=0;
    model.traverse(o=>{
      if(!o.geometry) return;
      const g=o.geometry;
      const amount=(g.index?.count??g.attributes.position.count)*(o.isInstancedMesh?o.count:1);
      if(o.isMesh) triangles+=amount/3;
      else points+=amount;
      meshes++;
      const bounds=o.isInstancedMesh?o:g;
      bounds.computeBoundingBox();
      const box=bounds.boundingBox.clone().applyMatrix4(o.matrixWorld);
      min.min(box.min);max.max(box.max);
    });
    const size=max.clone().sub(min), center=min.clone().add(max).multiplyScalar(0.5);
    const fit=4.55/Math.max(size.x/1.6,size.y,size.z*0.86,0.001);
    if(item.category!=='water') model.position.sub(center);
    mount.scale.setScalar(item.category==='water'?1:fit);
    if(item.category==='water'){
      T.prepareWater(model);
      if(!shore){
        shore=T.makeWaterStudy(T,Studio.random(seed),item.id,model.userData.sampleCourse,el('mood').value);
        mount.add(shore.group);
      }
      shore.marker.visible=el('buoy').textContent==='Hide buoy';
      model.userData.configure(shore.lighting);
      model.userData.inspect(el('layer').value);
    }
    el('waterViews').hidden=!shore;
    hemisphere.visible=key.visible=rim.visible=!shore;
    mount.add(model);
    stats={id:item.id,seed,triangles,points,meshes,buildMs,params:{...params}};
    window.report.asset=stats;
    resetTiming();
    el('sound').hidden=!model.userData.play;
    el('stop').hidden=true;
    el('transport').hidden=!model.userData.update;
    el('metrics').textContent=meshes+(meshes===1?' object':' objects')+'  ·  '+triangles.toLocaleString()+' triangles'+(points?'  ·  '+points+' other vertices':'')+'  ·  '+buildMs.toFixed(2)+' ms build';
    el('includeSetting').hidden=!shore;
    snippet();
  }
  el('setting').onchange=snippet;
  function resetTiming(){
    // Pending GPU queries still refer to the old frame objects.
    window.report.frames.length=0;
    el('timing').textContent=window.report.timestamps?'Measuring frame cost…':'GPU timestamps unavailable';
    started=undefined;
  }
  function snippet(){
    const seed=stats.seed;
    const changed=Object.fromEntries(Object.entries(params).filter(([k,v])=>v!==(Array.isArray(item.params[k])?item.params[k][0]:item.params[k])));
    if(shore){
      el('sentence').textContent=waterPrompt(item.id,seed,shore.mood,changed);
      el('promptStatus').textContent='';
      el('restoreStatus').textContent='';
    }
    if(shore && el('setting').checked){
      el('snippet').textContent='const setting = Assets.waterscape("'+item.id+'", '+seed+', '+JSON.stringify(changed)+', {buoy:'+shore.marker.visible+', mood:"'+shore.mood+'"});\nscene.add(setting);\nsetting.userData.frame(camera);\n// Inside update(dt, keys, tick)\n// setting.userData.update(tick);';
      el('copyStatus').textContent='';
      return;
    }
    el('snippet').textContent='const asset = Assets.make("'+item.id+'", '+seed+', '+JSON.stringify(changed)+');\nscene.add(asset);'+(model.userData.update?'\n// Inside update(dt, keys, tick)\n// asset.userData.update(tick);':'');
    if(model.userData.play) el('snippet').textContent+='\n// On user input, with a running AudioContext\n// asset.userData.play(ctx, [0,0,-2]);';
    el('copyStatus').textContent='';
  }

  function choose(preset){
    item=records.find(x=>x.id===el('choose').value);
    el('layer').value='beauty';
    el('mood').value=preset?.mood??'natural';
    el('buoy').textContent='Hide buoy';
    for(const button of el('families').children)
      button.setAttribute('aria-pressed',String(waterTheme?button.dataset.id===item.id:button.textContent===familyOf(item.id)));
    saved=undefined;
    el('savedLook').textContent='';
    el('swapLook').disabled=true;
    el('swapLook').textContent='Compare';
    frame=0;
    pause(false);
    el('pan').value=0;
    el('params').replaceChildren();
    params={};
    el('section').textContent=waterTheme?'Study '+String(el('choose').selectedIndex+1).padStart(2,'0')+' / '+records.length:item.category+' / experimental';
    main.querySelector('h1').textContent=title(item.id);
    el('description').textContent=item.description.split(' Call group.userData.')[0];
    for(const k of ['lesson','limit']) el(k).textContent=item[k];
    el('example').textContent=item.source;
    for(const [k,rule] of Object.entries(item.params)){
      const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('b');
      label.textContent=title(k.replace(/[A-Z]/g, a=>' '+a.toLowerCase()));
      if(Array.isArray(rule)){
        input.type='range';input.min=rule[1];input.max=rule[2];input.step=rule[3];input.value=rule[0];
        const limits=document.createElement('span');
        limits.textContent=rule[1]+' – '+rule[2];
        label.append(limits,out);
      } else {input.type='color';input.value=rule;}
      if(preset?.params && Object.hasOwn(preset.params,k)) input.value=preset.params[k];
      input.dataset.param=k;
      input.oninput=()=>{
        params[k]=input.type==='range'?Number(input.value):input.value;
        out.textContent=input.value;
        dirty=true;
      };
      input.oninput();
      label.append(input);
      el('params').append(label);
    }
    view();
    rebuild();
  }
  const queryField=el('query'),hits=el('matches');
  function closeSearch(){hits.replaceChildren();queryField.value='';}
  queryField.oninput=()=>{
    hits.replaceChildren();
    const q=queryField.value.trim();
    if(!q) return;
    for(const match of search(records,q)){
      const button=document.createElement('button'),text=document.createElement('span');
      button.textContent=title(match.id);
      text.textContent=match.description.split(' Call group.userData.')[0]+coverage(match,q);
      button.append(text);
      button.onclick=()=>{el('choose').value=match.id;closeSearch();choose();};
      hits.append(button);
    }
    if(!hits.childElementCount){
      const empty=document.createElement('button');
      empty.textContent='No match. Try a different shape or material.';
      empty.onclick=closeSearch;
      hits.append(empty);
    }
  };
  queryField.onkeydown=e=>{
    if(e.key==='Escape') closeSearch();
    if(e.key==='Enter') hits.firstElementChild?.click();
  };
  document.addEventListener('pointerdown',e=>{if(!el('finder').contains(e.target)) closeSearch();});
  el('choose').onchange=()=>choose();
  el('prev').onclick=el('next').onclick=e=>{
    const list=el('choose');
    list.selectedIndex=(list.selectedIndex+records.length+(e.target.id==='next'?1:-1))%records.length;
    choose();
  };
  el('seed').onchange=rebuild;
  el('variant').onclick=()=>{el('seed').value=(Number(el('seed').value)+1)>>>0;rebuild();};
  el('reset').onclick=()=>{el('seed').value=42;choose();};
  async function copyText(source,status){
    if(dirty) rebuild();
    try {await navigator.clipboard.writeText(el(source).textContent);el(status).textContent='Copied';}
    catch {getSelection().selectAllChildren(el(source));el(status).textContent='Select Copy in your browser.';}
  }
  el('copy').onclick=()=>copyText('snippet','copyStatus');
  el('copyPrompt').onclick=()=>copyText('sentence','promptStatus');
  el('restore').onclick=()=>{
    let preset;
    try {preset=readWaterPrompt(el('restoreText').value,records,Assets);}
    catch(error){el('restoreStatus').textContent=error.message;return;}
    el('choose').value=preset.id;
    el('seed').value=preset.seed;
    choose(preset);
    el('restoreStatus').textContent='Restored '+title(preset.id);
  };
  const mood=query.get('mood');
  choose([...el('mood').options].some(option=>option.value===mood)?{mood}:undefined);
  return (dt,keys,tick)=>{
    if(dirty) rebuild();
    started??=tick;
    window.report.previewSteps=tick-started+1;
    if(window.report.timestamps && window.report.previewSteps%15===0){
      const times=window.report.frames.slice(-60).map(f=>f.gpu).filter(Number.isFinite).sort((a,b)=>a-b);
      if(times.length>=5){
        const middle=Math.floor(times.length/2);
        const median=(times[middle]+times[(times.length-1)>>1])/2;
        stats.gpuMedianMs=median;
        el('timing').textContent='Whole frame at 1080p · '+median.toFixed(3)+' ms GPU median · '+times.length+' samples';
      }
    }
    if(model.userData.update){
      if(!paused && tick!==started) frame++;
      model.userData.update(frame);
      if(shore){
        shore.update(frame);
        model.userData.float(shore.marker,frame);
      }
      el('seek').max=Math.max(720,frame);
      el('seek').value=frame;
      el('tick').textContent='Tick '+frame;
    }
  };
});

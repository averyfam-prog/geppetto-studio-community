// Appended to the woodland controller example by the workshop template.
// All edits stay in the viewing browser. Only an explicit export creates a file.
function characterWorkshop(scene,camera,tryRig,closeTrail){
  const T=Studio.THREE;
  document.title='Character Workshop · Geppetto Studio';
  const ui=document.createElement('div');
  ui.id='workshop';
  ui.innerHTML=`
  <style>
    #workshop {--accent:#9ae9cc;--line:#34434d;--panel:clamp(318px,31vw,410px);
      position:fixed;inset:0;z-index:30;display:grid;grid-template-columns:1fr var(--panel);
      grid-template-rows:60px 1fr;color:#eef3f1;font:14px system-ui;pointer-events:none}
    #workshop * {box-sizing:border-box}
    #workshop :is(button,select,input,label,aside,header,nav) {pointer-events:auto}
    #workshop :is(button,select,input) {font:inherit;color:inherit;min-width:0;border-radius:10px}
    #workshop :is(button,select,input[type=text]) {border:1px solid var(--line);padding:0 12px;min-height:40px;background:#202e38}
    #workshop :is(button,select){cursor:pointer;font-weight:600}
    #workshop select {width:100%}
    #workshop button:hover {border-color:#87acb2}
    #workshop button[aria-pressed=true],#workshop button.primary {background:var(--accent);color:#10282b;border-color:transparent}
    #workshop header {grid-column:1/-1;background:#121d25;display:flex;align-items:center;padding:0 18px;gap:10px;border-bottom:1px solid var(--line)}
    #workshop h1 {font-size:clamp(15px,2vw,20px);margin:0 auto 0 0;letter-spacing:-.4px}
    #workshop h1:before {content:'✦';color:var(--accent);margin-right:9px}
    #workshop main {position:relative;min-height:0;overflow:hidden;touch-action:none;pointer-events:auto;cursor:grab}
    #workshop main:active {cursor:grabbing}
    #workshop #tools {position:absolute;top:14px;left:14px;right:14px;display:flex;gap:6px;align-items:center}
    #workshop #tools button {background:#14232dd9;border-color:#4c6572}
    #workshop #tools button[aria-pressed=true] {color:#14232d;background:var(--accent)}
    #workshop #bones {margin-right:auto}
    #workshop #compareLabels {position:absolute;top:58px;left:0;width:100%;display:flex;pointer-events:none}
    #workshop #compareLabels span {width:50%;text-align:center;font-size:12px;text-shadow:0 1px 4px #000}
    #workshop #compare[aria-pressed=true]{background:var(--accent);color:#14212a}
    #workshop #meshMode {font-size:12px;padding:0 8px}
    @media(max-width:375px){#workshop #tools #home{display:none}}
    #workshop aside {background:#14212a;padding:18px;overflow:auto;min-height:0;border-left:1px solid var(--line);overscroll-behavior:contain}
    #workshop nav,#workshop .row,#workshop footer {display:flex;gap:8px;align-items:center}
    #workshop nav button,#workshop .row>* {flex:1}
    #workshop nav {padding-bottom:16px;border-bottom:1px solid var(--line)}
    #workshop nav button {background:none;border-color:transparent;color:#adc1c7;padding:0 6px}
    #workshop section {display:grid;gap:15px;padding-top:18px}
    #workshop label {display:block;font-weight:550}
    #workshop output {float:right;color:var(--accent);font-variant-numeric:tabular-nums}
    #workshop input {width:100%;accent-color:var(--accent);margin:0;cursor:pointer}
    #workshop input[type=range] {display:block;height:30px}
    #workshop input[type=color] {display:block;height:38px;border:0;background:none;margin-top:4px}
    #workshop input[type=text] {margin-top:7px;user-select:text;cursor:text}
    #workshop footer {position:absolute;bottom:12px;left:50%;transform:translateX(-50%);width:min(92%,520px);
      background:#101c25ef;border:1px solid #405663;padding:6px;border-radius:14px;font-size:13px}
    #workshop footer button {padding:0 9px;min-width:54px}
    #workshop footer input {flex:1;min-width:40px}
    #workshop small {color:#a8bec4;line-height:1.5;font-size:13px}
    #workshop #time {font:12px monospace;min-width:37px;text-align:right}
    #workshop #actions {display:grid;grid-template-columns:1fr 1fr;gap:7px}
    #workshop #saved {display:grid;gap:8px}
    #workshop #notice {color:#ffd38e;line-height:1.5}
    #workshop [hidden],body.editing :is(#pick,#hint,#moves,#gait,.studio-player-stick),
      body:not(.editing) #workshop,body.editing #backToEdit,body.workshop #pick{display:none!important}
    #backToEdit {position:fixed;left:12px;top:10px;z-index:25}
    body.editing>canvas {position:fixed;object-fit:fill}
    body.workshop.playing>canvas {position:fixed;inset:0;width:100vw;height:100dvh;object-fit:cover}
    @media(orientation:portrait){body.workshop.playing #hint{top:65px}}
    body.editing pre {z-index:50;background:#172028}
    @media(max-width:720px) and (orientation:portrait){
      #workshop {grid-template-columns:100%;grid-template-rows:54px 45dvh 1fr}
      #workshop aside {border:0;border-top:1px solid var(--line);padding:12px 16px 30px}
      #workshop section {gap:11px;padding-top:12px}
      #workshop nav {padding-bottom:10px;position:sticky;top:-12px;z-index:2;background:#14212a}
    }
    @media(max-height:540px) and (orientation:landscape){
      #workshop {--panel:clamp(190px,36vw,315px);grid-template-rows:46px 1fr;font-size:12px}
      #workshop aside {padding:9px}
      #workshop nav {gap:1px;padding-bottom:6px}
      #workshop section {padding-top:10px;gap:8px}
    }
    @media(max-width:720px),(max-height:540px){
      #workshop header {padding:0 9px;gap:6px}
      #workshop :is(button,select){padding:0 8px;min-height:35px;font-size:12px}
      #workshop #tools {top:6px;left:8px;right:8px}
      #workshop footer {bottom:6px;padding:4px;gap:4px}
    }
    @media(max-width:490px) and (orientation:landscape){
      #workshop h1:before,#workshop #time,#workshop #home {display:none}
      #workshop nav button,#workshop footer button,#workshop #tools button {min-width:0;padding:0 5px;font-size:11px}
      #workshop footer button {min-height:26px}
      #workshop footer{bottom:2px;padding:2px}
      #workshop #tools button {min-height:28px}
      #workshop header {gap:4px}
      #workshop #tools {top:2px}
    }
    #workshop #createTab{order:-1}
    #workshop #creatures input[type=number]{background:#233943;color:#fff;border:1px solid #54727e;border-radius:8px;padding:9px;width:100%}
    #workshop nav{gap:3px}
    #workshop nav button{min-width:0;padding:0 2px;font-size:12px}
    #workshop nav #creatureTab{flex:1.4}
    #workshop #create{gap:10px}
    #workshop #create .row>*{min-width:0;padding-inline:4px}
    #workshop #create button {padding-inline:8px;touch-action:manipulation}
    #workshop #likeness{display:flex;align-items:center;gap:9px;color:#d3e8ed}
    #workshop #likeness input{flex:1;min-width:50px;touch-action:pan-y}
    #workshop #likeness output{min-width:36px;text-align:right;font-variant-numeric:tabular-nums}
    #workshop #create textarea{width:100%;background:#0f1b24;color:white;border:1px solid #526574;
      font:16px/1.5 system-ui;resize:vertical;min-height:90px;padding:10px;border-radius:10px;user-select:text}
    #workshop .column{display:grid;gap:10px}
    #workshop #paper{display:block;touch-action:none;width:100%;max-width:320px;margin:auto;border-radius:10px;cursor:crosshair;aspect-ratio:4/3}
    #workshop #fit{font-size:13px;color:#a7ebd7;line-height:1.42}
    #workshop #fit[data-warn=yes]{color:#ffcc85}
    #workshop #examples{padding-left:6px;max-width:100%}
    #workshop #galleryRow{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;gap:5px}
    #workshop button:disabled{opacity:.45}
    #workshop #create .tools{display:flex;gap:5px;flex-wrap:wrap}
    #workshop #create .tools button{flex:auto;font-size:12px;padding:0 6px}
    #workshop #drawing.large {position:fixed;inset:0;background:#12222c;z-index:5;display:flex;
      flex-direction:column;justify-content:safe center;align-items:center;padding:12px;overflow:auto;pointer-events:auto}
    #workshop #drawing.large #paper{max-width:min(96vw,calc((100dvh - 162px)*1.333));margin:0}
    #workshop #drawing.large #recognize{width:min(92vw,440px)}
    #workshop #inkColor{width:42px;height:39px;margin:0}
    #workshop #drawing:not(.large) .extra{display:none}
    #workshop #drawing.large #expand{background:var(--accent);color:#14212a}
    #workshop #results button{text-align:left;font-weight:500}
    #workshop #results {padding:8px;background:#0e1820;border-radius:10px}
    #workshop #create label{font-size:13px}
    #workshop .type{padding-top:6px;width:100%}
    @media(max-width:720px) and (orientation:portrait){
      #workshop:has(#create:not([hidden])){grid-template-rows:54px 37dvh 1fr}
      #workshop #paper{max-width:min(100%,27dvh)}
      #workshop #create{gap:7px;padding-bottom:25px}
    }
    @media(max-width:440px){
      #workshop nav{gap:3px}
      #workshop nav button{padding:0 3px;font-size:12px}
    }
    @media(max-height:480px) and (orientation:landscape){
      #workshop #paper{max-width:240px}
      #workshop nav{display:grid;grid-template-columns:1fr 1fr;gap:3px}
      #workshop nav button{min-height:28px}
    }
  </style>
  <header><h1>Character Workshop</h1><button id="save">Save</button><button id="trail" class="primary">Try on trail</button></header>
  <main>
    <div id="tools"><button id="meshMode" aria-label="Switch character mesh" aria-pressed="true">Adventure</button><button id="bones" aria-pressed="false">Skeleton</button>
      <button id="minus" aria-label="Zoom out">−</button><button id="home">Center</button><button id="plus" aria-label="Zoom in">+</button></div>
    <div id="compareLabels" hidden><span>Sculpted</span><span>Adventure</span></div>
    <footer><button id="play">Pause</button><input type="range" id="frame" min="0" max="179" value="0" aria-label="Animation frame">
      <span id="time"></span><button id="step" aria-label="Next frame">Step</button></footer>
  </main>
  <aside>
    <nav><button>Body</button><button>Motion</button><button>Library</button><button id="createTab">Create</button><button id="creatureTab">Creatures</button></nav>
    <section>
      <div class="row"><button id="biped">Two legs</button><button id="quadruped">Four legs</button></div>
      <div class="row" id="modelTools"><button id="compare" aria-pressed="false">Compare side by side</button><button id="portrait" aria-pressed="false">Face view</button></div>
      <select id="meshChoice" aria-label="Character mesh"><option value="adventure">Adventure</option><option value="sculpted">Sculpted</option><option value="classic">Classic</option></select>
      <select id="style" aria-label="Body style"></select>
      <div class="row"><label>Base color<input id="color" type="color"></label><label>Accent<input id="accent" type="color"></label></div>
      <label>Height<output id="heightOut"></output><input id="height" type="range" min=".65" max="2.4" step=".01"></label>
      <label>Leg length<output id="legsOut"></output><input id="legs" type="range" min=".75" max="1.25" step=".01"></label>
      <label>Body width<output id="widthOut"></output><input id="width" type="range" min=".8" max="1.3" step=".01"></label>
      <div class="column" id="anatomy" hidden>
        <label>Shoulders<output id="shouldersOut"></output><input id="shoulders" type="range" min=".85" max="1.15" step=".01"></label>
        <label>Waist<output id="waistOut"></output><input id="waist" type="range" min=".85" max="1.15" step=".01"></label>
        <label>Hips<output id="hipsOut"></output><input id="hips" type="range" min=".85" max="1.15" step=".01"></label>
      </div>
      <label>Head size<output id="headSizeOut"></output><input id="headSize" type="range" min=".75" max="1.35" step=".01"></label>
      <label><span id="reachLabel">Arm length</span><output id="reachOut"></output><input id="reach" type="range" min=".55" max="1.4" step=".01"></label>
      <label id="backLabel">Back length<output id="backOut"></output><input id="back" type="range" min=".78" max="1.3" step=".01"></label>
      <div class="row"><button id="resetBody">Reset body</button><button id="motion">Choose motion</button></div>
      <small>Drag the character to rotate and tilt. Pinch to zoom.</small>
    </section>
    <section hidden>
      <div id="actions"></div>
      <div class="row"><button data-view="0">Front</button><button data-view="1.57">Side</button><button data-view="3.14">Rear</button></div>
      <div class="row"><button data-rate=".25">¼×</button><button data-rate=".5">½×</button><button data-rate="1">1×</button></div>
      <label>Inspect a joint <output id="reading"></output></label>
      <select id="joint" aria-label="Joint to inspect"></select>
      <small id="details"></small><small>Drag the timeline to pause at a pose. Step advances one simulation tick.</small>
    </section>
    <section hidden>
      <label>Character name<input type="text" maxlength="36" id="name"></label>
      <button id="store" class="primary">Save a copy on this device</button>
      <div class="row"><button id="export">Export JSON</button><button id="import">Import JSON</button></div>
      <input id="file" type="file" accept=".json,application/json" hidden>
      <div id="notice" role="status"></div><div id="saved"></div>
      <small>Saved copies stay in this browser. Export the character to use it in another project.</small>
    </section>
    <section hidden id="create">
      <small id="currentCharacter" aria-live="polite"></small>
      <div class="row"><button id="sketchMode">Draw</button><button id="promptMode">Describe</button><button id="testMode">Examples</button><button id="editMode">Edit</button></div>
      <label id="likeness" title="Blend from the game design toward the drawing’s proportions and ink">
        Concept<input id="literal" type="range" min="0" max="100" step="1" value="0" aria-label="Drawing likeness, concept to literal">Literal<output id="literalValue" for="literal">0%</output>
      </label>
      <div class="column" id="editingTools" hidden>
        <label>Edit current character<input id="editText" type="text" maxlength="240" placeholder="Add a red scarf" enterkeyhint="done"></label>
        <div class="row"><button id="editActive" class="primary">Apply edit</button><button id="undoEdit" disabled>Undo edit</button></div>
        <div class="row"><button data-edit="add a red scarf">Red scarf</button><button data-edit="make the hair longer">Longer hair</button><button data-edit="add glasses">Glasses</button></div>
        <small>Try “give her blue eyes and a smile”, “add a green hat” or “remove the cape”. Edits run on this device.</small>
      </div>
      <div class="column" id="words" hidden>
        <textarea id="brief" maxlength="360" aria-label="Character description" placeholder="Describe a character"></textarea>
        <label><input type="checkbox" id="modify" style="width:18px;height:18px;vertical-align:middle"> Keep my current proportions</label>
        <button id="makeText" class="primary">Build from description</button>
        <button hidden id="resumeDraft">Restore draft</button>
        <button id="idea">Another example</button>
        <small>Describe a character, height, build and colors. Use Edit to change the current character.</small>
      </div>
      <div class="column" id="drawing">
        <div id="galleryRow" hidden><button id="prev" aria-label="Previous example">‹</button><select id="examples" aria-label="Drawing examples"></select><button id="next" aria-label="Next example">›</button></div>
        <div id="drawTools" class="tools">
          <button id="photo">Photo</button><button id="crop" aria-pressed="false">Crop</button>
          <button id="erase" aria-pressed="false">Erase</button><button id="undo">Undo</button><button id="clear">Clear</button>
          <button id="expand">Expand</button>
          <input id="inkColor" class="extra" type="color" aria-label="Ink color" value="#1c293c">
          <button id="saveDrawing" class="extra">Save PNG</button>
          <input hidden id="imageFile" type="file" accept="image/png,image/jpeg,image/webp">
        </div>
        <canvas id="paper" width="320" height="240" aria-label="Draw a whole figure here"></canvas>
        <div id="recognize" class="row">
          <select id="force" aria-label="Leg count"><option value="auto">Auto</option><option value="biped">2 legs</option><option value="quadruped">4 legs</option></select>
          <button id="fitSketch" class="primary">Fit sketch</button>
        </div>
      </div>
      <div id="fit" role="status"></div>
      <div class="row" id="trialTools" hidden><button id="editExample">Edit drawing</button><button id="runTrials">Run tests</button></div>
      <div id="corrections" class="column" hidden>
        <label id="hipSetting">Hip line<output id="hipRead"></output><input id="hip" type="range" min="30" max="86" step="1"></label>
        <div class="row"><select id="look" aria-label="Character style"></select><button id="tune">Adjust body</button></div>
        <button id="restore">Revert character</button>
      </div>
      <div class="column" id="results" hidden></div>
      <small id="drawingHint">Draw one full figure with separate feet on plain paper. People face forward, animals face sideways. Fit sketch runs on this device. Crop to one pose from a sheet.</small>
      <small>Concept keeps game styling. Literal follows the drawing’s proportions and ink. Use Edit for details.</small>
    </section>
    <section hidden id="creatures"></section>
  </aside>`;
  document.body.classList.add('workshop','editing');
  document.body.append(ui);
  const $=selector=>ui.querySelector(selector);
  const all=selector=>[...ui.querySelectorAll(selector)];
  function tab(index){
    all('nav button').forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(index===i));
      button.onclick=()=>tab(i);
    });
    all('section').forEach((el,i)=>el.hidden=index!==i);
    for(const id of ['meshMode','bones'])$('#'+id).disabled=index===4;
    $('aside').scrollTop=0;
  }
  tab(3);
  const drawCreature=creaturePanel({ui,scene,camera});
  const stage=new T.Group();
  scene.add(stage);
  const platform=new T.Mesh(new T.CylinderGeometry(1.42,1.46,.13,72),
    new T.MeshStandardMaterial({color:0x304957,roughness:.82}));
  platform.position.y=-.066;
  stage.add(platform);
  for(const r of [1.12,1.39]){
    const ring=new T.Mesh(new T.RingGeometry(r-.009,r,96),new T.MeshBasicMaterial({color:r>1.2?0x8de6c4:0x577889}));
    ring.rotation.x=-Math.PI/2;
    stage.add(ring);
  }
  const ticks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xadcac9}),60);
  const marker=new T.Object3D();
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30;
    marker.rotation.y=a;
    marker.position.set(1.28*Math.sin(a),.001,1.28*Math.cos(a));
    marker.scale.set(.011,.002,i%5 ? .055:.14);
    marker.updateMatrix();
    ticks.setMatrixAt(i,marker.matrix);
  }
  stage.add(ticks);
  const shade=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x132433}));
  shade.rotation.x=-Math.PI/2;
  shade.position.y=.004;
  stage.add(shade);
  const rim=new T.DirectionalLight(0x95ddff,2);
  rim.position.set(2,3,4);
  stage.add(rim);
  const ghost=new T.Group();
  stage.add(ghost);
  const jointMaterial=color=>new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true});
  const dots=new T.InstancedMesh(new T.SphereGeometry(.023,10,8),jointMaterial(0xffffff),24);
  const links=new T.InstancedMesh(new T.CylinderGeometry(.008,.008,1,6),jointMaterial(0xfbffff),24);
  links.renderOrder=10;dots.renderOrder=11;
  links.frustumCulled=dots.frustumCulled=false;
  ghost.add(links,dots);
  ghost.visible=false;
  const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0);
  const regular=new T.Color(0xffcd67),highlight=new T.Color(0x29f5f5);
  $('#joint').onchange=()=>{
    if(!ghost.visible)$('#bones').click();
  };
  function skeleton(){
    let count=0;
    for(const joint of joints){
      joint.getWorldPosition(a);
      joint.parent.getWorldPosition(b);
      marker.position.copy(a);
      const selected=joint.name===$('#joint').value;
      if(selected)$('#reading').textContent='Y '+a.y.toFixed(3)+' m';
      dots.setColorAt(count,selected?highlight:regular);
      marker.scale.setScalar(body.height/1.55*(selected?1.65:1));
      marker.updateMatrix();
      dots.setMatrixAt(count,marker.matrix);
      marker.position.lerp(b,.5);
      marker.scale.y=a.distanceTo(b)||.001;
      marker.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
      marker.updateMatrix();
      links.setMatrixAt(count++,marker.matrix);
    }
    dots.count=links.count=count;
    dots.instanceColor.needsUpdate=true;
    dots.instanceMatrix.needsUpdate=links.instanceMatrix.needsUpdate=true;
  }
  const tools=sketchTools();
  const defaults={biped:tools.preset('explorer'),quadruped:tools.preset('fox')};
  let comparing=false,portrait=false,otherRig;
  let previousView;
  $('#portrait').onclick=()=>{
    portrait=!portrait;
    if(portrait){
      previousView={angle,tilt,zoom};angle=.06;tilt=.035;zoom=1;
    }else if(previousView)({angle,tilt,zoom}=previousView);
    showMesh();
  };
  $('#meshChoice').onchange=e=>{meshMode=body.meshMode=e.target.value;showMesh();rebuild();};
  $('#compare').onclick=()=>{comparing=!comparing;showMesh();rebuild();};
  let meshMode='adventure';
  const anatomy=['shoulders','waist','hips'];
  const measures=['height','legs','width','headSize','back','reach',...anatomy];
  function showMesh(){
    const available=body.style!=='robot',sculpted=available&&body.meshMode!=='classic';
    $('#meshChoice option[value="sculpted"]').hidden=animal();
    if(!available)comparing=portrait=false;
    $('#modelTools').hidden=$('#meshChoice').hidden=!available;
    $('#meshChoice').value=body.meshMode;
    $('#portrait').textContent=portrait?'Full body':'Face view';
    $('#portrait').setAttribute('aria-pressed',String(portrait));
    $('#compareLabels span').textContent=animal()||body.meshMode==='classic'?'Classic':'Sculpted';
    $('#compare').hidden=!available;
    $('#compare').textContent=comparing?'Back to one character':'Compare side by side';
    $('#compare').setAttribute('aria-pressed',String(comparing));
    $('#compareLabels').hidden=!comparing;
    $('#meshMode').hidden=!available;
    $('#meshMode').textContent=$('#meshChoice').selectedOptions[0].text;
    $('#meshMode').setAttribute('aria-pressed',String(body.meshMode==='adventure'));
    $('#anatomy').hidden=!sculpted&&!comparing;
    for(const el of all('#compareLabels span'))el.style.color=el.textContent.toLowerCase()===body.meshMode?'#85f3d8':'white';
  }
  const alternate=()=>body.meshMode==='adventure'?(animal()?'classic':'sculpted'):'adventure';
  $('#meshMode').onclick=()=>{
    meshMode=body.meshMode=alternate();
    showMesh();rebuild();
  };
  let body,rig,joints,action='Walk',rate=1,frame=0,playing=true,dirty=false;
  let angle=.34,tilt=.12,zoom=1,editing=true,ratio=1;
  const animal=()=>body.skeleton==='quadruped';
  const names=()=>animal()?['Idle','Walk','Trot','Gallop','Sidestep','Stalk','Leap']:['Idle','Walk','Jog','Run','Strafe','Duck','Jump','Sword','Guard','Slash'];
  function tick(n){
    animate(rig,n);
    if(otherRig)animate(otherRig,n);
  }
  function animate(rig,n){
    rig.group.position.x=rig.group.position.z=0;
    const index=names().indexOf(action);
    const sword=index>=7?{name:'sword',ready:index>7,progress:index===9?Math.max(0,n%60)/30:0}:undefined;
    if(sword)sword.progress=Math.min(1,sword.progress);
    rig.step(1/60,{action:sword,forward:[0,.72,1.65,animal()?3.65:2.35,0,animal()?1:0,0,0,0,0][index]/3.65,
      right:index===4 ? .2:0,crouch:index===5,jump:index===6&&n===20});
    rig.group.position.x=rig.group.position.z=0;
  }
  function seek(n){
    rig.reset();otherRig?.reset();
    for(let i=-35;i<=n;i++)tick(i);
    frame=n;
  }
  function actions(){
    $('#actions').replaceChildren(...names().map(name=>{
      const button=document.createElement('button');
      button.textContent=name;
      button.setAttribute('aria-pressed',String(action===name));
      button.onclick=()=>{action=name;actions();seek(0);};
      return button;
    }));
    $('#details').textContent=(animal()?'Four legs':'Two legs')+' · '+joints.length+' joint markers · 60 ticks/s';
  }
  let syncCreate;
  function rebuild(){
    const make=character=>Studio.player({character,walk:3.65*body.height,run:3.65*body.height,jumpHeight:.36*body.height});
    const next=make(body);
    otherRig?.dispose();
    otherRig=comparing?make({...body,meshMode:alternate()}):null;
    if(otherRig)stage.add(otherRig.group);
    shade.visible=!comparing;
    rig?.dispose();
    rig=next;
    joints=Object.values(rig.joints).filter(j=>j.name!=='root'&&j.name!=='pelvis'&&j.name!=='spine');
    const chosen=$('#joint').value;
    $('#joint').replaceChildren(...joints.map(j=>new Option(j.name,j.name)));
    if(joints.some(j=>j.name===chosen))$('#joint').value=chosen;
    stage.add(rig.group);
    shade.scale.set(.22*body.height,(animal() ? .62:.14)*body.height,1);
    actions();
    seek(Math.floor(frame));
    dirty=false;
    syncCreate?.();
  }
  function values(){
    for(const k of measures){
      $('#'+k+'Out').textContent=k==='height'?body[k].toFixed(2)+' m':Math.round(body[k]*100)+'%';
    }
  }
  function load(spec,name){
    body={shoulders:1,waist:1,hips:1,meshMode,...defaults[spec.skeleton],...spec};
    if(animal()&&body.meshMode==='sculpted')body.meshMode='classic';
    meshMode=body.meshMode;
    showMesh();
    $('#backLabel').hidden=!animal();
    $('#reachLabel').textContent=animal()?'Tail length':'Arm length';
    $('#style').replaceChildren(...Object.keys(tools.styles).filter(k=>tools.styles[k][0]===body.skeleton)
      .map(k=>new Option(k[0].toUpperCase()+k.slice(1),k)));
    $('#style').value=body.style;
    $('#look').value=body.style;
    for(const key of ['biped','quadruped'])$('#'+key).setAttribute('aria-pressed',String(key===body.skeleton));
    for(const key of [...measures,'color','accent']){
      const input=$('#'+key);
      input.value=body[key];
      input.oninput=()=>{
        body[key]=input.type==='color'?input.value:input.valueAsNumber;
        values();dirty=true;
      };
    }
    $('#name').value=name||body.style[0].toUpperCase()+body.style.slice(1);
    if(!names().includes(action))action='Walk';
    values();rebuild();
  }
  function chooseLook(style){
    if(!Object.hasOwn(tools.styles,style)||tools.styles[style][0]!==body.skeleton)return;
    const preset=tools.preset(style);
    load({...body,style,color:preset.color,accent:preset.accent},style[0].toUpperCase()+style.slice(1));
  }
  $('#style').onchange=e=>chooseLook(e.target.value);
  const drafts=new Map();
  for(const key of ['biped','quadruped'])$('#'+key).onclick=()=>{
    if(key===body.skeleton)return;
    drafts.set(body.skeleton,{body,name:$('#name').value});
    const draft=drafts.get(key);
    load(draft?.body??defaults[key],draft?.name);
    angle=animal()?1.15:.32;zoom=1;
  };
  $('#resetBody').onclick=()=>load(defaults[body.skeleton]);
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{angle=Number(b.dataset.view);};
  $('#motion').onclick=()=>tab(1);
  $('#bones').onclick=()=>{
    ghost.visible=!ghost.visible;
    if(!ghost.visible)$('#reading').textContent='';
    $('#bones').setAttribute('aria-pressed',String(ghost.visible));
  };
  function play(value){
    playing=value;
    $('#play').textContent=value?'Pause':'Play';
  }
  $('#play').onclick=()=>play(!playing);
  $('#frame').oninput=e=>{play(false);seek(e.target.valueAsNumber);};
  $('#step').onclick=()=>{play(false);seek((Math.floor(frame)+1)%180);};
  for(const button of all('[data-rate]')){
    button.setAttribute('aria-pressed',String(+button.dataset.rate===1));
    button.onclick=()=>{
      rate=Number(button.dataset.rate);
      all('[data-rate]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
      play(true);
    };
  }

  const key='studio.workshop.v1';
  function validate(value){
    if(!value||!Object.hasOwn(defaults,value.skeleton)||typeof value.skeleton!=='string')throw Error('Expected a two-legged or four-legged character.');
    const spec={...defaults[value.skeleton],meshMode:value.meshMode??'classic'};
    if(!['sculpted','classic','adventure'].includes(spec.meshMode))throw Error('Invalid mesh mode.');
    if(value.style!==undefined){
      if(typeof value.style!=='string'||!Object.hasOwn(tools.styles,value.style)||tools.styles[value.style][0]!==value.skeleton)throw Error('Style and skeleton do not match.');
      spec.style=value.style;
    }
    for(const k of measures){
      if(['reach','back','headSize',...anatomy].includes(k)&&value[k]===undefined)continue;
      const input=$('#'+k);
      if(!Number.isFinite(value[k])||value[k]<+input.min||value[k]>+input.max)throw Error('Check '+k+' in your character file.');
      spec[k]=value[k];
    }
    for(const k of ['color','accent']){
      if(typeof value[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(value[k]))throw Error('Invalid color.');
      spec[k]=value[k];
    }
    if(value.drawing!==undefined)spec.drawing=tools.drawing(value.drawing);
    if(value.details!==undefined)spec.details=tools.details(value.details);
    return spec;
  }
  function notice(message){$('#notice').textContent=message;}
  const title=()=>$('#name').value.trim()||body.style[0].toUpperCase()+body.style.slice(1);
  const list=()=>JSON.parse(localStorage.getItem(key)||'[]');
  function library(){
    $('#saved').replaceChildren(...list().map(({name,spec},i)=>{
      const row=document.createElement('div');
      row.className='row';
      const open=document.createElement('button'),remove=document.createElement('button');
      open.textContent=name;
      open.style.overflowWrap='anywhere';
      open.onclick=()=>{load(validate(spec),name);tab(0);};
      remove.textContent='Delete';
      remove.onclick=()=>{
        if(!confirm('Delete '+name+' from this browser?'))return;
        const items=list();items.splice(i,1);
        localStorage.setItem(key,JSON.stringify(items));library();
      };
      row.append(open,remove);
      return row;
    }));
  }
  $('#save').onclick=()=>{if(!$('#creatures').hidden)return;tab(2);$('#name').focus();$('#name').select();};
  $('#store').onclick=()=>{
    try{
      const items=list();
      items.unshift({name:title(),spec:body});
      localStorage.setItem(key,JSON.stringify(items));
      library();notice('Saved '+title()+' in this browser.');
    }catch{notice('Browser storage unavailable. Export JSON to keep a copy.');}
  };
  $('#export').onclick=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:'application/json'}));
    link.download=(title().replace(/[^a-z0-9_-]/gi,'-')||'character')+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    try{
      if(file.size>16384)throw Error('Choose a character JSON under 16 KB.');
      load(validate(JSON.parse(await file.text())),file.name.replace(/\.json$/i,'').slice(0,36));
      notice('Loaded '+title()+'. Save a copy to keep it.');
    }catch(error){notice(error instanceof SyntaxError?'Invalid JSON.':error.message);}
    e.target.value='';
  };
  try{library();}catch{notice('Use JSON export if browser storage is disabled.');}
  const pane=$('main'),pointers=new Map();
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  function magnify(factor){zoom=clamp(zoom*factor,.55,2.3);}
  $('#home').onclick=()=>{angle=.72;tilt=.19;zoom=1;};
  $('#plus').onclick=()=>magnify(1.18);
  $('#minus').onclick=()=>magnify(1/1.18);
  pane.onpointerdown=e=>{
    if(e.target!==pane)return;
    pane.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  function distance(){
    const [a,b]=pointers.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  }
  pane.onpointermove=e=>{
    const last=pointers.get(e.pointerId);
    if(!last)return;
    const d=pointers.size===2?distance():0;
    pointers.set(e.pointerId,e);
    if(d){magnify(distance()/d);return;}
    angle-=(e.clientX-last.clientX)*.012;
    tilt=clamp(tilt+(e.clientY-last.clientY)*.009,-.04,1.15);
  };
  pane.onlostpointercapture=e=>pointers.delete(e.pointerId);
  pane.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));};
  const restoreAspect=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};
  function layout(){
    const canvas=document.querySelector('body>canvas');
    if(!canvas||!editing)return;
    const rect=pane.getBoundingClientRect();
    ratio=rect.width/Math.max(1,rect.height);
    Object.assign(canvas.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
  }
  new ResizeObserver(layout).observe(pane);
  function view(){
    if(camera.isPerspectiveCamera&&ratio>0&&Math.abs(camera.aspect-ratio)>.0001){
      camera.aspect=ratio;camera.updateProjectionMatrix();
    }
    const h=body.height;
    const fit=Math.max(pane.clientHeight<240?1.4:1,ratio*9/16,(animal()?1.55:.82)/ratio);
    const span=(animal()?1.38:1.62)+h*.68+(names().indexOf(action)===6 ? .44:0);
    let d=portrait?h*(comparing?Math.max(.74,1.02/ratio):.48)*Math.max(1,ratio*9/16)/zoom:span*fit*(comparing?Math.max(1.23,(body.details?.wings?2.1:1.47)/ratio):1)*(body.details?.antlers?1.22:body.details?.hat?1.09:1)/zoom;
    if(animal()){
      const extent=1+.32*(body.back-1)+.16*(body.reach-1);
      const portraitFit=body.details?.antlers?1.55:1;
      if(portrait)d=h*portraitFit*(comparing?Math.max(1.1,1.68/ratio):.89)*Math.max(1,ratio*9/16)/zoom;
      else d=h*extent*Math.max(2.1,ratio*1.16,(comparing?4.8:2.65)/ratio)/zoom;
    }
    if(animal()&&portrait){
      for(const player of [rig,otherRig])if(player){
        player.group.position.set(0,player.group.position.y,0);
        player.joints.head.getWorldPosition(b);
        player.group.position.x=-b.x;player.group.position.z=-b.z;
      }
    }else if(!otherRig)rig.group.position.x=rig.group.position.z=0;
    const y=portrait?rig.joints.head.getWorldPosition(a).y-.02*h:h*(names().indexOf(action)===6 ? .67:body.details?.antlers ? .59:.48);
    if(!portrait&&names().indexOf(action)>=7)d*=Math.max(1.42,1.9/ratio);
    if(!portrait){
      const reserve=Math.min(.56,(comparing?164:124)/Math.max(1,pane.clientHeight));
      d=Math.max(d,h*(animal()?1.27:1.13)/((1-reserve)*2*Math.tan(camera.fov*Math.PI/360))/zoom);
    }
    camera.position.set(d*Math.cos(tilt)*Math.sin(angle),y+d*Math.sin(tilt),-d*Math.cos(tilt)*Math.cos(angle));
    camera.lookAt(0,y,0);
    if(otherRig){
      const spacing=animal()?(portrait? .4:1.08+.29*(body.back-1)):portrait? .218:body.details?.wings? .51:.35;
      const offset=h*spacing*(body.meshMode==='adventure'?-1:1);
      for(const player of [rig,otherRig]){
        if(!animal()||!portrait)player.group.position.x=player.group.position.z=0;
        const side=player===rig?1:-1;
        player.group.position.x+=Math.cos(angle)*offset*side;
        player.group.position.z+=Math.sin(angle)*offset*side;
      }
    }
  }
  const back=document.createElement('button');
  back.id='backToEdit';back.textContent='‹ Workshop';document.body.append(back);
  $('#trail').onclick=()=>{
    editing=stage.visible=false;restoreAspect();
    document.body.classList.remove('editing');
    const canvas=document.querySelector('body>canvas');
    for(const key of ['left','top','width','height'])canvas.style[key]='';
    tryRig($('#creatures').hidden?{...body}:drawCreature.take());
  };
  function enter(){
    closeTrail();
    document.body.classList.add('editing');
    editing=stage.visible=true;
    scene.background.set(0x1c2e3b);
    scene.fog=null;
    layout();view();
  }
  back.onclick=enter;
  load(defaults.biped);
  syncCreate=sketchPanel({$,tab,setLiteral:literal=>{
    if(!body.drawing)return;
    body.drawing={...body.drawing,literal};
    dirty=true;
  },tools,chooseLook,getBody:()=>body,apply:(spec,name)=>{
    load(spec,name);
    angle=portrait? .06:animal()?1.15:.32;
    tilt=portrait? .035:.13;
    zoom=1;
  }});
  enter();
  return ()=>{
    if(!editing)return false;
    if(dirty)rebuild();
    if(playing){
      const old=Math.floor(frame);
      frame+=rate;
      if(frame>=180)seek(0);
      else if(Math.floor(frame)!==old)tick(Math.floor(frame));
    }
    if($('#frame').valueAsNumber!==Math.floor(frame))$('#frame').value=Math.floor(frame);
    const time=(frame/60).toFixed(2)+'s';
    if($('#time').textContent!==time)$('#time').textContent=time;
    view();
    const custom=!$('#creatures').hidden;
    stage.visible=!custom;
    drawCreature(frame,angle,tilt,zoom,ratio);
    if(!custom&&ghost.visible)skeleton();
    return true;
  };
}

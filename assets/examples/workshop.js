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
    body.editing>canvas {position:fixed;object-fit:cover}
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
  </style>
  <header><h1>Character Workshop</h1><button id="save">Save</button><button id="trail" class="primary">Try on trail</button></header>
  <main>
    <div id="tools"><button id="bones" aria-pressed="false">Skeleton</button>
      <button id="minus" aria-label="Zoom out">−</button><button id="home">Center</button><button id="plus" aria-label="Zoom in">+</button></div>
    <footer><button id="play">Pause</button><input type="range" id="frame" min="0" max="179" value="0" aria-label="Animation frame">
      <span id="time"></span><button id="step" aria-label="Next frame">Step</button></footer>
  </main>
  <aside>
    <nav><button>Body</button><button>Motion</button><button>Library</button></nav>
    <section>
      <div class="row"><button id="biped">Explorer</button><button id="quadruped">Fox</button></div>
      <div class="row"><label>Base color<input id="color" type="color"></label><label>Accent<input id="accent" type="color"></label></div>
      <label>Height<output id="heightOut"></output><input id="height" type="range" min=".65" max="2.4" step=".01"></label>
      <label>Leg length<output id="legsOut"></output><input id="legs" type="range" min=".75" max="1.25" step=".01"></label>
      <label>Body width<output id="widthOut"></output><input id="width" type="range" min=".8" max="1.3" step=".01"></label>
      <div class="row"><button id="resetBody">Reset body</button><button id="motion">Choose motion</button></div>
      <small>Drag the character to rotate and tilt. Pinch to zoom.</small>
    </section>
    <section hidden>
      <div id="actions"></div>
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
    $('aside').scrollTop=0;
  }
  tab(0);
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
  const defaults={
    biped:{skeleton:'biped',height:1.8,legs:1,width:1,color:'#16786f',accent:'#ffcf72'},
    quadruped:{skeleton:'quadruped',height:1.1,legs:1,width:1,color:'#c25732',accent:'#ffcf72'}
  };
  let body,rig,joints,action='Walk',rate=1,frame=0,playing=true,dirty=false;
  let angle=.72,tilt=.19,zoom=1,editing=true,ratio=1;
  const animal=()=>body.skeleton==='quadruped';
  const names=()=>animal()?['Idle','Walk','Trot','Gallop','Sidestep','Stalk','Leap']:['Idle','Walk','Jog','Run','Strafe','Duck','Jump'];
  function tick(n){
    const index=names().indexOf(action);
    rig.step(1/60,{forward:[0,.72,1.65,animal()?3.65:2.35,0,animal()?1:0,0][index]/3.65,
      right:index===4 ? .2:0,crouch:index===5,jump:index===6&&n===20});
    rig.group.position.x=rig.group.position.z=0;
  }
  function seek(n){
    rig.reset();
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
  function rebuild(){
    const next=Studio.player({character:body,walk:3.65*body.height,run:3.65*body.height,jumpHeight:.36*body.height});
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
  }
  function values(){
    for(const k of ['height','legs','width']){
      $('#'+k+'Out').textContent=k==='height'?body[k].toFixed(2)+' m':Math.round(body[k]*100)+'%';
    }
  }
  function load(spec,name){
    body={...spec};
    for(const key of ['biped','quadruped'])$('#'+key).setAttribute('aria-pressed',String(key===body.skeleton));
    for(const key of ['height','width','legs','color','accent']){
      const input=$('#'+key);
      input.value=body[key];
      input.oninput=()=>{
        body[key]=input.type==='color'?input.value:input.valueAsNumber;
        values();dirty=true;
      };
    }
    $('#name').value=name||(animal()?'Fox':'Explorer');
    if(!names().includes(action))action='Walk';
    values();rebuild();
  }
  const drafts=new Map();
  for(const key of ['biped','quadruped'])$('#'+key).onclick=()=>{
    if(key===body.skeleton)return;
    drafts.set(body.skeleton,{body,name:$('#name').value});
    const draft=drafts.get(key);
    load(draft?.body??defaults[key],draft?.name);
  };
  $('#resetBody').onclick=()=>load(defaults[body.skeleton]);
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
    if(!value||!Object.hasOwn(defaults,value.skeleton)||typeof value.skeleton!=='string')throw Error('Expected an Explorer or Fox character.');
    const spec={skeleton:value.skeleton};
    for(const k of ['height','legs','width']){
      const input=$('#'+k);
      if(!Number.isFinite(value[k])||value[k]<+input.min||value[k]>+input.max)throw Error('Check '+k+' in your character file.');
      spec[k]=value[k];
    }
    for(const k of ['color','accent']){
      if(typeof value[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(value[k]))throw Error('Invalid color.');
      spec[k]=value[k];
    }
    return spec;
  }
  function notice(message){$('#notice').textContent=message;}
  const title=()=>$('#name').value.trim()||(animal()?'Fox':'Explorer');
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
  $('#save').onclick=()=>{tab(2);$('#name').focus();$('#name').select();};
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
  function layout(){
    const canvas=document.querySelector('body>canvas');
    if(!canvas||!editing)return;
    const rect=pane.getBoundingClientRect();
    ratio=rect.width/Math.max(1,rect.height);
    Object.assign(canvas.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'});
  }
  new ResizeObserver(layout).observe(pane);
  function view(){
    const h=body.height;
    const fit=Math.max(pane.clientHeight<240?1.4:1,ratio*9/16,(animal()?1.55:.82)/ratio);
    const span=(animal()?1.38:1.62)+h*.68+(names().indexOf(action)===6 ? .44:0);
    const d=span*fit/zoom;
    const y=h*(names().indexOf(action)===6 ? .67:.48);
    camera.position.set(d*Math.cos(tilt)*Math.sin(angle),y+d*Math.sin(tilt),-d*Math.cos(tilt)*Math.cos(angle));
    camera.lookAt(0,y,0);
  }
  const back=document.createElement('button');
  back.id='backToEdit';back.textContent='‹ Workshop';document.body.append(back);
  $('#trail').onclick=()=>{
    editing=stage.visible=false;
    document.body.classList.remove('editing');
    const canvas=document.querySelector('body>canvas');
    for(const key of ['left','top','width','height'])canvas.style[key]='';
    tryRig({...body});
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
    if(ghost.visible)skeleton();
    view();
    return true;
  };
}

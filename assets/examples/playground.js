// Studio component study. Pointer actions are recorded as world coordinates.
const commands=[];
let serial=0;
function send(action){commands.push('play:'+ ++serial+':'+action);}
Studio.start(({scene,camera,random})=>{
  const T=Studio.THREE;
  const canvas=document.querySelector('canvas');
  document.title='Physics Playground';
  const style=document.createElement('style');
  style.textContent=`
    body{background:#49b4bd;user-select:none;font:600 15px system-ui;color:#fff}
    canvas{width:100vw;height:100dvh;touch-action:none;cursor:crosshair}
    #lab{position:fixed;inset:0;pointer-events:none;display:flex;flex-direction:column;
      justify-content:space-between;padding:clamp(10px,2.3vw,32px);align-items:center}
    #lab header{display:flex;align-items:center;justify-content:space-between;width:100%}
    #lab section,#lab nav,#lab aside{background:#12363e;box-shadow:0 4px 0 #0c414839,0 8px 24px #0a404428;
      padding:6px;border-radius:19px;display:flex;gap:4px;align-items:center}
    #lab section{padding:11px 18px;display:block}
    #lab strong{font-size:clamp(16px,2vw,23px);letter-spacing:-.04em;line-height:1.2}
    #lab output{display:block;color:#9ee1d8;font:600 12px system-ui;margin-top:3px}
    #lab button{pointer-events:auto;cursor:pointer;color:white;background:none;border:0;border-radius:14px;
      padding:0 16px;min-height:45px;display:flex;align-items:center;gap:9px;font:inherit;touch-action:manipulation}
    #lab button:hover{background:#25505b}
    #lab button[aria-pressed=true]{background:#ffce57;color:#15353a}
    #lab i{width:24px;height:24px;border-radius:50%;box-shadow:inset -3px -5px 1px #0002;
      background:radial-gradient(circle at 32% 25%,#fff 0 6%,var(--ball) 12% 60%,#0003)}
    #lab svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
    #lab footer{display:grid;justify-items:center;gap:10px}
    #lab p{margin:0;background:#12363eed;padding:6px 14px;border-radius:20px;font-size:13px}
    @media(max-width:640px),(max-height:500px){
      #lab button{padding:0 7px;font-size:12px;gap:5px;min-height:40px}
      #lab aside span{display:none}#lab section{padding:8px 12px}#lab i{width:18px;height:18px}
      #lab nav,#lab aside{padding:4px}#lab p{font-size:12px}
    }
    @media(max-height:460px){#lab p{display:none}#lab section{padding:6px 10px}#lab{padding:6px}}
  `;
  document.head.append(style);
  const hud=document.createElement('div');
  hud.id='lab';
  hud.innerHTML=`<header><section><strong>Physics Playground</strong><output></output></section>
    <aside><button aria-label="Pause" id="pause"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg><span>Pause</span></button>
    <button aria-label="Reset" id="reset"><svg viewBox="0 0 24 24"><path d="M4 4v6h6 M4 10a8.4 8.4 0 1 1 1 7"/></svg><span>Reset</span></button></aside></header>
    <footer><p>Tap a target or the ground to throw</p><nav aria-label="Projectile">
    <button><i style="--ball:#ff6852"></i>Rubber</button>
    <button><i style="--ball:#92a8bf"></i>Iron</button>
    <button><i style="--ball:#b593fe"></i>Crater</button>
    <button><svg viewBox="0 0 24 24"><path d="M3 15v6h18v-6M12 16V3M5 10l7-7 7 7"/></svg>Lift</button></nav></footer>`;
  document.body.append(hud);
  const tools=[...hud.querySelectorAll('nav button')],output=hud.querySelector('output');
  const pause=hud.querySelector('#pause'),hint=hud.querySelector('p');
  tools.forEach((b,i)=>b.onclick=()=>send('tool '+i));
  hud.querySelector('#reset').onclick=()=>send('reset');
  pause.onclick=()=>send('pause');
  const sun=new T.DirectionalLight(0xffecc8,2.5);
  sun.position.set(-8,15,6);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:50});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(innerWidth<700?512:1024,innerWidth<700?512:1024);
  sun.shadow.normalBias=.025;
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xc5d6e9,1.9));
  scene.background=new T.Color(0x51b7be);
  camera.position.set(5,17,26);
  camera.lookAt(0,1,0);
  function fit(){
    const aspect=innerWidth/innerHeight;
    const h=Math.max(18/aspect,16,14+1200/innerHeight);
    camera.top=h/2;camera.bottom=-h/2;
    camera.right=h*aspect/2;camera.left=-camera.right;
    camera.updateProjectionMatrix();
  }
  fit();addEventListener('resize',fit);
  const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,20,12);
  const pine=new T.ConeGeometry(1,1,8),rock=new T.IcosahedronGeometry(1);
  const disc=new T.CylinderGeometry(1,1,1,32);
  const palette=new Map();
  function mesh(parent,geo,color,x,y,z,w,h,d){
    if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,flatShading:true}));
    const m=new T.Mesh(geo,palette.get(color));
    m.position.set(x,y,z);m.scale.set(w,h,d);
    m.castShadow=m.receiveShadow=true;parent.add(m);
    return m;
  }
  const land=(...p)=>mesh(scene,box,...p);
  // Shallow sea and the exposed layers of a cutaway island.
  land(0x42aab6,0,-1.85,0,140,.2,140).castShadow=false;
  land(0x64d6cb,0,-1.75,0,15.5,.06,15.5).castShadow=false;
  for(const [color,y,h] of [[0x994f3d,-1.4,.85],[0xc4784b,-.85,.55],[0xe9aa61,-.43,.46],[0xffd892,-.12,.23]]){
    for(const s of [-6.98,6.98]){
      land(color,s,y,0,.04,h,14);
      land(color,0,y,s,14,h,.04);
    }
  }
  const field=Studio.relief({size:14,cells:96,limit:1.1,color:0xffcf85});
  field.mesh.receiveShadow=true;scene.add(field.mesh);
  const tintAttribute=new T.Float32BufferAttribute(new Float32Array(97*97*3),3);
  field.mesh.geometry.setAttribute('color',tintAttribute);
  field.mesh.material.vertexColors=true;
  function tint(){
    const pos=field.mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const d=Math.max(0,-pos.getY(i));
      tintAttribute.setXYZ(i,1-.6*d,1-.84*d,1-.86*d);
    }
    tintAttribute.needsUpdate=true;
  }
  const ground=(x,z)=>field.sample(x,z)?.height??-2;
  for(let i=0;i<160;i++){
    const x=random()*44-22,z=random()*42-21;
    if(Math.max(Math.abs(x),Math.abs(z))<7.7)continue;
    land(i%3?0x7bdad7:0x3495a6,x,-1.735,z,.16+random()*.65,.01,.055).castShadow=false;
  }
  for(const [x,z,s] of [[-5.9,-4.5,1.2],[-4.6,-5.4,.9],[-6,-2,.73],[5.6,-4.8,1.4],[4.1,-5.3,.85],[6,-2.8,.69],[-6,4,.8],[5.9,4.4,.66]]){
    land(0x814538,x,.45*s,z,.28*s,s,.28*s);
    for(let i=0;i<3;i++){
      const r=(.98-i*.18)*s;
      mesh(scene,pine,[0x156756,0x218363,0x5ca556][i],x,(1.2+i*.59)*s,z,r,1.55*s,r);
    }
  }
  for(let i=0;i<44;i++){
    const x=(4.8+random()*1.9)*(i%2?1:-1),z=random()*12-6,r=.07+random()*.28;
    mesh(scene,rock,i%3?0xbd9471:0xf4e5c1,x,.16*r,z,r,r*.9,r*.9);
  }
  const ray=new T.Raycaster(),views=new Map(),pool=[];
  const colors=[0xff5138,0x627993,0x9050ed];
  mesh(scene,disc,0x254454,0,.08,5.6,.83,.16,.83);
  mesh(scene,disc,0xffb229,0,.2,5.6,.68,.12,.68);
  const loaded=mesh(scene,ball,colors[0],0,.68,5.6,.43,.43,.43);
  let held,world,shots,broken,fallen,craters,tool=0,paused=false,last=0;
  function select(i){
    tool=i;
    if(i!==3&&held){
      held.fixed=false;
      held=null;
    }
    loaded.visible=i!==3;
    tools.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    if(i!==3&&!palette.has(colors[i]))palette.set(colors[i],new T.MeshStandardMaterial({color:colors[i]}));
    if(i!==3)loaded.material=palette.get(colors[i]);
    hint.textContent=['Tap the bridge or sand to bounce a ball','Hit the red targets to drop the bridge','Tap the sand to dig a crater','Tap a loose crate, then tap where to throw'][i];
  }
  function block(id,x,y,z,w,h,d,color,supports=[],material='wood'){
    world.add({id,x,y,z,size:[w,h,d],fixed:!id.startsWith('loose'),material,supports,
      strength:id.startsWith('span')?48:undefined});
    const group=new T.Group();
    scene.add(group);
    mesh(group,box,color,0,0,0,w,h,d);
    views.set(id,group);
    group.position.set(x,y,z);
    return group;
  }
  function setPaused(value){
    paused=value;
    const label=value?'Resume':'Pause';
    pause.setAttribute('aria-label',label);
    pause.querySelector('span').textContent=label;
    pause.querySelector('path').setAttribute('d',value?'M6 4l13 8-13 8z':'M8 5v14M16 5v14');
  }
  function reset(){
    for(const m of views.values())m.removeFromParent();
    views.clear();
    for(const m of pool)m.visible=false;
    held=null;
    field.reset();
    tint();world=Studio.physics({ground});
    shots=broken=fallen=craters=0;
    setPaused(false);select(0);
    for(let i=0;i<3;i++){
      const x=(i-1)*3.8;
      for(let j=0;j<3;j++){
        const g=block('pier'+i+j,x,.51+j*1.02,-1.55,1.36,1.02,1.55,
          [0xb24c32,0xd5633b,0xbf5033][j],j?['pier'+i+(j-1)]:[],'brick');
        mesh(g,box,0xffb777,0,.44,0,1.42,.13,1.61);
        if(j===1)for(let k=0;k<4;k++){
          const r=[.64,.55,.37,.18][k];
          mesh(g,disc,[0x7b3025,0xfff3d4,0xef3727,0xfff3d4][k],0,0,.81+.045*k,r,.055,r).rotation.x=Math.PI/2;
        }
      }
      const deck=block('span'+i,x,3.32,-1.55,3.79,.52,2.2,0x81452b,['pier'+i+'2']);
      for(let j=-3;j<=3;j++)mesh(deck,box,j%2?0xf7a83a:0xffc154,j*.54,.27,0,.51,.16,2.3);
      for(let j=-1;j<=1;j++)mesh(deck,box,0x50372e,j*1.2,0,1.11,.18,.5,.06);
      makeCrate('crate'+i,x,4.23,-1.55,['span'+i]);
    }
    makeCrate('looseL',-4,.57,2.1,[]);
    makeCrate('looseR',4,.57,2.1,[]);
    function makeCrate(id,x,y,z,supports){
      const crate=block(id,x,y,z,1.14,1.14,1.14,0xb6682b,supports);
      for(const side of [-1,1]){
        mesh(crate,box,0xffcb70,0,side*.49,0,1.16,.14,1.19);
        mesh(crate,box,0xe9a048,side*.49,0,0,.14,.97,1.19);
        mesh(crate,box,0xffcb70,0,0,.61,1.26,.12,.06).rotation.z=side*.78;
      }
    }
  }
  reset();
  function aim(e){
    if(paused||e.button!==0)return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    const targets=[field.mesh,...[...views].filter(([id])=>!id.startsWith('shot')).map(([,g])=>g)];
    const hit=ray.intersectObjects(targets,true)[0];
    if(!hit)return;
    if(tool===3&&!held){
      const pair=[...views].find(([,g])=>g===hit.object.parent);
      if(pair)send('lift '+pair[0]);
      return;
    }
    send('throw '+hit.point.toArray().map(v=>v.toFixed(3)).join(' '));
  }
  canvas.addEventListener('pointerdown',aim);
  function launch(x,y,z){
    if(paused)return;
    const t=.46+Math.hypot(x,z-5.6)*.026;
    if(tool===3){
      if(!held)return;
      held.fixed=false;
      held.velocity=[x/t,(y-held.y)/t+9*t,(z-5.6)/t];
      held=null;shots++;
      select(3);
      return;
    }
    const id='shot'+ ++shots;
    const active=[...world.bodies.keys()].filter(k=>k.startsWith('shot'));
    if(active.length>=12)world.remove(active[0]);
    const b=world.add({id,x:0,y:.72,z:5.6,radius:.32,material:tool?'iron':'rubber',
      velocity:[x/t,(y-.72)/t+9*t,(z-5.6)/t]});
    b.tool=tool;b.birth=world.tick;
    views.set(id,mesh(scene,ball,colors[tool],0,.72,5.6,.32,.32,.32));
  }
  function fragments(p,color){
    for(let i=0;i<10;i++){
      let m=pool.find(m=>!m.visible);
      if(!m&&pool.length<60){
        m=mesh(scene,rock,color,0,0,0,.12,.12,.12);pool.push(m);
      }
      if(!m)return;
      m.visible=true;m.material=palette.get(color);m.position.copy(p);
      m.userData={vx:random()*7-3.5,vy:random()*5+2,vz:random()*7-3.5,life:42};
    }
  }
  function update(){
    const events=world.step();
    for(const ev of events){
      if(ev.type==='fall')fallen++;
      if(ev.type==='break'){
        if(held?.id===ev.id)held=null;
        broken++;
        if(views.has(ev.id))fragments(views.get(ev.id).position,0xb6682b);
        hint.textContent='Support lost · watch what falls';
      }
      if(ev.type==='hit'&&ev.other===null){
        const b=world.bodies.get(ev.id);
        if(b?.tool===2&&Math.max(Math.abs(ev.x),Math.abs(ev.z))<6.8){
          const changed=field.stamp(ev.x,ev.z,{radius:1.25,amount:1});
          if(changed){
            craters++;
            field.sync();tint();
            // Losing soil under the centre of a footing releases its entire stack.
            for(const base of world.bodies.values()){
              if(base.fixed&&base.id.startsWith('pier')&&base.id.endsWith('0')&&ground(base.x,base.z)<-.2){
                world.damage(base.id,base.hp);

              }
            }
            fragments(ev,0xc4784b);
            hint.textContent='Crater formed · try bouncing a ball into it';
          }
          world.remove(ev.id);
        }
      }
    }
    for(const [id,m] of views){
      const b=world.bodies.get(id);
      if(!b||b.y< -1.5||world.tick-b.birth>420){
        world.remove(id);m.removeFromParent();views.delete(id);
      }else m.position.copy(b);
    }
    for(const m of pool)if(m.visible){
      const p=m.userData;
      p.vy-=.3;
      m.position.x+=p.vx/60;m.position.y+=p.vy/60;m.position.z+=p.vz/60;
      if(--p.life<=0||m.position.y<ground(m.position.x,m.position.z))m.visible=false;
    }
  }
  hud.addEventListener('keydown',e=>{if(e.code==='Space')e.stopPropagation();});
  hud.addEventListener('pointerup',()=>document.activeElement?.blur());
  let previous=new Set();
  return (dt,keys)=>{
    // Apply queued pointer commands before simultaneous keyboard actions.
    for(const key of [...keys].sort().reverse()){
      if(key.startsWith('play:')){
        const [,id,command]=key.split(':');
        if(+id<=last)continue;
        last=+id;
        if(commands[0]===key)commands.shift();
        const [action,...args]=command.split(' ');
        if(action==='lift'&&!paused&&!held){
          const b=world.bodies.get(args[0]);
          if(b&&!b.fixed&&b.id.startsWith('loose')){
            held=b;b.fixed=true;b.x=0;b.y=1.4;b.z=5.6;
            b.velocity.fill(0);
            hint.textContent='Tap anywhere on the island to throw';
          }else hint.textContent='Choose a loose crate on the sand';
        }
        if(action==='throw')launch(...args.map(Number));
        if(action==='reset')reset();
        if(action==='pause')setPaused(!paused);
        if(action==='tool')select(+args[0]);
      }else if(!previous.has(key)){
        if(key==='KeyR')reset();
        if(key==='KeyP')setPaused(!paused);
        if(/^Digit[1234]$/.test(key))select(+key.at(-1)-1);
        if(key==='Space')launch(0,1.53,-.6);
      }
    }
    previous=keys;
    if(!paused)update();
    const status=(paused?'Paused  ·  ':'')+shots+' thrown  ·  '+fallen+' fallen  ·  '+craters+(craters===1?' crater':' craters');
    if(output.textContent!==status)output.textContent=status;
    Object.assign(output.dataset,{tick:world.tick,broken,bodies:world.bodies.size});
  };
},{orthographic:true,shadows:true,controls:{touch:false,actions:()=>commands.slice(0,1)}});

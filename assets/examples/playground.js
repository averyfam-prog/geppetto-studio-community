// Studio component study. Pointer actions are recorded as world coordinates.
// Impact radii in world units. Use 1 for close, 2 for medium or 4 for wide.
const looseHits=3;
const presets={flame:{radius:2},water:{radius:2.75}};
const commands=[];
let village=true,walking=true,axesInput='',paintInput='';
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
    #lab #mode{background:#26545e}
    #lab #site{background:#ffce57;color:#12363e}
    @media(max-width:390px){#lab header section{max-width:34vw}#lab header strong{font-size:13px}
      #lab header output{font-size:9px}#lab aside #site{font-size:12px}}
    #lab .hands{display:none}
    #lab.walking .hands{display:flex;position:fixed;bottom:5%;left:5%;right:5%;justify-content:space-between;align-items:center}
    #lab.walking nav{display:none}
    #lab #stick{width:clamp(84px,16vh,116px);aspect-ratio:1;pointer-events:auto;touch-action:none;
      border:2px solid #ffffffaa;border-radius:50%;background:#12363e8c;display:grid;place-items:center}
    #lab #stick div{width:43%;aspect-ratio:1;border-radius:50%;background:#fff7de;box-shadow:0 3px 6px #0003}
    #lab #act{background:#ffce57;color:#12363e;font-weight:800;min-width:94px;justify-content:center;
      min-height:60px;border-radius:30px;box-shadow:0 4px #c98d24}
    #lab #sight{position:fixed;transform:translate(-50%,-50%);width:28px;height:28px;
      border:2px solid white;box-shadow:0 0 0 1px #163740aa,inset 0 0 0 1px #163740aa;border-radius:50%}
    #lab #sight:after{content:'';position:absolute;inset:43%;background:white;border-radius:50%;box-shadow:0 0 2px #163740}
    #lab .kit{display:grid;justify-items:end;gap:10px}
    #lab #equip{border-radius:22px;background:#12363e;color:white;padding:0 15px;box-shadow:0 3px #14313866}
    #lab #equip:disabled{opacity:.6}
    #lab:not(.armed) #equip,#lab .rack{display:none}
    #lab.walking .rack{display:flex;background:#12363e;box-shadow:0 4px #14313855;border-radius:18px;padding:4px;gap:2px}
    #lab .rack button:disabled{opacity:.5}
    #lab .rack button:before{content:'';width:10px;height:10px;background:var(--dot);border-radius:50%;box-shadow:0 0 0 2px #fff6}
    @media(max-width:740px),(max-height:500px){#lab .rack button{font-size:12px;gap:5px;padding:0 7px}}
    @media(max-width:960px){#lab .rack button{font-size:12px;gap:4px;padding:0 6px}}
    @media(max-width:465px){#lab .rack button{padding:0 6px;border-bottom:3px solid var(--dot)}#lab .rack button:before{display:none}}
    @media(max-width:380px){#lab .rack button{padding:0 4px;font-size:11px}}
    @media(max-width:330px){#lab .rack button{padding:0 3px;font-size:10px}}
    @media(max-height:500px) and (min-width:540px){#lab.walking footer{margin-bottom:0!important}#lab.walking p{display:none}}
    #lab.armed #act{background:#fd276b;box-shadow:0 4px #a41a50;color:white}
    #lab.armed #act:before{content:'⊕';font-size:22px}
    #lab #act[aria-label=Swing]{box-shadow:0 4px #673417}
    #lab #act[aria-label=Swing]:before{content:'↷'}

    #lab #act:disabled{background:#ffdc85}
    #lab #act:active{transform:translateY(3px)}
    @media(max-width:740px){#lab.walking footer{margin-bottom:calc(6vh + 110px)}
      #lab #mode{font-size:12px}#lab aside{gap:0}#lab aside button{min-width:32px;padding:0 6px}
      #lab strong{font-size:14px}#lab output{font-size:10px}#lab section{padding:8px}}
    @media(max-width:365px){#lab strong{font-size:12px}#lab output{font-size:9px}#lab{padding:4px}}
  `;
  document.head.append(style);
  const hud=document.createElement('div');
  hud.id='lab';
  hud.innerHTML=`<header><section><strong>Village</strong><output></output></section>
    <div class="hands"><div id="stick" aria-label="Walk"><div></div></div><div class="kit"><button id="equip">Hands</button><button id="act">Pick up</button></div></div>
    <aside><button id="site" title="Switch layout and reset">Bridge</button><button id="mode">Sandbox</button><button aria-label="Pause" id="pause"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg><span>Pause</span></button>
    <button aria-label="Reset" id="reset"><svg viewBox="0 0 24 24"><path d="M4 4v6h6 M4 10a8.4 8.4 0 1 1 1 7"/></svg><span>Reset</span></button></aside></header>
    <footer><p>Tap a target or the ground to throw</p><div class="rack" role="group" aria-label="Equipment">
      <button style="--dot:#ff2875">Paintball</button><button style="--dot:#20cfff">Water</button>
      <button style="--dot:#ff6611">Demolition</button><button style="--dot:#c47aff">Gravity</button>
      <button style="--dot:#ffb926">Hammer</button>
      <button style="--dot:#ff4735">Flame</button></div><nav aria-label="Projectile">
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
  const site=hud.querySelector('#site');
  site.onclick=()=>send('site');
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
    const h=walking?(village?Math.max(13.75,12.6/aspect):Math.max(10,10/aspect)):Math.max(18/aspect,16,14+1200/innerHeight);
    camera.top=h/2;camera.bottom=-h/2;
    camera.right=h*aspect/2;camera.left=-camera.right;
    camera.updateProjectionMatrix();
  }
  fit();addEventListener('resize',fit);
  const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,20,12);
  const pine=new T.ConeGeometry(1,1,8),rock=new T.IcosahedronGeometry(1);
  const disc=new T.CylinderGeometry(1,1,1,32);
  // Adjacent boards share one crack across the full panel, not a copy
  // on every plank. Only their texture coordinates change.
  const boards=new Map();
  function board(i,count){
    const key=count+':'+i;
    if(!boards.has(key)){
      const geo=box.clone(),uv=geo.attributes.uv;
      for(let k=0;k<uv.count;k++)uv.setX(k,(i+uv.getX(k))/count);
      boards.set(key,geo);
    }
    return boards.get(key);
  }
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
  const sea=land(0x42aab6,0,-1.85,0,140,.2,140);
  sea.castShadow=false;
  const shore=land(0x64d6cb,0,-1.75,0,15.5,.06,15.5);
  shore.castShadow=false;
  // Each layer follows the actual border samples, including corner craters.
  const edges=[];
  for(const side of [-1,1])for(const alongX of [true,false]){
    const geo=new T.BufferGeometry(),indices=[],colors=[];
    const pos=new T.Float32BufferAttribute(new Float32Array(96*4*4*3),3);
    for(const color of [0xffd892,0xe9aa61,0xc4784b,0x994f3d]){
      const c=new T.Color(color);
      for(let i=0;i<96;i++){
        const k=colors.length/3;
        indices.push(k,k+1,k+2,k+2,k+1,k+3);
        for(let j=0;j<4;j++)colors.push(c.r,c.g,c.b);
      }
    }
    geo.setIndex(indices);
    geo.setAttribute('position',pos);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const wall=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
    scene.add(wall);
    edges.push({wall,side,alongX,pos});
  }
  function syncEdges(){
    const layers=[0,.24,.66,1.12,1.8];
    for(const {wall,side,alongX,pos} of edges){
      let k=0;
      for(let j=0;j<4;j++)for(let i=0;i<96;i++)for(const u of [i,i+1]){
        const a=14*u/96-7,x=alongX?a:side*7,z=alongX?side*7:a;
        const top=ground(x,z);
        for(const depth of [layers[j],layers[j+1]])pos.setXYZ(k++,x,top-depth*(1+top/1.8),z);
      }
      pos.needsUpdate=true;
      wall.geometry.computeVertexNormals();
      wall.geometry.computeBoundingSphere();
    }
  }
  const field=Studio.relief({size:14,cells:96,limit:1.1,color:0xffcf85});
  field.mesh.receiveShadow=true;scene.add(field.mesh);
  const tintAttribute=new T.Float32BufferAttribute(new Float32Array(97*97*3),3);
  field.mesh.geometry.setAttribute('color',tintAttribute);
  field.mesh.material.vertexColors=true;
  function tint(){
    syncEdges();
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
  const trees=[[-5.9,-4.5,1.2],[-4.6,-5.4,.9],[-6,-2,.73],[5.6,-4.8,1.4],
    [4.1,-5.3,.85],[6,-2.8,.69],[-6,4,.8],[5.9,4.4,.66]];
  // Keep the placement list stable across resets, independently of fragment effects.
  const stones=[];
  for(let i=0;i<44;i++){
    const x=(4.8+random()*1.9)*(i%2?1:-1),z=random()*12-6,r=.1+random()*.26;
    if(trees.some(([tx,tz,s])=>Math.hypot(x-tx,z-tz)<s*.84+r))continue;
    if(stones.some(([sx,sz,s])=>Math.hypot(x-sx,z-sz)<s+r))continue;
    stones.push([x,z,r,i%3?0xbd9471:0xf4e5c1]);
  }
  const ray=new T.Raycaster(),views=new Map(),pool=[],ripples=[];
  const colors=[0xff5138,0x627993,0x9050ed];
  function scenery(id,x,y,z,size,strength,kind,color){
    world.add({id,x,y,z,size,fixed:true,strength,material:kind==='tree'?'wood':'brick'});
    const group=new T.Group();
    group.position.set(x,y,z);
    group.userData={kind,color};
    scene.add(group);
    views.set(id,group);
    return group;
  }
  function populate(){
    trees.forEach(([x,z,s],i)=>{
      const h=3.155*s;
      const tree=scenery('tree'+i,x,h/2,z,[1.25*s,h,1.25*s],27,'tree',0x218363);
      tree.userData.index=i;
      const pivot=new T.Group();
      tree.add(pivot);pivot.position.y=-h/2;
      mesh(pivot,box,0x814538,0,.5*s,0,.28*s,s,.28*s);
      for(let j=0;j<3;j++){
        const r=(.98-j*.18)*s;
        mesh(pivot,pine,[0x156756,0x218363,0x5ca556][j],0,(1.2+j*.59)*s,0,r,1.55*s,r);
      }
    });
    stones.forEach(([x,z,r,color],i)=>{
      const g=scenery('rock'+i,x,.45*r,z,[1.7*r,1.1*r,1.7*r],14,'rock',color);
      mesh(g,rock,color,0,-.29*r,0,r,r*.9,r*.9);
    });
    const pad=scenery('pad',0,.13,5.6,[1.52,.26,1.52],11,'pad',0xffb229);
    mesh(pad,disc,0x254454,0,-.05,0,.83,.16,.83);
    mesh(pad,disc,0xffb229,0,.07,0,.68,.12,.68);
  }
  const falling=[];
  function topple(g){
    fallen++;
    const dir=-Math.sign(g.position.x);
    g.userData.sway=0;
    falling.push({g,dir,age:0});
  }
  function updateTrees(){
    for(let i=falling.length-1;i>=0;i--){
      const f=falling[i],{g,dir}=f;
      const t=++f.age/32;
      g.children[0].rotation.z=-dir*Math.PI*.49*t*t;
      if(t<1)continue;
      falling.splice(i,1);
      g.removeFromParent();
      const x=g.position.x+dir*.85,z=g.position.z;
      fragments({x,y:.45,z},0x5ca556);
      const log=block('looseLog'+g.userData.index,x,.55,z,1.65,.42,.42,0x814538);
      for(const s of [-1,1])mesh(log,box,0xffcb70,s*.82,0,0,.05,.36,.36);
    }
  }
  const ringGeometry=new T.RingGeometry(.88,1,36);
  const foam=new T.MeshBasicMaterial({color:0xe1fffe,side:T.DoubleSide});
  // Bounded, shared geometry. Flames follow the current body bounds, including
  // tumbling bridge members, and can be targeted with Water.
  const fires=[],flameColors=[0xff4b12,0xff9419,0xffed69,0x536070].map(color=>new T.MeshBasicMaterial({color}));
  function drawFire(){
    let count=0;
    for(const b of fire.burning){
      if(!world.bodies.has(b.id))continue;
      if(count===36)break;
      let group=fires[count++];
      if(!group){
        group=new T.Group();scene.add(group);fires.push(group);
        for(const i of [0,1,0,1,2,2,3,3]){
          group.add(new T.Mesh(i===3?rock:pine,flameColors[i]));
        }
      }
      group.visible=true;group.userData.burningBody=b;
      const heat=fire.level(b)/fire.maxLevel;
      group.scale.set(.65+.55*heat,.28+1.16*heat,.8+.3*heat);
      const [w,h,d]=b.extent;
      group.position.set(b.x,b.y+Math.min(h*.56,.46),b.z+d*.93);
      for(let j=0;j<8;j++){
        const m=group.children[j],t=world.tick+count*17;
        if(j<6){
          const height=(.94+.23*Math.sin(t*.23+j*4)+.15*Math.cos(t*.15+j))*(j<4?1:.61);
          m.scale.set(j<4?.29:.17,height,.24);
          m.position.set(Math.sin(j*4.5)*w*.66,height*.5-.24,.065*j);
          m.rotation.z=Math.sin(t*.17+j)*.32;
        }else{
          const u=((t+j*30)%60)/60;
          m.position.set(.34*u+.12*Math.sin(t*.12+j),.8+u*1.22,0);
          m.scale.setScalar(.22*(1-u));
        }
      }
    }
    for(let i=count;i<fires.length;i++)fires[i].visible=false;
  }
  function splash(point){
    splashes++;
    fragments({x:point.x,y:-1.68,z:point.z},0xe1fffe);
    let ring=ripples.find(m=>!m.visible);
    if(!ring&&ripples.length<10){
      ring=new T.Mesh(ringGeometry,foam);
      ring.rotation.x=-Math.PI/2;
      scene.add(ring);ripples.push(ring);
    }
    if(!ring)return;
    ring.visible=true;
    ring.position.set(point.x,-1.7,point.z);
    ring.scale.setScalar(.1);
  }
  const loaded=mesh(scene,ball,colors[0],0,.68,5.6,.43,.43,.43);
  let nextSpray=0,cleared=0;
  let splashes,held,world,fire,shots,broken,fallen,craters,tool=0,paused=false,last=0;
  function select(i){
    tool=i;
    if(i!==3&&held){
      held.fixed=false;
      held=null;
    }
    loaded.visible=i!==3&&views.has("pad");
    tools.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    if(i!==3&&!palette.has(colors[i]))palette.set(colors[i],new T.MeshStandardMaterial({color:colors[i]}));
    if(i!==3)loaded.material=palette.get(colors[i]);
    hint.textContent=['Tap a tree or wall to bounce a ball','Aim at a support to break it','Tap the sand to dig a crater','Lift fallen pieces, crates or logs'][i];
  }
  function block(id,x,y,z,w,h,d,color,supports=[],material='wood',{tilt=0,glass=false,strength}={}){
    world.add({id,x,y,z,size:[w,h,d],fixed:!id.startsWith('loose'),material,supports,
      looseHits:glass?undefined:looseHits,
      detach:!glass&&!id.startsWith('loose'),spin:glass||id.startsWith('loose')?undefined:[0,0,0],tilt,
      // Heavy timber piers retain the original bridge's mass and rebound.
      bounce:id.startsWith('pier')?.08:undefined,
      mass:id.startsWith('pier')?4:undefined,
      strength:strength??(id.startsWith('span')?48:id.startsWith('pier')?19:undefined)});
    const group=new T.Group();
    scene.add(group);
    mesh(group,box,color,0,0,0,w,h,d);
    views.set(id,group);
    group.position.set(x,y,z);
    return group;
  }
  // Build in support order. Every wall, pane, door and roof section has
  // its own body. Decorative detail rides with the corresponding member.
  function building(name,x,brick){
    const wall=brick?0xc76043:0xffd88c,beam=brick?0x653342:0x82422b;
    const trim=0xfff0c9,paint=brick?0xffb43c:0x158f89;
    const masonry=brick?'brick':'wood';
    function part(label,dx,y,z,w,h,d,color,supports=[],material='wood',tilt=0){
      const id=name+'-'+label,glass=label.startsWith('glass');
      const g=block(id,x+dx,y,z,w,h,d,color,supports,material,
        {tilt,glass,strength:glass?4:material==='brick'?32:22});
      g.userData={building:name,side:Math.sign(dx),label,color,rooted:y<=h/2+.01};
      return g;
    }
    function detail(g,color,x,y,z,w,h,d){
      return mesh(g,box,color,x,y,z,w,h,d);
    }
    for(const s of [-1,1]){
      const key=label=>name+'-'+label+s;
      const side=part('wall'+s,1.93*s,1.28,-1.52,.28,2.56,2.72,wall,[],masonry);
      const back=part('back'+s,1.03*s,1.28,-3.04,2.05,2.56,.28,wall,[],masonry);
      for(let i=0;i<4;i++){
        detail(side,beam,.14*s,i*.61-.94,0,.035,.055,2.7);
        detail(back,beam,0,i*.61-.94,-.14,2.04,.055,.035);
      }
      const post=part('post'+s,1.93*s,1.28,0,.28,2.56,.3,beam,[],masonry);
      detail(post,trim,0,-1.1,0,.32,.33,.36);
      part('jamb'+s,.74*s,1.08,0,.22,2.16,.28,beam,[],masonry);
      const sill=part('sill'+s,1.32*s,.42,0,.93,.84,.27,wall,[],masonry);
      detail(sill,trim,0,.36,.05,1,.13,.38);
      for(let j=0;j<2;j++)detail(sill,beam,0,-.3+j*.28,.14,.92,.035,.02);
      const pane=part('glass'+s,1.32*s,1.4,0,.92,1.1,.12,0x58c5dc,[key('sill')],'brick');
      detail(pane,0xa9eff7,-.21,.25,.065,.36,.42,.02);
      detail(pane,trim,0,0,.08,.065,1.1,.075);
      detail(pane,trim,0,0,.08,.91,.065,.075);
      part('lintel'+s,1.32*s,2.06,0,.93,.19,.3,wall,[key('post'),key('jamb')],masonry);
    }
    const door=part('door',0,1.07,.01,1.22,2.13,.22,paint,[name+'-jamb-1']);
    for(let i=0;i<4;i++)detail(door,brick?0xd97e2c:0x126663,(i-1.5)*.29,0,.115,.025,2.1,.02);
    for(const y of [-.78,.78])detail(door,beam,0,y,.14,1.2,.11,.08);
    mesh(door,ball,0xffda48,.38,-.08,.2,.085,.085,.085);
    const header=part('beam',0,2.36,0,3.56,.39,.31,beam,[name+'-post-1',name+'-post1']);
    detail(header,trim,0,0,.17,3.55,.08,.055);
    if(brick){
      for(let j=-3;j<=3;j++){
        const stripe=j%2?0xffbc42:trim;
        detail(header,stripe,.28*j,.035,.41,.28,.09,.65).rotation.x=.21;
        detail(header,stripe,.28*j,-.08,.72,.28,.15,.055);
      }
    }else{
      for(let j=0;j<6;j++)detail(header,wall,0,.26+j*.13,0,3.67-j*.59,.135,.26);
      mesh(header,disc,paint,0,.54,.15,.21,.08,.21).rotation.x=Math.PI/2;
    }
    for(const s of [-1,1]){
      const roof=part('roof'+s,s*(brick?1.08:1.13),brick?2.73:3.15,-1.51,
        brick?2.15:2.36,.31,3.62,brick?0x23455a:0x9e382b,[name+'-wall'+s],'wood',brick?0:-s*.41);
      if(brick){
        detail(roof,0x38687a,0,.17,0,2.14,.08,3.58);
        for(const z of [-1.1,-.4,.3,1])detail(roof,0x2a5161,0,.213,z,2.1,.02,.045);
        if(s<0){
          detail(roof,0x18384c,.1,.24,-.17,1.3,.14,1.56);
          for(const dx of [-.19,.39])for(const z of [-.53,.19])
            detail(roof,0x8edce7,dx,.32,z,.52,.05,.65);
        }
        for(let i=0;i<4;i++)detail(roof,trim,(i-1.5)*.53,.28,1.63,.32,.27,.29);
        detail(roof,trim,s*.97,.26,0,.21,.22,3.52);
      }else{
        detail(roof,0x993523,-s*1.15,.17,0,.17,.16,3.65);
        for(let i=0;i<5;i++){
          mesh(roof,board(i,5),i%2?0xdf4b34:0xf06939,(i-2)*.47,.18,0,.46,.09,3.6);
        }
        detail(roof,trim,0,0,1.81,2.36,.16,.06);
      }
    }
    if(brick){
      const stack=part('chimney',1.55,3.54,-2.44,.56,1.26,.56,wall,[name+'-roof1'],'brick');
      detail(stack,beam,0,.53,0,.7,.2,.7);
      detail(stack,0x2a3340,0,.64,0,.4,.025,.4);
    }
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
    for(const {g} of falling)g.removeFromParent();
    falling.length=0;
    field.reset();
    tint();world=Studio.physics({ground});
    fire=Studio.combustion(world);nextSpray=0;drawFire();
    cleared=shots=broken=fallen=craters=splashes=0;
    for(const ring of ripples)ring.visible=false;
    populate();
    hud.querySelector('strong').textContent=village?'Village':'Bridge';
    site.textContent=village?'Bridge':'Village';
    setPaused(false);select(0);
    if(village){
      building('cottage',-2.62,false);
      building('workshop',2.62,true);
    }else for(let i=0;i<3;i++){
      const x=(i-1)*3.8;
      for(let j=0;j<3;j++){
        const g=block('pier'+i+j,x,.51+j*1.02,-1.55,1.36,1.02,1.55,
          [0xb24c32,0x975028,0x844120][j],j?['pier'+i+(j-1)]:[],j?'wood':'brick');
        if(j){
          for(const side of [-1,1])mesh(g,box,0xd69347,side*.6,0,.78,.12,.94,.06);
        }
        mesh(g,box,0xffb777,0,.44,0,1.42,.13,1.61);
        if(j===1)for(let k=0;k<4;k++){
          const r=[.64,.55,.37,.18][k];
          mesh(g,disc,[0x7b3025,0xfff3d4,0xef3727,0xfff3d4][k],0,0,.81+.045*k,r,.055,r).rotation.x=Math.PI/2;
        }
      }
      // The middle panel carries the two ends and the cargo.
      for(const side of [0,-1,1]){
        const id='span'+i+(side<0?'L':side>0?'R':'');
        const deck=block(id,x+side*1.35,3.32,-1.55,side?1.08:1.62,.52,2.2,
          0x81452b,[side?'span'+i:'pier'+i+'2']);
        for(let j=-3;j<=3;j++){
          if((Math.abs(j)<2?0:Math.sign(j))!==side)continue;
          const plank=board(side?(j<0?j+3:j-2):j+1,side?2:3);
          mesh(deck,plank,j%2?0xf7a83a:0xffc154,j*.54-side*1.35,.27,0,.51,.16,2.3);
        }
        mesh(deck,box,0x50372e,-side*.15,0,1.11,.18,.5,.06);
      }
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
    restartPlayer();
  }
  // Player and sandbox share the same bodies, clock and recorded inputs.
  const hero=Studio.player({
    character:{skeleton:'biped',style:'explorer',meshMode:'adventure',height:2,
      color:'#1661b1',accent:'#ffb634',reach:1.12},
    walk:3.3,run:4.8,ground,maxSlope:68,radius:.3
  });
  scene.add(hero.group);
  const pos=hero.group.position,mode=hud.querySelector('#mode'),act=hud.querySelector('#act');
  const stick=hud.querySelector('#stick'),nub=stick.firstElementChild;
  const centre=new T.Vector3(),hands=new T.Vector3(),other=new T.Vector3();
  const clamp=T.MathUtils.clamp;
  let goal,phase,age,target,origin,stalled,stickId;
  mode.onclick=()=>send('mode');
  const sight=document.createElement('div');
  sight.id='sight';sight.hidden=true;hud.append(sight);
  const marker=Studio.equipment({player:hero,scene,presets,onImpact:impact,onFire:launchLifted});
  let lifted=null;
  const beam=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xd087ff}));
  beam.visible=false;scene.add(beam);
  function drop(){
    if(lifted)lifted.carried=false;
    lifted=null;beam.visible=false;
  }
  function hover(){
    if(!lifted)return;
    const b=lifted,{dx,dz}=hero.heading;
    const reach=1.7+Math.max(b.extent[0],b.extent[2]);
    b.x+=.18*(clamp(pos.x+dx*reach,-6.5,6.5)-b.x);
    b.z+=.18*(clamp(pos.z+dz*reach,-6.5,6.5)-b.z);
    b.y+=.18*(Math.max(pos.y+1.8,ground(b.x,b.z)+b.extent[1]+.5)-b.y);
  }
  function launchLifted(spec,target){
    if(!lifted||spec.name!=='gravity')return false;
    const b=lifted,x=target.x-b.x,z=target.z-b.z;
    const time=clamp(Math.hypot(x,z)/spec.force,.27,1.3);
    drop();
    world.launch(b.id,[x/time,(target.y+b.extent[1]-b.y)/time+9*time,z/time]);
    if(b.spin)b.spin=[-6,2,3];
    return true;
  }
  function hitBody(hit){
    let root=hit.object;
    while(root.parent&&root.parent!==scene)root=root.parent;
    return world.bodies.get([...views].find(([,g])=>g===root)?.[0]);
  }
  function impact(spec,hit){
    const p=hit.point;
    if(spec.name==='flame'){
      fire.igniteAt(p,spec.radius,hitBody(hit));
      return;
    }
    if(spec.name==='water'){
      fire.wetAt(p,spec.radius,hitBody(hit));
      return;
    }
    if(spec.name==='hammer'){
      if(hit.object===field.mesh){dig(p,.68,.32);return;}
      if(hit.object===sea){splash(p);return;}
      const b=hitBody(hit);
      if(!b||b.carried)return;
      if(b.fixed)world.damage(b.id,spec.force);
      else if(world.strike(b.id)!==0){
        const {dx,dz}=hero.heading;
        const push=Math.min(13,spec.force/Math.sqrt(b.mass)*.32);
        b.velocity=[dx*push,.52*push,dz*push];
        if(b.spin)b.spin=[dz*7,2,-dx*7];
        if(b.id==='ironBall')b.used=true;
      }
      return;
    }
    if(spec.name==='gravity'&&armed&&marker.state.name==='gravity'&&!lifted){
      const b=hitBody(hit);
      if(!portable(b))return;
      lifted=b;b.carried=true;b.velocity.fill(0);b.spin?.fill(0);
      if(b.id==='ironBall')b.used=true;
    }
    if(spec.name!=='demolition')return;
    if(hit.object===sea){splash(p);return;}
    // A single blast can free an entire stack. Newly freed members get
    // the impulse but start with their full loose-object lifetime.
    const loose=new Set([...world.bodies.values()].filter(b=>!b.fixed));
    for(const b of world.bodies.values()){
      if(b.carried)continue;
      const offset=[b.x-p.x,b.y-p.y,b.z-p.z];
      const dist=Math.hypot(...offset.map((v,i)=>Math.max(0,Math.abs(v)-b.extent[i])));
      const power=spec.force*(1-dist/spec.radius);
      if(power<=0)continue;
      if(b.fixed)world.damage(b.id,power);
      else{
        if(loose.has(b)&&world.strike(b.id)===0)continue;
        const impulse=Math.min(10,power/6)/Math.max(1,Math.hypot(...offset));
        b.velocity=[offset[0]*impulse,Math.min(9,power/7),offset[2]*impulse];
        if(b.spin)b.spin=[4,2,-3];
      }
    }
    if(field.sample(p.x,p.z)&&p.y-ground(p.x,p.z)<spec.radius*.65)dig(p,spec.radius*.65);
  }
  function dig(ev,radius=1.25,amount=1){
    const changed=field.stamp(ev.x,ev.z,{radius,amount});
    if(changed){
      craters++;
      field.sync();tint();
      // Losing soil under the centre of a footing releases its entire stack.
      for(const base of world.bodies.values()){
        const rooted=views.get(base.id)?.userData.rooted||views.get(base.id)?.userData.kind||/^pier\d0$/.test(base.id);
        if(rooted&&base.fixed&&ground(base.x,base.z)<-.2){
          if(!base.detach)views.get(base.id).userData.uprooted=true;
          world.damage(base.id,base.hp);
        }
      }
      fragments(ev,0xc4784b);
      hint.textContent='Crater formed · try bouncing a ball into it';
    }
  }
  const equip=hud.querySelector('#equip');
  let armed=false,paintPointer=null,aimPoint=null,aimTicks=0,pending=false,continuous=false;
  function stopPaint(){
    paintPointer=null;paintInput='';
  }
  const rack=[...hud.querySelectorAll('.rack button')];
  const names=['paint','water','demolition','gravity','hammer','flame'];
  rack.forEach((button,i)=>button.onclick=()=>send('gear '+names[i]));
  function arm(on,name='paint'){
    drop();
    marker.select(name);
    rack.forEach((button,i)=>button.setAttribute('aria-pressed',String(on&&names[i]===name)));
    armed=on;goal=null;sight.hidden=true;continuous=false;
    stopPaint();aimPoint=null;aimTicks=0;pending=false;
    marker.equip(on);
    if(on)act.setAttribute('aria-label',name==='hammer'?'Swing':'Fire');
    else act.removeAttribute('aria-label');
    hud.classList.toggle('armed',on);
    act.style.background=on?['#dc145a','#007da6','#bf460d','#8039bd','#99531b','#be2b17'][names.indexOf(name)]:'';
    canvas.style.cursor=on?'crosshair':'default';
  }
  function pointAt(coords,fire){
    aimPoint=coords?new T.Vector3(...coords):new T.Vector3(
      pos.x+hero.heading.dx*12,pos.y+1.5,pos.z+hero.heading.dz*12);
    aimTicks=40;
    if(fire)pending=true;
  }
  equip.onclick=()=>send('equip');
  act.onclick=e=>{if(!armed||!e.detail)send('action');};
  act.onpointerdown=e=>{
    if(!armed||paused||e.button!==0)return;
    paintPointer=e.pointerId;act.setPointerCapture(e.pointerId);
    paintInput='fire';send('fire');
  };
  function endPaint(e){if(e.pointerId===paintPointer)stopPaint();}
  for(const el of [act,canvas]){
    el.addEventListener('pointerup',endPaint);
    el.addEventListener('pointercancel',endPaint);
    el.addEventListener('lostpointercapture',endPaint);
  }
  addEventListener('blur',stopPaint);
  function joystick(e){
    if(e.pointerId!==stickId)return;
    const r=stick.getBoundingClientRect();
    let x=(e.clientX-r.left-r.width/2)/(.36*r.width);
    let y=(e.clientY-r.top-r.height/2)/(.36*r.width);
    const len=Math.max(1,Math.hypot(x,y));
    x/=len;y/=len;
    nub.style.transform='translate('+x*80+'%,'+y*80+'%)';
    axesInput=Math.hypot(x,y)<.13?'':'stick '+x.toFixed(2)+' '+y.toFixed(2);
  }
  stick.onpointerdown=e=>{
    stickId=e.pointerId;
    stick.setPointerCapture(stickId);joystick(e);
  };
  stick.onpointermove=joystick;
  function stopStick(){
    stickId=null;axesInput='';nub.style.transform='';
  }
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=stopStick;
  addEventListener('blur',stopStick);
  function action(next){
    phase=next;age=0;
    output.dataset.action=phase;
  }
  function playerUI(){
    equip.disabled=!!held||phase==='throw'||paused;
    for(const button of rack)if(button.disabled!==equip.disabled)button.disabled=equip.disabled;
    if(armed){
      act.disabled=paused;
      const label=marker.state.name==='hammer'?'Swing':'Fire';
      if(act.textContent!==label)act.textContent=label;
      const tip=({flame:'Tap wood to ignite · Water puts it out',hammer:'Walk close · tap to swing or hold to repeat',paint:'Tap to shoot · hold and drag to spray',water:fire.burning.size?'Tap to cool flames · hold to keep spraying':'Spray to douse flames or wash off paint',
        demolition:'Tap sand to dig or a support to break it',gravity:lifted?'Tap to launch · Hands to drop':'Tap a loose crate, ball or fallen piece'})[marker.state.name];
      if(hint.textContent!==tip)hint.textContent=tip;
      return;
    }
    const text=phase==='pickup'?'Lifting…':phase==='throw'?'Throwing…':held?'Throw':'Pick up';
    if(act.textContent!==text)act.textContent=text;
    act.disabled=phase==='pickup'||phase==='throw';
    const tip=phase==='pickup'?'Lifting…':phase==='throw'?'Throwing…':held?'Walk to carry · tap a target to throw':
      goal?.id?'Walking to object…':village?'Try Demolition on a wall or Flame on wood':'Tap a crate, ball or fallen piece to pick it up';
    if(hint.textContent!==tip)hint.textContent=tip;
  }
  function viewMode(active){
    if(held){held.fixed=false;held.carried=false;held=null;}
    arm(false);
    walking=active;
    stopStick();goal=null;action('idle');
    hero.group.visible=active;
    hud.classList.toggle('walking',active);
    mode.textContent=active?'Sandbox':'Player';
    if(active){
      loaded.visible=false;
      if(views.has('pad')&&!views.has('ironBall')){
        world.add({id:'ironBall',radius:.42,material:'iron',x:0,y:.68,z:5.6,strength:300,looseHits});
        views.set('ironBall',mesh(scene,ball,0x576d83,0,.68,5.6,.42,.42,.42));
      }
      centre.copy(pos);
      playerUI();
    }else{
      camera.position.set(5,17,26);camera.lookAt(0,1,0);
      const iron=world.bodies.get('ironBall');
      if(iron&&!iron.used){
        world.remove(iron.id);views.get(iron.id).removeFromParent();views.delete(iron.id);
      }
      select(tool);
    }
    fit();
    if(active)track(true);
    camera.updateMatrixWorld();
  }
  // Bake a split and its chipped rim into the surface UVs. Reuse each
  // finish across matching materials, including resets and pickup poses.
  const finishes=new Map();
  function worn(base,stage,detail){
    if(!stage)return base;
    const key=base.uuid+':'+stage+':'+detail;
    if(finishes.has(key))return finishes.get(key);
    const material=base.clone();
    material.color.multiplyScalar(stage===2 ? .56 : stage===1 ? .83 : .91);
    if(detail){
      const tile=document.createElement('canvas');
      tile.width=tile.height=128;
      const ctx=tile.getContext('2d');
      ctx.fillStyle='#'+material.color.getHexString();
      ctx.fillRect(0,0,128,128);
      const deep=stage===2;
      if(stage<1){
        ctx.translate(42,0);ctx.scale(.5,.5);
      }
      function split(path,width){
        ctx.beginPath();
        for(const [x,y] of path)ctx.lineTo(x,y);
        ctx.lineJoin='bevel';
        ctx.lineWidth=width+2;
        ctx.strokeStyle=deep?'#ffc982':'#ffdd9d';
        ctx.stroke();
        ctx.save();ctx.translate(-1,-1);
        ctx.beginPath();
        for(const [x,y] of path)ctx.lineTo(x,y);
        ctx.lineWidth=width;
        ctx.strokeStyle='#291a20';
        ctx.stroke();ctx.restore();
      }
      function chip(x,y,size){
        ctx.save();ctx.translate(x,y);ctx.scale(size,size);
        ctx.beginPath();
        for(const [a,b] of [[-1,0],[-.6,-.54],[.4,-.8],[1,.1],[.3,.65],[-.4,.8]])ctx.lineTo(a,b);
        ctx.closePath();ctx.fillStyle='#38222a';ctx.fill();
        ctx.beginPath();ctx.moveTo(-1,0);ctx.lineTo(.5,-.3);ctx.lineTo(.3,.65);ctx.lineTo(-.4,.8);
        ctx.fillStyle='#edaa64';ctx.fill();ctx.restore();
      }
      split([[84,-4],[75,22],[81,30],[55,51],[66,60],[43,83],[45,94],[26,109]],deep?8:4);
      split([[55,51],[41,47],[36,35],[20,32]],deep?5:2);
      chip(79,27,deep?10:6);chip(49,79,deep?7:4);
      if(deep){
        split([[45,93],[25,109],[28,116],[14,131]],6);
        split([[66,60],[80,72],[94,64],[115,84],[133,81]],6);
        split([[80,72],[74,94],[90,105],[88,118]],3);
        split([[-3,69],[15,68],[20,57],[41,47]],4);
        chip(61,54,12);chip(5,7,17);chip(124,123,19);
        chip(16,22,5);chip(102,119,4);chip(113,82,8);
      }
      const texture=new T.CanvasTexture(tile);
      texture.colorSpace=T.SRGBColorSpace;
      material.color.setHex(0xffffff);material.map=texture;
    }
    finishes.set(key,material);
    return material;
  }
  const highlights=new Map(),translucent=new Map();
  function appearance(group,b){
    const [w,h,d]=b.extent,data=group.userData;
    const line=pos.y+1+(b.z-pos.z)*16/19;
    const overhead=data.building&&b.y>pos.y+1.9&&Math.abs(b.z-pos.z)<d+.3;
    const fade=!!(!b.radius&&walking&&b!==held&&Math.abs(b.x-pos.x)<w+.32&&
      (overhead||b.z>pos.z&&Math.abs(b.y-line)<h+d*16/19+.82));
    const lit=!!(!held&&canLift(b)&&(walking?distance(b)<2.3:tool===3));
    data.initialHP??=b.hp;
    const wear=b.hitsLeft===undefined?0:(looseHits-b.hitsLeft)/Math.max(1,looseHits-1);
    const damage=Number.isFinite(b.hp)?1-b.hp/data.initialHP:0;
    // A weakened joint has a hairline split. Reserve both larger stages
    // for later hits on the released part, even if it burned before falling.
    const nextStage=wear>=1?2:wear>0?1:damage>=.2 ? .5 : 0;
    const stage=Math.max(data.stage??0,nextStage);
    if(stage===data.stage&&fade===data.faded&&lit===data.highlight)return;
    data.stage=stage;data.faded=fade;data.highlight=lit;
    group.traverse(m=>{
      if(!m.isMesh)return;
      const base=m.userData.original??=m.material;
      // Small fittings darken with their parent without repeating a full crack.
      const detail=m===group||m===group.children[0]||m.scale.toArray().filter(v=>v>.35).length>=2;
      let finish=worn(base,stage,detail);
      if(lit){
        if(!highlights.has(finish)){
          const glow=finish.clone();
          glow.emissive.setHex(stage?0x133d30:0x226e56);
          highlights.set(finish,glow);
        }
        finish=highlights.get(finish);
      }
      if(fade){
        if(!translucent.has(finish)){
          const glass=finish.clone();
          Object.assign(glass,{transparent:true,opacity:.23,depthWrite:false});
          translucent.set(finish,glass);
        }
        finish=translucent.get(finish);
      }
      m.material=finish;
    });
  }
  function track(snap){
    centre.lerp(pos,snap?1:.105);
    const x=centre.x,z=centre.z-(village?(innerWidth>innerHeight?3.92:2.35):.9);
    camera.position.set(x,16,z+19);
    camera.lookAt(x,.75,z);
  }
  function restartPlayer(){
    marker.reset();
    hero.setSolids([]);hero.reset();
    if(village)pos.set(0,0,4.25);
    else pos.set(-2.55,0,3.5);
    hero.group.rotation.y=village?0:.8;
    viewMode(walking);
  }
  function portable(b){
    return canLift(b)||!!(b&&!b.fixed&&(b.id==='ironBall'||b.id.startsWith('shot'))&&Math.hypot(...b.velocity)<1);
  }
  function distance(b){
    return Math.hypot(b.x-pos.x,b.z-pos.z);
  }
  function playerCommand(verb,args){
    if(paused||phase==='pickup'||phase==='throw')return;
    if(verb==='gear'){if(!held&&names.includes(args[0]))arm(true,args[0]);return;}
    if(verb==='equip'){if(!held)arm(!armed);return;}
    if(armed){
      if(verb==='paint')pointAt(args.map(Number),true);
      if(verb==='action'||verb==='fire')pointAt(null,true);
      return;
    }
    if(held){
      if(verb==='action'){
        const {dx,dz}=hero.heading;
        target=[pos.x+dx*6,pos.y+.35,pos.z+dz*6];
      }else if(verb==='aim')target=args.map(Number);
      else return;
      action('throw');
      goal=null;
    }else{
      if(verb==='action'){
        const item=[...world.bodies.values()].filter(portable).sort((a,b)=>distance(a)-distance(b))[0];
        if(!item)return;
        goal={id:item.id};
      }else if(verb==='take')goal={id:args[0]};
      else if(verb==='walk')goal={x:+args[0],z:+args[1]};
      stalled=0;
    }
  }
  function face(x,z){
    if(!x&&!z)return;
    const delta=Math.atan2(-x,-z)-hero.group.rotation.y;
    hero.group.rotation.y+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.24,.24);
  }
  function playerSolids(){
    const boxes=[];
    for(const b of world.bodies.values()){
      if(b===lifted||b===held||b.radius)continue;
      const [w,h,d]=b.extent;
      // Let the player step out if moving rubble overlaps their footprint.
      if(Math.abs(b.x-pos.x)<w+.3&&Math.abs(b.z-pos.z)<d+.3&&b.y+h>pos.y+.31&&b.y-h<pos.y+2)continue;
      boxes.push({x:b.x,z:b.z,w:2*w,d:2*d,bottom:b.y-h,top:b.y+h});
    }
    hero.setSolids(boxes);
  }
  function release(){
    const [x,y,z]=target,dx=x-held.x,dz=z-held.z;
    const time=.14+.025*Math.hypot(dx,dz);
    held.fixed=held.carried=false;
    world.launch(held.id,[dx/time,(y-held.y)/time+9*time,dz/time]);
    if(held.spin)held.spin=[dz,1.6,-dx];
    held=null;shots++;
  }
  function movePlayer(keys){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    let x=axis('KeyD','KeyA'),z=axis('KeyS','KeyW');
    for(const key of keys)if(key.startsWith('stick '))[,x,z]=key.split(' ').map(Number);
    let speed=Math.min(1,Math.hypot(x,z));
    if(speed)goal=null;
    if(goal){
      const b=goal.id?world.bodies.get(goal.id):goal;
      if(!b||(goal.id&&!portable(b)))goal=null;
      else{
        x=b.x-pos.x;z=b.z-pos.z;
        const d=Math.hypot(x,z);
        const near=goal.id?Math.max(Math.abs(x)-b.extent[0],Math.abs(z)-b.extent[2])<.49:d<.09;
        if(near){
          if(goal.id&&Math.abs(b.y-pos.y)<2.1){
            held=b;held.carried=held.fixed=true;
            if(b.id==='ironBall')b.used=true;
            b.velocity.fill(0);b.spin?.fill(0);
            origin=new T.Vector3().copy(b);
            action('pickup');
          }
          goal=null;
        }else speed=Math.min(1,d*4);
      }
    }
    continuous=false;
    if(armed){
      for(const key of keys){
        if(key.startsWith('spray ')||key.startsWith('sight ')){
          continuous=key.startsWith('spray ');
          pointAt(key.split(' ').slice(1).map(Number),false);
        }
        if(key==='fire'||key==='Space'){
          continuous=true;
          if(speed){
            const len=Math.hypot(x,z);
            pointAt([pos.x+12*x/len,pos.y+1.5,pos.z+12*z/len],false);
          }else pointAt(null,false);
        }
      }
      if(aimTicks>0)aimTicks--;
      else if(!pending){
        aimPoint=lifted?new T.Vector3().copy(lifted):null;
      }
    }
    if(armed&&aimPoint&&(aimTicks||pending||!lifted))face(aimPoint.x-pos.x,aimPoint.z-pos.z);
    else if(phase==='pickup'){
      speed=0;face(origin.x-pos.x,origin.z-pos.z);
    }else if(phase==='throw'){
      speed=0;face(target[0]-pos.x,target[2]-pos.z);
    }else face(x,z);
    const pickup=phase==='pickup',throwing=phase==='throw';
    const progress=Math.min(1,age/(pickup?46:38));
    const pose=pickup||throwing?{name:phase,progress}:held?{name:'carry'}:undefined;
    const oldX=pos.x,oldZ=pos.z;
    playerSolids();
    let forward=speed*(held ? .68 : 1),right=0;
    if(armed&&aimPoint&&speed){
      const yaw=hero.group.rotation.y;
      forward=clamp(-x*Math.sin(yaw)-z*Math.cos(yaw),-1,1);
      right=clamp(x*Math.cos(yaw)-z*Math.sin(yaw),-1,1);
    }
    hero.step(1/60,{forward,right,crouch:pickup&&age<20,action:pose});
    pos.x=clamp(pos.x,-6.55,6.55);pos.z=clamp(pos.z,-6.55,6.55);
    if(goal){
      stalled=Math.hypot(pos.x-oldX,pos.z-oldZ)<.001?stalled+1:0;
      if(stalled>20)goal=null;
    }
    if(held){
      hero.joints.leftHand.getWorldPosition(hands);
      hero.joints.rightHand.getWorldPosition(other);
      hands.lerp(other,.5);
      const t=pickup?clamp((age-15)/24,0,1):1;
      hands.y+=held.extent[1]*.96;
      if(pickup){
        const reach=Math.sin(t*Math.PI)*held.extent[2];
        hands.x+=hero.heading.dx*reach;hands.z+=hero.heading.dz*reach;
        hands.lerp(origin,1-t*t*(3-2*t));
      }
      held.x=hands.x;held.y=hands.y;held.z=hands.z;
      if(throwing&&age===24)release();
    }
    age++;
    if(pickup&&age>46)action('carry');
    if(throwing&&age>38)action('idle');
    track(false);playerUI();
  }

  reset();
  function aim(e){
    if(paused||e.type==='pointerdown'&&e.button!==0)return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    const targets=[field.mesh,sea,shore,...edges.map(e=>e.wall)];
    for(const [id,g] of views)if((walking||!id.startsWith('shot'))&&id!==held?.id&&id!==lifted?.id&&!(walking&&g.userData.faded))targets.push(g);
    if(loaded.visible)targets.push(loaded);
    // Aim Water at the fuel even when the tap lands on a flickering flame.
    if(armed&&marker.state.name==='water'){
      for(const g of fires)if(g.visible)targets.push(g);
    }
    // A loose piece can land behind a standing pier or under the deck.
    const picking=!walking&&tool===3&&!held;
    const pickSet=picking?[...views].filter(([id])=>canLift(world.bodies.get(id))).map(([,g])=>g):targets;
    const hit=ray.intersectObjects(pickSet,true)[0];
    if(!hit)return;
    let root=hit.object;
    while(root.parent!==scene)root=root.parent;
    if(root===loaded)root=views.get('pad');
    const pair=[...views].find(([,g])=>g===root);
    if(walking){
      const fuel=root.userData.burningBody;
      const p=fuel?new T.Vector3().copy(fuel):hit.point;
      if(armed){
        const coords=p.toArray().map(n=>n.toFixed(3)).join(' ');
        if(e.type==='pointerdown'){
          paintPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);
          send('paint '+coords);
        }
        paintInput=(paintPointer===e.pointerId?'spray ':'sight ')+coords;
        return;
      }
      if(held)send('aim '+p.toArray().map(n=>n.toFixed(3)).join(' '));
      else if(pair&&portable(world.bodies.get(pair[0])))send('take '+pair[0]);
      else if(root===field.mesh)send('walk '+p.x.toFixed(3)+' '+p.z.toFixed(3));
      return;
    }
    if(tool===3&&!held){
      if(pair)send('lift '+pair[0]);
      return;
    }
    const p=hit.point;
    const kind=root.userData.kind;
    // Lob over the crates and spans to reach small or partly obscured scenery.
    let lob=0;
    if(kind){
      p.copy(root.position);
      lob=1;
    }else if(root===sea||root===shore){
      lob=1;
    }else if(root===field.mesh||edges.some(e=>e.wall===root)){
      p.x=T.MathUtils.clamp(p.x,-6.94,6.94);
      p.z=T.MathUtils.clamp(p.z,-6.94,6.94);
      // The visible bowl can obscure its floor. Aim at the lowest nearby
      // sample when the pointer lands inside a crater, before integrating flight.
      if(ground(p.x,p.z)<-.02&&tool!==2){
        for(let i=0;i<12;i++){
          const x=p.x,z=p.z;
          for(const [dx,dz] of [[.12,0],[-.12,0],[0,.12],[0,-.12]]){
            if(field.sample(x+dx,z+dz)?.height<ground(p.x,p.z))p.set(x+dx,0,z+dz);
          }
          if(p.x===x&&p.z===z)break;
        }
      }
      p.y=ground(p.x,p.z)+.32;
      if(p.y<.31||p.z< -2.8||Math.abs(p.x)>4.6||p.z>4.3)lob=1;
    }
    send('throw '+p.toArray().map(v=>v.toFixed(3)).join(' ')+' '+lob);
  }
  canvas.addEventListener('pointerdown',aim);
  canvas.addEventListener('pointermove',e=>{
    if(armed&&(paintPointer===e.pointerId||e.pointerType==='mouse'&&paintPointer===null))aim(e);
  });
  canvas.addEventListener('pointerleave',()=>{if(paintPointer===null)paintInput='';});
  // Launch above any wreckage resting on the pad.
  function launchHeight(half,min){
    let y=min;
    for(const b of world.bodies.values()){
      if(b===held||b.id.startsWith('shot'))continue;
      if(Math.abs(b.x)<half[0]+b.extent[0]&&Math.abs(b.z-5.6)<half[2]+b.extent[2])
        y=Math.max(y,b.y+b.extent[1]+half[1]+.08);
    }
    return y;
  }
  function launch(x,y,z,lob=0){
    if(paused)return;
    const t=lob?(y< -1.3?1.78:1.52):(held?.spin ? .26 : .46)+Math.hypot(x,z-5.6)*.026;
    if(tool===3){
      if(!held)return;
      held.fixed=false;
      if(held.spin)held.spin=[-8,1.8,-x*.7];
      world.launch(held.id,[x/t,(y-held.y)/t+9*t,(z-5.6)/t]);
      held=null;shots++;
      select(3);
      return;
    }
    const id='shot'+ ++shots;
    const active=[...world.bodies.keys()].filter(k=>k.startsWith('shot'));
    if(active.length>=12)world.remove(active[0]);
    const start=launchHeight([.32,.32,.32],.72);
    const b=world.add({id,x:0,y:start,z:5.6,radius:.32,strength:tool?260:120,material:tool?'iron':'rubber',looseHits});
    world.launch(id,[x/t,(y-start)/t+9*t,(z-5.6)/t]);
    b.tool=tool;
    views.set(id,mesh(scene,ball,colors[tool],0,start,5.6,.32,.32,.32));
  }
  function fragments(p,color){
    for(let i=0;i<10;i++){
      let m=pool.find(m=>!m.visible);
      if(!m&&pool.length<60){
        m=mesh(scene,rock,color,0,0,0,.12,.12,.12);pool.push(m);
      }
      if(!m)return;
      m.visible=true;m.material=palette.get(color)??foam;m.position.copy(p);
      m.userData={vx:random()*7-3.5,vy:random()*5+2,vz:random()*7-3.5,life:42};
    }
  }
  function canLift(b){
    return b&&!b.fixed&&(b.detach||b.id.startsWith('loose'));
  }
  function collapse(id){
    fallen++;
    const b=world.bodies.get(id);
    const part=views.get(id)?.userData;
    if(part?.building&&b){
      if(!b.detach){
        fragments(b,part.color);world.remove(id);broken++;
        return;
      }
      const side=part.side;
      const roof=part.label.startsWith('roof');
      const front=b.z>-.4;
      b.velocity=[side*(roof?2.5:.8),.55,front?3.2:roof?1.1:-1.6];
      b.spin=front?[-4,.65,side*.65]:[1.3,.45,-side*2.5];
      hint.textContent='Building damaged · use Lift to throw debris';
      return;
    }
    if(!b?.detach)return;
    // A small arcade impulse scatters adjacent pieces instead of leaving
    // a perfectly aligned stack of unfastened boxes in the air.
    if(id.startsWith('span')){
      const side=id.endsWith('L')?-1:id.endsWith('R')?1:0;
      b.spin=[side?side*5.6:6.4,side*1.7,side?2:-1.4];
      b.velocity=[side*.6,.45,side?side*3.2:3.55];
    }else if(id.startsWith('pier')){
      b.spin=[id.endsWith('2')?4.8:-5.6,1.2,-1.5];
      b.velocity=[id.endsWith('2')?-1.4:0,.45,id.endsWith('2')?3.5:-5.2];
    }else{
      b.velocity=[0,1,-3.5];
      b.spin=[-4,1.5,3];
    }
    hint.textContent='Bridge collapsed · use Lift to throw the pieces';
  }
  function keepOnIsland(b){
    // Keep structural debris in reach at the shoreline.
    for(const axis of [0,2]){
      const key=axis===0?'x':'z',edge=7-b.extent[axis];
      if(Math.abs(b[key])<=edge)continue;
      b[key]=Math.sign(b[key])*edge;
      b.velocity[axis]*=-.2;
    }
  }
  function update(){
    updateTrees();
    fire.step();
    const events=world.step();
    for(const ev of events){
      if(ev.type==='fall')collapse(ev.id);
      if(ev.type==='hit'&&ev.other!==null){
        for(const id of [ev.id,ev.other]){
          const g=views.get(id);
          if(g?.userData.kind==='tree')g.userData.sway=24;
        }
      }
      if(ev.type==='break'){
        if(ev.worn)cleared++;
        if(held?.id===ev.id){held=null;action('idle');}
        if(lifted?.id===ev.id)drop();
        broken++;
        const g=views.get(ev.id);
        if(g){
          fragments(g.position,g.userData.color??0xb6682b);
          g.userData.uprooted=false;
          const kind=g.userData.kind;
          if(kind==='pad')loaded.visible=false;
          if(kind==='tree'){
            views.delete(ev.id);
            topple(g);
          }
          hint.textContent=({tree:'Tree snapped · use Lift on the log',rock:'Rock shattered',
            pad:'Pad broken · you can still throw'})[kind]??'Impact · watch what falls';
        }
      }
      if(ev.type==='hit'&&ev.other===null){
        const b=world.bodies.get(ev.id);
        if(b?.detach)continue;
        if(!field.sample(ev.x,ev.z)){
          splash(ev);
          world.remove(ev.id);
        }else if(b?.tool===2){
          dig(ev);
          world.remove(ev.id);
        }
      }
    }
    for(const [id,m] of views){
      const b=world.bodies.get(id);
      if(b?.detach&&!b.fixed)keepOnIsland(b);
      if(m.userData.sway>0){
        const n=--m.userData.sway;
        m.children[0].rotation.z=.28*Math.sin(n*.4)*n/24;
      }
      if(b&&b.y-b.extent[1]<=-1.7&&!field.sample(b.x,b.z)){
        splash(b);
        world.remove(id);
      }
      if(!b&&m.userData.uprooted)continue;
      if(!world.bodies.has(id)){
        if(id==='pad')loaded.visible=false;
        world.remove(id);m.removeFromParent();views.delete(id);
      }else{
        m.position.copy(b);
        if(b.orientation)m.quaternion.fromArray(b.orientation);
        appearance(m,b);
      }
    }
    drawFire();
    for(const ring of ripples)if(ring.visible){
      ring.scale.multiplyScalar(1.075);
      if(ring.scale.x>1.7)ring.visible=false;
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
        if(action==='site'){village=!village;reset();continue;}
        if(action==='mode'){viewMode(!walking);continue;}
        if(walking&&action!=='pause'&&action!=='reset'){playerCommand(action,args);continue;}
        if(action==='lift'&&!paused&&!held){
          const b=world.bodies.get(args[0]);
          if(canLift(b)){
            held=b;b.fixed=true;b.x=0;b.y=launchHeight(b.extent,1.4);b.z=5.6;
            b.velocity.fill(0);
            b.spin?.fill(0);
            hint.textContent='Tap anywhere on the island to throw';
          }else hint.textContent='Choose a fallen piece, crate or log';
        }
        if(action==='throw')launch(...args.map(Number));
        if(action==='reset')reset();
        if(action==='pause')setPaused(!paused);
        if(action==='tool')select(+args[0]);
      }else if(!previous.has(key)){
        if(key==='KeyR')reset();
        if(key==='KeyP')setPaused(!paused);
        if(key==='KeyG'&&walking)playerCommand('equip',[]);
        if(walking&&/^Digit[123456]$/.test(key))playerCommand('gear',[names[+key.at(-1)-1]]);
        if(!walking&&/^Digit[1234]$/.test(key))select(+key.at(-1)-1);
        if(key==='Space'||(key==='KeyE'&&walking)){
          if(walking)playerCommand('action',[]);
          else launch(0,1.53,-.6);
        }
      }
    }
    previous=keys;
    if(!paused){
      if(walking)movePlayer(keys);
      hover();
      update();
      const aligned=armed&&aimPoint&&Math.abs(Math.atan2(
        (aimPoint.x-pos.x)*hero.heading.dz-(aimPoint.z-pos.z)*hero.heading.dx,
        (aimPoint.x-pos.x)*hero.heading.dx+(aimPoint.z-pos.z)*hero.heading.dz))<.25;
      const oldCount=marker.state.shots;
      // Slow repeated sprays while fighting fire. A fresh tap still fires immediately.
      const dousing=marker.state.name==='water'&&fire.burning.size>0;
      const repeat=continuous&&marker.state.name!=='gravity'&&(!dousing||world.tick>=nextSpray);
      marker.step(armed?aimPoint:null,(pending||repeat)&&aligned,[field.mesh,sea,shore,...edges.map(e=>e.wall),...views.values()]);
      if(lifted){
        const tip=marker.gun.localToWorld(new T.Vector3(0,0,-.81));
        const end=new T.Vector3().copy(lifted);
        beam.visible=true;beam.position.lerpVectors(tip,end,.5);
        beam.scale.set(.055,.055,tip.distanceTo(end));beam.lookAt(end);
      }
      if(marker.state.shots!==oldCount){
        pending=false;
        if(dousing)nextSpray=world.tick+15;
      }
      if(armed){
        sight.hidden=!aimPoint||marker.state.name==='hammer';
        if(!sight.hidden){
          camera.updateMatrixWorld();
          const screen=aimPoint.clone().project(camera);
          sight.style.left=(screen.x+1)*50+'%';
          sight.style.top=(1-screen.y)*50+'%';
        }
        output.dataset.action=marker.state.kick>0?'fire':aimPoint?'aim':'hold';
        playerUI();
      }
    }
    let peak=0;
    for(const b of fire.burning)peak=Math.max(peak,fire.level(b));
    const fireStatus=fire.burning.size+' burning · '+(peak?'Peak '+peak+'/'+fire.maxLevel:fire.extinguished+' out');
    output.dataset.cleared=cleared;
    output.dataset.site=village?'village':'bridge';
    output.dataset.level=peak;
    output.dataset.burning=fire.burning.size;
    output.dataset.doused=fire.extinguished;
    output.dataset.strikes=marker.state.strikes;
    output.dataset.tool=armed?marker.state.name:'hands';
    output.dataset.lifted=lifted?.id??'';
    output.dataset.washed=marker.state.washed;
    output.dataset.paintShots=marker.state.shots;
    output.dataset.hits=marker.state.hits;
    const status=(paused?'Paused  ·  ':'')+(armed?
      ({flame:fire.burning.size?fireStatus:fallen+' fallen',
        hammer:marker.state.swings+(marker.state.swings===1?' swing · ':' swings · ')+
        marker.state.strikes+(marker.state.strikes===1?' hit':' hits'),
        paint:marker.state.shots+' fired  ·  '+marker.state.hits+' hits',water:fire.burning.size||fire.extinguished?fireStatus:marker.state.washed+' marks washed',
        demolition:fallen+' fallen  ·  '+(cleared?cleared+' cleared':craters+(craters===1?' crater':' craters')),gravity:lifted?'Gravity · locked':'Gravity · ready'})[marker.state.name]:
      shots+' thrown  ·  '+fallen+' fallen  ·  '+craters+(craters===1?' crater':' craters'));
    if(output.textContent!==status)output.textContent=status;
    if(location.search.includes('inspect')){
      output.dataset.structure=JSON.stringify([...views].filter(([,g])=>g.userData.building).map(([id])=>id).filter(id=>world.bodies.get(id)?.fixed));
      output.dataset.wear=JSON.stringify([...world.bodies.values()].filter(b=>b.hitsLeft!==undefined&&(!b.fixed||b.carried)).map(b=>{
        const p=new T.Vector3().copy(b).project(camera);
        const g=views.get(b.id);
        return [b.id,b.hitsLeft,Math.round((1+p.x)*innerWidth/2),Math.round((1-p.y)*innerHeight/2),
          g?.userData.stage,!!(g?.isMesh?g:g?.children[0])?.material.map];
      }));
      output.dataset.faded=[...views.values()].filter(g=>g.userData.faded).length;
      output.dataset.hero=JSON.stringify([pos.x,pos.y,pos.z,phase,held?.x,held?.y,held?.z]);
      output.dataset.pieces=JSON.stringify([...world.bodies.values()].filter(b=>b.spin&&!b.fixed).map(b=>{
        const p=new T.Vector3().copy(b).project(camera);
        return [b.id,Math.round((1+p.x)*innerWidth/2),Math.round((1-p.y)*innerHeight/2),...b.orientation,Math.hypot(...b.spin),b.y];
      }));
    }
    Object.assign(output.dataset,{tick:world.tick,broken,bodies:world.bodies.size,splashes,
      held:held?.id??'',debris:[...world.bodies.values()].filter(b=>b.detach&&!b.fixed).length,
      ballHeight:world.bodies.get('shot'+shots)?.y??'',
      logs:[...views.keys()].filter(k=>k.startsWith('looseLog')).length,
      trees:trees.filter((_,i)=>views.has('tree'+i)).length,
      rocks:stones.filter((_,i)=>views.has('rock'+i)).length,pad:views.has('pad')});
  };
},{orthographic:true,shadows:true,controls:{touch:false,actions:()=>[...commands.slice(0,1),...(axesInput?[axesInput]:[]),...(paintInput?[paintInput]:[])]}});

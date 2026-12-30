// Character comparison and woodland controller test.
Studio.start(({scene,camera,random})=>{
  const T=Studio.THREE;
  scene.background=new T.Color(0x26344a);
  const sun=new T.DirectionalLight(0xffe7c5,2.6);
  sun.position.set(-3,6,-4);
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xc0c9ef,1.7));
  const style=document.createElement('style');
  style.textContent=`
    body{user-select:none;overscroll-behavior:none}
    #pick,#moves,#hint,#gait{position:fixed;z-index:5;display:flex;gap:6px}
    #pick,#hint,#gait{left:50%;transform:translateX(-50%);white-space:nowrap}
    #pick{top:3%}#moves{right:4%;bottom:7%}
    #hint,#gait{font:600 clamp(11px,1.5vw,16px) system-ui;pointer-events:none;
      padding:5px 10px;background:#102831d6;border-radius:15px;color:#fff1bf}
    #hint{bottom:4%}#gait{bottom:9%;text-transform:uppercase;letter-spacing:.12em}
    button{border:1px solid #ffffff75;padding:0 clamp(10px,2vw,22px);min-height:40px;
      font:600 clamp(12px,1.6vw,16px) system-ui;touch-action:none;cursor:pointer;
      background:#132c35df;color:white;border-radius:24px}
    button[aria-pressed=true],button:active,#jump{background:#ffca70;color:#1a3434}
    body:not(.playing) :is(#moves,#hint,.studio-player-stick),body.playing #gait{display:none}
    @media(max-height:760px),(max-width:1150px),(pointer:coarse){
      #hint{top:calc(3% + 48px);bottom:auto;max-width:90vw;text-align:center;white-space:normal}}
    @media(max-height:420px),(pointer:coarse){#hint{top:calc(3% + 52px);bottom:auto;font-size:11px}
      #moves{gap:5px;max-width:58vw;flex-wrap:wrap-reverse;justify-content:end}button{min-height:44px}}
  `;
  document.head.append(style);
  function panel(id){
    const el=document.createElement('div');
    el.id=id;document.body.append(el);return el;
  }
  const pick=panel('pick'),moves=panel('moves'),hint=panel('hint'),label=panel('gait');
  function button(parent,key,text){
    const el=document.createElement('button');
    el.dataset.playerKey=key;el.textContent=text;parent.append(el);
    return el;
  }
  const tabs=['Compare','Explorer','Fox'].map((name,i)=>button(pick,'Digit'+i,name));

  const viewButton=button(moves,'KeyV','View');
  viewButton.setAttribute('aria-label','First person');
  let first=false,viewHeld=false;
  button(moves,'KeyR','Reset');
  button(moves,'KeyC','Duck');
  button(moves,'Space','Jump').id='jump';
  const modes=['Idle','Walk','Trot / Run','Gallop / Sprint','Sidestep / Strafe','Stalk / Crouch'];
  const disc=new T.CircleGeometry(1,32);
  const ink=new T.MeshBasicMaterial({color:0x132333,transparent:true,opacity:.35,depthWrite:false});
  function shadow(parent,animal){
    const shade=new T.Mesh(disc,ink);
    shade.rotation.x=-Math.PI/2;
    shade.position.y=.004;
    shade.scale.set(.32,animal ? .76 : .4,1);
    parent.group.add(shade);
    return shade;
  }
  const floor=new T.Group(),solids=[];
  const hill=(x,z)=>{
    const t=Math.min(1,Math.max(0,(-z-6)/6));
    return 1.6*t*t*(3-2*t)+Math.min(1,Math.max(0,(Math.abs(x)-2)/4))*
      (.42*Math.sin(.45*z)+.6*Math.sin(.7*x));
  };
  const field=Studio.relief({size:64,cells:192,height:hill,color:0xffffff});
  const pos=field.mesh.geometry.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const path=Math.abs(x+.19*Math.sin(z*1.6))<1.18+.3*random();
    const color=new T.Color(path?0xdbad6c:0x84a453);
    color.multiplyScalar(.72+.35*random()+.15*Math.sin(x*.6+z));
    colors.push(color.r,color.g,color.b);
  }
  field.mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  field.mesh.material.vertexColors=true;
  floor.add(field.mesh);
  const ground=(x,z)=>field.sample(x,z)?.height??hill(x,z);
  const batches=new Map(),object=new T.Object3D();
  const shapes={box:new T.BoxGeometry(),pine:new T.ConeGeometry(1,1,8),
    log:new T.CylinderGeometry(1,1,1,10).rotateZ(Math.PI/2),
    rock:new T.IcosahedronGeometry(1),trunk:new T.CylinderGeometry(.78,1,1,8)};
  function add(shape,color,x,y,z,w,h,d){
    if(!batches.has(shape))batches.set(shape,[]);
    object.position.set(x,y,z);
    object.scale.set(w,h,d);
    object.updateMatrix();
    batches.get(shape).push([object.matrix.clone(),new T.Color(color)]);
  }
  function wall(x,z,w,d,bottom,top,color){
    solids.push({x,z,w,d,bottom,top});
    if(color)add('box',color,x,(bottom+top)/2,z,w,top-bottom,d);
  }
  for(const side of [-1,1]){
    wall(side*22,0,.3,45,-3,10);
    wall(0,side*22,45,.3,-3,10);
    wall(side*1.52,-14,.38,.6,1.6,4.45,0x774533);
    add('box',0xffbf54,side*1.52,3.78,-14,.44,.14,.66);
    for(let i=0;i<9;i++){
      const x=side*(4+random()*3),z=3-i*2.8;
      const y=ground(x,z);
      wall(x,z,.47,.47,y-.5,y+3.5);
      add('trunk',0x593723,x,y+1.6,z,.26,3.8,.26);
      for(let n=0;n<3;n++)add('pine',n===2?0x419275:0x235951,x,y+2.4+n*1.1,z,1.55-n*.32,3,1.55-n*.32);
    }
  }
  // The fox fits under the lintel. The explorer must crouch.
  wall(0,-14,4.1,.68,3.19,3.67,0x865133);
  add('box',0x2a5854,0,3.76,-14,4.7,.18,1);
  for(let i=-1;i<=1;i++)add('box',0xffd36a,i*.32,3.44,-13.64,.14,.1,.06);
  wall(0,-4,3.4,.45,0,.49);
  add('log',0x794632,0,.23,-4,3.4,.26,.26);
  for(const x of [-1.7,1.7])add('log',0xfaca88,x,.23,-4,.02,.218,.218);
  for(let i=0;i<3;i++)wall(3,-4-i*.9,1.6,.9,-.4,.17*(i+1),0x8f8170);
  for(let i=0;i<160;i++){
    const x=random()*58-29,z=random()*58-29;
    if(Math.abs(x)<8&&Math.abs(z)<23)continue;
    const y=ground(x,z),s=.6+random()*1.2;
    if(Math.abs(x)<22&&Math.abs(z)<22)wall(x,z,.42*s,.42*s,y-.6,y+4*s);
    add('trunk',0x4c332c,x,y+s,z,.23*s,3*s,.23*s);
    for(let j=0;j<2;j++)add('pine',j?0x357564:0x234a49,x,y+(2+j*1.3)*s,z,1.5*s,3.5*s,1.5*s);
  }
  for(let i=0;i<32;i++)add('rock',0x748e98,random()*85-42,0,-31-random()*10,6,5+random()*12,6);
  for(let i=0;i<1100;i++){
    const x=random()*13-6.5,z=random()*31-23;
    if(Math.abs(x)<1.65)continue;
    const y=ground(x,z);
    if(i%6===0)add('rock',i%12?0xffd365:0xfff7d4,x,y+.16,z,.07,.065,.07);
    add('pine',i%3?0x699041:0xb8bd4e,x,y+.07,z,.09,.16+random()*.24,.09);
  }
  for(const [shape,items] of batches){
    const mesh=new T.InstancedMesh(shapes[shape],new T.MeshStandardMaterial({flatShading:true}),items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    floor.add(mesh);
  }
  floor.visible=false;
  const bench=new T.Group();
  scene.add(bench,floor);
  let active,shade,selection=0,framing=1;
  function follow(dt,snap){
    const scale=1+(framing-1)*(window.innerWidth<window.innerHeight?1:.52);
    active.follow(camera,dt,{view:first?'first':'third',snap,distance:3.6*scale,lift:1.15*scale});
  }
  const walker=Studio.character(), runner=Studio.character({skeleton:'quadruped'});
  for(const [rig,x] of [[walker,-1],[runner,1]]){
    const base=new T.Mesh(new T.CylinderGeometry(1,1,.1,48),
      new T.MeshStandardMaterial({color:0x55747a}));
    base.position.set(x,-.05,0);
    rig.group.position.x=x;
    rig.group.rotation.y=x*.85;
    shadow(rig,rig===runner);
    bench.add(base,rig.group);
  }
  function select(next,spec){
    active?.dispose();
    selection=next;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===next)));
    document.body.classList.toggle('playing',!!next);
    scene.background.set(next?0xffe8ba:0x26344a);
    scene.fog=next?new T.Fog(0xffe8ba,9,45):null;
    bench.visible=!next;
    floor.visible=!!next;
    if(next){
      active=Studio.player({ground,solids,character:spec??(next===1?{}:{skeleton:'quadruped'}),
        ...(next===2?{walk:.85,run:4.1}:{})});
      shade=shadow(active,next===2);
      scene.add(active.group);
      // Reserve room for wide silhouettes on portrait displays.
      framing=spec?Math.max(1,spec.height*(spec.details?.wings?1.14:spec.details?.cape?1:.78)):1;
      follow(0,true);
    }else{
      active=null;
      camera.position.set(0,1.65,-4.2);
      camera.lookAt(0,.76,0);
    }
  }
  // Prepare the trail before the first render, including paused inspections.
  const workshop=typeof characterWorkshop==='function'?characterWorkshop(scene,camera,
    spec=>select(spec.skeleton==='quadruped'?2:1,spec),
    ()=>{
      active?.dispose();
      active=null;
      floor.visible=bench.visible=false;
      document.body.classList.remove('playing');
    }):null;
  if(!workshop)select(1);
  return (dt,keys,tick)=>{
    if(workshop?.())return;
    const next=workshop?selection:keys.has('Digit1')?1:keys.has('Digit2')?2:keys.has('Digit0')?0:selection;
    const changed=selection!==next;
    if(changed)select(next);
    const switchView=keys.has('KeyV')&&!viewHeld;
    viewHeld=keys.has('KeyV');
    if(active){
      if(switchView){
        first=!first;
        viewButton.setAttribute('aria-pressed',String(first));
      }
      active.step(dt,active.input(keys));
      if(keys.has('KeyR')) active.reset();
      const pos=active.group.position;
      shade.position.y=.012+active.state.floor-pos.y;
      shade.visible=Math.abs(ground(pos.x,pos.z+.35)-ground(pos.x,pos.z-.35))<.03;
      follow(dt,switchView||changed||keys.has('KeyR'));
      const compact=matchMedia('(pointer:coarse)').matches;
      const message=pos.z>-2.2?(compact?'Drag to look · Push stick fully to run':'WASD move / V view · Drag to look · Shift run · Space jump · C duck'):
        pos.z>-4.5?'Jump over the log':pos.z>-10?'Follow the trail uphill':
        pos.z>-15?(next===1?'Hold Duck under the beam':'Walk under the beam'):'Reset to return to the trailhead';
      if(hint.textContent!==message)hint.textContent=message;
      return;
    }
    const mode=Math.floor(tick/150)%6;
    if(label.textContent!==modes[mode])label.textContent=modes[mode];
    const right=mode===4?1:0,crouch=mode===5;
    walker.step(dt,{forward:[0,1.3,2.9,4,0,.65][mode],right,crouch});
    runner.step(dt,{forward:[0,.8,1.9,4,0,.5][mode],right,crouch});
    if(keys.has('KeyR')){walker.reset();runner.reset();}
  };
},{controls:{preset:'player',buttons:[]}}).catch(console.error);

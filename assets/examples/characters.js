// Character comparison and woodland controller test.
Studio.start(({scene,camera,random,seed})=>{
  const T=Studio.THREE;
  scene.background=new T.Color(0x26344a);
  const sun=new T.DirectionalLight(0xffe7c5,3.7);
  sun.position.set(-8,17,-14);
  sun.target.position.set(0,0,-6);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-23,right:23,bottom:-23,top:23,near:.1,far:65});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.025;
  sun.shadow.intensity=.76;
  scene.add(sun,sun.target,new T.HemisphereLight(0xfffaff,0xc0c9ef,2.08));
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
  const sky=new T.Mesh(new T.SphereGeometry(180,40,20),
    new T.MeshBasicMaterial({side:T.BackSide,color:0x90cff4,fog:false}));
  sky.userData.studioSky='trail';
  floor.add(sky);
  // Separate visual variation from course layout and collision positions.
  const detail=Studio.random(seed^0x4859),trees=[];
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
    const color=new T.Color(path?0xb88653:0x68853d);
    color.multiplyScalar(.72+.35*random()+.15*Math.sin(x*.6+z));
    colors.push(color.r,color.g,color.b);
  }
  field.mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  field.mesh.material.vertexColors=true;
  field.mesh.receiveShadow=true;
  floor.add(field.mesh);
  const ground=(x,z)=>field.sample(x,z)?.height??hill(x,z);
  const batches=new Map(),object=new T.Object3D();
  const shapes={box:new T.BoxGeometry(),leaf:new T.OctahedronGeometry(1),
    log:new T.CylinderGeometry(1,1,1,10).rotateZ(Math.PI/2),
    rock:new T.IcosahedronGeometry(1),trunk:new T.CylinderGeometry(.78,1,1,8)};
  function add(shape,color,x,y,z,w,h,d,yaw=0,tilt=0){
    object.rotation.set(0,yaw,tilt,'YXZ');
    if(!batches.has(shape))batches.set(shape,[]);
    object.position.set(x,y,z);
    object.scale.set(w,h,d);
    object.updateMatrix();
    batches.get(shape).push([object.matrix.clone(),new T.Color(color)]);
  }
  function tree(x,y,z,h,r){
    const fir=detail()<.57;
    const palette=fir?[0x174c43,0x315d40,0x266454]:[0xa5ae39,0x689439,0xd58a27,0x86a737];
    trees.push({x,y,z,h,fir,color:palette[Math.floor(detail()*palette.length)]});
    const bark=fir?0x553729:0x72503a;
    add('trunk',bark,x,y+h*.33,z,r,h*.76,r);
    for(let j=0;j<5;j++){
      const a=j*2.4+h,reach=h*(fir ? .055 : .085);
      add('trunk',bark,x+Math.cos(a)*reach,y+h*((fir ? .32 : .43)+j*.055),z-Math.sin(a)*reach,
        r*.29,reach*3.1,r*.29,a,-.86);
    }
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
    for(let k=0;k<3;k++)add('rock',k===2?0x8a8774:0x605d54,side*1.52,1.7+k*.21,-14,.39,.23,.45);
    for(const y of [2.65,2.72,3.08,4.12])add('box',0xae8240,side*1.52,y,-14,.415,.05,.635);
    add('box',0x593926,side*1.9,3.04,-14,.14,1.14,.18,0,-side*.83);
    for(let i=0;i<9;i++){
      const x=side*(4+random()*3),z=3-i*2.8;
      const y=ground(x,z);
      wall(x,z,.47,.47,y-.5,y+3.5);
      tree(x,y,z,6.4+detail()*4,.26);
    }
  }
  // The fox fits under the lintel. The explorer must crouch.
  wall(0,-14,4.1,.68,3.19,3.67,0x865133);
  add('box',0x2a5854,0,3.76,-14,4.7,.18,1);
  for(let i=-1;i<=1;i++)add('box',0xffd36a,i*.32,3.44,-13.64,.14,.1,.06);
  for(let i=-13;i<=13;i++){
    const x=i*.17;
    add('box',i%3?0x416458:0x537562,x,3.91+.015*Math.cos(i*2),-14,.16,.12,1.08);
  }
  wall(0,-4,3.4,.45,0,.49);
  add('log',0x794632,0,.23,-4,3.4,.26,.26);
  for(let i=0;i<22;i++){
    const a=i*Math.PI/11;
    add('log',i%2?0x563322:0x975733,.04*Math.sin(i),.23+.247*Math.cos(a),-4+.247*Math.sin(a),3.22,.027,.027);
  }
  for(const x of [-1.7,1.7])add('log',0xfaca88,x,.23,-4,.02,.218,.218);
  for(let i=0;i<3;i++)wall(3,-4-i*.9,1.6,.9,-.4,.17*(i+1),0x8f8170);
  for(let i=0;i<160;i++){
    const x=random()*58-29,z=random()*58-29;
    if(Math.abs(x)<8&&Math.abs(z)<23)continue;
    const y=ground(x,z),s=.6+random()*1.2;
    if(Math.abs(x)<22&&Math.abs(z)<22)wall(x,z,.42*s,.42*s,y-.6,y+4*s);
    tree(x,y,z,7.2*s,.23*s);
  }
  Studio.forest(floor,trees);
  // Break up the close silhouettes with needles, light-catching leaf
  // clusters and small exposed roots. Keep one instanced ground batch.
  const foliage=Studio.random(seed^0x5972);
  for(const {x,y,z,h,fir,color} of trees){
    if(Math.abs(x)>8)continue;
    for(let j=0;j<7;j++){
      const a=j*2.4+h;
      add('trunk',0x654431,x+.29*Math.cos(a),y+.12,z-.29*Math.sin(a),.08,.89,.12,a,-1.07);
    }
    for(let j=0;j<180;j++){
      const a=foliage()*Math.PI*2,t=foliage();
      const radius=h*(fir ? .247-.2*t:.3*Math.sqrt(1-(t*2-1)**2))*(.83+foliage()*.25);
      const level=h*(fir ? .28+t*.67:.47+t*.48);
      const shade=new T.Color(color).multiplyScalar(.9+foliage()*1.55);
      add('leaf',shade,x+radius*Math.cos(a),y+level,z-radius*Math.sin(a),
        fir ? .21:.15,.038,.086,a,.2+foliage()*.65);
    }
  }
  for(let i=0;i<32;i++)add('rock',0x748e98,random()*85-42,0,-31-random()*10,6,5+random()*12,6);
  for(let i=0;i<1100;i++){
    const x=random()*13-6.5,z=random()*31-23;
    if(Math.abs(x)<1.65)continue;
    const y=ground(x,z);
    const h=.10+random()*.15;
    for(let j=0;j<7;j++){
      const a=j*2.4+i;
      add('leaf',[0x618738,0xaabd4c,0x426830][j%3],x+.085*Math.sin(a),y+h*.54,z+.085*Math.cos(a),
        .029,h*(.64+detail()*.46),.018,a,detail()*1.25-.62);
    }
    if(i%5===0){
      const petals=[0xffe6a4,0xffbd24,0xb095ef][i%3];
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4;
        add('leaf',petals,x+.05*Math.cos(a),y+h,z-.05*Math.sin(a),.056,.027,.038,a,.22);
      }
      add('rock',0xe69722,x,y+h+.015,z,.03,.025,.03);
    }
  }
  // Mossy stones, fallen leaves and gravel soften the trail edge.
  for(let i=0;i<1500;i++){
    const z=detail()*30-23,x=(detail()-.5)*6,y=ground(x,z);
    const s=.012+detail()**3*(Math.abs(x)>1.5 ? .14 : .045);
    add('leaf',[0xe1a44d,0x865532,0xc1935a,0x827965][i%4],x,y+.008,z,s*1.45,s*.31,s,detail()*6);
  }
  for(let i=0;i<74;i++){
    const x=(i%2?1:-1)*(3.8+detail()*4),z=detail()*31-24,r=.13+detail()*.53;
    add('rock',i%3?0x676e59:0x758046,x,ground(x,z),z,r,r*.72,r*.94,detail()*6);
  }
  for(const [shape,items] of batches){
    const mesh=new T.InstancedMesh(shapes[shape],new T.MeshStandardMaterial({flatShading:true}),items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=shape!=='leaf';mesh.receiveShadow=true;
    floor.add(mesh);
  }
  floor.visible=false;
  const bench=new T.Group();
  scene.add(bench,floor);
  let active,shade,selection=0,framing=1,guest;
  function release(){
    guest?.model.dispose();guest=null;
    active?.dispose();active=null;
  }
  function follow(dt,snap){
    const scale=1+(framing-1)*(window.innerWidth<window.innerHeight?1:.52);
    active.follow(camera,dt,{view:first?'first':'third',snap,distance:3.6*scale,lift:1.15*scale});
  }
  const explorer={style:'explorer',meshMode:'adventure'},fox={skeleton:'quadruped',meshMode:'adventure'};
  const walker=Studio.character(explorer), runner=Studio.character(fox);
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
    release();
    selection=next;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===next)));
    document.body.classList.toggle('playing',!!next);
    scene.background.set(next?0xffe8ba:0x26344a);
    scene.fog=next?new T.Fog(0xf4d6ae,9,52):null;
    bench.visible=!next;
    floor.visible=!!next;
    if(next){
      if(spec?.file){
        const {file,move}=spec;
        const model=Studio.creature(file.definition);
        guest={file,model,move,clip:spec.clip??0};
        spec={...fox,height:Math.max(.65,Math.min(2.4,model.spec.scale))};
        scene.add(model.group);
      }
      active=Studio.player({ground,solids,character:spec??(next===1?explorer:fox),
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
    spec=>select(spec.file||spec.skeleton==='quadruped'?2:1,spec),
    ()=>{
      release();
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
      if(guest){
        const {model,file,move}=guest;
        active.group.visible=false;model.group.visible=!first;
        model.group.position.copy(pos);model.group.rotation.copy(active.group.rotation);
        model.update(tick,move);
        Studio.applyPose(model.joints,Studio.samplePose(file.clips[guest.clip]?.frames,tick%180));
      }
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

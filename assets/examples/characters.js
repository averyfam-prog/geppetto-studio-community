// Character motion bench. Both rigs stay in place for inspection.
Studio.start(({scene,camera})=>{
  const T=Studio.THREE;
  scene.background=new T.Color(0x26344a);
  const sun=new T.DirectionalLight(0xffe7c5,2.6);
  sun.position.set(-3,6,-4);
  scene.add(sun,new T.HemisphereLight(0xfffaff,0xc0c9ef,1.7));
  const label=document.createElement('strong');
  const help=document.createElement('div');
  for(const item of [label,help]){
    item.style.cssText='position:fixed;left:50%;transform:translateX(-50%);text-align:center;width:max-content;max-width:96vw;pointer-events:none';
    document.body.append(item);
  }
  label.style.cssText+=';top:5%;color:#ffcf72;letter-spacing:.12em;text-transform:uppercase;font-size:clamp(12px,2vw,22px)';
  help.style.cssText+=';bottom:4%;background:#121c2be6;border-radius:8px;padding:8px 12px;font-size:clamp(11px,1.65vw,17px);line-height:1.6';
  help.innerText='1   Explorer     ·     2   Fox     ·     0   Compare';
  const modes=['Idle','Walk','Trot / Run','Gallop / Sprint','Sidestep / Strafe','Stalk / Crouch'];
  const disc=new T.CircleGeometry(1,32);
  const ink=new T.MeshBasicMaterial({color:0x132333,transparent:true,opacity:.35,depthWrite:false});
  function shadow(parent,animal){
    const shade=new T.Mesh(disc,ink);
    shade.rotation.x=-Math.PI/2;
    shade.position.y=.004;
    shade.scale.set(.32,animal ? .76 : .4,1);
    parent.group.add(shade);
  }
  const floor=new T.Group();
  const tiles=[0x45665f,0x52746a].map(color=>new T.MeshStandardMaterial({color}));
  const tile=new T.BoxGeometry(2,.1,2);
  for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++){
    const square=new T.Mesh(tile,tiles[(x+z)&1]);
    square.position.set(x*2,-.05,z*2);
    floor.add(square);
  }
  floor.visible=false;
  const bench=new T.Group();
  scene.add(bench,floor);
  const follow=Studio.chase(camera,{distance:3.6,height:1.8,lead:.6,lookHeight:.8,response:10});
  let active,selection=0;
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
  camera.position.set(0,1.65,-4.2);
  camera.lookAt(0,.76,0);
  return (dt,keys,tick)=>{
    const next=keys.has('Digit1')?1:keys.has('Digit2')?2:keys.has('Digit0')?0:selection;
    const changed=selection!==next;
    if(changed){
      active?.dispose();
      selection=next;
      help.innerText='1   Explorer     ·     2   Fox     ·     0   Compare'+(next?
        '\nW S   Move    ·    A D   Strafe    ·    Q E   Turn    ·    Left Shift   Sprint    ·    C   Crouch    ·    R   Reset':'');
      label.textContent=next===1?'Explorer':'Fox';
      bench.visible=!next;
      floor.visible=!!next;
      if(next){
        active=Studio.player(next===1?{}:{character:{skeleton:'quadruped'},walk:.85,run:4.1});
        shadow(active,next===2);
        scene.add(active.group);
      }else{
        active=null;
        camera.position.set(0,1.65,-4.2);
        camera.lookAt(0,.76,0);
      }
    }
    if(active){
      const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
      active.step(dt,{forward:axis('KeyW','KeyS'),right:axis('KeyD','KeyA'),
        steer:axis('KeyE','KeyQ'),sprint:keys.has('ShiftLeft'),crouch:keys.has('KeyC')});
      if(keys.has('KeyR')) active.reset();
      const pos=active.group.position;
      floor.position.set(4*Math.round(pos.x/4),0,4*Math.round(pos.z/4));
      follow(pos,active.heading,dt,changed||keys.has('KeyR'));
      return;
    }
    const mode=Math.floor(tick/150)%6;
    if(label.textContent!==modes[mode])label.textContent=modes[mode];
    const right=mode===4?1:0,crouch=mode===5;
    walker.step(dt,{forward:[0,1.3,2.9,4,0,.65][mode],right,crouch});
    runner.step(dt,{forward:[0,.8,1.9,4,0,.5][mode],right,crouch});
    if(keys.has('KeyR')){walker.reset();runner.reset();}
  };
},{controls:false}).catch(console.error);

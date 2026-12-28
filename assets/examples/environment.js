// Small offline comparison bench. No game rules or player controller.
Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE;
  camera.position.set(9,12,16);camera.lookAt(0,0,0);
  scene.background=new T.Color(0x172634);
  const sun=Studio.room.sun({span:30,direction:[.4,1,.15],power:3});
  const ground=Studio.relief({size:24,cells:120,color:0xc6dcef});
  ground.mesh.receiveShadow=true;
  const roof=new T.Mesh(new T.BoxGeometry(6,.3,5),new T.MeshStandardMaterial({color:0x13686e}));
  roof.position.set(0,3,0);
  const room=Studio.room({roof,width:6,height:3,depth:5,power:28});
  const weather=Studio.particles('snow',{seed,count:900,width:24,height:12});
  const spray=Studio.particles('spray',{seed,count:96,spread:3});
  scene.add(ground.mesh,new T.AmbientLight(0xcfeaff,.35),roof,room.light,sun,sun.target,weather.mesh,spray.mesh);
  for(const x of [-2.8,2.8])for(const z of [-2.3,2.3]){
    const column=new T.Mesh(new T.BoxGeometry(.28,3,.28),new T.MeshStandardMaterial({color:0x89572c}));
    column.position.set(x,1.5,z);column.castShadow=true;scene.add(column);
  }
  const audio=Assets.audio({seed});
  audio.bind();
  const materialAt=Studio.surfaces({select:x=>x<0?'ice':'snow'});
  const patrol=Studio.npc({x:5,z:6,route:[{x:5,z:-6},{x:-5,z:-6},{x:-5,z:6},{x:5,z:6}]});
  const marker=new T.Mesh(new T.ConeGeometry(.55,1.6,6).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:0xfc5c21}));
  marker.castShadow=true;scene.add(marker);
  const active={NPC:true,Roof:true,Shadow:true,Weather:true,Tracks:true};
  const panel=document.createElement('div');
  panel.style.cssText='position:fixed;bottom:14px;left:2%;right:2%;display:flex;gap:5px;flex-wrap:wrap;justify-content:center';
  document.body.append(panel);
  function button(label,action){
    const el=document.createElement('button');
    el.style.cssText='background:#142738;color:white;border:1px solid #92d9cf;border-radius:8px;padding:8px;font:14px system-ui';
    el.textContent=label;panel.append(el);
    el.onclick=()=>action(el);
  }
  function tracks(){
    ground.reset();
    if(active.Tracks)for(let i=-36;i<=36;i++){
      const z=i*.28;
      for(const offset of [-.55,.55])ground.stamp(-5+Math.sin(z*.6)+offset,z,{radius:.32,amount:.28});
    }
    ground.sync();
  }
  tracks();
  for(const name of Object.keys(active))button(name+' on',el=>{
    active[name]=!active[name];
    el.textContent=name+(active[name]?' on':' off');
    if(name==='Shadow')roof.castShadow=active.Shadow;
    if(name==='Weather')weather.intensity(+active.Weather);
    if(name==='Tracks')tracks();
  });
  for(const x of [-5,5])button(materialAt(x,0).id+' cue',()=>{
    const pos={x,y:1,z:0};
    spray.emit(pos,72);
    audio.fx('step',audio.spatial({x:0,y:1,z:0},pos,
      {pitch:materialAt(x,0).traction+ .65,occlusion:room.occlusion}));
  });
  return dt=>{
    marker.visible=active.NPC;
    if(active.NPC){
      const s=patrol.step(dt);
      marker.position.set(s.x,.75,s.z);
      marker.rotation.y=-s.yaw;
    }
    room.step(dt,{x:active.Roof?6:0,y:1,z:0});
    weather.step(dt,{x:0,y:4,z:0},.6);spray.step(dt);
  };
},{shadows:true,controls:false}).catch(e=>console.error(String(e.stack??e)));

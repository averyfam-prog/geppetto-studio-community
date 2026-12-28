// Neutral test tank. The two red targets sit at different optical depths.
Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE;
  const fog=Assets.make('underwater-haze',seed,{clarity:5});
  const lake=Assets.make('forest-pond',seed);
  const splash=Assets.make('water-splash',seed);
  lake.userData.fit({width:36,length:36,units:1});
  lake.userData.underside();
  scene.background=new T.Color('#b1d7dc');
  scene.add(fog,lake,splash);
  // Exercise a second depth-reading surface from the first frame onward.
  const pool=Assets.make('forest-pond',seed+1);
  pool.position.set(0,0.7,-9);
  scene.add(pool);
  const bed=new T.Mesh(new T.BoxGeometry(40,0.2,40),new T.MeshBasicMaterial({color:'#baae7b'}));
  bed.position.y=-3;
  scene.add(bed);
  for(const [x,z,s] of [[-0.9,2,0.75],[4,-5,3]]){
    const m=new T.Mesh(new T.BoxGeometry(s,s,s),new T.MeshBasicMaterial({color:'#ff2000'}));
    m.position.set(x,-1.4,z);
    scene.add(m);
  }
  splash.userData.reset();
  camera.position.set(0,2,4);
  fog.userData.follow(camera,0);
  return (dt,keys,tick)=>{
    camera.position.set(0,2-3.4*T.MathUtils.smoothstep(tick,60,140),4);
    camera.lookAt(0,-1.4+10*T.MathUtils.smoothstep(tick,180,240),-2);
    lake.userData.update(tick);
    pool.userData.update(tick);
    if(tick===5) splash.userData.burst(0,0,tick,lake);
    splash.userData.update(tick);
    fog.userData.update(tick);
    fog.userData.follow(camera,lake);
  };
});

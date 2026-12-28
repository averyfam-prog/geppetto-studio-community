// Studio fixture. Inspect shallow and deep water, varied shore slopes and reflected markers.
Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE;
  scene.background=new T.Color('#a6cfdf');
  scene.add(new T.HemisphereLight(0xfff8e1,0x8096b3,1.5));
  const light=new T.DirectionalLight(0xffdda9,2.2);
  light.position.set(-1,1.6,-4);
  scene.add(light);
  const sky=Assets.make('solar-sky',seed,{altitude:0.61});
  sky.scale.set(5,5,1);
  sky.position.set(0,0,-9);
  scene.add(sky);
  const land=Assets.make('river-valley',seed,{bend:0.5,relief:1.3,channel:0.75,low:'#abaa77'});
  land.scale.set(1.6,1.4,2);
  land.position.set(0,-0.34,0);
  scene.add(land);
  const ridge=Assets.make('folded-ridge',seed,{width:14,height:2.2});
  ridge.position.set(0,-0.12,-4.9);
  scene.add(ridge);
  const water=Assets.make('alpine-lake',seed);
  water.scale.set(1.3,1,1.6);
  water.userData.configure({sun:light.position.toArray()});
  scene.add(water);
  camera.position.set(0,1.14,3.2);
  camera.lookAt(0,0.06,-0.8);
  return (dt,keys,tick)=>{
    water.userData.update(tick);
    sky.userData.update(tick);
  };
});

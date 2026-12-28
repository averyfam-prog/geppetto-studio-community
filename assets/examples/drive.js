// Interactive preset inspector. Select with ?vehicle=truck&layout=field
Studio.start(({scene,camera,seed})=>{
  const D=Assets.drive,params=new URLSearchParams(location.search);
  const road=D.venue(scene,seed,{layout:params.get('layout')||'ridge'});
  const car=D.vehicle(params.get('vehicle')||'coupe',road);
  scene.add(car.group);
  const follow=D.chase(camera,road);
  follow(car.state,true);
  road.update(0,camera);
  window.driveState=car.state;
  return (dt,keys,tick)=>{
    const restart=keys.has('KeyR');
    follow(restart?car.reset():car.step(D.controls(keys),dt),restart);
    road.update(tick,camera);
  };
});

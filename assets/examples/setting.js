// A portable version of a field-guide preset. No separate gallery dependencies.
Studio.start(({scene,camera,seed})=>{
  const id=new URLSearchParams(location.search).get('preset')||'tropical-lagoon';
  const mood=new URLSearchParams(location.search).get('mood')||'natural';
  const setting=Assets.waterscape(id,seed,{}, {buoy:true,mood});
  scene.add(setting);
  setting.userData.frame(camera);
  return (dt,keys,tick)=>setting.userData.update(tick);
});

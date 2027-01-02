// Preserve the mounted world, including terrain, trees, sky, water and light.
// Add actors after mount. Replace only the camera framing when adding controls.
// Use contract Studio.flight and contract Studio.chase for a flying player.
Studio.start(({scene,camera,seed})=>{
  const q=new URLSearchParams(location.search);
  const group=Assets.world(q.get('world')??'swiss-alps',seed,{mood:q.get('mood')??'daylight'});
  const w=group.userData;
  w.mount(scene,camera);
  w.frame(camera);
  return (dt,keys,tick)=>{
    // Move actors and camera here, then keep world streaming around the camera.
    w.update(tick,camera.position);
  };
});

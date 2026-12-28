// Static inspection view. The same world runs independently of this camera.
Studio.start(({scene,camera,seed})=>{
  const q=new URLSearchParams(location.search);
  const group=Assets.world(q.get('world')??'swiss-alps',seed,{mood:q.get('mood')??'daylight'});
  const w=group.userData;
  w.mount(scene,camera);
  w.frame(camera);
  return (dt,keys,tick)=>w.update(tick,camera.position);
});

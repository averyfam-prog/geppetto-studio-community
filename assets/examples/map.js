Studio.start(({scene,camera,seed})=>{
  const query=new URLSearchParams(location.search);
  const id=query.get('world')??'river-country';
  const group=Assets.world(id,seed,{density:0.32,mood:query.get('mood')??'daylight'});
  const w=group.userData;
  w.mount(scene,camera);
  const center=w.routeAt(0);
  const focus=w.mapView(camera,center.x,center.z,2*w.tile);
  w.update(0,focus);
  report.pick=w.pick(camera,0.5,0.5);
  return (dt,keys,tick)=>w.update(tick,focus);
},{orthographic:true});

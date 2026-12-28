// Optical test. Only the marker can supply red pixels. Its reflected footprint
// on y=0 is one fifth of the distance from the marker to the camera in XZ.
Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE;
  const surface=Assets.make('alpine-lake',seed,{swell:0,ripples:0,foam:0,reflection:1});
  const marker=new T.Mesh(new T.BoxGeometry(0.56,0.6,0.56),
    new T.MeshBasicMaterial({color:'#ff0000'}));
  const bottom=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({color:'#304754'}));
  bottom.rotation.x=-Math.PI/2;
  bottom.rotation.z=0.1;
  bottom.position.y=-1;
  scene.background=new T.Color('#123859');
  scene.add(surface,marker,bottom);
  marker.position.set(0,0.5,0);
  camera.position.set(0,2,4);
  camera.lookAt(0,0,0);
  surface.userData.configure({sun:[0,2,-4],glint:0});
  if(new URLSearchParams(location.search).has('inspect')){
    window.refractionTest=refraction=>{
      marker.position.y=-0.32;
      surface.userData.configure({refraction,reflectionEvery:1});
      surface.userData.clearImpacts();
      surface.userData.impact(0,0.54,0,2.5);
      surface.userData.update(14);
    };
    window.cadence=(tick,yaw=0,every=0)=>{
      if(every) surface.userData.configure({reflectionEvery:every});
      surface.userData.update(tick);
      camera.lookAt(yaw,0,0);
    };
    window.layerCheck=enabled=>{
      camera.layers.enable(1);
      marker.layers.set(1);
      surface.userData.reflectionLayers(camera,enabled?3:1);
    };
    window.opticalProbe=(mode,x,glint=0)=>{
      surface.userData.inspect(mode);
      surface.userData.configure({glint});
      marker.visible=x!==null;
      if(marker.visible) marker.position.x=x;
    };
    window.waterImpulse=(tick,strength)=>{
      surface.userData.clearImpacts();
      surface.userData.impact(0,0,0,strength);
      surface.userData.update(tick);
    };
  }
  return (dt,keys,tick)=>surface.userData.update(tick);
});

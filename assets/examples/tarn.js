// A reflective alpine pond. No game logic or external assets.
Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE, moving=[];
  camera.position.set(0,1.4,5);
  camera.lookAt(0,1,0);
  scene.background=new T.Color('#553c69');
  scene.add(new T.HemisphereLight(0xffd8cb,0x927d99,1.25));
  const sun=new T.DirectionalLight(0xffb580,2.3);
  sun.position.set(-3,5,-4);
  scene.add(sun);
  function place(id,params,x,y,z,sx,sy=sx,sz=sx){
    const obj=Assets.make(id,seed,params);
    obj.position.set(x,y,z);
    obj.scale.set(sx,sy,sz);
    scene.add(obj);
    if(obj.userData.update) moving.push(obj);
  }
  place('solar-sky',{altitude:0.66,radius:0.06,haze:2,sky:'#433672'},0,0,-11,5.5);
  place('folded-ridge',{width:14,height:2.5,rock:'#53476a',snow:'#ffa990'},0,-0.15,-7,1.85,1,1);
  place('valley-fog',{density:1.4, mist:'#dd8ca3',height:0.55},0,0.9,-5,3.6,1.6,1);
  place('spruce-grove',{width:16,height:1.2,density:26,needles:'#153040',tips:'#504058'},0,-0.12,-3.7,1,1,0.65);
  place('planar-mirror',{markers:0,reflectance:0.8,tint:'#22294e'},0,0,0,3,1,2.6);
  place('river-valley',{bend:0.4,channel:0.7,relief:1.1,bank:'#796177',high:'#234047'},0,-0.09,0.4,1.55,1,1.5);
  place('vortex-field',{count:100,rise:0.2,swirl:0.5,base:'#ffb262',tip:'#fff69f'},-0.2,0.65,0.8,0.48,0.31,0.5);
  return (dt,keys,tick)=>moving.forEach(group=>group.userData.update(tick));
});

// View-only component study. Select a fixed camera to inspect scale and materials.
Studio.start(({scene,camera,seed})=>{
  const params=new URLSearchParams(location.search);
  const v=Studio.village({seed,season:params.get('season')||'summer'});
  scene.add(v.group);scene.fog=v.fog;
  const poses={
    Street:[0,1.73,22,0,2,-9],Roofline:[26,22,36,0,5,-5],
    Cottage:[-.5,1.75,16,-7,2.3,14],Hearth:[-6.38,1.66,14,-10,1.25,14],
    Hills:[-4,3,-46,14,15,-122]
  };
  const bar=document.createElement('div');
  bar.style.cssText='position:fixed;bottom:4%;display:flex;flex-wrap:wrap;gap:6px;justify-content:center';
  document.body.append(bar);
  function show(name){
    const [x,y,z,a,b,c]=poses[name];
    camera.position.set(x,y,z);camera.lookAt(a,b,c);
  }
  for(const name in poses){
    const button=document.createElement('button');
    button.textContent=name;
    button.style.cssText='border:1px solid #e7c489;border-radius:6px;padding:9px 14px;background:#21252aed;color:#fff5df';
    button.onclick=()=>show(name);bar.append(button);
  }
  show('Street');
  return dt=>v.step(dt,camera.position);
},{shadows:true,controls:false});

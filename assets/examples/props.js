Studio.start(({scene,camera,seed})=>{
  const T=Studio.THREE;
  scene.background=new T.Color('#acc9db');
  const key=new T.DirectionalLight(0xffebc9,2.3);
  key.position.set(-6,9,5);
  scene.add(key,new T.HemisphereLight(0xfff8eb,0x988680,1.9));
  const menu=document.createElement('section');
  menu.style.cssText='position:fixed;left:16px;top:16px;padding:15px;background:#0b2230ed;border-radius:10px;color:white;font:14px system-ui;max-width:76vw;';
  document.body.append(menu);
  menu.textContent='Scenery study';
  function field(label,node){
    const row=document.createElement('label');row.textContent=label;
    row.style.cssText='display:flex;justify-content:space-between;gap:1em;margin-top:10px';
    row.append(node);menu.append(row);return node;
  }
  const kind=field('Family',document.createElement('select'));
  for(const name of Studio.propKinds)kind.add(new Option(name,name));
  function range(label,max,value){
    const el=field(label,document.createElement('input'));
    el.type='range';el.min=1;el.max=max;el.value=value;return el;
  }
  const count=range('Count',120,1),wind=range('Wind',100,45);
  const stats=document.createElement('p');menu.append(stats);
  const finish=field('Finish',document.createElement('select'));
  for(const key of ['original','light','rich'])finish.add(new Option(key,key));
  const libraries={light:Studio.materialLibrary({seed,light:true,size:128}),rich:Studio.materialLibrary({seed})};
  let batch;
  function refresh(){
    batch?.dispose();
    const start=performance.now(),n=Number(count.value),side=Math.ceil(Math.sqrt(n));
    const size=['island','coastal-fort'].includes(kind.value)?23:['path','bridge','dock','jetty','cliff'].includes(kind.value)?12:7;
    batch=Studio.scenery(Array.from({length:n},(_,i)=>({kind:kind.value,
      x:(i%side-(side-1)/2)*size,z:(Math.floor(i/side)-(side-1)/2)*size})),{seed,wind:wind.value/100,materials:libraries[finish.value],light:finish.value==='light'});
    scene.add(batch.group);
    const cost=performance.now()-start;
    stats.textContent=n+' props / '+batch.group.children.length+' batches / '+cost.toFixed(1)+' ms build';
    const r=size*side*Math.max(1,.91/camera.aspect);
    camera.position.set(r*.64,r*.58,r*1.23);camera.lookAt(0,n===1?batch.sockets.get('0').y*.4:1,0);
  }
  menu.oninput=refresh;
  addEventListener('resize',refresh);
  refresh();
  return (_,keys,tick)=>batch.update(tick);
},{controls:{touch:false,fit:true},style:'classic'});

// Seeded scene study. Rebuild from URL settings to compare generated resources without stale caches.
const query=new URLSearchParams(location.search);
const preset=query.get('preset')||'twilight-harbor';
const quality=query.get('finish')||'rich';
const light=quality==='light',classic=quality==='original';
const hour=query.get('hour')||'';
const settings=Studio.climate({preset,light,...(hour?{hour:Number(hour)}:{})});
const controls=document.createElement('details');
controls.style.cssText='position:fixed;bottom:14px;left:14px;z-index:90;background:#091828ed;color:#f6e3c9;padding:14px;border:1px solid #e6bc7a77;border-radius:12px;font:14px/1.5 system-ui;max-height:70vh;overflow:auto;max-width:80vw';
document.body.append(controls);
const add=(type,parent,text)=>{
  const el=document.createElement(type);el.textContent=text;parent.append(el);return el;
};
add('summary',controls,'Harbor laboratory');
const form=add('form',controls,'');
function row(label){
  const line=add('label',form,label);
  line.style.cssText='display:flex;justify-content:space-between;gap:12px;margin:6px 0';return line;
}
function menu(name,label,values,current){
  const el=add('select',row(label),'');
  for(const value of values)add('option',el,value);
  el.name=name;el.value=current;return el;
}
const sky=menu('preset','Climate',['twilight-harbor','tropical-noon','storm-squall','alpine-dawn','forest-clearing','rainy-city'],preset);
menu('finish','Finish',['original','light','rich'],quality);
const matched=menu('pixels','Render resolution',['preset','1080p'],query.get('pixels')||'preset');
const pose=menu('pose','Camera',['breakwater','deck','market','island','street','route'],query.get('pose')||'breakwater');
const time=menu('hour','Daylight hour',['',...Array.from({length:24},(_,i)=>String(i))],hour);
time.options[0].textContent='Preset';
const environment={preset,light,...(hour?{hour:Number(hour)}:{})};
const wear={seed:Number(query.get('seed')??42),light,size:light?128:256};
const seed=add('input',row('Seed'),'');seed.type='number';seed.name='seed';seed.value=wear.seed;
for(const [name,label,max,initial] of [
  ['scatter','Sky scattering',1],['grade','Color grade',1],['sun','Sun elevation',1],['cloud','Cloud cover',1],['fog','Coastal mist',.025],
  ['humidity','Humidity',1],['wind','Wind',1],['rain','Rain',1],['roughness','Water roughness',1],
  ['exposure','Exposure',2],['bloom','Glow',1],['age','Age',1,.6],['salt','Salt',1,.35],
  ['moisture','Moisture',1,.2],['damage','Damage',1,.15]]){
  const line=row(label),field=add('input',line,''),out=add('output',line,'');
  field.type='range';field.max=max;field.step=max/100;field.min=0;field.name=name;
  field.value=query.get(name)??initial??settings[name];
  field.oninput=()=>{out.value=field.value};field.oninput();
  (initial===undefined?environment:wear)[name]=Number(field.value);
}
time.onchange=()=>{
  const field=form.elements.namedItem('sun');
  field.value=Studio.climate({preset:sky.value,...(time.value?{hour:Number(time.value)}:{})}).sun;
  field.oninput();
};
sky.onchange=()=>{
  time.value='';
  const next=Studio.climate({preset:sky.value});
  for(const key of Object.keys(environment)){
    const slider=form.elements.namedItem(key);
    if(slider?.type==='range'){slider.value=next[key];slider.oninput()}
  }
};
add('button',form,'Apply and restart');
const compare=add('button',form,classic?'Show rich finish':'Compare original');
compare.type='button';
compare.onclick=()=>{form.elements.namedItem('finish').value=classic?'rich':'original';form.requestSubmit()};
form.onsubmit=e=>{
  e.preventDefault();
  const params=new URLSearchParams(new FormData(form));
  params.set('panel','1');params.set('profile','1');location.search=params.toString();
};
controls.open=query.has('panel');
const notes=add('details',controls,'');
add('summary',notes,'How to compare');
add('p',notes,'Use the same seed, pose and resolution. Route cycles through the harbor in 3,600 ticks. Humidity increases fog density by up to 75% and increases scattering. High mist can hide the island. Rich WebGPU isolates glow from lights. Light and WebGL2 omit the glow pass. CPU and GPU medians describe the last 120 frames.').style.maxWidth='270px';
const stats=add('output',controls,'');
stats.style.cssText='display:block;max-width:290px;margin-top:10px';
const frames=()=>window.report.frames.slice(-120);
setInterval(()=>{
  const median=key=>{
    const data=frames().map(f=>f[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    return data[Math.floor(data.length/2)]?.toFixed(2)??'n/a';
  };
  stats.textContent=[report.backend,report.resolution?.join(' x '),'CPU '+median('cpu')+' ms','GPU '+median('gpu')+' ms',
    'First picture '+Math.round(report.firstPictureMs)+' ms',
    'Build '+Math.round(report.sceneBuildMs)+' ms','Compile '+Math.round(report.compileMs)+' ms',
    ...(frames().at(-1)?.draws?[frames().at(-1).draws+' draws',frames().at(-1).triangles+' triangles',
      'Tracked '+Math.round(frames().at(-1).estimatedBytes/1048576)+' MiB']:['Apply to profile'])].join(' / ');

},500);
const materials=classic?null:Studio.materialLibrary(wear);
Studio.start(ctx=>{
  let vessel;
  const run=Studio.mountVoyage(ctx,{materials,environment:classic?null:environment,
    setup({ui,ship}){
      ui.banner.parentElement.hidden=true;
      vessel=ship;
    }});
  // Keep the laboratory at the same camera pose while editing.
  controls.addEventListener('keydown',e=>e.stopPropagation());
  const views={street:[0,3,16,0,2,1],breakwater:[15,9,58,-3,4,21],deck:[-2,3.8,43,-5,5,25],market:[2,2,26,0,2,12],island:[60,17,155,0,8,0]};
  const camera=Object.hasOwn(views,pose.value)?views[pose.value]:views.breakwater;
  const path=[views.breakwater,views.deck,views.market,views.street,views.market,views.deck,views.breakwater,views.island];
  return (dt,input,tick)=>{
    run(dt,new Set(),tick);
    vessel.userData.sails(true);
    let frame=camera;
    if(pose.value==='route'){
      const t=(tick%3600)*path.length/3600,i=Math.floor(t),s=t-i;
      const blend=s*s*(3-2*s);
      frame=path[i].map((v,k)=>v+(path[(i+1)%path.length][k]-v)*blend);
    }
    ctx.camera.position.set(...frame.slice(0,3));ctx.camera.lookAt(...frame.slice(3));
  };
},{style:'cinematic',quality:light&&matched.value==='preset'?'mobile':'high',controls:false});

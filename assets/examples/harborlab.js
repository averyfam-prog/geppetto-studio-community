// Seeded scene study. Rebuild from URL settings to compare generated resources without stale caches.
const query=new URLSearchParams(location.search);
const preset=query.get('preset')||'twilight-harbor';
const quality=query.get('finish')||'rich';
const light=quality==='light',classic=quality==='original';
const settings=Studio.climate({preset,light});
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
const sky=menu('preset','Climate',['twilight-harbor','tropical-noon','storm-squall'],preset);
menu('finish','Finish',['original','light','rich'],quality);
const pose=menu('pose','Camera',['breakwater','deck','market','island'],query.get('pose')||'breakwater');
const environment={preset,light};
const wear={seed:Number(query.get('seed')??42),light,size:light?128:256};
const seed=add('input',row('Seed'),'');seed.type='number';seed.name='seed';seed.value=wear.seed;
for(const [name,label,max,initial] of [
  ['sun','Sun elevation',1],['cloud','Cloud cover',1],['fog','Coastal mist',.025],
  ['wind','Wind',1],['rain','Rain',1],['roughness','Water roughness',1],
  ['exposure','Exposure',2],['bloom','Glow',1],['age','Age',1,.6],['salt','Salt',1,.35],
  ['moisture','Moisture',1,.2],['damage','Damage',1,.15]]){
  const line=row(label),field=add('input',line,''),out=add('output',line,'');
  field.type='range';field.max=max;field.step=max/100;field.min=0;field.name=name;
  field.value=query.get(name)??initial??settings[name];
  field.oninput=()=>{out.value=field.value};field.oninput();
  (initial===undefined?environment:wear)[name]=Number(field.value);
}
sky.onchange=()=>{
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
  params.set('panel','1');location.search=params.toString();
};
controls.open=query.has('panel');
const stats=add('output',controls,'');
stats.style.cssText='display:block;max-width:290px;margin-top:10px';
const frames=()=>window.report.frames.slice(-120);
setInterval(()=>{
  const median=key=>{
    const data=frames().map(f=>f[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    return data[Math.floor(data.length/2)]?.toFixed(2)??'n/a';
  };
  stats.textContent=[report.backend,report.resolution?.join(' x '),'CPU '+median('cpu')+' ms','GPU '+median('gpu')+' ms',
    'First picture '+Math.round(report.firstPictureMs)+' ms'].join(' / ');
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
  const views={breakwater:[15,9,58,-3,4,21],deck:[-2,3.8,43,-5,5,25],market:[2,2,26,0,2,12],island:[60,17,155,0,8,0]};
  const camera=Object.hasOwn(views,pose.value)?views[pose.value]:views.breakwater;
  return (dt,input,tick)=>{
    run(dt,new Set(),tick);
    vessel.userData.sails(true);
    ctx.camera.position.set(...camera.slice(0,3));ctx.camera.lookAt(...camera.slice(3));
  };
},{style:'cinematic',quality:light?'mobile':'high',controls:false});

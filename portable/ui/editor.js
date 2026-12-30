'use strict';
const $=id=>document.getElementById(id);
const key=location.hash.slice(1)||sessionStorage.getItem('editor');
sessionStorage.setItem('editor',key);
history.replaceState(null,'','/');
const draft=new Map();
let previewReady=false,data,current,view='play',busy=false,conflict=false,serial=0,timer;
const changes=()=>[...draft.values()];
const title=key=>key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function status(message,error=false){
  $('status').textContent=message;
  $('status').className=error?'error':'';
}
async function request(action){
  const res=await fetch('/edit',{method:'POST',headers:{'content-type':'application/json','x-editor':key},
    body:JSON.stringify({action,revision:data?.revision,changes:changes()})});
  const value=await res.json();
  if(!res.ok)throw Error(value.error);
  return value;
}
function controls(){
  $('save').disabled=busy||conflict||!draft.size||!previewReady;
  for(const name of ['undo','redo','test'])$(name).disabled=busy||conflict||!!draft.size||!data;
  $('reload').disabled=busy;
  $('controls').inert=busy;
  $('variations').inert=!data||busy||conflict;
  $('save').textContent=draft.size===1&&draft.has('seed')?'Keep seed':'Save changes';
  $('diff').textContent=draft.size?JSON.stringify(changes(),null,2):'No pending edits';
  $('caption').textContent=draft.size?(previewReady?'Draft':'Last valid preview'):'Preview';
  $('compare').disabled=$('play').disabled=$('sea').disabled=$('street').disabled=!data;
  if(data&&(!draft.size||previewReady))$('caption').textContent+=' / Seed '+selected();
}
const recent=[];
const selected=()=>draft.get('seed')?.value??data.seed;
function seedPanel(){
  const n=selected();
  $('seed').value=n;
  $('savedSeed').textContent='Saved '+data.seed;
  $('savedSeed').disabled=n===data.seed;
  $('savedCaption').textContent='Saved / Seed '+data.seed;
  const list=$('recent');
  list.replaceChildren();
  const options=recent.filter(v=>v!==data.seed);
  if(options.length)list.append(make('span','Recent'));
  for(const value of options){
    const b=make('button',String(value));
    b.setAttribute('aria-pressed',value===n);
    b.onclick=()=>chooseSeed(value);
    list.append(b);
  }
}
function remember(n){
  if(recent.includes(n))recent.splice(recent.indexOf(n),1);
  recent.unshift(n);
  recent.length=Math.min(7,recent.length);
}
function chooseSeed(n){
  if(!data||busy||conflict||!Number.isInteger(n)||n<0||n>4294967295)return;
  if(n===selected()){seedPanel();return;}
  remember(n);
  if(n===data.seed)draft.delete('seed');
  else draft.set('seed',{path:'seed',value:n});
  seedPanel();
  // The player accepts a seed at startup. Reuse the current build, even
  // with other staged edits, instead of compiling again for each choice.
  if([...draft.keys()].every(k=>k==='seed')){
    ++serial;clearTimeout(timer);current=data.url;previewReady=true;
  }
  controls();
  if(!previewReady)return;
  frames();
  status(draft.size===0?'Saved variation':draft.size===1&&draft.has('seed')?
    'Preview only. Choose Keep seed to save this variation.':'Save changes to keep this variation and your edits.');
}
$('choose').onsubmit=e=>{e.preventDefault();chooseSeed($('seed').valueAsNumber);};
$('shuffle').onclick=()=>{
  let n;
  do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n===data.seed||recent.includes(n));
  chooseSeed(n);
};
$('savedSeed').onclick=()=>chooseSeed(data.seed);
function frames(){
  const suffix=view==='sea'?'?inspect&atSea':view==='street'?'?inspect&street':'';
  const saved=$('before').querySelector('iframe');
  $('before').hidden=!$('compare').checked;
  const url=$('compare').checked?data.url+suffix:'about:blank';
  if(saved.src!==url)saved.src=url;
  const preview=current+suffix+(suffix?'&':'?')+'seed='+selected();
  if($('preview').src!==preview)$('preview').src=preview;
}
function stage(path,value,original,remove=false){
  if((remove&&original===undefined)||(!remove&&JSON.stringify(value)===JSON.stringify(original)))draft.delete(path);
  else draft.set(path,remove?{path,remove:true}:{path,value});
  previewReady=false;
  const id=++serial;
  clearTimeout(timer);
  controls();
  if(conflict)return;
  if(!draft.size){current=data.url;frames();status('No pending changes');return;}
  status('Building preview...');
  timer=setTimeout(async()=>{
    try{
      const result=await request('preview');
      if(id!==serial||conflict)return;
      current=result.url;previewReady=true;controls();frames();
      status('Preview ready \u00b7 Save to keep '+draft.size+' edit'+(draft.size===1?'':'s'));
    }catch(e){if(id===serial)status(e.message,true);}
  },350);
}
function field(parent,path,schema,value,original,required){
  const kind=schema.type;
  const parts=path.split('.');
  const label=make('label',/^\d+$/.test(parts.at(-1))?title(parts.at(-2))+' '+(Number(parts.at(-1))+1):title(parts.at(-1)));
  const head=make('div'),row=make('div'),group=make('div');
  head.className='field';row.className='value';
  group.dataset.setting=path.toLowerCase();
  const reset=make('button','Reset');
  reset.setAttribute('aria-label','Reset '+path);
  label.htmlFor='field-'+path;
  head.append(label,reset);group.append(head,row);parent.append(group);
  const input=make(schema.enum?'select':'input');
  input.id=label.htmlFor;
  input.title=schema.description||path;
  const numeric=kind==='number'||kind==='integer';
  let range;
  if(schema.enum){
    for(const item of schema.enum)input.add(new Option(title(item),item));
    if(value===undefined)input.add(new Option('Default',''),0);
  }else if(numeric){
    input.type='number';
    input.min=schema.minimum;input.max=schema.maximum;
    input.step=kind==='integer'?'1':'any';
    if(Number.isFinite(schema.minimum)&&Number.isFinite(schema.maximum)){
      range=make('input');range.type='range';range.min=input.min;range.max=input.max;
      range.step=kind==='integer'?1:.001;range.setAttribute('aria-label',label.textContent+' slider');
      range.oninput=()=>{input.value=range.value;input.oninput();};
      row.append(range);
    }
  }else if(kind==='boolean')input.type='checkbox';
  else if(schema.pattern?.startsWith('^#'))input.type='color';
  else input.type='text';
  row.append(input);
  const display=v=>{
    if(kind==='boolean')input.checked=!!v;
    else input.value=v??'';
    if(range)range.value=input.value;
  };
  display(value);
  input.oninput=()=>{
    if(range)range.value=input.value;
    const next=numeric?input.valueAsNumber:kind==='boolean'?input.checked:input.value;
    if(schema.enum&&next===''){reset.click();return;}
    stage(path,next,original);
  };
  reset.onclick=()=>{
    if(required){display(original);stage(path,original,original);}
    else{display(schema.default);stage(path,null,original,true);}
  };
}
function panels(){
  const root=$('controls');root.replaceChildren();
  function walk(schema,effective,raw,prefix,container){
    if(raw?.$module){
      container.append(make('p','Shared module \u00b7 '+raw.$module));
      return;
    }
    const fields=schema.properties??{};
    const keys=new Set([...Object.keys(fields),...Object.keys(raw??{}),...Object.keys(effective??{})]);
    for(const key of keys){
      if(['template','schemaVersion','seed'].includes(key))continue;
      const child=fields[key]??schema.items??schema.additionalProperties;
      if(!child||typeof child!=='object')continue;
      const path=prefix?prefix+'.'+key:key;
      const value=effective?.[key]??raw?.[key];
      if(child.type==='object'||child.type==='array'){
        if(!value&&!child.properties)continue;
        const panel=make('details');
        panel.append(make('summary',title(key)));
        panel.open=['ocean','economy'].includes(path);
        walk(child,value,raw?.[key],path,panel);
        if(panel.childElementCount>1)container.append(panel);
      }else if(child.type&&child.const===undefined){
        field(container,path,child,value,raw?.[key],!!schema.required?.includes(key)||schema.type==='array');
      }
    }
  }
  walk(data.schema,data.game,data.value,'',root);
  filter();
}
function filter(){
  const text=$('search').value.toLowerCase().replaceAll(' ','');
  for(const group of document.querySelectorAll('[data-setting]'))group.hidden=!group.dataset.setting.includes(text);
  for(const panel of $('controls').querySelectorAll('details')){
    panel.hidden=!!text&&!panel.querySelector('[data-setting]:not([hidden])');
    if(text&&!panel.hidden)panel.open=true;
  }
}
async function run(action){
  if(busy)return;
  if(action==='read'&&draft.size&&!confirm('Discard pending edits and reload the file?'))return;
  ++serial;clearTimeout(timer);busy=true;controls();
  status(action==='test'?'Testing a fresh build...':'Reading project...');
  try{
    const result=await request(action);
    if(action==='test'){
      status('Test passed \u00b7 '+result.destination);
      return;
    }
    if(data)remember(data.seed);
    data=result;current=data.url;draft.clear();conflict=false;
    $('category').textContent=data.game.template+'   /   Seed '+data.seed;
    $('title').textContent=data.game.title;
    $('street').hidden=$('sea').hidden=data.game.template!=='voyage';
    remember(data.seed);seedPanel();
    panels();frames();
    status('Saved \u00b7 '+data.revision.slice(0,10));
  }catch(e){status(e.message,true);}
  finally{busy=false;controls();}
}
for(const action of ['save','undo','redo','test'])$(action).onclick=()=>run(action);
$('reload').onclick=()=>run('read');
$('compare').onchange=frames;
$('search').oninput=filter;
for(const name of ['sea','play','street'])$(name).onclick=()=>{
  if(!data)return;
  view=name;
  for(const id of ['sea','play','street'])$(id).setAttribute('aria-pressed',id===view);
  frames();
};
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();$('save').click();}
});
setInterval(async()=>{
  if(!data||busy||conflict)return;
  const previous=data;
  try{
    if((await request('check')).revision!==previous.revision&&data===previous&&!busy){
      conflict=true;controls();status('Project changed outside this editor. Reload to see the new version.',true);
    }
  }catch(e){if(!busy)status(e.message,true);}
},2200);
run('read');

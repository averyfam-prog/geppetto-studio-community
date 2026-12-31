// A separate panel keeps legacy Workshop body files and presets intact.
function creaturePanel({ui,scene,camera}){
  const panel=ui.querySelector('#creatures');
  const group=new Studio.THREE.Group();
  scene.add(group);
  let current,rig;
  const fields={};
  const title=s=>s[0].toUpperCase()+s.slice(1);
  function control(id,type,options){
    const label=document.createElement('label');
    label.textContent=title(id);
    const node=document.createElement(options?'select':'input');
    if(options)for(const option of options)node.add(new Option(title(option),option));
    else node.type=type;
    node.id='creature-'+id;
    if(type==='number'){node.min=['legs','wings'].includes(id)?0:.1;node.max=node.min==='0'?16:4;node.step=node.min==='0'?1:.1;}
    label.append(node);panel.append(label);
    fields[id]=node;return node;
  }
  const status=document.createElement('small');
  status.setAttribute('role','status');panel.append(status);
  const plans=Studio.creaturePlans;
  const body=control('body','select',Object.keys(plans));
  control('species','text');
  for(const id of ['color','accent'])control(id,'color');
  for(const id of ['legs','wings','scale','speed','span','tail','head'])control(id,'number');
  control('accessory','select',['none','crest','horns','collar']);
  for(const id of ['moves','roles','abilities'])control(id,'text');
  const move=control('motion','select',[]);
  function render(spec){
    const next=Studio.creature(spec);
    current=next.spec;rig?.dispose();rig=next;group.add(rig.group);
    const selected=move.value;
    move.replaceChildren(...current.moves.map(m=>new Option(title(m),m)));
    if(current.moves.includes(selected))move.value=selected;
    status.textContent=current.species+' / '+current.body+' / '+Object.keys(rig.joints).length+' joints';
  }
  function load(spec){
    render(spec);
    if(!Object.hasOwn(plans,current.body)&&![...body.options].some(x=>x.value===current.body))body.add(new Option(current.body));
    for(const [id,v] of Object.entries(current))if(fields[id])fields[id].value=Array.isArray(v)?v.join(', '):v;
  }
  function edit(){
    const data={};
    for(const [id,node] of Object.entries(fields)){
      if(id==='motion')continue;
      data[id]=node.type==='number'?node.valueAsNumber:['moves','abilities','roles'].includes(id)?
        node.value.split(',').map(s=>s.trim()).filter(Boolean):node.value;
    }
    try{render(data)}catch(e){status.textContent=e.message}
  }
  for(const node of Object.values(fields))node.onchange=edit;
  body.onchange=()=>{packageData={};load({body:body.value,species:body.value,...(Object.hasOwn(plans,body.value)?{}:{moves:['idle'],legs:0,wings:0})})};
  load({species:'seabird'});
  const row=document.createElement('div');row.className='column';panel.prepend(row);
  const libraryKey='studio.creatures.v1';
  let packageData={};
  const file=()=>Studio.characterFile({...packageData,format:'studio-character',version:1,name:current.species,kind:'creature',definition:current});
  function open(data){
    const next=Studio.characterFile(data);
    if(next.extension&&Studio.extensions?.describe(next.extension.id)?.version!==next.extension.version)throw Error('Install the pinned project extension before loading.');
    if(next.kind!=='creature')throw Error('Import a legacy body under Library.');
    load(next.definition);packageData=next;
  }
  function button(text,fn){
    const b=document.createElement('button');b.textContent=text;
    b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};
    row.append(b);return b;
  }
  const list=document.createElement('select');list.setAttribute('aria-label','Saved creatures');
  function entries(){return JSON.parse(localStorage.getItem(libraryKey)||'[]')}
  function refresh(){
    list.replaceChildren(new Option('Saved creatures',''),...entries().map((v,i)=>new Option(v.name+' #'+(i+1),String(i))));
  }
  row.append(list);
  list.onchange=()=>{if(list.value!=='')open(entries()[Number(list.value)])};
  try{refresh()}catch{status.textContent='Browser storage unavailable. Use Export.'}
  const save=button('Save creature copy',()=>{
    localStorage.setItem(libraryKey,JSON.stringify([...entries(),file()]));
    refresh();status.textContent='Saved '+current.species;
  });
  button('Export creature',()=>{
    const link=document.createElement('a');
    link.download='creature.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(file(),null,2)],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  const upload=document.createElement('input');upload.type='file';upload.accept='.json';upload.hidden=true;row.append(upload);
  button('Import creature',()=>upload.click());
  upload.onchange=async()=>{
    try{
      const f=upload.files[0];if(!f)return;
      if(f.size>262144)throw Error('Use a character under 256 KiB');
      open(JSON.parse(await f.text()));
    }catch(e){status.textContent=e.message}finally{upload.value=''}
  };
  ui.querySelector('#save').addEventListener('click',()=>{if(!panel.hidden)save.click()});
  return (frame,angle,tilt,zoom,ratio)=>{
    group.visible=!panel.hidden;
    if(!group.visible)return;
    rig.update(frame,move.value);
    const y=current.body==='humanoid'?.8:.65;
    const d=current.scale*Math.max(3.2,((current.wings?current.span*1.55:0)+1.6)/ratio,2+current.tail)*1.6/zoom;
    camera.position.set(d*Math.cos(tilt)*Math.sin(angle),current.scale*y+d*Math.sin(tilt),-d*Math.cos(tilt)*Math.cos(angle));
    camera.lookAt(0,current.scale*y,0);
  };
}

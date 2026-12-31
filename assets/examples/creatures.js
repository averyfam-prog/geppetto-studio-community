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
    label.textContent=title(id).replace(/([A-Z])/g,' $1').trim();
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
  const displayName=control('displayName','text');
  displayName.maxLength=80;displayName.placeholder='Defaults to species';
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
    const data={...current};
    for(const [id,node] of Object.entries(fields)){
      if(!Object.hasOwn(current,id))continue;
      data[id]=node.type==='number'?node.valueAsNumber:['moves','abilities','roles'].includes(id)?
        node.value.split(',').map(s=>s.trim()).filter(Boolean):node.value;
    }
    try{render(data)}catch(e){status.textContent=e.message}
  }
  for(const node of Object.values(fields))node.onchange=edit;
  body.onchange=()=>{packageData={};displayName.value='';refreshClips();load({body:body.value,species:body.value,...(Object.hasOwn(plans,body.value)?{}:{moves:['idle'],legs:0,wings:0})})};
  load({species:'seabird'});
  const row=document.createElement('div');row.className='column';panel.prepend(row);
  const libraryKey='studio.creatures.v1';
  let packageData={};
  const file=()=>Studio.characterFile({...packageData,format:'studio-character',version:1,name:displayName.value.trim()||current.species,kind:'creature',definition:current});
  function open(data){
    const next=Studio.characterFile(data);
    if(next.extension&&Studio.extensions?.describe(next.extension.id)?.version!==next.extension.version)throw Error('Install the pinned project extension before loading.');
    if(next.kind!=='creature')throw Error('Import a legacy body under Library.');
    load(next.definition);displayName.value=next.name;packageData=next;refreshClips();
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
  list.onchange=()=>{try{if(list.value!=='')open(entries()[Number(list.value)])}catch(e){status.textContent=e.message}};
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
  const titleLine=text=>{const line=document.createElement('strong');line.textContent=text;panel.append(line)};
  titleLine('Pose and motion');
  const joint=control('joint','select',Object.keys(rig.joints));
  const angles=['pitch','yaw','roll'].map(k=>control(k,'number'));
  for(const n of angles){n.min=-180;n.max=180;n.step=1;n.value=0}
  const weight=control('blend','number');weight.min=0;weight.max=1;weight.value=1;
  const tools=document.createElement('div');tools.className='row';panel.append(tools);
  let tick=0,adjusted=false,previousRig;
  const radians=()=>angles.map(n=>n.valueAsNumber*Math.PI/180);
  const clip=control('clip','select',[]);
  const clipName=control('clipName','text');
  clipName.maxLength=80;
  function refreshClips(index=0){
    const names=packageData.clips?.map(c=>c.name)??[];
    if(!names.length)names.push('motion');
    clip.replaceChildren(...names.map((name,i)=>new Option(name,String(i))));
    clip.selectedIndex=Math.min(index,names.length-1);
  }
  const frames=()=>packageData.clips?.[clip.selectedIndex]?.frames??[];
  const show=()=>{
    const pose=Studio.samplePose(frames(),tick)[joint.value]??[0,0,0];
    angles.forEach((n,i)=>n.value=Math.round(pose[i]*180/Math.PI));
    adjusted=false;
  };
  joint.onchange=show;
  clip.onchange=()=>{show();keysLabel()};
  poseButton('Add clip',()=>{
    const name=clipName.value.trim();
    const clips=packageData.clips??=[];
    if(!name||clips.some(c=>c.name===name))throw Error('Give the clip a unique name');
    if(clips.length>=64)throw Error('Use up to 64 clips');
    clips.push({name,frames:[]});clipName.value='';
    refreshClips(clips.length-1);show();keysLabel();
  });
  for(const n of angles)n.oninput=()=>{adjusted=true};
  function poseButton(text,fn){
    const b=button(text,fn);tools.append(b);
  }
  poseButton('Key pose',()=>{
    if(angles.some(n=>!n.checkValidity()||!Number.isFinite(n.valueAsNumber)))throw Error('Use degrees from -180 to 180');
    const clips=structuredClone(packageData.clips??[]);
    if(!clips.length)clips.push({name:'motion',frames:[]});
    const keys=clips[clip.selectedIndex].frames;
    let frame=keys.find(f=>f.tick===tick);
    if(!frame){frame={tick,pose:{}};keys.push(frame);keys.sort((a,b)=>a.tick-b.tick)}
    frame.pose[joint.value]=radians();packageData.clips=clips;
    adjusted=false;status.textContent='Keyed '+joint.value+' at '+tick;
    keysLabel();
  });
  poseButton('Remove key',()=>{
    const i=frames().findIndex(f=>f.tick===tick);
    if(i>=0)frames().splice(i,1);
    show();keysLabel();
  });
  const keysText=document.createElement('small');panel.append(keysText);
  function keysLabel(){keysText.textContent='Pose ticks: '+(frames().map(f=>f.tick).join(', ')||'none')}
  titleLine('Behavior preview');
  const mode=control('behavior','select',['idle','patrol','follow','flee','guard']);
  const behavior={};
  for(const name of ['radius','awareness','pace']){
    const n=control(name,'number');n.min=0;n.max=20;
    behavior[name]=n;
  }
  const distance=control('distance','number');distance.min=0;distance.max=20;distance.value=1;
  const readout=document.createElement('small');panel.append(readout);
  const updateBehavior=()=>{
    const b={...packageData.behavior,mode:mode.value};
    for(const [k,n] of Object.entries(behavior))b[k]=n.valueAsNumber;
    try{Studio.behaviorAt(0,b);packageData.behavior=b}
    catch(e){readout.textContent=e.message}
  };
  for(const n of [mode,...Object.values(behavior)])n.onchange=updateBehavior;
  const environment=control('environment','select',['studio','trail','forest','flight','aquarium','village','arena','lighting']);
  const T=Studio.THREE,world=new T.Group();
  group.add(world);
  function setLab(){
    for(const child of [...world.children]){
      child.geometry.dispose();child.material.dispose();world.remove(child);
    }
    const preset=environment.value;
    if(preset==='studio')return;
    const box=(x,y,z,w,h,d,c)=>{
      const item=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c}));
      item.position.set(x,y,z);world.add(item);
    };
    box(0,-.08,0,12,.13,12,({forest:0x426c48,arena:0x904d39,aquarium:0x186a88,flight:0x739fbd,lighting:0x777777})[preset]??0x997854);
    for(let i=-3;i<=3;i++){
      if(preset==='forest'){box(i,.7,2,.2,1.4,.2,0x623b22);box(i,1.7,2,.9,1.25,.86,0x276045)}
      if(preset==='village'){box(i,.55,2,.86,1.1,.85,0xe4c795);box(i,1.21,2,1,.23,1,0x933f32)}
      if(preset==='aquarium')box(i*.66,.29,1,.08,.58,.1,0x8fd891);
      if(preset==='flight')box(i,1.7,3,.86,.2,.5,0xeaf5ff);
      if(preset==='trail')box(i,.09,1.1,.4,.18,.5,0x62482a);
      if(preset==='arena')box(i,.4,2,.92,.8,.16,0xb2a090);
      if(preset==='lighting')box(i,1,2,1,2,.2,(i+3)*0x262626);
    }
  }
  environment.onchange=setLab;
  function previewPose(frame){
    tick=Math.floor(frame)%180;
    if(previousRig!==rig){
      if(!previousRig)refreshClips();
      previousRig=rig;const old=joint.value;
      joint.replaceChildren(...Object.keys(rig.joints).map(k=>new Option(k,k)));
      if(rig.joints[old])joint.value=old;
      mode.value=packageData.behavior?.mode??'idle';
      for(const [k,n] of Object.entries(behavior))n.value=packageData.behavior?.[k]??(k==='awareness'?2:1);
      show();keysLabel();
    }
    const pose=Studio.samplePose(frames(),tick);
    if(adjusted&&angles.every(n=>n.checkValidity()&&Number.isFinite(n.valueAsNumber)))pose[joint.value]=radians();
    Studio.applyPose(rig.joints,pose,Math.max(0,Math.min(1,Number(weight.value))));
    const state=Studio.behaviorAt(tick,packageData.behavior,Number(distance.value));
    rig.group.position.x=state.x;
    readout.textContent=state.attack?'Guard responds':state.alert?'Target detected':'At rest or outside awareness';
  }
  function draw(frame,angle,tilt,zoom,ratio){
    group.visible=!panel.hidden;
    if(!group.visible)return;
    rig.update(frame,move.value);previewPose(frame);
    const y=current.body==='humanoid'?.8:.65;
    const d=current.scale*Math.max(3.2,((current.wings?current.span*1.55:0)+1.6)/ratio,2+current.tail)*1.6/zoom;
    camera.position.set(d*Math.cos(tilt)*Math.sin(angle),current.scale*y+d*Math.sin(tilt),-d*Math.cos(tilt)*Math.cos(angle));
    camera.lookAt(0,current.scale*y,0);
  }
  draw.take=()=>{group.visible=false;return {file:file(),move:move.value,clip:clip.selectedIndex}};
  return draw;
}

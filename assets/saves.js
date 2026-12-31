// Store one previous value in the same browser write as the new checkpoint.
export function saveSlots({gameId,schema=1,validate,storage}){
  if(!/^[a-z0-9][a-z0-9-]{0,62}$/.test(gameId)||!Number.isSafeInteger(schema)||schema<1||typeof validate!=='function')
    throw Error('Expected game ID, positive save version and validator');
  function slot(profile,index){
    if(!/^[a-z0-9-]{1,32}$/.test(profile)||!Number.isInteger(index)||index<1||index>3)
      throw Error('Invalid profile or slot');
    const legacy='geppetto:'+gameId+':'+profile+':'+index;
    const key=legacy+':schema:'+schema;
    const local=()=>storage??window.localStorage;
    function decode(raw){
      if(typeof raw!=='string'||raw.length>65536)throw Error('Expected a save up to 64 KiB');
      const data=JSON.parse(raw);
      if(data?.format!=='gppsave-1'||data.gameId!==gameId)throw Error('Save belongs to another game');
      if(data.schema!==schema)throw Error('Save needs schema '+data.schema+'. This game uses '+schema+'.');
      return validate(data.state);
    }
    function read(){
      const saved=local().getItem(key);
      if(saved!=null)return JSON.parse(saved);
      // Look up old slots without modifying either generation on disk.
      const old=JSON.parse(local().getItem(legacy)??'{}');
      const matches=[old.current,old.previous].filter(raw=>raw&&JSON.parse(raw).schema===schema);
      return {current:matches[0],previous:matches[1]};
    }
    const encode=state=>JSON.stringify({format:'gppsave-1',gameId,schema,state:validate(state)});
    function save(state){
      const current=encode(state);
      decode(current);
      local().setItem(key,JSON.stringify({current,previous:read().current}));
    }
    function load(previous=false){
      const raw=read()[previous?'previous':'current'];
      if(!raw)throw Error('Empty slot');
      return decode(raw);
    }
    return {save,load,preview:decode,export:()=>encode(load()),restore:()=>save(load(true))};
  }
  return slot;
}

export function voyageSaves(identity,ports,goods,capacity,read,apply,validateSystems,validatePeople){
  const slots=saveSlots({...identity,validate:s=>{
    if(!s||!Number.isSafeInteger(s.gold)||s.gold<0||!Number.isSafeInteger(s.visited)||s.visited<0||
       !ports.includes(s.port)||!Array.isArray(s.goods)||JSON.stringify(s.goods)!==JSON.stringify(goods)||
       !Array.isArray(s.cargo)||s.cargo.length!==goods.length||
       s.cargo.some(x=>!Number.isSafeInteger(x)||x<0)||s.cargo.reduce((a,b)=>a+b,0)>capacity)
      throw Error('Incompatible port, cargo or balance');
    if(s.pose!=null){
      const {mode,x,y,z,yaw,speed}=s.pose;
      if(!['sea','port'].includes(mode)||![x,y,z,yaw,speed].every(Number.isFinite)||
          Math.max(Math.abs(x),Math.abs(z))>1e5||Math.abs(y)>100||Math.abs(speed)>1000||
          mode==='port'&&(Math.abs(x)>22||z< -38||z>45.6||(z>25.45&&Math.abs(x)>1.72)))
        throw Error('Invalid saved location');
    }
    const systems=validateSystems?.(s.systems);
    return {...(s.population?{population:validatePeople(s.population)}:{}),...(s.pose?{pose:structuredClone(s.pose)}:{}),port:s.port,visited:s.visited,gold:s.gold,goods,cargo:s.cargo.slice(),...(systems?{systems}:{})};
  }});
  const dialog=document.createElement('dialog');
  dialog.style.cssText='background:#102632;color:#ffeccb;border:1px solid #b98d53;border-radius:14px;font:16px system-ui;padding:1.4em;width:min(84vw,390px)';
  dialog.innerHTML='<form method="dialog"><button style="float:right">Close</button></form><h2>Harbor log</h2>'+
    '<label>Profile <select><option>one</option><option>two</option><option>three</option></select></label> '+
    '<label>Slot <select><option>1</option><option>2</option><option>3</option></select></label>'+
    '<p role="status"></p><div></div><p>Import a .gppsave file</p><input type="file" accept=".gppsave">';
  dialog.className='harbor-log';dialog.dataset.studioUi='';
  dialog.setAttribute('aria-label','Harbor log');
  const style=document.createElement('style');
  style.textContent=`
    .harbor-log::backdrop{background:#02101cb3}
    .harbor-log{box-sizing:border-box;box-shadow:0 18px 80px #0008;color-scheme:dark}
    .harbor-log h2{font:30px Georgia;margin:0 0 18px}
    .harbor-log label{color:#c3d9d6}
    .harbor-log select,.harbor-log form button,.harbor-log input::file-selector-button{color:#ffeccb;background:#244858;border:1px solid #688581;border-radius:6px;padding:8px;font:inherit;cursor:pointer}
    .harbor-log select{margin:0 8px 0 4px}
    .harbor-log p{margin:12px 0}
    .harbor-log [role=status]{background:#081b27;color:#ffda91;border-radius:6px;padding:10px}
    .harbor-log input{max-width:100%}
    .harbor-log div button:first-child,.harbor-log div button:last-child{background:#ffd48b!important;color:#192f39!important}
    @media(max-height:470px){.harbor-log{padding:14px!important;width:min(94vw,490px)!important;font-size:14px!important}.harbor-log h2{font-size:25px;margin-bottom:10px}.harbor-log p{margin:8px 0}}
  `;
  document.head.append(style);
  document.body.append(dialog);
  const [profile,index]=dialog.querySelectorAll('select');
  const status=dialog.querySelector('[role=status]'),file=dialog.querySelector('input');
  const selected=()=>slots(profile.value,Number(index.value));
  const summary=s=>(s.pose?.mode==='sea'?'At sea from ':'')+s.port+' / '+s.gold+' gold / '+s.cargo.reduce((a,b)=>a+b,0)+' cargo';
  let pending;
  function show(){
    pending=null;file.value='';confirm.hidden=true;
    try{status.textContent=summary(selected().load());}
    catch(e){status.textContent=e.message;}
  }
  function button(label,fn){
    const b=document.createElement('button');
    b.textContent=label;
    b.style.cssText='font:inherit;background:#244858;color:#ffeccb;border:1px solid #c4a781;border-radius:6px;padding:.55em;margin:.2em';
    b.onclick=()=>{try{fn(selected());}catch(e){status.textContent=e.message;}};
    dialog.querySelector('div').append(b);return b;
  }
  button('Save',slot=>{slot.save(read());show();});
  button('Load',slot=>{apply(slot.load());dialog.close();});
  button('Restore previous',slot=>{slot.restore();show();});
  button('Export',slot=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([slot.export()],{type:'application/json'}));
    a.download=identity.gameId+'.gppsave';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  });
  const confirm=button('Import into slot',slot=>{slot.save(pending);show();});
  file.onchange=async()=>{
    const input=file.files[0];
    pending=null;confirm.hidden=true;
    if(!input)return;
    try{
      if(input.size>65536)throw Error('File exceeds 64 KiB');
      const text=await input.text();
      if(input!==file.files[0])return;
      pending=selected().preview(text);
      status.textContent='Import preview: '+summary(pending);
      confirm.hidden=false;
    }catch(e){status.textContent=e.message;}
  };
  profile.onchange=index.onchange=show;
  return {dispose(){dialog.remove();style.remove()},open(){show();dialog.showModal();},active:()=>dialog.open};
}

// Capture intent before the simulation clock records the tick. Playback never polls devices.
export function actionSet(){
  const bindings=new Map(),pending=new Set();
  let previous=new Set();
  function define(id,{label,keyboard,controller,available=()=>true,execute,touch=true}){
    if(!/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(id)||bindings.has(id)||!label?.trim()||typeof execute!=='function')
      throw Error('Expected a unique action id, label and execute callback');
    bindings.set(id,{id,label,keyboard,controller,available,execute,touch});
    return ()=>{bindings.delete(id);pending.delete(id)};
  }
  function get(id){
    if(!bindings.has(id))throw Error('Unknown action '+id);
    return bindings.get(id);
  }
  function queue(id){
    if(!get(id).available())return false;
    pending.add(id);
    return true;
  }
  function sample(keys,pads=[],paused=false){
    const held=new Set(),result=new Set(paused?[]:keys);
    for(const [id,b] of bindings){
      if((b.keyboard&&keys.has(b.keyboard))||(b.controller!=null&&pads.some(p=>p?.buttons[b.controller]?.pressed))){
        held.add(id);
        if(!paused&&!previous.has(id))queue(id);
      }
      if(pending.has(id))result.add('action:'+id);
    }
    previous=held;
    pending.clear();
    return result;
  }
  function dispatch(keys,tick){
    for(const [id,b] of bindings)if(keys.has('action:'+id)&&b.available())b.execute(tick);
  }
  return {define,queue,sample,dispatch,get size(){return bindings.size},
    remap(id,bindings){
      const b=get(id);
      for(const key of ['keyboard','controller'])if(Object.hasOwn(bindings,key))b[key]=bindings[key];
    },
    list:()=>Array.from(bindings.values(),({execute,available,...b})=>({...b,enabled:!!available()}))};
}

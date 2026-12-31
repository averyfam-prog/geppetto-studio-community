// A system owns one serializable state object. Resets reconstruct its private random stream.
export function systems(seed,context={}){
  const entries=new Map(),events=[];
  let disposed=false;
  function check(){if(disposed)throw Error('Systems disposed')}
  function use(id,definition){
    check();
    if(!/^[a-z][a-z0-9_-]{0,47}$/.test(id)||entries.has(id))throw Error('Invalid or duplicate system id');
    const {initial={},version=1,validate=()=>true}=definition;
    if(!Number.isSafeInteger(version)||version<1||!validate(initial))throw Error('Invalid initial state for '+id);
    let origin=seed>>>0;
    for(const c of id)origin=Math.imul(origin^c.charCodeAt(0),16777619)>>>0;
    const item={definition,version,origin,validate,state:structuredClone(initial),stream:origin};
    const api={...context,id,get state(){return item.state},emit,
      random(){
        item.stream=(Math.imul(1664525,item.stream)+1013904223)>>>0;
        return item.stream/4294967296;
      }};
    item.api=api;
    entries.set(id,item);
    return api;
  }
  function emit(type,data){check();events.push({type,data:structuredClone(data)})}
  function step(dt,input,tick){
    check();
    for(const item of entries.values())item.definition.step?.(item.api,dt,input,tick);
    // Events emitted by handlers wait until the next tick.
    for(const event of events.splice(0))
      for(const item of entries.values())item.definition.event?.(item.api,structuredClone(event),tick);
  }
  function reset(){
    check();events.length=0;
    for(const item of entries.values()){
      item.state=structuredClone(item.definition.initial??{});item.stream=item.origin;
      item.definition.reset?.(item.api);
    }
  }
  function snapshot(){
    check();
    return structuredClone({events,parts:Object.fromEntries([...entries].map(([id,{version,state,stream}])=>[id,{version,state,stream}]))});
  }
  function validate(data){
    check();
    if(data==null&&entries.size===0)return;
    if(!Array.isArray(data?.events)||!data.parts||Object.keys(data.parts).length!==entries.size||
        data.events.some(e=>typeof e?.type!=='string'))throw Error('Incompatible systems');
    for(const [id,item] of entries){
      const p=data.parts[id];
      if(p?.version!==item.version||!Number.isInteger(p.stream)||p.stream<0||p.stream>4294967295||!item.validate(p.state))
        throw Error('Incompatible state for '+id);
    }
    return structuredClone(data);
  }
  function restore(data){
    const copy=validate(data);
    if(!copy)return;
    events.length=0;events.push(...copy.events);
    for(const [id,item] of entries)Object.assign(item,{state:copy.parts[id].state,stream:copy.parts[id].stream});
  }
  function dispose(){
    if(disposed)return;
    for(const item of [...entries.values()].reverse())item.definition.dispose?.(item.api);
    entries.clear();events.length=0;disposed=true;
  }
  return {use,emit,step,reset,snapshot,restore,validate,dispose,get size(){return entries.size}};
}

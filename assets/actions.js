// Capture intent before the simulation clock records the tick. Playback never polls devices.
// Project bindings translate physical keys once, before preset, touch and replay processing.
export function keymap(mapping={}){
  if(!mapping||typeof mapping!=='object'||Array.isArray(mapping))throw Error('Expected defaults.keys object');
  const physical=new Map(),logical=new Map();
  const valid=code=>typeof code==='string'&&/^[A-Z][A-Za-z0-9]{0,39}$/.test(code);
  for(const [code,keys] of Object.entries(mapping)){
    if(!valid(code)||!Array.isArray(keys)||!keys.length||!keys.every(valid))
      throw Error('Expected keyboard codes in defaults.keys.'+code);
    logical.set(code,keys.slice());
    for(const key of keys){
      if(physical.has(key))throw Error('Duplicate keyboard binding '+key+' for '+physical.get(key)+' and '+code);
      physical.set(key,code);
    }
  }
  return {
    read(held){
      if(!physical.size)return held;
      const mapped=new Set();
      for(const key of held){
        if(physical.has(key))mapped.add(physical.get(key));
        else if(!logical.has(key))mapped.add(key);
      }
      return mapped;
    },
    codes:code=>logical.get(code)?.slice()??[code],
    hint:code=>(logical.get(code)??[code]).map(k=>k==='ShiftLeft'?'Shift':k.replace(/^(Key|Digit)(?=.$)/,'')).join(' / ')
  };
}

function checkBinding(b){
  if(!b||typeof b!=='object'||Array.isArray(b)||
      Object.keys(b).some(k=>!['keyboard','controller','touch','label'].includes(k))||
      b.controller!=null&&(!Number.isInteger(b.controller)||b.controller<0||b.controller>63)||
      b.keyboard!=null&&(typeof b.keyboard!=='string'||!/^[A-Z][A-Za-z0-9]{0,39}$/.test(b.keyboard))||
      b.touch!==undefined&&typeof b.touch!=='boolean'||
      b.label!==undefined&&(typeof b.label!=='string'||!b.label.trim()))
    throw Error('Invalid action binding');
}
export function actionSet(layout=keymap(),overrides={}){
  if(!overrides||Array.isArray(overrides)||typeof overrides!=='object')throw Error('Expected defaults.actions object');
  for(const [id,b] of Object.entries(overrides)){
    if(!/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(id))throw Error('Invalid action id');
    checkBinding(b);
  }
  const bindings=new Map(),pending=new Set();
  let previous=new Set();
  function define(id,{label,keyboard,controller,available=()=>true,execute,touch=true}){
    if(!/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(id)||bindings.has(id)||!label?.trim()||typeof execute!=='function')
      throw Error('Expected a unique action id, label and execute callback');
    const spec={label,keyboard,controller,touch,...(Object.hasOwn(overrides,id)?overrides[id]:{})};
    checkBinding(spec);
    bindings.set(id,{id,...spec,available,execute});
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
      if(!paused&&pending.has(id))result.add('action:'+id);
    }
    previous=held;
    pending.clear();
    return result;
  }
  function dispatch(keys,tick){
    for(const [id,b] of bindings)if(keys.has('action:'+id)&&b.available())b.execute(tick);
  }
  return {define,queue,clearPending:()=>pending.clear(),sample,dispatch,get size(){return bindings.size},
    remap(id,bindings){
      const b=get(id);
      checkBinding(bindings);
      Object.assign(b,bindings);
    },
    list:()=>Array.from(bindings.values(),({execute,available,...b})=>({...b,...(b.keyboard?{shortcut:layout.hint(b.keyboard)}:{}),enabled:!!available()}))};
}

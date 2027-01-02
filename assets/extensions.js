// Data-only declarations. Each project owns an isolated registry.
export function extensionCatalog(rows=[]){
  if(!Array.isArray(rows)||rows.length>128)throw Error('Use an array of up to 128 extensions');
  const map=new Map(),visiting=new Set(),done=new Set();
  for(const raw of rows){
    const {id,version,kind,methods=[],parameters={},requires={},example='',description=''}=raw;
    if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,30}\.[a-z][a-z0-9-]{0,47}$/.test(id)||/^(studio|assets|core)\./.test(id))throw Error('Choose a project namespace for '+id);
    if(map.has(id))throw Error('Duplicate '+id+'. Rename it or remove the earlier declaration.');
    if(!Number.isSafeInteger(version)||version<1||typeof kind!=='string'||!kind.trim()||
       !Array.isArray(methods)||new Set(methods).size!==methods.length||methods.some(m=>typeof m!=='string'||!/^\w+$/.test(m)||m in Object.prototype)||
       ![parameters,requires].every(x=>x&&typeof x==='object'&&!Array.isArray(x))||
       typeof example!=='string'||typeof description!=='string')throw Error('Check version, kind, methods and metadata for '+id);
    if(raw.override)throw Error('Direct overrides disabled. Compose a new namespaced definition.');
    for(const [k,rule] of Object.entries(parameters)){
      if(k in Object.prototype||!rule||!['number','string','boolean'].includes(rule.type))throw Error(id+' invalid parameter '+k);
      check(id,k,rule,rule.default);
    }
    map.set(id,structuredClone({id,version,kind,methods,parameters,requires,example,description}));
  }
  function visit(id){
    if(done.has(id))return;
    if(visiting.has(id))throw Error('Circular extension dependency '+id);
    visiting.add(id);
    for(const [dep,v] of Object.entries(map.get(id).requires)){
      if(!map.has(dep)||map.get(dep).version!==v)throw Error(id+' requires '+dep+' version '+v);
      visit(dep);
    }
    visiting.delete(id);done.add(id);
  }
  for(const id of map.keys())visit(id);
  return [...map.values()];
}

function check(id,k,r,v){
  if(typeof v!==r.type||(r.type==='number'&&(!Number.isFinite(v)||v<r.min||v>r.max))||
     r.enum!==undefined&&(!Array.isArray(r.enum)||!r.enum.includes(v)))throw Error(id+'.'+k+' expected '+JSON.stringify(r));
}

export function registry(rows){
  const catalog=new Map(extensionCatalog(rows).map(x=>[x.id,x])),factories=new Map();
  const api={
    describe:id=>structuredClone(catalog.get(id)),
    register(id,factory){
      if(!catalog.has(id)||factories.has(id)||typeof factory!=='function')throw Error('Declare '+id+' once in studio.json and register one factory.');
      factories.set(id,factory);
    },
    mount(parts,key,id,values={},options={}){
      const spec=catalog.get(id);
      if(!spec)throw Error('Unknown extension '+id);
      const cleanup=new Set();
      let live=true,instance;
      function dispose(){
        if(!live)return;
        live=false;
        const errors=[];
        for(const fn of [...cleanup].reverse()){
          try{fn()}catch(e){errors.push(e)}
        }
        cleanup.clear();
        if(errors.length)throw new AggregateError(errors,id+' cleanup');
      }
      function own(fn){
        if(!live||typeof fn!=='function')throw Error(id+' requires a live cleanup function');
        cleanup.add(fn);
      }
      function invoke(method,...args){
        if(!live)return;
        try{return instance[method]?.(...args)}
        catch(error){throw Error(id+' '+method+': '+error.message,{cause:error})}
      }
      try{
        instance=api.create(id,values,{...options.context,own,listen(target,event,fn){
          own(()=>target.removeEventListener(event,fn));target.addEventListener(event,fn);
        }});
        own(()=>instance.dispose?.());
        const initial={extension:id,version:spec.version,data:structuredClone(instance.initial??{})};
        const state=parts.use(key,{initial,version:spec.version,optionalSave:options.optional===true,
          validate:s=>s?.extension===id&&s.version===spec.version&&Object.hasOwn(s,'data')&&(instance.validate?.(s.data)??true),
          step:(a,dt,input,tick)=>invoke('step',a.state.data,dt,input,tick,a),
          event:(a,e,t)=>invoke('event',a.state.data,e,t,a),
          restored:a=>invoke('restore',a.state.data),afterReset:a=>invoke('reset',a.state.data),dispose});
        return {get state(){return state.state.data},present:alpha=>invoke('present',state.state.data,alpha),dispose,
          migrate(snapshot,convert){
            const copy=structuredClone(snapshot);
            const prior=copy.parts[key];
            if(prior?.state?.extension!==id||prior.version>=spec.version)throw Error('Expected an older '+id);
            prior.state={...initial,data:convert(prior.state.data,prior.version)};
            prior.version=spec.version;
            return parts.validate(copy);
          }};
      }catch(e){dispose();throw Error(id+' mount: '+e.message,{cause:e})}
    },
    create(id,values={},context={}){
      const spec=catalog.get(id);
      if(!spec||!factories.has(id))throw Error('Register '+id+' before creation');
      for(const dep of Object.keys(spec.requires))if(!factories.has(dep))throw Error('Register dependency '+dep+' first');
      const opts=Object.fromEntries(Object.entries(spec.parameters).map(([k,r])=>[k,r.default]));
      for(const [k,v] of Object.entries(values)){
        if(!Object.hasOwn(spec.parameters,k))throw Error(id+' unknown option '+k);
        check(id,k,spec.parameters[k],v);opts[k]=v;
      }
      const result=factories.get(id)(Object.freeze(opts),context);
      for(const name of spec.methods)if(typeof result?.[name]!=='function'){
        result?.dispose?.();throw Error(id+' must provide '+name+'()');
      }
      return result;
    }
  };
  return Object.freeze(api);
}

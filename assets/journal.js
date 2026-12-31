// All progression is plain data owned by the component. Rules remain in the project.
const validKey=k=>typeof k==='string'&&/^[a-z][a-z0-9_-]{0,62}$/i.test(k)&&!Object.hasOwn(Object.prototype,k);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const every=(obj,fn)=>record(obj)&&Object.entries(obj).every(([k,v])=>validKey(k)&&fn(v));
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function journal(parts,{id='journal',version=1,optionalSave=false,nodes={},rules={},initial={},onChange}={}){
  const start={items:{},flags:{},standing:{},objectives:{},history:[],claimed:[],ending:'',...initial};
  const validate=s=>record(s)&&every(s.items,count)&&every(s.flags,v=>typeof v==='boolean')&&
    every(s.standing,Number.isSafeInteger)&&every(s.objectives,v=>['open','done','failed'].includes(v))&&
    Array.isArray(s.history)&&s.history.every(v=>typeof v==='string')&&typeof s.ending==='string'&&
    Array.isArray(s.claimed)&&s.claimed.every(validKey)&&new Set(s.claimed).size===s.claimed.length;
  const api=parts.use(id,{version,initial:start,validate,optionalSave,afterReset:({state})=>onChange?.(structuredClone(state)),restored:({state})=>onChange?.(structuredClone(state)),event(_,event){
    if(Object.hasOwn(rules,event.type))apply(rules[event.type]);
  }});
  function matches({needs={},flags={},standing={},objectives={},once}={}){
    const s=api.state;
    return (!once||!s.claimed.includes(once))&&
      Object.entries(needs).every(([k,n])=>(s.items[k]??0)>=n)&&
      Object.entries(flags).every(([k,v])=>(s.flags[k]??false)===v)&&
      Object.entries(standing).every(([k,n])=>(s.standing[k]??0)>=n)&&
      Object.entries(objectives).every(([k,v])=>s.objectives[k]===v);
  }
  function apply({when={},once,items={},flags={},standing={},objectives={},note,ending}){
    if(!matches(when)||once&&api.state.claimed.includes(once))return false;
    const next=structuredClone(api.state);
    for(const [table,change] of [['items',items],['standing',standing]]){
      for(const [key,n] of Object.entries(change)){
        if(!validKey(key)||!Number.isSafeInteger(n))throw Error('Invalid '+table+' change');
        next[table][key]=(next[table][key]??0)+n;
        if(table==='items'&&next.items[key]<0)return false;
      }
    }
    next.flags={...next.flags,...flags};next.objectives={...next.objectives,...objectives};
    if(once)next.claimed.push(once);
    if(note&&!next.history.includes(note))next.history.push(note);
    if(ending)next.ending=ending;
    if(!validate(next))throw Error('Invalid journal update');
    Object.assign(api.state,next);
    onChange?.(structuredClone(next));
    return true;
  }
  function read(name){
    if(!Object.hasOwn(nodes,name))throw Error('Unknown dialogue '+name);
    const options=[nodes[name]].flat(),line=options.find(n=>matches(n.when));
    if(!line)return null;
    return {text:line.text,choices:(line.choices??[]).filter(c=>matches(c.when)&&(!c.once||!api.state.claimed.includes(c.once)))};
  }
  function choose(name,index){
    const choice=read(name)?.choices[index];
    if(!choice||!apply(choice))return false;
    return choice.next??true;
  }
  function show(ui,view='Journal'){
    const s=api.state;
    const rows=Object.entries(view==='Inventory'?s.items:s.objectives).map(([k,v])=>k+'  '+v);
    if(view==='Journal')rows.push(...s.history);
    ui.show(view,rows.length?rows:['Nothing recorded yet']);
  }
  function bind(actions,ui,{touch=true}={}){
    const remove=[],ids=new Map();
    // Bind authored choices, never their changing positions in a filtered view.
    for(const [name,lines] of Object.entries(nodes)){
      let i=0;
      const byChoice=new Map();
      for(const line of [lines].flat())for(const choice of line.choices??[])
        byChoice.set(choice,id+'-'+name+'-'+i++);
      ids.set(name,byChoice);
    }
    function talk(name){
      const line=read(name);
      if(!line)return false;
      ui.show(name,[line.text],line.choices.map(choice=>({
        label:choice.label,action:ids.get(name).get(choice)
      })));
      return true;
    }
    for(const [name,lines] of Object.entries(nodes)){
      if(!validKey(name))throw Error('Use a simple dialogue id');
      for(const [choice,action] of ids.get(name)){
        remove.push(actions.define(action,{label:choice.label,touch:false,
          execute(){
            const index=read(name)?.choices.indexOf(choice)??-1;
            if(index<0){talk(name);return}
            const next=choose(name,index);
            if(typeof next==='string')talk(next);
          }}));
      }
    }
    for(const view of ['Journal','Inventory'])remove.push(actions.define(id+'-'+view,{
      label:view,touch,execute:()=>show(ui,view)
    }));
    ui.refresh();
    return {talk,dispose(){for(const off of remove)off();ui.refresh()}};
  }
  return {get state(){return api.state},apply,read,choose,matches,show,bind};
}

export function interactions(){
  const sites=new Map();
  function add(id,{x,z,radius=2,label,enabled=()=>true,activate}){
    if(sites.has(id)||![x,z,radius].every(Number.isFinite)||radius<=0||typeof activate!=='function')throw Error('Invalid interaction site');
    sites.set(id,{id,x,z,radius,label,enabled,activate});
    return ()=>sites.delete(id);
  }
  function nearest(point){
    let best,minimum=Infinity;
    for(const s of sites.values()){
      const d=Math.hypot(s.x-point.x,s.z-point.z);
      if(s.enabled()&&d<=s.radius&&d<minimum){minimum=d;best=s}
    }
    return best;
  }
  return {add,nearest,activate(point){const site=nearest(point);if(!site)return false;site.activate();return true}};
}

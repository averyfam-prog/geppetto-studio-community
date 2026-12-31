import {Mesh,CylinderGeometry,MeshBasicMaterial,MeshStandardMaterial,SphereGeometry,Group} from 'three/webgpu';
import {quest} from './quest.js';
import {lamps,sequence} from './objectives.js';

export function validateStory({steps}){
  if(!Array.isArray(steps)||steps.length<1||steps.length>8)throw Error('Expected 1 to 8 story steps');
  const items=new Set();
  for(const [i,s] of steps.entries()){
    const fail=why=>{throw Error('steps['+i+'] '+why);};
    if(!s||typeof s.name!=='string'||!s.name.trim())fail('needs a name');
    if(!['talk','find','order','lights','duel'].includes(s.kind))fail('unknown kind');
    if(s.needs&&!items.has(s.needs))fail('requires an earlier reward');
    if(s.gives)items.add(s.gives);
    if(s.kind==='order'&&(!Array.isArray(s.order)||!s.order.length||s.order.some(v=>![1,2,3].includes(v))))fail('use switch numbers 1 to 3');
    if(s.kind==='lights'){
      if(!/^[01]{2,5}$/.test(s.pattern)||/^1+$/.test(s.pattern))fail('expected 2 to 5 lamps with at least one dark');
      try{lamps(s.pattern,{wrap:!!s.wrap});}catch(e){fail(e.message);}
    }
    if(s.kind==='duel'&&s.hits!==undefined&&(!Number.isInteger(s.hits)||s.hits<1||s.hits>8))fail('expected 1 to 8 hits');
  }
}

// The village exposes two foliage palettes. Weather drives accumulated snow.
export function storyVillage(village={}){
  const options={...village};
  if(options.season==='winter'){
    options.season='summer';
    options.weather??='snow';
  }else if(options.season==='spring')options.season='summer';
  return options;
}

export function story(spec){
  validateStory(spec);
  const {steps,title='Wayfarer',ending='Journey complete',village,style}=spec;
  return quest(api=>{
    const hint=api.keyHint??(k=>k.replace('Key',''));
    const {town,scene,hero,position,site,goal,say,note}=api;
    const inventory=new Set();
    let index=0;
    const entries=steps.map((s,i)=>{
      const talk=s.kind==='talk',enemy=s.kind==='duel',actor=talk||enemy;
      const count=s.kind==='lights'?s.pattern.length:s.kind==='order'?3:1;
      const puzzle=s.kind==='lights'?lamps(s.pattern,{wrap:!!s.wrap}):s.kind==='order'?sequence(s.order):null;
      const z=town.start.z-3.5-i*5;
      const nodes=Array.from({length:count},(_,j)=>{
        const x=count===1?(i%2?-.75:.75):(j-(count-1)/2)*1.75;
        if(town.blocked(x,z,.4)||town.locate(x,z))throw Error('Blocked story site '+s.name);
        const group=new Group();
        group.position.set(x,town.height(x,z)+.04,z);scene.add(group);
        const rig=actor?window.Studio.character({skeleton:'biped',style:'explorer',meshMode:'adventure',
          color:enemy?'#8c3433':'#387577',accent:'#e7b454'}):null;
        if(rig)group.add(rig.group);
        else{
          const base=new Mesh(new CylinderGeometry(.17,.3,.9,8),new MeshStandardMaterial({color:0x854729}));
          base.position.y=.45;group.add(base);
        }
        const light=new Mesh(new SphereGeometry(actor?.09:.19,10,7),new MeshBasicMaterial());
        light.position.y=actor?2.25:1.13;group.add(light);
        const fight=enemy?api.duel(group.position,{hits:s.hits}):null;
        if(!enemy)site(s.name+(count>1?' '+(j+1):''),group.position,()=>{
          if(index!==i)return;
          if(puzzle){
            puzzle.press(s.kind==='order'?j+1:j);
            if(!puzzle.done){refresh();return;}
          }
          advance(s);
        },count>1?1.65:2.4,()=>index===i);
        return {group,light,rig,fight};
      });
      return {s,nodes,puzzle};
    });
    function advance(s){
      if(s.gives){inventory.add(s.gives);note(s.gives);}
      note(s.name);
      index++;if(s.text)say(s.text);
      refresh();
    }
    function refresh(){
      entries.forEach(({s,nodes,puzzle},i)=>nodes.forEach(({group,light},j)=>{
        group.visible=i>=index;
        const on=s.kind==='lights'?puzzle.lights[j]:i===index;
        light.material.color.setHex(on?0xffcc55:0x485266);
      }));
      const e=entries[index];
      if(!e){goal(ending+'  /  '+hint('KeyR')+' to restart');return;}
      const {s,puzzle}=e;
      const tip=s.kind==='lights'?'Light every lamp. Switches flip neighbors.':
        s.kind==='order'?'Order '+s.order.join(' - ')+'   ('+puzzle.progress+' correct)':
        s.kind==='duel'?'Face the guard. Hold '+hint('KeyG')+', then counter with '+hint('KeyF')+'.':'Follow the gold light.';
      goal(title+'   '+(index+1)+'/'+steps.length+'\n'+s.name+'\n'+tip);
    }
    function reset(){
      index=0;inventory.clear();
      for(const e of entries){e.puzzle?.reset();e.nodes[0].fight?.reset();}
      refresh();
    }
    reset();
    return {reset,step(dt,input){
      const e=entries[index];
      if(!e)return;
      const {fight,rig,group}=e.nodes[0];
      if(!rig)return;
      group.rotation.y=Math.atan2(group.position.x-position.x,group.position.z-position.z);
      if(!fight){rig.step(dt,{});return;}
      const f=fight.step(dt,input);
      rig.step(dt,{action:{name:'sword',ready:f.phase==='windup',progress:f.phase==='recover'?Math.min(1,(.88-f.remaining)*3):0}});
      if(f.phase==='won')advance(e.s);
      else if(f.phase==='lost'){fight.reset();say('Face your opponent and guard through the strike. Try again.');}
      else if(f.phase!=='ready')goal(e.s.name+'   '+f.hp+'   /   Health '+f.health+'\n'+(f.open?'Counter! '+hint('KeyF'):f.phase==='windup'?'Guard! '+hint('KeyG'):'Recover'));
      else refresh();
    },state(){
      const e=entries[index];
      return {index,complete:!e,inventory:[...inventory],fight:e?.nodes[0].fight?.state,
        targets:e?.nodes.map(n=>({x:n.group.position.x,z:n.group.position.z})),lights:e?.puzzle?.lights,progress:e?.puzzle?.progress};
    }};
  },{village:{...storyVillage(village),rows:Math.max(village?.rows??3,Math.ceil(steps.length/2)+1)},style,sword:steps.some(s=>s.kind==='duel')});
}

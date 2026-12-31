// All times are seconds. Call once per simulation tick, never per render.
export function encounter({hits=3,health=3,windup=.86,recovery=.88,guardRequired=true,guardReduction=1,parryWindow=0}={}){
  if(![hits,health].every(n=>Number.isInteger(n)&&n>0)||![windup,recovery].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid encounter');
  if(!Number.isFinite(guardReduction)||guardReduction<0||guardReduction>1||!Number.isFinite(parryWindow)||parryWindow<0)
    throw Error('Invalid guard reduction or parry duration');
  const state={};
  function reset(){
    if(parryWindow)state.guardAge=0;
    Object.assign(state,{hp:hits,health,phase:'ready',remaining:0,blocks:0,event:'',open:false});
  }
  reset();
  function step(dt,{near=true,facing=true,guard=false,contact=false}={}){
    const s=state;
    s.event='';
    if(!s.hp||!s.health)return s;
    if(parryWindow)state.guardAge=guard?state.guardAge+dt:0;
    if(!near){
      s.phase='ready';s.open=false;s.remaining=0;
      return s;
    }
    if(s.phase==='ready'){
      s.phase='windup';s.remaining=windup;s.event='warning';
    }
    s.remaining-=dt;
    if(s.phase==='windup'&&s.remaining<=0){
      const blocked=guard&&facing&&!contact;
      const parried=blocked&&parryWindow>0&&s.guardAge<=parryWindow;
      if(blocked)s.blocks++;
      const loss=parried?0:blocked?1-guardReduction:1;
      s.health=Math.max(0,s.health-loss);
      if(s.health<1e-9)s.health=0;
      s.open=!!s.health&&(blocked||!guardRequired);
      s.event=parried?'parry':blocked?'block':'hurt';
      s.phase=s.health?'recover':'lost';
      s.remaining=recovery;
    }else if(s.phase==='recover'){
      if(s.remaining<=0){s.open=false;s.phase='ready';}
      else if(s.open&&contact&&facing){
        s.hp--;s.open=false;s.event='hit';
        if(!s.hp)s.phase='won';
      }
    }
    return s;
  }
  const fields=Object.keys(state);
  function validate(s){
    return !!s&&fields.every(k=>typeof s[k]===typeof state[k]&&(typeof state[k]!=='number'||Number.isFinite(s[k])))&&
      Number.isInteger(s.hp)&&s.hp>=0&&s.hp<=hits&&s.health>=0&&s.health<=health&&
      ['ready','windup','recover','lost','won'].includes(s.phase)&&Number.isSafeInteger(s.blocks)&&s.blocks>=0;
  }
  function restore(s){
    if(!validate(s))throw Error('Invalid encounter state');
    for(const k of fields)state[k]=s[k];
  }
  return {state,step,reset,validate,restore,snapshot:()=>structuredClone(state)};
}

export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function turnToward(yaw,goal,limit){
  return wrap(yaw+Math.max(-limit,Math.min(limit,wrap(goal-yaw))));
}

// Fixed point of impact after launch. Resolve cover when computing the arc.
export function intercept(origin,target,speed,lead=1){
  const dx=target.x-origin.x,dz=target.z-origin.z;
  const vx=(target.vx??0)*lead,vz=(target.vz??0)*lead;
  const a=speed*speed-vx*vx-vz*vz,b=dx*vx+dz*vz,c=dx*dx+dz*dz;
  const disc=b*b+a*c;
  // Prefer the earlier positive root, rationalized to avoid cancellation.
  const time=c===0?0:b<0&&disc>=0?c/(Math.sqrt(disc)-b):
    a>0?(b+Math.sqrt(disc))/a:Infinity;
  // Steering callers still need a finite aim point when pursuit is impossible.
  if(!Number.isFinite(time))return {x:target.x,z:target.z,time:Math.sqrt(c)/speed,unreachable:true};
  return {x:target.x+vx*time,z:target.z+vz*time,time};
}

import {rotatingBox,integrate,collideBoxes,landBox} from './rotation.js';
// Small arcade solver. Optional rotating boxes, metres, seconds and one 60 Hz Studio tick per step.
const presets={
  wood:{mass:2,bounce:.18,strength:12},
  brick:{mass:4,bounce:.08,strength:19},
  rubber:{mass:1,bounce:.86,strength:Infinity},
  iron:{mass:5,bounce:.15,strength:Infinity}
};
const axes=['x','y','z'];
const clamp=(x,r)=>Math.max(-r,Math.min(x,r));
function number(value,min=-Infinity,max=Infinity){
  if(!Number.isFinite(value)||value<min||value>max)throw RangeError('Invalid physics value '+value);
  return value;
}
// Return normal from b to a, plus penetration depth.
function contact(a,b){
  const delta=axes.map(k=>a[k]-b[k]);
  const overlap=delta.map((v,i)=>a.half[i]+b.half[i]-Math.abs(v));
  if(Math.min(...overlap)<=0)return;
  if(a.radius||b.radius){
    const d=delta.map((x,i)=>a.radius&&b.radius?x:x-clamp(x,(a.radius?b:a).half[i]));
    const len=Math.hypot(...d),r=a.radius+b.radius;
    if(len>=r)return;
    if(len>0)return [d.map(x=>x/len),r-len];
  }
  const depth=Math.min(...overlap),axis=overlap.indexOf(depth);
  return [delta.map((v,i)=>i===axis?(Math.sign(v)||1):0),depth];
}

export function physics({gravity=18,ground=()=>0,materials={}}={}){
  number(gravity,0,100);
  const sampleGround=ground;
  ground=(x,z)=>number(sampleGround(x,z));
  const bodies=new Map(),events=[],thrown=new WeakSet();
  let tick=0;
  function add({id,x=0,y=0,z=0,size=[1,1,1],radius=0,material='wood',
    mass,bounce,strength,velocity=[0,0,0],fixed=false,supports=[],detach=false,spin,tilt=0,looseHits}){
    if(typeof id!=='string'||!id||bodies.has(id))throw Error('Expected unique body id');
    if(!Array.isArray(supports)||!supports.every(k=>bodies.get(k)?.fixed))throw Error('Add fixed supports first');
    if(!Object.hasOwn(presets,material)&&!Object.hasOwn(materials,material))throw Error('Unknown material '+material);
    const m={...presets.wood,...presets[material],...materials[material]};
    if(!Array.isArray(size)||size.length!==3||!Array.isArray(velocity)||velocity.length!==3)
      throw Error('Expected three axes');
    number(radius,0);
    const half=size.map(v=>radius||number(v,.001)/2);
    const hp=strength??m.strength;
    const body={id,x:number(x),y:number(y),z:number(z),half,radius,material,
      velocity:velocity.map(v=>number(v)),mass:number(mass??m.mass,.001),
      bounce:number(bounce??m.bounce,0,1),hp:hp===Infinity?hp:number(hp,.001),
      detach,fixed:fixed||supports.length>0,supports:[...supports]};
    if(looseHits!==undefined){
      if(!Number.isSafeInteger(looseHits)||looseHits<1)throw RangeError('Invalid loose hit count');
      body.hitsLeft=looseHits;
    }
    number(tilt,-Math.PI,Math.PI);
    if(spin!==undefined||tilt){
      rotatingBox(body,spin??[0,0,0]);
      if(tilt){
        body.orientation=[0,0,Math.sin(tilt/2),Math.cos(tilt/2)];
        integrate(body,0);
      }
    }
    else body.extent=half;
    bodies.set(id,body);
    return body;
  }
  // A detachable body's strength belongs to its joint. Once free it
  // keeps its collider, mass and identity through landing and reuse.
  function release(b){
    b.fixed=false;
    b.supports=[];
    if(b.detach)b.hp=Infinity;
    events.push({type:'fall',id:b.id});
  }
  function checkSupports(){
    // Dependencies always come after their supports in insertion order.
    for(const b of bodies.values()){
      if(b.fixed&&b.supports.length&&!b.supports.some(k=>bodies.get(k)?.fixed)){
        release(b);
      }
    }
  }
  function remove(id){
    if(bodies.delete(id))checkSupports();
  }
  // Optional wear for reusable debris. Only explicit strikes and the first
  // hard impact of a throw count. Support failure and bouncing cost nothing.
  function strike(id){
    const b=bodies.get(id);
    if(!b||b.fixed||b.carried||b.hitsLeft===undefined)return;
    if(--b.hitsLeft===0){
      events.push({type:'break',id,worn:true});
      remove(id);
    }
    return b.hitsLeft;
  }
  function launch(id,velocity){
    const b=bodies.get(id);
    if(!b||b.fixed||b.carried)throw Error('Launch requires a loose body');
    if(!Array.isArray(velocity)||velocity.length!==3)throw Error('Expected three axes');
    b.velocity=velocity.map(v=>number(v));
    thrown.add(b);
  }
  function damage(id,amount){
    const b=bodies.get(id);
    if(!b)return;
    b.hp-=number(amount,0);
    if(b.hp<=0){
      if(b.fixed&&b.detach){
        release(b);
        checkSupports();
        return;
      }
      events.push({type:'break',id});
      remove(id);
    }
  }
  function resolve(a,b,n,depth){
    const ia=a.fixed?0:1/a.mass,ib=!b||b.fixed?0:1/b.mass;
    const speed=n.reduce((v,d,i)=>v+d*((b?.velocity[i]??0)-a.velocity[i]),0);
    const bounce=speed<1?0:Math.max(a.bounce,b?.bounce??0);
    const impulse=Math.max(0,speed)*(1+bounce)/(ia+ib);
    for(const [i,k] of axes.entries()){
      a[k]+=n[i]*depth*ia/(ia+ib);
      a.velocity[i]+=n[i]*impulse*ia;
      if(b){
        b[k]-=n[i]*depth*ib/(ia+ib);
        b.velocity[i]-=n[i]*impulse*ib;
      }
    }
    // Sliding friction when a loose section lands on another box.
    if(b&&n[1]&&!a.radius&&!b.radius&&speed>0&&(a.detach||b.detach)){
      for(const i of [0,2]){
        const drag=clamp((a.velocity[i]-b.velocity[i])/(ia+ib),impulse*.07);
        a.velocity[i]-=drag*ia;
        b.velocity[i]+=drag*ib;
      }
    }
    impact(a,b,{speed,impulse});
  }
  function impact(a,b,result){
    if(!result)return;
    if(result.impulse>0){a.contactTick=tick;if(b)b.contactTick=tick;}
    const {speed,impulse}=result;
    if(speed>1)events.push({type:'hit',id:a.id,other:b?.id??null,speed,impulse,x:a.x,y:a.y,z:a.z});
    const launched=thrown.has(a)||thrown.has(b);
    if(launched&&speed>1){
      thrown.delete(a);thrown.delete(b);
    }
    if(speed>3){
      for(const body of [a,b]){
        if(!body)continue;
        if(body.fixed||body.hitsLeft===undefined)damage(body.id,impulse);
        else if(launched)strike(body.id);
      }
    }
  }
  // Estimate the tangent plane at a sphere's footprint. A normal impulse
  // cancels only inward motion, leaving gravity's downhill component intact.
  function terrainContact(b){
    const {x,y,z,radius:r}=b;
    const height=ground(x,z);
    if(y-height>=b.half[1]*2)return;
    const n=[0,1,0];
    if(r){
      const d=r*.4;
      n[0]=(ground(x-d,z)-ground(x+d,z))/(2*d);
      n[2]=(ground(x,z-d)-ground(x,z+d))/(2*d);
      const len=Math.hypot(...n);
      // A discontinuity is a ledge, not a ramp.
      if(len>3){n[0]=n[2]=0;}
      else for(let i=0;i<3;i++)n[i]/=len;
    }
    const depth=b.half[1]-(y-height)*n[1];
    if(depth<=0)return;
    resolve(b,null,n,depth);
    const v=b.velocity;
    const normalSpeed=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];
    for(let i=0;i<3;i++)v[i]-=.025*(v[i]-normalSpeed*n[i]);
  }
  const rotated=b=>b.spin&&(!b.fixed||b.orientation[3]!==1);
  function checkBodies(){
    for(const b of bodies.values()){
      for(const key of axes)if(!Number.isFinite(b[key]))throw Error('Tick '+tick+' '+b.id+' '+key+'='+b[key]);
      for(const key of ['velocity','spin','orientation']){
        if(key!=='velocity'&&b[key]===undefined)continue;
        const a=b[key],n=key==='orientation'?4:3;
        if(a?.length!==n||!Array.from(a).every(Number.isFinite)||
          (key==='orientation'&&Math.abs(Math.hypot(...a)-1)>.001))
          throw Error('Tick '+tick+' '+b.id+' invalid '+key+' '+String(a));
      }
    }
  }
  function step(){
    checkBodies();
    tick++;
    const list=[...bodies.values()].filter(b=>!b.carried);
    const dt=1/240;
    // Suppress accumulated contact drift in piles. Re-evaluate support on
    // every tick so lifting a lower block immediately wakes the upper one.
    const resting=[];
    for(const b of list)if(b.spin&&!b.fixed&&Math.hypot(...b.spin,...b.velocity)<.20)
      resting.push([b,b.x,b.y,b.z,b.orientation.slice()]);
    for(let pass=0;pass<4;pass++){
      for(const b of list){
        if(b.fixed||!bodies.has(b.id))continue;
        b.velocity[1]-=gravity*dt;
        axes.forEach((k,i)=>b[k]+=b.velocity[i]*dt);
        if(b.spin){
          integrate(b,dt);
          impact(b,null,landBox(b,ground));
        }else terrainContact(b);
      }
      for(let i=0;i<list.length;i++){
        const a=list[i];
        for(let j=i+1;j<list.length;j++){
          const b=list[j];
          if(a.fixed&&b.fixed||!bodies.has(a.id)||!bodies.has(b.id))continue;
          if(Math.abs(a.x-b.x)>=a.extent[0]+b.extent[0]||Math.abs(a.z-b.z)>=a.extent[2]+b.extent[2])continue;
          if(Math.abs(a.y-b.y)>=a.extent[1]+b.extent[1])continue;
          if(rotated(a)||rotated(b)){
            impact(a,b,collideBoxes(a,b));
            continue;
          }
          const hit=contact(a,b);
          if(hit)resolve(a,b,...hit);
        }
      }
    }
    for(const [b,x,y,z,q] of resting){
      if(b.contactTick!==tick||Math.hypot(...b.spin,...b.velocity)>=.20||Math.hypot(x-b.x,y-b.y,z-b.z)>.0025)continue;
      if(Math.abs(b.velocity[1])>.13)continue;
      b.x=x;b.y=y;b.z=z;
      b.velocity.fill(0);
      b.orientation=q;
      integrate(b,0);
      b.spin.fill(0);
    }
    checkBodies();
    return events.splice(0);
  }
  return {add,remove,damage,strike,launch,step,bodies,get tick(){return tick;}};
}

// Optional arcade fire simulation. Keep fuel and wetness tied to each body,
// not its id, so replacing a broken object always gives it a fresh start.
export function combustion(world,{burnTicks=300,spreadTicks=108,wetTicks=210,gap=.24,maxLevel=3,growthTicks=60}={}){
  for(const n of [burnTicks,spreadTicks,wetTicks,growthTicks]){
    if(!Number.isInteger(n)||n<1||n>36000)throw RangeError('Invalid fire timing');
  }
  number(gap,0,5);
  if(!Number.isInteger(maxLevel)||maxLevel<1||maxLevel>10)throw RangeError('Invalid fire level');
  const burning=new Set(),fuel=new WeakMap(),wetUntil=new WeakMap();
  let extinguished=0;
  const live=b=>b?.material==='wood'&&world.bodies.get(b.id)===b;
  function ignite(b){
    if(!live(b)||burning.has(b)||world.tick<wetUntil.get(b))return false;
    if(!fuel.has(b))fuel.set(b,{remaining:burnTicks,damage:Number.isFinite(b.hp)?b.hp/burnTicks:0});
    const f=fuel.get(b);
    if(!f.remaining)return false;
    f.level=1;f.growIn=growthTicks;f.cooling=false;
    burning.add(b);
    return true;
  }
  function level(b){return burning.has(b)?fuel.get(b).level:0;}
  function wet(b){
    if(!live(b))return;
    if(level(b)>1){
      const f=fuel.get(b);
      f.level--;
      // Give the player time to follow up before this fire can grow again.
      f.growIn=2*growthTicks;f.cooling=true;
      return;
    }
    wetUntil.set(b,world.tick+wetTicks);
    if(burning.delete(b))extinguished++;
  }
  // Measure from the impact to each body's nearest bounding-box face.
  // A decorative mesh may extend outside its collider, so include direct hits.
  function affect(point,radius,direct,apply){
    number(radius,0,8);
    for(const axis of axes)number(point[axis]);
    for(const b of world.bodies.values()){
      if(b.material!=='wood')continue;
      const delta=axes.map((k,i)=>Math.max(0,Math.abs(point[k]-b[k])-b.extent[i]));
      if(b===direct||Math.hypot(...delta)<=radius)apply(b);
    }
  }
  function igniteAt(point,radius,direct){affect(point,radius,direct,ignite);}
  function wetAt(point,radius,direct){affect(point,radius,direct,wet);}
  function near(a,b){
    return Math.hypot(...axes.map((axis,i)=>Math.max(0,Math.abs(a[axis]-b[axis])-a.extent[i]-b.extent[i])))<=gap;
  }
  function step(){
    // Defer new ignitions so a row cannot catch fire in one tick.
    const next=new Set();
    for(const b of burning){
      if(!live(b)){burning.delete(b);continue;}
      const f=fuel.get(b);
      if(f.level<maxLevel&&--f.growIn===0){
        f.level++;f.growIn=growthTicks;f.cooling=false;
      }
      // A partly suppressed fire burns at half speed and cannot spread.
      if(f.cooling&&f.growIn%2)continue;
      f.remaining--;
      if(!f.cooling&&(burnTicks-f.remaining)%spreadTicks===0){
        for(const other of world.bodies.values()){
          if(other!==b&&other.material==='wood'&&!burning.has(other)&&near(b,other))next.add(other);
        }
      }
      if(Number.isFinite(b.hp))world.damage(b.id,f.remaining?f.damage:b.hp);
      if(!f.remaining||!live(b))burning.delete(b);
    }
    for(const b of next)ignite(b);
  }
  return {ignite,wet,igniteAt,wetAt,level,maxLevel,step,burning,get extinguished(){return extinguished;}};
}

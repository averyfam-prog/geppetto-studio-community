// Small arcade solver. Fixed axes, metres, seconds and one 60 Hz Studio tick per step.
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
  const bodies=new Map(),events=[];
  let tick=0;
  function add({id,x=0,y=0,z=0,size=[1,1,1],radius=0,material='wood',
    mass,bounce,strength,velocity=[0,0,0],fixed=false,supports=[],detach=false}){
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
    if(speed>1)events.push({type:'hit',id:a.id,other:b?.id??null,speed,impulse,x:a.x,y:a.y,z:a.z});
    if(speed>3){
      damage(a.id,impulse);
      if(b)damage(b.id,impulse);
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
  function step(){
    tick++;
    const list=[...bodies.values()];
    const dt=1/240;
    for(let pass=0;pass<4;pass++){
      for(const b of list){
        if(b.fixed||!bodies.has(b.id))continue;
        b.velocity[1]-=gravity*dt;
        axes.forEach((k,i)=>b[k]+=b.velocity[i]*dt);
        terrainContact(b);
      }
      for(let i=0;i<list.length;i++){
        const a=list[i];
        for(let j=i+1;j<list.length;j++){
          const b=list[j];
          if(a.fixed&&b.fixed||!bodies.has(a.id)||!bodies.has(b.id))continue;
          if(Math.abs(a.x-b.x)>=a.half[0]+b.half[0]||Math.abs(a.z-b.z)>=a.half[2]+b.half[2])continue;
          const hit=contact(a,b);
          if(hit)resolve(a,b,...hit);
        }
      }
    }
    return events.splice(0);
  }
  return {add,remove,damage,step,bodies,get tick(){return tick;}};
}

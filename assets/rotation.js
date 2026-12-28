// Rotating box contacts, Y up. Angular velocity is in world radians/second.
import {Vector3 as V,Quaternion} from 'three/webgpu';

const base=[new V(1,0,0),new V(0,1,0),new V(0,0,1)];
const basis=b=>b.axes??base;
const invMass=b=>!b||b.fixed?0:1/b.mass;
const delta=(a,b)=>new V().subVectors(a,b);
const cross=(a,b)=>new V().crossVectors(a,b);
const dot=(a,b)=>a.dot(b);

export function rotatingBox(b,spin){
  if(b.radius||!Array.isArray(spin)||spin.length!==3||!spin.every(Number.isFinite))
    throw TypeError('Expected a box and three finite angular velocities');
  b.spin=[...spin];
  b.orientation=[0,0,0,1];
  b.axes=base.map(v=>v.clone());
  b.extent=b.half.slice();
  b.inverseInertia=b.half.map((_,i)=>3/(b.mass*(b.half[(i+1)%3]**2+b.half[(i+2)%3]**2)));
}
function reach(b,n){
  const axes=basis(b);
  return Math.abs(dot(n,axes[0]))*b.half[0]+Math.abs(dot(n,axes[1]))*b.half[1]+
    Math.abs(dot(n,axes[2]))*b.half[2];
}
export function integrate(b,dt){
  const w=new V().fromArray(b.spin),speed=w.length();
  if(speed===0&&dt!==0)return;
  const q=new Quaternion().fromArray(b.orientation);
  if(dt)q.premultiply(new Quaternion().setFromAxisAngle(w.normalize(),speed*dt)).normalize();
  q.toArray(b.orientation);
  base.forEach((v,i)=>b.axes[i].copy(v).applyQuaternion(q));
  base.forEach((v,i)=>b.extent[i]=reach(b,v));
  if(dt)for(let i=0;i<3;i++)b.spin[i]*=.9995;
}
function corners(b,visit){
  const axes=basis(b);
  for(let k=0;k<8;k++){
    const p=new V().copy(b);
    for(let i=0;i<3;i++)p.addScaledVector(axes[i],k&(1<<i)?b.half[i]:-b.half[i]);
    visit(p);
  }
}
function contains(b,p){
  const r=delta(p,b);
  return basis(b).every((v,i)=>Math.abs(dot(r,v))<=b.half[i]+.0005);
}
function closest(b,p){
  const r=delta(p,b),out=new V().copy(b);
  basis(b).forEach((v,i)=>out.addScaledVector(v,Math.max(-b.half[i],Math.min(b.half[i],dot(r,v)))));
  return out;
}
function manifold(a,b){
  if(a.radius||b.radius){
    const [ball,box]=a.radius?[a,b]:[b,a];
    const p=closest(box,ball),n=delta(ball,p);
    const depth=ball.radius-n.length();
    if(depth<=0)return;
    if(!n.lengthSq())n.copy(base[1]);
    return {n:n.normalize().multiplyScalar(a.radius?1:-1),depth,points:[p]};
  }
  // Separating axes of two boxes: six face normals and nine edge pairs.
  const d=delta(a,b);
  let n,depth=Infinity;
  function overlaps(v){
    const overlap=reach(a,v)+reach(b,v)-Math.abs(dot(d,v));
    if(overlap<=0)return false;
    if(overlap<depth){n=v;depth=overlap;}
    return true;
  }
  for(const axis of [...basis(a),...basis(b)])if(!overlaps(axis))return;
  for(const u of basis(a))for(const v of basis(b)){
    const axis=cross(u,v);
    if(axis.lengthSq()>1e-9&&!overlaps(axis.normalize()))return;
  }
  n=n.clone();
  if(dot(n,d)<0)n.negate();
  const points=[];
  corners(a,p=>{if(contains(b,p))points.push(p);});
  corners(b,p=>{if(contains(a,p))points.push(p);});
  if(!points.length){
    // Edge crossing with no vertex in the other box.
    let p=closest(a,b);
    for(let i=0;i<4;i++)p=closest(a,closest(b,p));
    points.push(p);
  }
  return {n,points,depth};
}
function inertia(b,v){
  const out=new V();
  if(b?.spin&&!b.fixed)b.axes.forEach((axis,i)=>out.addScaledVector(axis,dot(axis,v)*b.inverseInertia[i]));
  return out;
}
function velocity(b,r){
  if(!b||b.fixed)return new V();
  const v=new V().fromArray(b.velocity);
  return b.spin?v.add(cross(new V().fromArray(b.spin),r)):v;
}
function push(b,r,j){
  if(!b||b.fixed)return;
  const torque=inertia(b,cross(r,j));
  for(let i=0;i<3;i++){
    b.velocity[i]+=dot(base[i],j)/b.mass;
    if(b.spin)b.spin[i]+=dot(base[i],torque);
  }
}
function effective(b,r,axis){
  const t=cross(r,axis);
  return invMass(b)+dot(t,inertia(b,t));
}
function solve(a,b,{n,points,depth}){
  const contacts=points.map(p=>{
    const ra=delta(p,a),rb=b?delta(p,b):new V();
    const relative=()=>velocity(a,ra).sub(velocity(b,rb));
    const speed=-dot(n,relative());
    const rebound=speed<1?0:speed*Math.max(a.bounce,b?.bounce??0);
    const mass=1/(effective(a,ra,n)+effective(b,rb,n));
    return {ra,rb,relative,speed,rebound,mass,total:0};
  });
  // Iterate over all contacts to support resting faces without a pivot at the centre.
  for(let pass=0;pass<5;pass++)for(const c of contacts){
    const impulse=Math.max(-c.total,(c.rebound-dot(n,c.relative()))*c.mass);
    c.total+=impulse;
    const j=n.clone().multiplyScalar(impulse);
    push(a,c.ra,j);push(b,c.rb,j.negate());
    if(impulse<=0)continue;
    const tangent=c.relative();
    tangent.addScaledVector(n,-dot(n,tangent));
    const slip=tangent.length();
    if(slip<1e-8)continue;
    tangent.normalize();
    const friction=Math.min(.46*impulse,slip/(effective(a,c.ra,tangent)+effective(b,c.rb,tangent)));
    tangent.multiplyScalar(-friction);
    push(a,c.ra,tangent);push(b,c.rb,tangent.negate());
  }
  // Small losses at loaded contacts dissipate rocking and spin.
  for(const body of [a,b])if(body?.spin&&!body.fixed){
    const drag=Math.abs(n.y)>.5 ? .982 : .995;
    for(let i=0;i<3;i++)body.spin[i]*=drag;
  }
  const correction=depth/(invMass(a)+invMass(b));
  for(const [body,sign] of [[a,1],[b,-1]])if(body&&!body.fixed){
    const s=sign*correction/body.mass;
    body.x+=n.x*s;body.y+=n.y*s;body.z+=n.z*s;
  }
  return {speed:Math.max(...contacts.map(c=>c.speed)),impulse:contacts.reduce((s,c)=>s+c.total,0)};
}
export function collideBoxes(a,b){
  const hit=manifold(a,b);
  if(hit)return solve(a,b,hit);
}
export function landBox(b,ground){
  let depth=0;
  const points=[];
  corners(b,p=>{
    const d=ground(p.x,p.z)-p.y;
    if(d>=-.001)points.push(p);
    depth=Math.max(depth,d);
  });
  if(!depth)return;
  const result=solve(b,null,{n:base[1],depth,points});
  if(Math.hypot(...b.velocity)<.04&&Math.hypot(...b.spin)<.05&&points.length>=3){
    b.velocity.fill(0);
    b.spin.fill(0);
  }
  return result;
}

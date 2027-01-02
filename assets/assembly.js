import {physics} from './physics.js';
const axes=['x','y','z'];
const bounded=(v,min,max)=>{
 if(!Number.isFinite(v)||v<min||v>max)throw Error('Unsafe assembly parameter');
 return v;
};
export function assembly({design={},ground=()=>0}={}){
 const saved=structuredClone(design);
 let world,links,trace;
 function body(id){
   const b=world.bodies.get(id);
   if(!b)throw Error('Unknown anchor '+id);
   return b;
 }
 function reset(){
   world=physics({gravity:saved.gravity,ground});trace=[];links=new Map();
   for(const spec of saved.bodies??[])world.add(spec);
   for(const {id,path,length,stiffness=220,damping=12,limit=800,joint=false} of saved.links??[]){
     if(!id||links.has(id)||path.length<2||path.length>16)throw Error('Invalid constraint');
     const nodes=path.map(body);
     if(nodes.some(b=>!b.fixed&&b.mass<.5))throw Error('Use masses >= 0.5');
     links.set(id,{id,nodes,length:bounded(length,.05,500),k:bounded(stiffness,1,500),
       damping:bounded(damping,0,20),limit:bounded(limit,1,1e6),joint,load:0,stress:0,slack:0,status:'attached'});
   }
 }
 reset();
 function step(){
   for(const c of links.values()){
     if(c.status!=='attached')continue;
     const impulses=[];
     let length=0,rate=0;
     for(let i=1;i<c.nodes.length;i++){
       const a=c.nodes[i-1],b=c.nodes[i];
       if(!world.bodies.has(a.id)||!world.bodies.has(b.id)){c.status='missing';break;}
       const delta=axes.map(k=>b[k]-a[k]),d=Math.hypot(...delta);
       length+=d;
       if(d<1e-8)continue;
       const dir=delta.map(v=>v/d);
       rate+=dir.reduce((s,v,j)=>s+v*(b.velocity[j]-a.velocity[j]),0);
       impulses.push({a,b,dir});
     }
     if(c.status!=='attached')continue;
     const extension=length-c.length;
     c.slack=Math.max(0,-extension);
     const force=c.k*extension+c.damping*rate;
     c.load=c.joint?force:extension<0?0:Math.max(0,force);
     c.stress=Math.abs(c.load)/c.limit;
     if(c.stress>1){c.status='broken';continue;}
     for(const {a,b,dir} of impulses)dir.forEach((v,i)=>{
       const impulse=v*c.load/60;
       if(!a.fixed)a.velocity[i]+=impulse/a.mass;
       if(!b.fixed)b.velocity[i]-=impulse/b.mass;
     });
   }
   const events=world.step();
   if(trace.length>=120)trace.shift();
   trace.push({tick:world.tick,links:Array.from(links.values(),({id,status,load,stress,slack})=>({id,status,load,stress,slack}))});
   return events;
 }
 function winch(id,rate){
   const c=links.get(id);
   if(c.status==='attached')c.length=Math.max(.05,Math.min(500,c.length+bounded(rate,-6,6)/60));
 }
 function move(id,delta,riders=[]){
   const b=body(id);
   if(!b.fixed||delta.length!==3)throw Error('Select a fixed platform');
   delta.forEach(n=>bounded(n,-.25,.25));
   const on=riders.map(body).filter(r=>Math.abs(r.y-r.half[1]-b.y-b.half[1])<.03&&
     [0,2].every(i=>Math.abs(r[axes[i]]-b[axes[i]])<b.half[i]));
   for(const r of [b,...on])axes.forEach((k,i)=>r[k]+=delta[i]);
 }
 function boom(id,pivot,radius,yaw,pitch=0){
   const b=body(id);
   if(!b.fixed)throw Error('Use a fixed tip');
   const reach=radius*Math.cos(pitch);
   const delta=[pivot.x-reach*Math.sin(yaw)-b.x,pivot.y+radius*Math.sin(pitch)-b.y,pivot.z-reach*Math.cos(yaw)-b.z];
   move(id,delta);
 }
 function inside(id,center,half,{settled=false}={}){
   const b=body(id);
   return axes.every((k,i)=>Math.abs(b[k]-center[k])+b.extent[i]<=half[i])&&(!settled||Math.hypot(...b.velocity)<.08);
 }
 function plate(id){
   const p=body(id);
   return [...world.bodies.values()].filter(b=>!b.fixed&&Math.abs(b.y-b.half[1]-p.y-p.half[1])<.03&&
     [0,2].every(i=>Math.abs(b[axes[i]]-p[axes[i]])<=p.half[i])).reduce((v,b)=>v+b.mass,0);
 }
 function door(id,open,closedY,lift,speed=1){
   const dy=closedY+(open?lift:0)-body(id).y,limit=bounded(speed,0,10)/60;
   move(id,[0,Math.max(-limit,Math.min(limit,dy)),0]);
 }
 function release(id){const c=links.get(id);if(c.status==='attached'){c.status='released';c.load=c.stress=0;}}
 return {body,step,move,boom,inside,plate,door,winch,release,reset,save:()=>structuredClone(saved),
   lever:(force,inputArm,outputArm)=>force*bounded(inputArm,.01,100)/bounded(outputArm,.01,100),
   switch:(id,on)=>{body(id).active=!!on;return body(id).active;},
   get trace(){return trace;},get links(){return links;},get world(){return world;}};
}
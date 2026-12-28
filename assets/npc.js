import {point,range} from './environment.js';
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x));
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const modes=['idle','patrol','follow','flee'];

export function npc({x=0,z=0,yaw=0,route=[],loop=true,speed=4,accel=8,turn=4,
  arrive=.35,spacing=1,sense=20,fov=Math.PI*2,memory=1,reaction='follow'}={}){
  point(x,z);
  range('yaw',yaw,-1e9,1e9);
  range('speed',speed,.01,500);range('accel',accel,.01,1000);range('turn',turn,.01,100);
  range('arrive',arrive,.001,1e4);range('spacing',spacing,0,1e4);
  range('sense',sense,0,1e6);range('fov',fov,0,Math.PI*2);range('memory',memory,0,3600);
  if(!['follow','flee','ignore'].includes(reaction))throw Error('Invalid reaction');
  if(!Array.isArray(route)||route.length>65536)throw Error('Invalid route');
  const path=route.map(({x,z})=>{point(x,z);return {x,z};});
  const initial={x,z,yaw:angle(yaw),speed:0,index:0,mode:path.length?'patrol':'idle',
    remaining:0,lastX:x,lastZ:z};
  const s={...initial};
  function restore(data){
    const copy={};
    for(const k of Object.keys(initial))copy[k]=data[k];
    point(copy.x,copy.z);point(copy.lastX,copy.lastZ);
    range('yaw',copy.yaw,-Math.PI,Math.PI);range('speed',copy.speed,0,speed);
    range('remaining',copy.remaining,0,memory);
    range('index',copy.index,0,loop&&path.length?path.length-1:path.length,true);
    if(!modes.includes(copy.mode))throw Error('Invalid NPC mode');
    return Object.assign(s,copy);
  }
  function sees(p,visible){
    point(p.x,p.z);
    const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz);
    return d<=sense&&(d===0||Math.abs(angle(Math.atan2(dx,-dz)-s.yaw))<=fov/2)
      &&(!visible||visible(s,p));
  }
  // Local avoidance is a steering preference. World collisions belong to the caller.
  function step(dt,{target,visible,neighbors=[]}={}){
    range('dt',dt,0,1/30);
    if(!dt)return s;
    const seen=reaction!=='ignore'&&target&&sees(target,visible);
    if(seen){
      s.lastX=target.x;s.lastZ=target.z;s.remaining=memory;
    }else s.remaining=Math.max(0,s.remaining-dt);
    const tracking=seen||s.remaining>0;
    if(!tracking&&path[s.index]){
      const p=path[s.index];
      if(Math.hypot(p.x-s.x,p.z-s.z)<=arrive){
        s.index++;
        if(loop&&s.index===path.length)s.index=0;
      }
    }
    const goal=tracking?{x:s.lastX,z:s.lastZ}:path[s.index];
    s.mode=tracking?reaction:goal?'patrol':'idle';
    let dx=0,dz=0,desired=0;
    if(goal){
      const a=goal.x-s.x,b=goal.z-s.z,d=Math.hypot(a,b);
      const flee=s.mode==='flee';
      if(flee||d>arrive){
        dx=d?a/d*(flee?-1:1):Math.sin(s.yaw);
        dz=d?b/d*(flee?-1:1):-Math.cos(s.yaw);
        desired=flee?speed:Math.min(speed,Math.sqrt(2*accel*Math.max(0,d-arrive*.5)));
      }
    }
    for(const p of neighbors){
      if(p===s)continue;
      point(p.x,p.z);
      const radius=spacing+range('radius',p.radius??0,0,1e5);
      const a=s.x-p.x,b=s.z-p.z,d=Math.hypot(a,b);
      if(d>=radius)continue;
      const weight=2*(1-d/radius);
      dx+=d?a/d*weight:weight;dz+=d?b/d*weight:0;
      desired=Math.max(desired,speed*weight/2);
    }
    if(Math.hypot(dx,dz)>1e-8){
      const error=angle(Math.atan2(dx,-dz)-s.yaw);
      s.yaw=angle(s.yaw+clamp(error,turn*dt));
      desired*=Math.max(0,Math.cos(error));
    }else desired=0;
    s.speed+=clamp(desired-s.speed,accel*dt);
    s.x+=Math.sin(s.yaw)*s.speed*dt;s.z-=Math.cos(s.yaw)*s.speed*dt;
    return s;
  }
  return {state:s,step,reset:()=>restore(initial),snapshot:()=>({...s}),restore};
}

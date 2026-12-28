import {Group,Mesh,SphereGeometry,MeshBasicMaterial,Vector3} from 'three/webgpu';

// Select a visible target by angle and range. Games decide when to lock or fire.
export function acquire(v,targets,{angle=.55,range=100,height}={}){
  let best=null,score=Infinity;
  for(const t of targets){
    if(t.active===false)continue;
    const x=t.x-v.x,z=t.z-v.z,d=Math.hypot(x,z);
    if(d>range||d<.001)continue;
    const dot=(Math.sin(v.yaw)*x-Math.cos(v.yaw)*z)/d;
    const rank=1-dot+.09*d/range;
    if(dot<Math.cos(angle)||rank>=score)continue;
    if(height){
      const y=v.y+1.8;
      let blocked=false;
      for(let s=1;s<d;s++){
        const f=s/d;
        if(height(v.x+x*f,v.z+z*f)>y+(t.y-y)*f-.18){blocked=true;break;}
      }
      if(blocked)continue;
    }
    best=t;score=rank;
  }
  return best;
}

export function pulses({capacity=32,speed=86,cooldown=.22,range=150,radius=.18,height}={}){
  if(!Number.isInteger(capacity)||capacity<1||capacity>256||![speed,cooldown,range,radius].every(n=>Number.isFinite(n)&&n>0)||
    speed>500||range>2000)throw Error('Invalid pulse settings');
  const group=new Group(),geo=new SphereGeometry(1,8,6);
  const colors=[0xffec84,0xff7733,0xfff4cd].map(color=>new MeshBasicMaterial({color}));
  function dot(i){
    const m=new Mesh(geo,colors[i]);
    m.visible=false;group.add(m);return m;
  }
  const pool=Array.from({length:capacity},()=>({mesh:dot(0),dir:new Vector3(),left:0}));
  const sparks=Array.from({length:48},(_,i)=>({mesh:dot(i%3),velocity:new Vector3(),life:0}));
  let wait=0,next=0;
  function burst(p){
    for(let i=0;i<12;i++){
      const s=sparks[next++%sparks.length];
      s.life=.36;
      s.mesh.visible=true;
      s.mesh.position.copy(p);
      s.mesh.scale.setScalar(.16);
      s.velocity.set(5*Math.cos(i*2.4),2+i%5,5*Math.sin(i*2.4));
    }
  }
  function fire(origin,direction){
    if(wait>1e-8)return false;
    const b=pool.find(x=>!x.left);
    if(!b)return false;
    const d=b.dir.copy(direction);
    if(![origin.x,origin.y,origin.z,d.x,d.y,d.z].every(Number.isFinite)||!d.lengthSq())throw Error('Expected a muzzle and nonzero direction');
    d.normalize();
    b.left=range;
    b.mesh.position.copy(origin);
    b.mesh.visible=true;
    b.mesh.scale.set(radius,radius,radius*3.6);
    b.mesh.lookAt(origin.x+d.x,origin.y+d.y,origin.z+d.z);
    wait=cooldown;
    return true;
  }
  function step(targets,dt=1/60){
    if(!Number.isFinite(dt)||dt<=0||dt>1/30)throw Error('Invalid pulse step');
    wait=Math.max(0,wait-dt);
    for(const s of sparks)if(s.life>0){
      s.life-=dt;s.velocity.y-=19*dt;
      s.mesh.position.addScaledVector(s.velocity,dt);
      s.mesh.scale.setScalar(Math.max(0,s.life*.46));
      s.mesh.visible=s.life>0;
    }
    const hits=[];
    for(const b of pool)if(b.left>0){
      const p=b.mesh.position,d=b.dir;
      let travel=Math.min(speed*dt,b.left),victim=null;
      for(const t of targets){
        if(t.active===false)continue;
        const x=t.x-p.x,y=t.y-p.y,z=t.z-p.z;
        const along=x*d.x+y*d.y+z*d.z;
        const disc=(t.radius+radius)**2-(x*x+y*y+z*z-along*along);
        if(disc<0)continue;
        const root=Math.sqrt(disc);
        if(along+root<0)continue;
        const enter=Math.max(0,along-root);
        if(enter<=travel){travel=enter;victim=t;}
      }
      let blocked=false;
      if(height){
        const steps=Math.max(1,Math.ceil(travel/.35));
        for(let i=0;i<=steps;i++){
          const s=travel*i/steps;
          if(p.y+s*d.y-radius<=height(p.x+s*d.x,p.z+s*d.z)){
            travel=s;blocked=true;victim=null;break;
          }
        }
      }
      p.addScaledVector(d,travel);
      if(victim)hits.push({target:victim,point:p.clone()});
      if(blocked||victim)burst(p);
      b.left=blocked||victim?0:Math.max(0,b.left-travel);
      b.mesh.visible=b.left>0;
    }
    return hits;
  }
  function reset(){
    wait=next=0;
    for(const b of pool){b.mesh.visible=false;b.left=0;}
    for(const s of sparks){s.mesh.visible=false;s.life=0;}
  }
  function dispose(){
    group.removeFromParent();geo.dispose();colors.forEach(m=>m.dispose());group.children.forEach(m=>m.dispose());
  }
  return {group,fire,step,reset,dispose,get active(){return pool.filter(b=>b.left).length;}};
}

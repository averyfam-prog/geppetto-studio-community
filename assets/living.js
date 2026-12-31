import * as T from 'three/webgpu';
import {random} from '../simulation.js';

export function resident(parts,id,{home={x:0,z:0},route=[],routine='idle',speed=1.8,
  sense=9,reach=1.8,hostile=()=>false,watch,move,interval=1}={}){
  if(!['idle','wander','patrol','follow','flee','guard','trade','investigate','pursue','return'].includes(routine))
    throw Error('Unknown resident routine');
  if(!Number.isInteger(interval)||interval<1||![speed,sense,reach].every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid resident motion');
  const start={x:home.x,z:home.z,yaw:0,mode:routine,waypoint:0,goal:null,cooldown:0};
  const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  return parts.use(id,{initial:start,validate:s=>point(s)&&Number.isFinite(s.yaw)&&typeof s.mode==='string'&&
    Number.isSafeInteger(s.waypoint)&&s.waypoint>=0&&Number.isFinite(s.cooldown)&&(!s.goal||point(s.goal)),
    step(api,dt,input,tick){
      const s=api.state,player=watch?.(input)??input.state??input;
      const distance=point(player)?Math.hypot(player.x-s.x,player.z-s.z):Infinity;
      const stride=distance>60?Math.max(1,Math.min(30,interval)):1;
      if(tick%stride)return;
      dt*=stride;
      s.cooldown=Math.max(0,s.cooldown-dt);
      let goal=home,mode=routine;
      if(distance<=sense&&hostile(player)){
        goal=player;mode=distance<=reach?'attack':'pursue';
      }else if(distance<=reach&&routine==='trade')mode='trade';
      else if(routine==='wander'){
        if(!s.goal||Math.hypot(s.goal.x-s.x,s.goal.z-s.z)<.2)s.goal={x:home.x+(api.random()-.5)*sense,z:home.z+(api.random()-.5)*sense};
        goal=s.goal;
      }else if(['follow','flee','pursue'].includes(routine)&&distance<=sense)goal=player;
      else if(routine==='investigate'&&s.goal)goal=s.goal;
      else if(route.length){
        goal=route[s.waypoint%route.length];mode='patrol';
        if(Math.hypot(goal.x-s.x,goal.z-s.z)<.18)s.waypoint=(s.waypoint+1)%route.length;
      }else if(Math.hypot(home.x-s.x,home.z-s.z)>.2)mode='return';
      else if(mode!=='guard')mode='idle';
      if(s.mode!==mode)api.emit('behavior',{id,mode});
      s.mode=mode;
      if(mode==='attack'&&!s.cooldown){api.emit('attack',{id});s.cooldown=1}
      if(mode==='attack'||mode==='trade'||mode==='idle')return;
      const dx=goal.x-s.x,dz=goal.z-s.z,r=Math.hypot(dx,dz);
      if(!r||mode==='follow'&&r<=reach)return;
      const k=Math.min(1,speed*dt/r)*(mode==='flee'?-1:1);
      const dest=move?move(s,dx*k,dz*k):{x:s.x+dx*k,z:s.z+dz*k};
      s.x=dest.x;s.z=dest.z;s.yaw=Math.atan2(dx*k,-dz*k);
    }});
}

// Ambient movement is a function of seed and tick only. No gameplay reads it.
export function wildlife({seed=42,kind='seabirds',count=12,radius=18,height=9}={}){
  if(!['seabirds','fish','insects','rabbits'].includes(kind)||!Number.isInteger(count)||count<1||count>1024)
    throw Error('Invalid wildlife flock');
  const rng=random(seed),items=Array.from({length:count},()=>[rng()*6.28,.45+rng()*.55,.2+rng()*.3]);
  const birds=kind==='seabirds',bugs=kind==='insects',land=kind==='rabbits';
  const group=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({color:birds?0xeae8d9:bugs?0xffdb59:land?0xad8161:0x5899bd}),count*3);
  group.frustumCulled=false;
  const node=new T.Object3D();
  function update(tick){
    for(let i=0;i<count;i++){
      const [phase,r,speed]=items[i],a=phase+tick*speed/60,b=tick*.2+phase;
      const x=radius*r*Math.cos(a),z=radius*r*Math.sin(a),y=height+(land?.12*Math.abs(Math.sin(b)):.8*Math.sin(a*3));
      for(let side=-1;side<=1;side++){
        const spread=side*(birds?.35:land?.065:.085);
        node.position.set(x+spread*Math.cos(a),y+(side?(birds?.14*Math.sin(b):land?.17:0):0),z+spread*Math.sin(a));
        node.rotation.set(0,-a,birds?side*.5*Math.sin(b):0);
        if(bugs)node.scale.setScalar(.035);
        else if(side)node.scale.set(...(birds?[.44,.035,.1]:land?[.04,.14,.045]:[.15,.03,.08]));
        else node.scale.set(.12,.11,birds?.34:.25);
        node.updateMatrix();group.setMatrixAt(i*3+side+1,node.matrix);
      }
    }
    group.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {group,update,dispose(){group.removeFromParent();group.geometry.dispose();group.material.dispose();group.dispose()}};
}

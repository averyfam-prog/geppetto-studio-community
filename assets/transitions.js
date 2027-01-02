import {Vector3} from 'three/webgpu';
import {sockets} from './sockets.js';
const moves='approach reach grasp carry mount dismount walk run bank turn crouch jump react release'.split(' ');
export function transitions({actor,ground=()=>0,sight=()=>true,range=1.2,margin=.2,notify=()=>{}}={}){
 const body=actor.group,rig=sockets({rig:actor}),home=body.parent;
 if(!home)throw Error('Add actor to an unscaled scene before creating transitions');
 let current,held,mounted,near,tick=0;
 const state={control:actor,busy:false,action:'idle',reason:'',progress:0};
 const world=o=>o.getWorldPosition(new Vector3());
 function usable(target){
   const a=world(body),b=world(target.group);
   const ok=a.distanceTo(b)<=range+(near===target?margin:0)&&sight(a,b);
   near=ok?target:null;return ok;
 }
 function cancel(reason='cancelled'){
   if(!current)return;
   const {start,angles}=current;
   body.position.copy(start);body.quaternion.copy(angles);
   current=null;state.busy=false;state.action='idle';state.reason=reason;state.progress=0;
   actor.step?.(1/60);actor.update?.(tick,'idle');notify(reason);
 }
 function play(action,{target,point,seconds=.45,socket='rightHand',offset=[0,0,0],interrupt=false}={}){
   if(!moves.includes(action)||!(seconds>0&&Number.isFinite(seconds)))throw Error('Invalid transition');
   if(current&&!interrupt)return false;
   if(current)cancel();
   if(mounted&&action!=='dismount'||action==='dismount'&&!mounted)return false;
   if(['reach','grasp','mount'].includes(action)&&(!target||!usable(target)))return false;
   if(action==='grasp'&&(held||!rig.names.includes(socket))||['carry','release'].includes(action)&&!held)return false;
   const mount=action==='mount'?sockets({rig:target}):null;
   if(mount)mount.socket('saddle');
   const aim=point??(target&&world(target.group));
   if(['walk','run','turn','approach','dismount'].includes(action)&&!aim)return false;
   const start=body.position.clone(),angles=body.quaternion.clone();
   const end=aim?new Vector3(aim.x,0,aim.z):start.clone();
   if(action==='approach'){
     const delta=start.clone().sub(end);delta.y=0;
     end.addScaledVector(delta.normalize(),Math.min(range*.7,Math.hypot(start.x-end.x,start.z-end.z)));
   }
   if(aim&&!mounted)rig.face(aim);
   const rotation=body.quaternion.clone();body.quaternion.copy(angles);
   current={action,target,seconds,socket,offset,start,angles,rotation,end,mount,time:0};
   Object.assign(state,{action,busy:true,progress:0,reason:''});notify(action);return true;
 }
 function step(dt){
   if(!(dt>0&&dt<=.25))throw Error('Use seconds up to .25');
   tick++;
   const c=current;
   if(!c)return;
   const {action:a,start,end,target,angles,rotation}=c;
   const t=state.progress=Math.min(1,(c.time+=dt)/c.seconds),u=t*t*(3-2*t),pulse=Math.sin(t*Math.PI);
   const moving=['walk','run','approach','carry'].includes(a);
   const before=body.position.clone();
   body.quaternion.slerpQuaternions(angles,rotation,u);
   if(moving){
     body.position.lerpVectors(start,end,u);
     body.position.y=ground(body.position.x,body.position.z);
   }
   if(a==='jump')body.position.y=start.y+3*t*(1-t);
   if(a==='mount'){
     const seat=c.mount.socket('saddle');
     body.position.lerpVectors(start,home.worldToLocal(world(seat)),u);
     body.quaternion.slerpQuaternions(angles,seat.getWorldQuaternion(body.quaternion.clone()),u);
   }
   if(a==='dismount'){
     end.y=ground(end.x,end.z);
     body.position.lerpVectors(start,body.parent.worldToLocal(end.clone()),u);
   }
   if(a==='bank')body.rotateZ(.35*pulse);
   if(a==='react')body.rotateX(-.2*pulse);
   const speed=body.position.distanceTo(before)/dt;
   actor.step?.(dt,{forward:moving?Math.min(90,speed):0,crouch:a==='crouch'||a==='mount'},
     {airborne:a==='jump',foot:(x,z)=>ground(x,z)-body.position.y});
   actor.update?.(tick,moving?a==='run'?'run':'walk':'idle');
   if(['reach','grasp'].includes(a)){
     const joint=actor.joints.rightShoulder??actor.joints.arm1??actor.joints.head;
     if(joint)joint.rotation.x+=pulse*1.2;
   }
   if(t<1)return;
   if(['grasp','reach'].includes(a)&&!usable(target))return cancel('lost contact');
   if(a==='grasp'){held=target.group;rig.attach(c.socket,held,{offset:c.offset});}
   if(a==='release'){rig.detach(held,home);held=null;}
   if(a==='mount'){c.mount.attach('saddle',body,{preserve:true});mounted=target;state.control=target;}
   if(a==='dismount'){rig.detach(body,home);mounted=null;state.control=actor;}
   current=null;state.busy=false;state.action='idle';notify('ready');
 }
 return {play,step,cancel,usable,state};
}
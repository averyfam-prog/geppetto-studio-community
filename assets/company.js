import {npc} from './npc.js';
import {distanceXZ as distance} from './coordinates.js';
const point=({x,z})=>({x,z});
export function company({members=[],spacing=.65,speed=3,sight=8,hearing=12,memory=2,lost=10,
 cost=()=>1,passable=()=>true,visible=()=>true,notify=()=>{}}={}){
 if(members.length>256||new Set(members.map(m=>m.id)).size!==members.length)throw Error('Use up to 256 distinct members');
 const units=members.map(({id,x,z,group='all',patrol=[]})=>{
   if(typeof id!=='string'||!id)throw Error('Member needs stable id');
   const agent=npc({x,z,spacing:spacing*.62,speed,turn:24,accel:60,arrive:.06,sense:1e6,memory:0});
   return {id,agent,state:agent.state,group,order:patrol.length?'patrol':'hold',route:patrol.map(point),cursor:0,
     mode:'hold',remember:0,last:null,slot:0,stall:0,separation:0,recoveries:0,missing:false};
 });
 let leader=null,previous=null;
 function lead(id){
   if(id!==null&&!units.some(u=>u.id===id))throw Error('Unknown leader');
   previous=leader;leader=id;
 }
 function command(order,{group='all',route=[],formation='column'}={}){
   if(!['hold','escort','recall','flank','patrol','regroup','follow'].includes(order))throw Error('Unknown command');
   const selected=units.filter(u=>group==='all'||u.group===group);
   for(const [slot,u] of selected.entries()){
     Object.assign(u,{order,slot,formation,cursor:0,route:route.map(point),last:null,remember:0});
   }
   const message=order+' acknowledged by '+selected.length;notify(message);return message;
 }
 function step(dt,{leader:external,threat,sound}={}){
   if(!(dt>0&&dt<=1/30))throw Error('Use a fixed step up to 1/30');
   const pivot=units.find(u=>u.id===leader)?.state??external;
   const neighbors=units.map(u=>u.state);
   for(const u of units){
     const s=u.state,guard=u.order==='patrol';
     u.separation=pivot?distance(pivot,s):0;
     if(pivot&&u.id!==leader&&u.separation>lost&&!u.missing){u.missing=true;notify(u.id+' lost');}
     if(u.missing&&pivot&&u.separation<lost*.75){u.missing=false;u.recoveries++;notify(u.id+' recovered');}
     let goal=u.route[u.cursor],mode=u.order;
     if(goal&&distance(goal,s)<.14){
       u.cursor++;
       if(guard)u.cursor%=u.route.length;
       goal=u.route[u.cursor];
     }
     if(guard){
       const seen=threat&&distance(s,threat)<=sight&&visible(s,threat);
       const heard=sound&&distance(s,sound)<=hearing;
       if(seen||heard){u.last=point(seen?threat:sound);u.remember=memory;}
       else u.remember=Math.max(0,u.remember-dt);
       if(seen||heard||u.remember>0){goal=u.last;mode=seen?'chase':'investigate';}
     }else if(!goal&&pivot&&u.id!==leader&&u.order!=='hold'){
       const i=u.slot,yaw=pivot.yaw??0;
       const wide=u.order==='flank'||u.formation==='line'||u.formation==='wedge';
       const across=wide?(i%2?1:-1)*(1+Math.floor(i/2))*spacing:0;
       const back=u.order==='flank'?-spacing:u.formation==='line'?spacing:wide?Math.abs(across):(i+1)*spacing;
       goal={x:pivot.x+across*Math.cos(yaw)-back*Math.sin(yaw),z:pivot.z+across*Math.sin(yaw)+back*Math.cos(yaw)};
       if(u.missing)mode='regroup';
     }
     if(!goal||u.order==='hold'){s.speed=0;u.mode='hold';continue;}
     u.mode=mode;
     const before=u.agent.snapshot(),weight=cost(s);
     if(!Number.isFinite(weight)||weight<1)throw Error('Terrain cost must be finite and at least one');
     u.agent.step(dt/weight,{target:goal,neighbors});
     if(!passable(before,s,u.id)){u.agent.restore(before);s.speed=0;}
     u.stall=distance(before,s)<1e-5&&distance(s,goal)>.2?u.stall+1:0;
   }
   return units;
 }
 function snapshot(){
   return structuredClone({leader,previous,units:units.map(({agent,state,...data})=>({...data,state:agent.snapshot()}))});
 }
 function restore(data){
   const copy=structuredClone(data);
   const matched=units.map(u=>copy.units.find(r=>r.id===u.id));
   if(copy.units.length!==units.length||matched.some(r=>!r))throw Error('Roster mismatch');
   const backup=units.map(u=>u.agent.snapshot());
   try{units.forEach((u,i)=>u.agent.restore(matched[i].state));}
   catch(e){units.forEach((u,i)=>u.agent.restore(backup[i]));throw e;}
   units.forEach((u,i)=>{const {state,...rest}=matched[i];Object.assign(u,rest);});
   ({leader,previous}=copy);
 }
 return {units,command,step,snapshot,restore,lead,resumeLeader:()=>lead(previous),
   glance:id=>point(units.find(u=>u.id===id).state)};
}
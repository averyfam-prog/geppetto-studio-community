import {systems} from '../systems.js';
import {feedback} from '../combat.js';
import {vehicle} from './vehicle.js';
import {controls,chase} from './motion.js';
import {venue} from './venue.js';
import {hud} from '../hud.js';

// Edge-triggered events stay separate from the continuously changing motor sound.
export function raceSignals({sound,emit}){
  let sliding=false,impacted=false,finished=false,gates=0,running=false;
  function reset(){
    if(running)sound?.loop('engine',0,{key:'race-motor'});
    sliding=impacted=running=finished=false;gates=0;
  }
  function update(v,crossings,outcome,tick){
    if(finished)return;
    if(crossings>gates)emit('checkpoint',v,tick);
    gates=crossings;
    const slip=Math.abs(v.side)>2.5&&Math.abs(v.speed)>5;
    if(slip&&!sliding)emit('skid',v,tick);
    sliding=slip;
    if(v.impact>3&&!impacted)emit('impact',v,tick);
    impacted=v.impact>1;
    if(outcome){
      emit(outcome,v,tick);finished=true;
      if(running)sound?.loop('engine',0,{key:'race-motor'});
      running=false;
    }else if(!running||tick%6===0){
      const throttle=Math.min(1,Math.abs(v.speed)/42);
      sound?.loop('engine',.12+.88*throttle,{key:'race-motor',level:.68,pitch:v.offRoad?.87:1});
      running=true;
    }
  }
  return {update,reset};
}
export function race(options={}){
  return window.Studio.start(ctx=>mountRace(ctx,options),{style:options.style??'cinematic',controls:{preset:'drive',fit:true},shadows:true});
}
export function mountRace(ctx,{title='Rush',layout='sprint',theme='pine',laps=1,setup,cues=true}={}){
  if(!Number.isInteger(laps)||laps<1||laps>10||!['sprint','switchback','ridge'].includes(layout))throw Error('Choose a race layout and 1 to 10 laps');
  const {scene,camera,seed,keyHint}=ctx;
  const road=venue(scene,seed,{layout,theme}),track=road.track;
  const cars=[vehicle('coupe',road),vehicle('coupe',road,{color:0x45ade8})];
  const [you,rival]=cars.map(()=>track.progress(12));
  cars.forEach(c=>scene.add(c.group));
  const follow=chase(camera,road),panel=hud({title,labels:['You','Rival'],hint:'Arrows   Drive    '+keyHint('ShiftLeft')+'   Drift    '+keyHint('KeyR')+'   Restart'});
  const parts=systems(seed,ctx);
  const sound=cues?globalThis.Assets?.sound:null;
  const response=feedback({sound,seed,bindings:{impact:['impact']}});
  const signals=raceSignals({sound,emit(type,v,tick){
    const data={type,x:v.x,y:v.y,z:v.z,speed:v.speed,offRoad:v.offRoad};
    if(parts.size)parts.emit(type,data);
    if(cues)response.emit(data,tick);
  }});
  setup?.({...ctx,parts,road,cars,track});
  let started,outcome;
  function reset(){
    cars.forEach((c,i)=>{c.reset(track.at(0,i?2:-2));[you,rival][i].reset(c.state);});
    started=false;outcome=null;signals.reset();response.reset();follow(cars[0].state,true);
  }
  reset();
  let restarting=false;
  const update=(dt,keys,tick)=>{
    const input=controls(keys);
    if(keys.has('KeyR')){
      if(!restarting){reset();parts.reset()}
      restarting=true;
    }else{
      restarting=false;
      if(input.gas)started=true;
    }
    if(started&&!outcome){
      you.update(cars[0].step(input,dt));
      rival.update(cars[1].step(track.pace(cars[1].state,{speed:17,offset:2}),dt));
      if(you.laps>=laps||rival.laps>=laps)outcome=you.laps>=laps?'victory':'defeat';
    }
    const v=cars[0].state,g=you.gates[you.next];
    if(started)signals.update(v,you.crossings,outcome,tick);
    follow(v);road.update(tick,camera);
    const offset=Math.sin(Math.atan2(g.x-v.x,v.z-g.z)-v.yaw);
    panel.update({values:[you,rival].map(t=>t.crossings*100/(12*laps)),camera,
      target:{...g,y:road.height(g.x,g.z)+2},message:'Lap '+Math.min(laps,you.laps+1)+'/'+laps+'   Gate '+(you.next||12)+'   '+(Math.abs(offset)<.2?'':offset>0?'RIGHT':'LEFT'),
      end:outcome?outcome.toUpperCase()+' / '+keyHint('KeyR')+' to restart':''});
    window.gameState={x:v.x,z:v.z,speed:v.speed,yaw:v.yaw,started,outcome,laps:you.laps,gates:you.crossings,rival:rival.crossings};
    if(parts.size){
      parts.step(dt,{keys,state:window.gameState},tick);
      window.gameState.systems=parts.snapshot();
    }
  };
  update.parts=parts;
  update.dispose=()=>{signals.reset();parts.dispose();panel.dispose()};
  return update;
}

import {vehicle} from './vehicle.js';
import {controls,chase} from './motion.js';
import {venue} from './venue.js';
import {hud} from '../hud.js';

export function race({title='Rush',layout='sprint',theme='pine',laps=1}={}){
  if(!Number.isInteger(laps)||laps<1||laps>10||!['sprint','switchback','ridge'].includes(layout))throw Error('Choose a race layout and 1 to 10 laps');
  return window.Studio.start(({scene,camera,seed,keyHint})=>{
    const road=venue(scene,seed,{layout,theme}),track=road.track;
    const cars=[vehicle('coupe',road),vehicle('coupe',road,{color:0x45ade8})];
    const [you,rival]=cars.map(()=>track.progress(12));
    cars.forEach(c=>scene.add(c.group));
    const follow=chase(camera,road),panel=hud({title,labels:['You','Rival'],hint:'Arrows   Drive    '+keyHint('ShiftLeft')+'   Drift    '+keyHint('KeyR')+'   Restart'});
    let started,outcome;
    function reset(){
      cars.forEach((c,i)=>{c.reset(track.at(0,i?2:-2));[you,rival][i].reset(c.state);});
      started=false;outcome=null;follow(cars[0].state,true);
    }
    reset();
    return (dt,keys,tick)=>{
      const input=controls(keys);
      if(keys.has('KeyR'))reset();
      else if(input.gas)started=true;
      if(started&&!outcome){
        you.update(cars[0].step(input,dt));
        rival.update(cars[1].step(track.pace(cars[1].state,{speed:17,offset:2}),dt));
        if(you.laps>=laps||rival.laps>=laps)outcome=you.laps>=laps?'victory':'defeat';
      }
      const v=cars[0].state,g=you.gates[you.next];
      follow(v);road.update(tick,camera);
      const offset=Math.sin(Math.atan2(g.x-v.x,v.z-g.z)-v.yaw);
      panel.update({values:[you,rival].map(t=>t.crossings*100/(12*laps)),camera,
        target:{...g,y:road.height(g.x,g.z)+2},message:'Lap '+Math.min(laps,you.laps+1)+'/'+laps+'   Gate '+(you.next||12)+'   '+(Math.abs(offset)<.2?'':offset>0?'RIGHT':'LEFT'),
        end:outcome?outcome.toUpperCase()+' / '+keyHint('KeyR')+' to restart':''});
      window.gameState={x:v.x,z:v.z,speed:v.speed,yaw:v.yaw,started,outcome,laps:you.laps,gates:you.crossings,rival:rival.crossings};
    };
  },{style:'cinematic',controls:{preset:'drive',fit:true},shadows:true});
}

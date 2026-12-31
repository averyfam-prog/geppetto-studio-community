import {hud} from '../hud.js';
import {Mesh,SphereGeometry,MeshBasicMaterial,Vector3,DirectionalLight} from 'three/webgpu';
import {wrap,turnToward,intercept} from '../encounter.js';
import {dress} from './dress.js';
import {armor,bursts} from './armor.js';
import {vehicle} from './vehicle.js';
import {controls,chase} from './motion.js';
import {venue} from './venue.js';
import {acquire,pulses} from './pulses.js';

export function battle({scene,camera,seed},{difficulty='standard',mood='dawn',range=95,angle=.65}={}){
  const period={easy:3.3,standard:2.45,challenging:2.1}[difficulty];
  if(!Number.isFinite(period)||!(range>=30&&range<=160&&angle>0&&angle<=1.5))throw Error('Check difficulty, range and angle');
  const road=venue(scene,seed,{layout:'field',theme:'mesa',mood});
  const terrain=dress(road,seed);
  const car=vehicle('buggy',road,{armed:true,color:0xe36525});
  const follow=chase(camera,road,{height:4.1,distance:9});
  const boss=armor(),fx=bursts(scene),light=new DirectionalLight(mood==='moonlight'?0x92c4ff:0xffdfb1,mood==='moonlight'?.7:1.45);
  light.position.set(14,30,28);
  const shots=pulses({height:terrain.height,cooldown:.42,range});
  const tank={radius:5.3},shell=new Mesh(new SphereGeometry(.56,10,8),new MeshBasicMaterial({color:0xff4212}));
  scene.add(car.group,boss.group,light,shots.group,shell);
  road.obstacles.push(tank);
  const s={},impact=new Vector3(),origin=new Vector3();
  const sound=name=>globalThis.Assets?.sound?.fx(name);
  let clock,flight,duration,recoil,yaw,aim;
  function pose(){
    tank.y=road.height(tank.x,tank.z)+3;
    boss.group.position.set(tank.x,tank.y-3,tank.z);
    boss.group.rotation.y=-yaw;boss.turret.rotation.y=yaw-aim;
    boss.gun.position.z=recoil;
    boss.red.color.setHex(s.warning?0xffff99:0xff3215);
  }
  function reset(){
    car.reset();shots.reset();fx.reset();
    Object.assign(tank,{x:4,z:-18,active:true});
    Object.assign(s,{hp:100,tankHP:100,shots:0,hits:0,enemyShots:0,started:false,outcome:null,warning:false,reload:0});
    boss.group.visible=true;shell.visible=false;
    clock=1.55;flight=recoil=0;yaw=2.45;aim=Math.PI;
    pose();follow(car.state,true);
  }
  reset();
  return (dt,keys,tick)=>{
    const input=controls(keys),v=car.state;
    if(keys.has('KeyR'))reset();
    else if(input.gas||input.turn||input.fire)s.started=true;
    const live=s.started&&!s.outcome;
    if(live){
      car.step(input,dt);
      const dx=v.x-tank.x,dz=v.z-tank.z,d=Math.hypot(dx,dz);
      const bearing=Math.atan2(dx,-dz);
      const desired=bearing+(d>36?.16:1.75);
      yaw=turnToward(yaw,desired,dt*1.15);
      const speed=d>36?4:3;
      const x=tank.x+Math.sin(yaw)*speed*dt,z=tank.z-Math.cos(yaw)*speed*dt;
      const blocked=terrain.solids.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+5.2);
      if(blocked)yaw=wrap(yaw+dt*2.8);
      if(!blocked&&d>8&&Math.hypot(x,z)<171){tank.x=x;tank.z=z;}
      const point=intercept(tank,{x:v.x,z:v.z,vx:Math.sin(v.yaw)*v.speed,vz:-Math.cos(v.yaw)*v.speed},42,difficulty==='easy'?.55:1);
      const goal=Math.atan2(point.x-tank.x,tank.z-point.z);
      aim=turnToward(aim,goal,dt*2);
      recoil=Math.max(0,recoil-4*dt);
      if(d>125)clock=Math.max(clock,.95);
      else if(!shell.visible)clock-=dt;
      if(clock<.86&&!s.warning)sound('warning');
      s.warning=clock<.86;
      if(clock<=0&&Math.abs(wrap(goal-aim))<.08){
        const barrel=Math.min(9.7,d*.6);
        origin.set(tank.x+Math.sin(aim)*barrel,road.height(tank.x,tank.z)+4.5,tank.z-Math.cos(aim)*barrel);
        impact.set(point.x,road.height(point.x,point.z)+.4,point.z);
        duration=Math.max(.38,origin.distanceTo(impact)/42);
        shell.visible=true;flight=0;recoil=1;s.enemyShots++;
        clock=Math.max(.95,period-duration-(s.tankHP<=50?.4:0));s.warning=false;
        fx.emit(origin,1.3);sound('burst');
      }
      pose();
      if(shell.visible){
        flight+=dt;
        const t=Math.min(1,flight/duration);
        shell.position.lerpVectors(origin,impact,t);shell.position.y+=Math.sin(Math.PI*t)*1.4;
        const p=shell.position;
        if(t===1||p.y<=terrain.height(p.x,p.z)){
          shell.visible=false;fx.emit(p,2);
          if(Math.hypot(v.x-p.x,v.z-p.z)<5.6){s.hp=Math.max(0,s.hp-34);sound('hit');}
        }
      }
    }
    const target=acquire(v,[tank],{range,angle,height:terrain.height});
    car.aim(target);
    if(live){
      s.reload=Math.max(0,s.reload-dt);
      if(input.fire&&target&&s.hp){
        const {origin,direction}=car.muzzle();
        if(shots.fire(origin,direction)){s.shots++;s.reload=.42;sound('burst');}
      }
      for(const hit of shots.step([tank],dt)){
        if(!s.hp||!s.tankHP)break;
        s.hits++;s.tankHP-=5;fx.emit(hit.point,.8);sound('impact');
      }
      if(!s.hp||!s.tankHP){
        s.outcome=s.hp?'victory':'defeat';
        s.warning=false;shots.reset();shell.visible=false;
        if(s.hp){tank.active=false;boss.group.visible=false;}
        fx.emit(s.hp?tank:v,5);sound(s.outcome);
      }
    }
    fx.step(dt);follow(v);terrain.update(tick,camera.position);road.update(tick,camera);
    return {...s,x:v.x,z:v.z,yaw:v.yaw,speed:v.speed,tankX:tank.x,tankZ:tank.z,tankY:tank.y,
      locked:!!target&&!s.outcome,range:Math.hypot(tank.x-v.x,tank.z-v.z),limit:range,
      bearing:wrap(Math.atan2(tank.x-v.x,v.z-tank.z)-v.yaw),incoming:shell.visible};
  };
}

export function vehicleCombat(options={}){
  return window.Studio.start(ctx=>{
    const step=battle(ctx,options);
    const panel=hud({title:options.title,hint:'Arrows   Drive     '+ctx.keyHint('ShiftLeft')+'   Drift     '+ctx.keyHint('Space')+'   Fire     '+ctx.keyHint('KeyR')+'   Restart'});
    return (...args)=>{
      const s=window.gameState=step(...args);
      const guide=s.locked?'LOCKED':Math.abs(s.bearing)>.45?(s.bearing>0?'TURN RIGHT':'TURN LEFT'):s.range>s.limit?'CLOSE IN':'OBSTRUCTED';
      panel.update({values:[s.hp,s.tankHP],locked:s.locked,camera:ctx.camera,
        target:{x:s.tankX,y:s.tankY+4.1,z:s.tankZ},
        message:Math.round(s.range)+' m  /  '+guide+'  /  '+Math.round(Math.abs(s.speed)*3.6)+' km/h',
        warning:s.warning?'CANNON CHARGING':s.incoming?'DODGE NOW':'',
        end:s.outcome?s.outcome.toUpperCase()+'\n'+ctx.keyHint('KeyR')+' to restart':''});
    };
  },{style:options.mood==='moonlight'?'dark-fantasy':(!options.mood||options.mood==='dawn'?'cinematic':undefined),shadows:true,controls:{preset:'drive',armed:true,fit:true}});
}

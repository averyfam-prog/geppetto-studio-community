import {burstLimits,validateOptions} from './effect-limits.js';
import {encounter,intercept,wrap} from './encounter.js';
import {random} from '../simulation.js';
import * as T from 'three/webgpu';

export {intercept};
export function damage(target,amount){
  if(!Number.isFinite(amount)||amount<0||!Number.isFinite(target.hp))throw Error('Expected nonnegative damage and numeric hp');
  if(target.hp<=0)return 'spent';
  target.hp=Math.max(0,target.hp-amount);
  return target.hp?'hit':'defeated';
}

// First intersection along a segment relative to a moving sphere.
function crossing(a,d,target,dt){
  const x=a.x-target.x,y=a.y-(target.y??0),z=a.z-target.z;
  const u=d.x-(target.vx??0)*dt,v=d.y-(target.vy??0)*dt,w=d.z-(target.vz??0)*dt;
  const c=x*x+y*y+z*z-(target.radius??1)**2;
  if(c<=0)return 0;
  const b=x*u+y*v+z*w,k=u*u+v*v+w*w,disc=b*b-k*c;
  if(!k||disc<0||b>=0)return Infinity;
  return c/(-b+Math.sqrt(disc));
}

export function projectiles({gravity=9.81,water=0,capacity=128}={}){
  if(!Number.isInteger(capacity)||capacity<1||capacity>4096||!Number.isFinite(gravity)||!(gravity>=0)||!Number.isFinite(water))throw Error('Invalid projectile pool');
  const shots=[];
  function fire({origin,target,speed=32,amount=1,owner,life=12}){
    if(shots.length>=capacity)return false;
    if(!Number.isFinite(speed)||!(speed>0&&life>0&&amount>=0))throw Error('Invalid projectile');
    const end=intercept(origin,target,speed),t=Math.max(1/60,end.time);
    if(end.unreachable)return false;
    const {x,y=1,z}=origin;
    const vx=(end.x-x)/t,vz=(end.z-z)/t,vy=((target.y??water)-y)/t+gravity*t/2;
    if(![x,y,z,vx,vy,vz,amount,life].every(Number.isFinite))throw Error('Invalid ballistic aim');
    shots.push({x,y,z,vx,vy,vz,amount,life,owner});
    return true;
  }
  function step(dt,targets=[]){
    if(!Number.isFinite(dt)||dt<0)throw Error('Expected a nonnegative time step');
    const events=[];
    for(let i=0;i<shots.length;){
      const a=shots[i],elapsed=Math.min(dt,a.life);
      const d={x:a.vx*elapsed,y:(a.vy-gravity*elapsed*.5)*elapsed,z:a.vz*elapsed};
      let first=d.y<0&&a.y+d.y<=water?Math.max(0,(water-a.y)/d.y):Infinity,hit;
      for(const b of targets){
        if(b.id===a.owner&&a.owner!==undefined||b.hp<=0)continue;
        const f=crossing(a,d,b,elapsed);
        if(f<first){hit=b;first=f}
      }
      const t=Math.min(first,1);
      a.x+=d.x*t;a.y+=d.y*t;a.z+=d.z*t;a.vy-=gravity*elapsed;a.life-=elapsed;
      if(first<=1){
        const type=!hit?'splash':hit.cover?'blocked':damage(hit,a.amount);
        events.push({type,id:hit?.id,owner:a.owner,x:a.x,y:a.y,z:a.z});
      }
      if(first<=1||a.life<=0)shots.splice(i,1);else i++;
    }
    return events;
  }
  return {fire,step,shots,reset(){shots.length=0}};
}
export function navalCombat({reload=2,arc=Math.PI/5,range=120,speed=38,amount=1,...options}={}){
  const pool=projectiles(options),cooldown=new Map(),wrecks=new Map();
  function snapshot(){
    return structuredClone({shots:pool.shots,cooldown:[...cooldown],wrecks:[...wrecks]});
  }
  function validate(s){
    return Array.isArray(s?.shots)&&s.shots.length<=(options.capacity??128)&&
      s.shots.every(a=>a&&[a.x,a.y,a.z,a.vx,a.vy,a.vz,a.life,a.amount].every(Number.isFinite)&&a.life>0&&a.amount>=0)&&
      Array.isArray(s.cooldown)&&s.cooldown.every(pair=>Array.isArray(pair)&&typeof pair[0]==='string'&&Number.isFinite(pair[1])&&pair[1]>0)&&
      Array.isArray(s.wrecks)&&s.wrecks.every(pair=>Array.isArray(pair)&&pair[0]!=null&&pair[0]===pair[1]?.id&&[pair[1].x,pair[1].z,pair[1].yaw].every(Number.isFinite));
  }
  function restore(data){
    if(!validate(data))throw Error('Invalid naval snapshot');
    const s=structuredClone(data);
    reset();pool.shots.push(...s.shots);
    for(const [k,v] of s.cooldown)cooldown.set(k,v);
    for(const [k,v] of s.wrecks)wrecks.set(k,v);
  }
  function reset(){cooldown.clear();wrecks.clear();pool.reset()}
  function acquire(ship,targets,side=1){
    const heading=ship.yaw+side*Math.PI/2;
    let best,nearest=range;
    for(const target of targets){
      const dx=target.x-ship.x,dz=target.z-ship.z,d=Math.hypot(dx,dz);
      if(target===ship||target.cover||target.hp<=0||!d||d>nearest)continue;
      if(Math.abs(wrap(Math.atan2(dx,-dz)-heading))<=arc){best=target;nearest=d}
    }
    return best;
  }
  function fire(ship,targets,side=1,count=1,spacing=1){
    if(!Number.isInteger(count)||count<1||count>64||!Number.isFinite(spacing)||spacing<0)throw Error('Invalid salvo');
    const key=JSON.stringify([ship.id,side]);
    if(ship.hp<=0||cooldown.has(key))return false;
    const target=acquire(ship,targets,side);
    if(!target)return false;
    const start=pool.shots.length;
    for(let i=0;i<count;i++){
      const offset=(i-(count-1)/2)*spacing;
      const origin={x:ship.x+offset*Math.sin(ship.yaw),y:ship.y,z:ship.z-offset*Math.cos(ship.yaw)};
      if(!pool.fire({origin,target,owner:ship.id,speed,amount})){
        pool.shots.length=start;
        return false;
      }
    }
    cooldown.set(key,reload);return true;
  }
  function step(dt,targets){
    for(const [k,s] of cooldown)if(s<=dt+1e-9)cooldown.delete(k);else cooldown.set(k,s-dt);
    const events=pool.step(dt,targets);
    for(const target of targets)if(!target.cover&&target.hp<=0){
      target.sunk=Math.min(1,(target.sunk??0)+dt/3);
      if(target.sunk===1&&!target.rewarded){
        if(target.id!=null)wrecks.set(target.id,{id:target.id,x:target.x,z:target.z,yaw:target.yaw??0});
        target.rewarded=true;events.push({type:'loot',id:target.id,x:target.x,z:target.z});
      }
    }
    return events;
  }
  return {acquire,fire,step,shots:pool.shots,reset,snapshot,restore,validate,wrecks,
    salvo:(ship,targets,side=1,count=4,spacing=1)=>fire(ship,targets,side,count,spacing),
    salvage:id=>wrecks.delete(id),
    poseWreck(mesh,id,level=0){
      const w=wrecks.get(id);
      mesh.visible=!!w;
      if(w){mesh.position.set(w.x,level-1.4,w.z);mesh.rotation.set(.23,-w.yaw,1.31)}
    },
    pose(mesh,target,level=0){
      const fraction=target.sunk??0;
      mesh.position.set(target.x,level-6*fraction,target.z);
      mesh.rotation.set(.38*fraction,-target.yaw,1.25*fraction);
      mesh.visible=fraction<1;
    }};
}

export function duelist({x=0,z=0,aggro=8,reach=2.3,speed=2,patrol=[],knockback=.45,...options}={}){
  const fight=encounter(options),state=fight.state;
  function reset(){fight.reset();Object.assign(state,{x,z,yaw:0,point:0,flash:0,rewarded:false})}
  reset();
  function step(dt,{player,guard=false,contact=false,facing=true}){
    state.flash=Math.max(0,state.flash-dt);
    if(!state.hp||!state.health){state.event='';return state}
    const d=Math.hypot(player.x-state.x,player.z-state.z);
    const target=d<=aggro?player:patrol[state.point];
    if(target){
      const dx=target.x-state.x,dz=target.z-state.z,r=Math.hypot(dx,dz);
      state.yaw=Math.atan2(dx,-dz);
      if(target!==player&&r<.1)state.point=(state.point+1)%patrol.length;
      const delta=Math.min(speed*dt,Math.max(0,r-(target===player?reach*.9:0)));
      if(r){state.x+=dx*delta/r;state.z+=dz*delta/r}
    }
    fight.step(dt,{near:d<=reach,facing,guard,contact});
    if(state.event==='hit'||state.phase==='won'){
      state.flash=.16;state.x-=Math.sin(state.yaw)*knockback;state.z+=Math.cos(state.yaw)*knockback;
      if(!state.hp&&!state.rewarded){state.rewarded=true;state.event='loot'}
    }
    return state;
  }
  function validate(s){
    return fight.validate(s)&&[s.x,s.z,s.yaw,s.flash].every(Number.isFinite)&&Number.isInteger(s.point)&&
      s.point>=0&&s.point<Math.max(1,patrol.length)&&typeof s.rewarded==='boolean';
  }
  function restore(s){
    if(!validate(s))throw Error('Invalid duelist state');
    fight.restore(s);
    for(const k of ['x','z','yaw','point','flash','rewarded'])state[k]=s[k];
  }
  return {state,reset,step,validate,restore,snapshot:fight.snapshot};
}

// Visual randomness is independent of simulation and can be disabled entirely.
const effects={
  flash:[0xffe89b,.12,3,0,.35],smoke:[0x877e77,2,1.4,-.3,.6],
  splinters:[0xbf8351,.7,6,10,.1],sparks:[0xffc146,.35,5,9,.06],
  dust:[0xc1a883,.9,2,1,.16],fire:[0xff6924,.6,1.9,-2,.18],
  magic:[0x85f0ff,.8,2,-1,.1],splash:[0xb4edff,.85,4,9,.11],
  slash:[0xe2edff,.15,0,0,.085],debris:[0x605b4d,.82,4.3,8,.13]
};
export function bursts({seed=42,capacity=256,light=false,wind=.3}={}){
  validateOptions('Studio.bursts',{seed,capacity,wind},burstLimits);
  let rng=random(seed);
  const pool=[],obj=new T.Object3D(),color=new T.Color();
  const group=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),capacity);
  group.userData.studioFlash=true;group.count=0;group.frustumCulled=false;
  function emit(kind,{x,y=0,z},count=16){
    if(![x,y,z].every(Number.isFinite)||!Number.isInteger(count)||count<0)throw Error('Invalid effect emission');
    const spec=effects[kind];
    if(!Array.isArray(spec))throw Error('Unknown effect');
    const [color,life,speed,g,size]=spec;
    const n=Math.min(capacity-pool.length,light?Math.ceil(count/3):count);
    for(let i=0;i<n;i++){
      const a=kind==='slash'?Math.PI*(i/n-.5):rng()*6.283,r=kind==='slash'?1.4:0;
      pool.push({x:x+Math.sin(a)*r,y,z:z-Math.cos(a)*r,color,life,age:0,g,size,
        vx:Math.sin(a)*speed*rng(),vy:speed*rng(),vz:Math.cos(a)*speed*rng(),kind});
    }
    return n;
  }
  function step(dt){
    for(let i=pool.length-1;i>=0;i--){
      const p=pool[i];p.age+=dt;
      if(p.age>=p.life){pool.splice(i,1);continue}
      p.vy-=p.g*dt;p.y+=p.vy*dt;p.x+=(p.vx+wind)*dt;p.z+=p.vz*dt;
    }
    group.count=pool.length;
    for(const [i,p] of pool.entries()){
      obj.position.set(p.x,p.y,p.z);obj.rotation.set(p.age*5,i,p.age*2);
      const k=p.size*(1-p.age/p.life);
      obj.scale.set(k,p.kind==='splinters'?k*4:k,k);obj.updateMatrix();
      group.setMatrixAt(i,obj.matrix);group.setColorAt(i,color.set(p.color).multiplyScalar(p.kind==='flash'?5:1));
    }
    group.instanceMatrix.needsUpdate=true;
    if(group.instanceColor)group.instanceColor.needsUpdate=true;
  }
  return {group,emit,step,reset(){pool.length=group.count=0;rng=random(seed)},
    dispose(){group.removeFromParent();group.dispose();group.material.dispose();group.geometry.dispose()}};
}

// Shared world-space indicator for melee fighters and vessels.
export function combatMarker({max=3,reach=2.3,height=2.4}={}){
  const group=new T.Group();
  const ring=new T.Mesh(new T.RingGeometry(reach*.91,reach,48),
    new T.MeshBasicMaterial({color:0xffac44,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.05;group.add(ring);
  const bar=new T.Group();bar.position.y=height;group.add(bar);
  const bg=new T.Mesh(new T.PlaneGeometry(1.46,.155),new T.MeshBasicMaterial({color:0x1a2131}));
  const fill=new T.Mesh(new T.PlaneGeometry(1.4,.09),new T.MeshBasicMaterial({color:0x64d89f}));
  fill.position.z=.01;bar.add(bg,fill);
  function update(state,camera){
    group.position.set(state.x,state.y??0,state.z);
    bar.quaternion.copy(camera.quaternion);
    ring.visible=state.phase==='windup';
    ring.material.opacity=.4+.45*Math.abs(Math.sin(state.remaining*9||0));
    fill.scale.x=Math.max(0,Math.min(1,state.hp/max));fill.position.x=.7*(fill.scale.x-1);
    fill.material.color.set(state.flash>0?0xffffff:fill.scale.x<.35?0xf45943:0x64d89f);
    bar.visible=state.hp>0;
  }
  return {group,update,dispose(){group.removeFromParent();for(const m of [ring,bg,fill]){m.geometry.dispose();m.material.dispose()}}};
}

// Presentation consumes events. Neither voice limits nor particle quality affects game state.
const responses={
  cannon:['cannon','flash','smoke'],blade:['slash','slash'],deflect:['parry','sparks'],
  hull:['splinter','splinters'],dock:['dock'],buy:['trade'],sell:['trade'],
  deck:['deck'],grass:['grass'],gravel:['gravel','dust'],
  fire:['burst','flash','smoke'],blocked:['impact','sparks'],splash:['splash','splash'],
  warning:['warning'],parry:['shield','sparks','flash'],block:['shield','sparks'],slash:['pulse','slash'],hit:['hit','sparks'],
  hurt:['hit','flash'],defeated:['burst','splinters','smoke'],loot:['pickup','magic'],
  checkpoint:['checkpoint','magic'],land:['land','dust'],skid:['skid','dust'],
  victory:['victory','magic'],defeat:['defeat']
};
export function feedback({sound,listener,particles,caption,bindings={},seed=42,far=70}={}){
  const table={...responses,...bindings};
  let rng=random(seed);
  const seen=new Set();
  let frame;
  function emit(event,tick){
    const {type,id,x,y=0,z}=event;
    if(!Object.hasOwn(table,type)||!table[type])return false;
    if(tick!==undefined&&event.eventId!==undefined){
      if(tick!==frame){seen.clear();frame=tick}
      if(seen.has(event.eventId))return false;
      seen.add(event.eventId);
    }
    const [cue,...kinds]=table[type];
    const placed=[x,y,z].every(Number.isFinite);
    caption?.(type,id);
    if(particles&&placed)for(const kind of kinds)particles.emit(kind,{x,y,z});
    const pitch=.96+.08*rng();
    if(sound&&cue){
      const ear=placed&&listener?.();
      sound.fx(cue,ear?sound.spatial(ear,{x,y,z},{pitch,far}):{pitch});
    }
    return true;
  }
  return {emit,reset(){rng=random(seed);seen.clear();frame=undefined;particles?.reset()}};
}

// Render a ballistic pool in one batch. Position samples come from the simulation.
export function shotView({capacity=128,radius=.14,color=0x272329}={}){
  if(!Number.isInteger(capacity)||capacity<1||capacity>4096||!Number.isFinite(radius)||radius<=0)
    throw Error('Invalid shot view');
  const group=new T.InstancedMesh(new T.IcosahedronGeometry(radius,1),
    new T.MeshStandardMaterial({color,roughness:.58,metalness:.4}),capacity);
  group.count=0;group.frustumCulled=false;
  const matrix=new T.Matrix4();
  return {group,update(shots){
    group.count=Math.min(capacity,shots.length);
    for(let i=0;i<group.count;i++){
      const {x,y,z}=shots[i];group.setMatrixAt(i,matrix.makeTranslation(x,y,z));
    }
    group.instanceMatrix.needsUpdate=true;
  },dispose(){group.removeFromParent();group.dispose();group.geometry.dispose();group.material.dispose()}};
}

// A world-space ribbon from consecutive blade poses, independent of hit testing.
export function swordTrail({samples=10,color=0xffe4a2,opacity=.62}={}){
  if(!Number.isInteger(samples)||samples<2||samples>120)throw Error('Invalid sword trail length');
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(samples*6),3);
  const indices=[];
  for(let i=2;i<samples*2;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1);
  geometry.setAttribute('position',positions);geometry.setIndex(indices);
  const group=new T.Mesh(geometry,new T.MeshBasicMaterial({color,opacity,transparent:true,side:T.DoubleSide,depthWrite:false}));
  group.frustumCulled=false;
  const tip=new T.Vector3(),inner=new T.Vector3();
  let n=0,previous=0;
  function reset(){n=0;previous=0;geometry.setDrawRange(0,0);group.visible=false}
  reset();
  function update(player){
    const blade=player.bladeTip;
    if(!blade||!player.melee.active){reset();return}
    if(player.melee.progress<previous)reset();
    previous=player.melee.progress;
    blade.getWorldPosition(tip);
    player.joints.rightHand.getWorldPosition(inner).lerp(tip,.55);
    positions.array.copyWithin(6,0,(samples-1)*6);
    tip.toArray(positions.array);inner.toArray(positions.array,3);
    n=Math.min(samples,n+1);positions.needsUpdate=true;
    geometry.setDrawRange(0,6*(n-1));group.visible=n>1;
    group.material.opacity=opacity*(player.melee.contact?1:.45);
  }
  return {group,update,reset,dispose(){group.removeFromParent();geometry.dispose();group.material.dispose()}};
}

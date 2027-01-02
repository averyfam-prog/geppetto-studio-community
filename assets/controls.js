import {controlPresets} from './api-enums.js';
import {playerControls} from './player-controls.js';
// Bindings map logical actions to physical KeyboardEvent.code strings.
// Keep unbound codes available. Record the resulting input before simulation.
const codes={left:'KeyA',right:'KeyD',go:'KeyW',brake:'KeyS',reset:'KeyR',fire:'Space',drift:'ShiftLeft',climb:'KeyE',dive:'KeyQ'};
export function controls(options={}){
  if(options?.preset==='player')return playerControls(options);
  if(options===false)return {read:keys=>keys,attach:()=>()=>{}};
  const {preset='standard',bindings={},touch=true,deadZone=14}=options;
  if(!controlPresets.includes(preset))throw Error('Unknown control preset');
  if(!(Number.isFinite(deadZone)&&deadZone>=0))throw Error('Expected nonnegative deadZone');
  const flight=preset==='flight';
  const defaults={left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],reset:['KeyR'],
    ...(flight?{go:['KeyW'],brake:['KeyS'],climb:['KeyE','ArrowUp'],dive:['KeyQ','ArrowDown']}
              :{go:['KeyW','ArrowUp'],brake:['KeyS','ArrowDown']})};
  const mapping={...defaults,...bindings};
  const reserved=new Set(Object.values(defaults).flat());
  for(const [action,list] of Object.entries(mapping)){
    if(!Object.hasOwn(codes,action)||!Array.isArray(list)||list.some(k=>typeof k!=='string'||!k))
      throw Error('Invalid binding for '+action);
    reserved.add(codes[action]);
  }
  const pointers=new Map();
  function read(keys){
    const out=new Set(keys);
    for(const action of options.actions?.()??[])out.add(action);
    // With explicit remaps remove the original aliases before inserting logical codes.
    if(Object.keys(bindings).length)for(const k of reserved)out.delete(k);
    for(const [action,list] of Object.entries(mapping)){
      if(list.some(k=>keys.has(k)))out.add(codes[action]);
    }
    for(const p of pointers.values()){
      if(p.button){out.add(codes[p.button]);continue;}
      if(!out.has('KeyS'))out.add('KeyW');
      if(Math.abs(p.dx)>deadZone)out.add(p.dx<0?'KeyA':'KeyD');
      if(flight && Math.abs(p.dy)>deadZone)out.add(p.dy<0?'KeyE':'KeyQ');
    }
    if([...pointers.values()].some(p=>p.button==='brake'))out.delete('KeyW');
    return out;
  }
  function attach(canvas){
    if(!touch)return ()=>{};
    const events=new AbortController();
    const on=(target,type,fn)=>target.addEventListener(type,fn,{signal:events.signal});
    const old=canvas.style.touchAction;
    canvas.style.touchAction='none';
    const bar=document.createElement('div');
    bar.style.cssText='position:fixed;right:10px;bottom:max(10px,env(safe-area-inset-bottom));z-index:99999;gap:8px;display:none';
    function bind(el,button){
      on(el,'pointerdown',e=>{
        if(!button && e.pointerType!=='touch' && e.pointerType!=='pen')return;
        bar.style.display='flex';
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId,{button,x:e.clientX,y:e.clientY,dx:0,dy:0});
      });
      on(el,'pointermove',e=>{
        const p=pointers.get(e.pointerId);
        if(p){p.dx=e.clientX-p.x;p.dy=e.clientY-p.y;}
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture'])
        on(el,type,e=>pointers.delete(e.pointerId));
    }
    bind(canvas);
    for(const action of options.armed?['reset','brake','drift','fire']:['reset','brake']){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=({reset:'Restart',brake:'Brake',drift:'Drift',fire:'Fire'})[action];
      button.style.cssText='touch-action:none;user-select:none;background:#10232bc9;color:white;border:1px solid #ffffff88;border-radius:16px;min-height:44px;padding:0 14px;font:bold 14px system-ui';
      if(options.armed){
        button.style.padding='0 9px';
        if(navigator.maxTouchPoints)bar.style.display='flex';
      }
      bind(button,action);
      bar.append(button);
    }
    document.body.append(bar);
    on(window,'blur',()=>pointers.clear());
    return ()=>{events.abort();bar.remove();pointers.clear();canvas.style.touchAction=old;};
  }
  return {read,attach};
}

const clamp=(v,max)=>Math.max(-max,Math.min(max,v));
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));
const ease=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
const axis=(keys,a,b)=>Number(keys.has(a))-Number(keys.has(b));

// Three.js yaw about +Y. Negative yaw turns a -Z nose to the right.
// The game supplies forward speed, terrain and optional guidance targets.
export function flight({assist=0,turn=.55,response=3,climb=10,bank=.58}={}){
  let steer,rate,vy,roll,pitch;
  function reset(){steer=rate=vy=roll=pitch=0;}
  reset();
  function step(s,keys,dt,{yaw=s.yaw,height=s.y,floor=-Infinity}={}){
    const input=axis(keys,'KeyD','KeyA'),vertical=axis(keys,'KeyE','KeyQ');
    steer=ease(steer,input,response,dt);
    // A held direction owns the turn immediately, even if guidance points away.
    // Ease guidance back in as the pilot releases the stick.
    const guide=input?0:angle(yaw-s.yaw)*2.5*assist*(1-Math.abs(steer));
    rate=ease(rate,clamp(guide-turn*steer,turn),6,dt);
    s.yaw=angle(s.yaw+rate*dt);
    s.x-=Math.sin(s.yaw)*s.speed*dt;
    s.z-=Math.cos(s.yaw)*s.speed*dt;
    const target=vertical?vertical*climb:clamp((height-s.y)*.65*assist,climb);
    vy=ease(vy,target,4,dt);
    s.y+=vy*dt;
    const min=typeof floor==='function'?floor(s.x,s.z):floor;
    if(s.y<min){s.y=min;vy=Math.max(0,vy);}
    roll=ease(roll,turn?bank*rate/turn:0,5,dt);
    pitch=ease(pitch,clamp(Math.atan2(vy,Math.max(12,s.speed)),.36),4,dt);
    Object.assign(s,{steer,yawRate:rate,vy,bank:roll,pitch});
    return s;
  }
  return {step,reset};
}

// Navigation heading: zero along -Z, positive right. Convert once for the mesh.
export function boat({turn=1,response=6,assist=0,manualAssist=0}={}){
  let rate=0;
  function reset(){rate=0;}
  function pose(yaw){
    return {dx:Math.sin(yaw),dz:-Math.cos(yaw),meshYaw:-yaw,rate};
  }
  function step(yaw,steer,dt,{target=yaw,power=1}={}){
    const correction=angle(target-yaw)*(steer?manualAssist:assist);
    rate=ease(rate,clamp(steer,1)*turn*power+correction,response,dt);
    return angle(yaw+rate*dt);
  }
  return {step,pose,reset};
}

export function chase(camera,{distance=8,height=3,lead=8,lookHeight=1,response=6}={}){
  const aim=camera.position.clone();
  let ready=false;
  return ({x,y=0,z},{dx,dz},dt,snap=false)=>{
    const k=!ready||snap?1:-Math.expm1(-response*dt);
    function move(p,a,b,c){p.x+=(a-p.x)*k;p.y+=(b-p.y)*k;p.z+=(c-p.z)*k;}
    move(camera.position,x-dx*distance,y+height,z-dz*distance);
    move(aim,x+dx*lead,y+lookHeight,z+dz*lead);
    camera.lookAt(aim);
    ready=true;
  };
}

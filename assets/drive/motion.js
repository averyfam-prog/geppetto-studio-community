import {clamp} from './circuit.js';
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const tune={
  coupe:{speed:42,accel:12,grip:10,lock:.53},
  buggy:{speed:32,accel:10,grip:7,lock:.67},
  truck:{speed:26,accel:8,grip:6,lock:.55}
};
export function controls(keys){
  const k=(a,b)=>Number(keys.has(a)||keys.has(b));
  return {gas:k('KeyW','ArrowUp')-k('KeyS','ArrowDown'),turn:k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),
    slide:!!k('ShiftLeft','ShiftRight'),fire:keys.has('Space')};
}
// Units are metres, seconds and radians. Heading zero points down -Z. Positive turns right.
export function motor(kind,surface,options={}){
  if(!Object.hasOwn(tune,kind)||typeof surface?.height!=='function')throw Error('Expected vehicle preset and height(x,z)');
  const {speed,accel,grip,lock}={...tune[kind],...options};
  if(![speed,accel,grip,lock].every(n=>Number.isFinite(n)&&n>0)||speed>90||lock>1.2||grip>40||accel>50)
    throw Error('Invalid vehicle tuning');
  const v={};
  function wheelHeight(right,front){
    const a=Math.sin(v.yaw),b=Math.cos(v.yaw);
    return surface.height(v.x+right*b+front*a,v.z+right*a-front*b);
  }
  function align(dt,force=0){
    const h=[wheelHeight(-.86,1.36),wheelHeight(.86,1.36),wheelHeight(-.86,-1.36),wheelHeight(.86,-1.36)];
    const [a,b,c,d]=h;
    const y=(a+b+c+d)/4;
    const pitch=Math.atan((a+b-c-d)/5.44),roll=Math.atan((b+d-a-c)/3.44);
    if(!dt){Object.assign(v,{pitch,roll,y,vy:0});}
    else{
      v.vy+=((y-v.y)*280-v.vy*24)*dt;
      v.y=Math.max(y-.12,v.y+v.vy*dt);
      const blend=1-Math.exp(-dt*10);
      v.pitch+=(pitch+clamp(force*.003,-.07,.05)-v.pitch)*blend;
      v.roll+=(roll+clamp(v.rate*v.speed*.006,-.15,.15)-v.roll)*blend;
    }
    v.wheels=h.map((height,i)=>clamp(height-v.y-(i<2?1:-1)*1.36*Math.sin(v.pitch)-
      (i%2?1:-1)*.86*Math.sin(v.roll),-.22,.22));
  }
  function reset(p=surface.start??{x:0,z:0}){
    if(![p.x,p.z,p.yaw??0].every(Number.isFinite))throw Error('Invalid spawn');
    Object.assign(v,{x:p.x,z:p.z,yaw:p.yaw??0,speed:0,side:0,rate:0,steer:0,spin:0,brake:false,impact:0,offRoad:false});
    if(surface.materialAt)v.material=surface.materialAt(v.x,v.z).id;
    align(0);
    return v;
  }
  function step(input={},dt=1/60){
    const {gas=0,turn=0,slide=false}=input;
    if(![gas,turn,dt].every(Number.isFinite)||dt<=0||dt>1/30)throw Error('Use fixed steps of at most 1/30 s');
    const throttle=clamp(gas,-1,1),before=v.speed;
    const ground=surface.track?.nearest(v.x,v.z);
    v.offRoad=!!ground&&!ground.onRoad;
    const dirt=v.offRoad?(kind==='coupe'?.43:.72):1;
    const top=speed*dirt;
    const material=surface.materialAt?.(v.x,v.z);
    const {traction=1,drag=1,grip:lateral=1}=material??{};
    if(material){
      if(![traction,drag,lateral].every(n=>Number.isFinite(n)&&n>=0&&n<=4))throw Error('Invalid surface response');
      v.material=material.id;
    }
    const braking=throttle*before<0;
    v.brake=braking||slide;
    const force=braking?22:accel*(throttle<0?.65:1);
    let u=before+throttle*force*traction*dt;
    if(braking&&before*u<0)u=0;
    u-=Math.sign(u)*Math.min(Math.abs(u),dt*(drag*(throttle?.35:2.8)+(slide?6*traction:0)+drag*Math.abs(u)*.025));
    if(u>top)u=Math.max(top,u-dt*26);
    v.speed=clamp(u,-top*.34,speed);
    v.steer+=(clamp(turn,-1,1)*lock-v.steer)*(1-Math.exp(-11*dt));
    const rate=Math.tan(v.steer)*v.speed/(2.72+.010*v.speed*v.speed);
    v.rate+=(rate*(slide?1.35:1)*Math.sqrt(dirt)-v.rate)*(1-Math.exp(-9*dt));
    v.yaw=angle(v.yaw+v.rate*dt);
    v.side=(v.side-v.rate*v.speed*dt)*Math.exp(-grip*lateral*dirt*(slide?.23:1)*dt);
    const a=Math.sin(v.yaw),b=Math.cos(v.yaw);
    v.x+=(v.speed*a+v.side*b)*dt;
    v.z+=(v.side*a-v.speed*b)*dt;
    v.impact=0;
    function contact(nx,nz,depth){
      v.x+=nx*depth; v.z+=nz*depth;
      const along=nx*a-nz*b,across=nx*b+nz*a;
      const hit=Math.max(0,-v.speed*along-v.side*across);
      v.speed+=1.2*hit*along; v.side+=1.2*hit*across;
      v.impact=Math.max(v.impact,hit);
    }
    if(surface.boundary){
      const {x,z,radius}=surface.boundary,d=Math.hypot(v.x-x,v.z-z);
      if(d>radius)contact((x-v.x)/d,(z-v.z)/d,d-radius);
    }
    for(const o of surface.obstacles??[]){
      if(o.active===false)continue;
      const dx=v.x-o.x,dz=v.z-o.z,d=Math.hypot(dx,dz),r=o.radius+1.12;
      if(d<r)contact(d?dx/d:1,d?dz/d:0,r-d);
    }
    v.spin=angle(v.spin-v.speed*dt/.43);
    align(dt,(v.speed-before)/dt);
    return v;
  }
  reset();
  return {state:v,step,reset};
}
export function chase(camera,surface,{distance=8,height=3.45,lead=6}={}){
  let yaw;
  return (v,snap=false)=>{
    yaw=snap||yaw===undefined?v.yaw:yaw+angle(v.yaw-yaw)*.16;
    const a=Math.sin(yaw),b=Math.cos(yaw),d=distance+Math.abs(v.speed)*.044;
    const x=v.x-a*d,z=v.z+b*d;
    camera.position.set(x,Math.max(surface.height(x,z)+1.1,v.y+height+Math.abs(v.speed)*.022),z);
    camera.lookAt(v.x+a*lead,v.y+1+Math.sin(v.pitch)*lead*.62,v.z-b*lead);
  };
}

import {range} from './environment.js';

const flat=()=>0;
const overlap=(b,x,z,r)=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r;

// Extruded, axis-aligned boxes over a continuous ground height field.
// Gameplay stays on the CPU. Visual foot placement never feeds back into motion.
export function motion(group,height,{ground=flat,solids=[],radius=height*.16,stepHeight=height*.16,
  worldRadius,maxSlope=45,jumpHeight=1,gravity=16}={}){
  range('radius',radius,.02,10);
  if(worldRadius!==undefined)range('worldRadius',worldRadius,radius,1e6);
  range('stepHeight',stepHeight,0,height);
  range('maxSlope',maxSlope,0,89);
  range('jumpHeight',jumpHeight,0,20);
  range('gravity',gravity,.1,200);
  if(typeof ground!=='function'||!Array.isArray(solids))throw Error('Expected ground function and solids array');
  const grade=Math.tan(maxSlope*Math.PI/180);
  function box({x,z,w,d,bottom=0,top}){
    for(const [name,n] of Object.entries({x,z,bottom,top}))range(name,n,-1e6,1e6);
    range('w',w,.001,1e6); range('d',d,.001,1e6);
    if(top<=bottom)throw Error('top must exceed bottom');
    return {x,z,w,d,bottom,top};
  }
  let boxes=solids.map(box);
  function setSolids(next){
    if(!Array.isArray(next))throw Error('Expected solids array');
    boxes=next.map(box);
  }
  const pos=group.position;
  const state={grounded:true,vy:0,crouched:false,floor:0};
  const terrain=(x,z)=>range('ground height',ground(x,z),-1e6,1e6);
  function floor(x,z,limit,r){
    let y=terrain(x,z);
    for(const b of boxes)if(b.top<=limit&&b.top>y&&overlap(b,x,z,r))y=b.top;
    return y;
  }
  function ceiling(x,z,y){
    let cap=Infinity;
    for(const b of boxes)if(b.top>y+1e-8&&overlap(b,x,z,radius))cap=Math.min(cap,b.bottom);
    return cap;
  }
  let held,reach=0,previousLift;
  function reset(){
    held=false;
    reach=0;
    previousLift=undefined;
    pos.set(0,floor(0,0,terrain(0,0)+stepHeight,radius),0);
    Object.assign(state,{grounded:true,vy:0,crouched:false,floor:pos.y});
    if(ceiling(0,0,pos.y)<pos.y+height)throw Error('Blocked player spawn');
  }
  const low=()=>ceiling(pos.x,pos.z,pos.y)<pos.y+height;
  function step(dt,dx,dz,crouch,jump){
    if(!dt)return;
    state.crouched=crouch||low();
    const size=height*(state.crouched ? .86:1);
    if(jump&&!held&&state.grounded&&!state.crouched&&jumpHeight){
      state.vy=Math.sqrt(2*gravity*jumpHeight);
      state.grounded=false;
    }
    held=jump;
    // Each horizontal increment is smaller than the footprint, even at sprint speed.
    const count=Math.max(1,Math.ceil(dt*120),Math.ceil(Math.hypot(dx,dz)/Math.min(radius,.08)));
    const h=dt/count;
    function move(x,z,delta){
      if(!delta||worldRadius!==undefined&&Math.hypot(x,z)>worldRadius-radius)return;
      const rise=terrain(x,z)-terrain(pos.x,pos.z);
      const y=floor(x,z,pos.y+(state.grounded?stepHeight:0)+1e-8,radius);
      if(y>pos.y+1e-8&&(!state.grounded||rise>Math.abs(delta)*grade+1e-8))return;
      if(ceiling(x,z,Math.max(y,pos.y))<Math.max(y,pos.y)+size-1e-8)return;
      pos.x=x;pos.z=z;
      if(state.grounded&&pos.y-y<=stepHeight+Math.abs(delta)*grade)pos.y=y;
    }
    for(let i=0;i<count;i++){
      move(pos.x+dx/count,pos.z,dx/count);
      move(pos.x,pos.z+dz/count,dz/count);
      const cap=ceiling(pos.x,pos.z,pos.y)-size;
      state.floor=floor(pos.x,pos.z,pos.y+1e-8,radius);
      pos.y+=h*(state.vy-gravity*h/2);
      state.vy-=gravity*h;
      if(pos.y>=cap){pos.y=cap;state.vy=Math.min(0,state.vy);}
      state.grounded=pos.y<=state.floor+1e-8&&state.vy<=0;
      if(state.grounded){pos.y=state.floor;state.vy=0;}
    }
  }
  function foot(x,z){
    const y=floor(x,z,pos.y+stepHeight,0);
    return Math.abs(y-pos.y)<=Math.max(stepHeight,height*.18)?y-pos.y:0;
  }
  // Sweep the line from the target through padded boxes, then sample terrain.
  // Pull in immediately and ease back out once clear.
  function follow(camera,dt,{distance=3.6,lift=1.1,orbit=0,snap=false}={}){
    range('distance',distance,.3,40); range('lift',lift,-10,20);
    range('orbit',orbit,-1e6,1e6); range('dt',dt,0,.25);
    const x=pos.x,z=pos.z,y=pos.y+height*(state.crouched ? .54:.65);
    const yaw=group.rotation.y+orbit,dx=Math.sin(yaw)*distance,dz=Math.cos(yaw)*distance;
    let stop=1,cap=lift;
    for(let pass=0;pass<2;pass++){
      for(const b of boxes){
        let lo=0,hi=stop;
        function clip(origin,dir,min,max){
          min-=.14;max+=.14;
          if(Math.abs(dir)<1e-9)return origin>=min&&origin<=max;
          const a=(min-origin)/dir,c=(max-origin)/dir;
          lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
          return lo<=hi;
        }
        if(!clip(x,dx,b.x-b.w/2,b.x+b.w/2)||!clip(z,dz,b.z-b.d/2,b.z+b.d/2))continue;
        // Fit underneath an overhead beam instead of zooming through the avatar.
        if(pass===0&&b.bottom>y+.16&&lift>=0){
          cap=Math.min(cap,(b.bottom-y-.16)/Math.max(hi,.001));
        }else if(pass===1&&clip(y,lift,b.bottom,b.top))stop=lo;
      }
      if(pass===1)break;
      if(!snap&&previousLift!==undefined&&cap>previousLift){
        cap=previousLift+(cap-previousLift)*(1-Math.exp(-5*dt));
      }
      previousLift=lift=cap;
    }
    const unit=.08/distance;
    for(let t=unit;t<=stop+unit;t+=unit){
      const a=Math.min(stop,t);
      if(terrain(x+a*dx,z+a*dz)+.15>y+a*lift){stop=Math.max(0,a-unit);break;}
    }
    reach=snap||!reach?stop:Math.min(stop,reach+(stop-reach)*(1-Math.exp(-6*dt)));
    camera.position.set(x+dx*reach,y+lift*reach,z+dz*reach);
    camera.lookAt(x,y,z);
  }
  return {state,low,reset,step,setSolids,foot,follow};
}

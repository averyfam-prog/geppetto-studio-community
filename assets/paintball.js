// Two-handed arcade equipment for Studio bipeds. All timing is in 60 Hz ticks.
import {Group,Mesh,MeshStandardMaterial,MeshBasicMaterial,Vector3,Quaternion,Matrix3,
  Matrix4,BoxGeometry,CylinderGeometry,SphereGeometry,Raycaster,Shape,ShapeGeometry,
  DoubleSide,MathUtils} from 'three/webgpu';

const down=new Vector3(0,-1,0),front=new Vector3(0,0,1);
const clamp=MathUtils.clamp;
const vec=(...xyz)=>new Vector3(...xyz);

// Solve in the shoulder parent's space. Bias both elbows down and out.
function grip(joints,side,point){
  const name=side>0?'right':'left';
  const arm=joints[name+'Shoulder'],elbow=joints[name+'Elbow'],hand=joints[name+'Hand'];
  const dir=arm.parent.worldToLocal(point.clone()).sub(arm.position);
  const a=elbow.position.length()*arm.scale.y,b=hand.position.length()*arm.scale.y;
  const d=clamp(dir.length(),Math.abs(a-b)+.001,a+b-.001);
  dir.normalize();
  const along=(a*a+d*d-b*b)/(2*d);
  const pole=vec(.6*side,-1,.1);
  pole.addScaledVector(dir,-dir.dot(pole)).normalize();
  const joint=dir.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  arm.quaternion.setFromUnitVectors(down,joint.clone().normalize());
  const lower=dir.multiplyScalar(d).sub(joint).normalize().applyQuaternion(arm.quaternion.clone().invert());
  elbow.quaternion.setFromUnitVectors(down,lower);
}

function blot(){
  const shape=new Shape();
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32;
    const r=.21+.025*Math.sin(5*a)+.14*Math.max(0,Math.cos(9*a))**5;
    const x=r*Math.cos(a),y=r*Math.sin(a);
    if(i)shape.lineTo(x,y);else shape.moveTo(x,y);
  }
  shape.closePath();
  return new ShapeGeometry(shape);
}

export function equipment({player,scene,interval=9,limit=80,presets={},onImpact=()=>{},onFire=()=>false}){
  const defaults={
    paint:{interval,speed:.52,size:.095,color:0xff9520},
    flame:{interval:6,speed:.43,size:.135,color:0xff4820,radius:2},
    water:{interval:3,speed:.64,size:.08,color:0x20cfff,radius:2.75},
    demolition:{interval:32,speed:.38,size:.19,color:0xff6611,radius:2,force:75},
    gravity:{interval:12,speed:24,size:.11,color:0xc47aff,force:14},
    hammer:{interval:44,reach:1.48,color:0xffb926,force:52}
  };
  const specs=new Map();
  for(const key of Object.keys(presets))if(!Object.hasOwn(defaults,key))throw Error('Unknown equipment '+key);
  for(const [name,base] of Object.entries(defaults)){
    const spec={...base,...presets[name],name};
    for(const [key,min,max] of [['interval',name==='hammer'?24:3,120],['speed',.05,32],['size',.01,.5],['reach',.6,2.5],
      ['color',0,0xffffff],['radius',.1,8],['force',1,250]]){
      if(!(key in spec))continue;
      const v=spec[key];
      if(!Number.isFinite(v)||v<min||v>max||(['interval','color'].includes(key)&&!Number.isInteger(v)))
        throw RangeError('Invalid '+name+' '+key);
    }
    specs.set(name,Object.freeze(spec));
  }
  let current=specs.get('paint');
  if(!player?.joints?.leftHand||!player.joints.rightHand)throw Error('Paintball requires a biped');
  if(!Number.isInteger(interval)||interval<3||interval>120||!Number.isInteger(limit)||limit<1||limit>256)
    throw RangeError('Use interval 3..120 and limit 1..256');
  const gun=new Group();
  player.group.add(gun);
  gun.visible=false;
  const cube=new BoxGeometry(),tube=new CylinderGeometry(1,1,1,12),round=new SphereGeometry(1,12,8);
  const ink=[0xff2077,0x04e4ff,0xc2fa20,0x902aff].map(color=>new MeshBasicMaterial({color,side:DoubleSide}));
  const dark=new MeshStandardMaterial({color:0x182438}),shell=new MeshStandardMaterial({color:current.color});
  const trim=new MeshStandardMaterial({color:0xfff3c2});
  function part(geo,material,x,y,z,w,h,d){
    const m=new Mesh(geo,material);
    m.position.set(x,y,z);m.scale.set(w,h,d);
    if(geo===tube)m.rotation.x=Math.PI/2;
    m.castShadow=true;gun.add(m);
    return m;
  }
  // Local -Z is the firing direction. The hand grips are below the body.
  part(cube,shell,0,0,-.03,.17,.17,.54);
  part(cube,dark,0,-.14,.09,.11,.23,.12);
  part(cube,dark,0,-.115,-.21,.12,.14,.15);
  part(tube,dark,0,0,-.49,.064,.46,.064);
  part(tube,trim,0,0,-.58,.074,.07,.074);
  const muzzle=part(tube,shell,0,0,-.73,.092,.14,.092);
  part(tube,dark,0,0,.28,.108,.23,.108);
  part(round,dark,0,.19,.02,.145,.126,.23);
  const hopper=part(round,ink[0],0,.232,.02,.148,.106,.227);
  const sight=part(cube,trim,0,.105,-.24,.045,.07,.054);
  const ranged=gun.children.slice();
  const {reach}=specs.get('hammer');
  const hammer=[
    part(tube,dark,0,0,(.24-reach)/2,.054,reach+.24,.054),
    part(tube,trim,0,0,.2,.077,.08,.077),
    part(cube,shell,0,0,-reach,.39,.55,.39),
    part(cube,dark,0,.29,-reach,.44,.12,.44),
    part(cube,dark,0,-.29,-reach,.44,.12,.44),
    part(cube,trim,0,0,-reach,.41,.10,.41)
  ];
  for(const m of hammer)m.visible=false;
  const previousEdge=vec();
  let contact=null;
  const paint=ink.map(m=>{
    const layer=m.clone();
    layer.depthWrite=false;layer.transparent=true;
    return layer;
  });
  const balls=[],marks=[],spray=[],shape=blot();
  const ray=new Raycaster(),normalMatrix=new Matrix3();
  const accents=new Map([...specs].map(([k,s])=>[k,new MeshBasicMaterial({color:s.color})]));
  const state={name:'paint',swings:0,strikes:0,washed:0,shots:0,hits:0,aim:0,kick:0};
  let cooldown=0;
  function select(name){
    if(!specs.has(name))throw Error('Unknown equipment '+name);
    current=specs.get(name);
    state.name=name;
    for(const m of ranged)m.visible=name!=='hammer';
    for(const m of hammer)m.visible=name==='hammer';
    cooldown=0;contact=null;
    shell.color.setHex(current.color);
    const width=Math.max(.092,(current.size??0)*.92);
    muzzle.scale.set(width,name==='water'?.24:.14,width);
    hopper.material=name==='paint'?ink[state.shots%ink.length]:accents.get(name);
  }
  function equip(on){
    gun.visible=on;state.aim=state.kick=cooldown=0;
    // The normal locomotion pass owns X and Z angles.
    for(const side of ['left','right'])for(const joint of ['Shoulder','Elbow'])
      player.joints[side+joint].rotation.y=0;
    for(const side of ['left','right'])player.joints[side+'Elbow'].rotation.z=0;
  }
  function particle(pool,cap,material){
    const m=pool.find(v=>!v.visible)??(pool.length<cap?new Mesh(round,material):null);
    if(!m)return;
    if(!m.parent){scene.add(m);pool.push(m);}
    m.material=material;m.visible=true;
    return m;
  }
  function impact(hit,material,spec){
    state.hits++;
    const n=hit.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld));
    const q=new Quaternion().setFromUnitVectors(front,n);
    q.multiply(new Quaternion().setFromAxisAngle(front,state.hits*2.4));
    const position=hit.point.clone().addScaledVector(n,.012);
    onImpact(spec,hit);
    if(spec.name==='paint')addMark(hit,material,position,q);
    if(spec.name==='water'){
      for(let i=marks.length-1;i>=0;i--){
        const mark=marks[i],{surface,local}=mark.userData;
        if(surface!==hit.object)continue;
        const point=vec().setFromMatrixPosition(local).applyMatrix4(surface.matrixWorld);
        if(point.distanceTo(position)>spec.radius)continue;
        mark.removeFromParent();marks.splice(i,1);state.washed++;
      }
    }
    burst(position,q,material,spec);
  }
  function addMark(hit,material,position,q){
    const mark=marks.length<limit?new Mesh(shape,material):marks.shift();
    // Keep the newest colour on top without coplanar depth flicker.
    mark.renderOrder=100+state.hits;
    mark.material=paint[ink.indexOf(material)];
    mark.matrixAutoUpdate=false;
    mark.matrix.compose(position,q,vec(1,1,1));
    // Keep paint in surface-local space, even when a crate is picked up and rotated.
    mark.userData.surface=hit.object;
    mark.userData.local=new Matrix4().copy(hit.object.matrixWorld).invert().multiply(mark.matrix);
    scene.add(mark);marks.push(mark);
  }
  function burst(position,q,material,spec){
    const blast=spec.name==='demolition';
    for(let i=0;i<(blast?32:8);i++){
      const m=particle(spray,64,material);
      if(!m)break;
      m.position.copy(position);m.scale.setScalar(.04+(i%3)*.016);
      m.userData.v=vec(Math.sin(i*2.4)*.06,Math.cos(i*2.4)*.06,.046).applyQuaternion(q);
      if(blast){
        m.scale.multiplyScalar(2.8);
        m.userData.v.multiplyScalar(spec.radius*(.36+i%5*.25));
      }
      m.userData.life=blast?22:12;
    }
  }
  // Wind up, drive down through the contact arc, then recover. Check the
  // handle as well as the head so a point-blank swing meets nearby cover.
  function swing(target,trigger,surfaces){
    const {joints,group}=player;
    const {interval,reach}=current;
    if(trigger&&target&&!cooldown){
      cooldown=interval;state.shots++;state.swings++;
      contact=null;
    }
    const t=cooldown?(interval-cooldown)/interval:1;
    const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
    const lift=smooth(t/.32),drive=smooth((t-.32)/.28),recover=smooth((t-.65)/.35);
    const shoulder=group.worldToLocal(joints.rightShoulder.getWorldPosition(vec()));
    gun.position.set(.12-.12*drive*(1-recover),
      shoulder.y-.23+.47*lift-.63*drive+.16*recover,-.39+.14*lift-.19*drive+.05*recover);
    const pitch=.63+.98*lift-2.73*drive+1.75*recover;
    gun.rotation.set(pitch,-.22*(1-drive+recover),0);
    state.aim=cooldown?1:0;
    if(t>=.32&&t<=.62&&!contact){
      for(const root of surfaces)root.updateMatrixWorld(true);
      const from=gun.getWorldPosition(vec());
      const head=gun.localToWorld(vec(0,0,-reach));
      // Sweep the leading face between ticks to catch thin surfaces.
      const edge=gun.localToWorld(vec(0,-.29,-reach));
      const trace=(a,b,pad=0)=>{
        ray.set(a,b.clone().sub(a).normalize());
        ray.far=a.distanceTo(b)+pad;
        return ray.intersectObjects(surfaces,true)[0];
      };
      const hit=trace(group.localToWorld(vec(0,gun.position.y,0)),from)
        ??trace(from,head,.18)??trace(previousEdge,edge);
      if(hit){
        contact={pitch,t};
        state.kick=1;state.strikes++;
        impact(hit,accents.get('hammer'),current);
      }
    }
    if(contact&&t<1){
      const rebound=smooth((t-contact.t)/.12);
      gun.rotation.x=MathUtils.lerp(contact.pitch+.24*rebound,.63,recover);
    }
    previousEdge.copy(gun.localToWorld(vec(0,-.29,-reach)));
    grip(joints,1,gun.localToWorld(vec(0,0,.08)));
    grip(joints,-1,gun.localToWorld(vec(0,0,-.21)));
  }
  function animate(target,trigger){
    const {group,joints}=player;
    const aim=state.aim=clamp(state.aim+(target ? .16 : -.09),0,1);
    const point=target?group.worldToLocal(target.clone()):vec(0,1,-5);
    const origin=group.worldToLocal(joints.rightShoulder.getWorldPosition(vec()));
    gun.position.set(.095,origin.y-.26+aim*.31,-.29);
    const slope=Math.atan2(point.y-gun.position.y,Math.max(.2,-point.z-gun.position.z));
    const fire=trigger&&target&&aim===1&&!cooldown;
    if(fire){state.kick=1;cooldown=current.interval;}
    gun.rotation.set(-.49*(1-aim)+aim*clamp(slope,-1.2,1.1)+.15*state.kick,
      .42*(1-aim),-.16*(1-aim));
    gun.position.z+=state.kick*.085;
    if(current.name==='paint')hopper.material=ink[state.shots%ink.length];
    sight.material=state.kick>.55?hopper.material:trim;
    grip(joints,1,gun.localToWorld(vec(0,-.14,.09)));
    grip(joints,-1,gun.localToWorld(vec(-.06,-.115,-.21)));
    if(fire){
      if(onFire(current,target)){state.shots++;return;}
      const m=particle(balls,16,hopper.material);
      if(m){
        const tip=gun.localToWorld(vec(0,0,-.81));
        // Sweep from the grip through the muzzle so nearby cover also catches paint.
        m.position.copy(gun.getWorldPosition(vec()));
        m.userData.direction=target.clone().sub(m.position).normalize();
        m.userData.first=Math.min(.81,tip.distanceTo(m.position));
        m.userData.spec=current;
        m.userData.life=Math.ceil(23/current.speed);
        m.scale.setScalar(current.size);
        if(current.name==='flame'){
          m.quaternion.setFromUnitVectors(front,m.userData.direction);
          m.scale.z=current.size*2.7;
        }
        if(current.name==='water'){
          m.quaternion.setFromUnitVectors(front,m.userData.direction);
          m.scale.z=current.speed*current.interval*.52;
        }state.shots++;
      }
    }
  }
  function step(target,trigger,surfaces){
    if(cooldown)cooldown--;
    state.kick=Math.max(0,state.kick-.17);
    if(gun.visible){
      if(current.name==='hammer')swing(target,trigger,surfaces);
      else animate(target,trigger);
    }
    const moving=balls.some(m=>m.visible);
    if(moving)for(const root of surfaces)root.updateMatrixWorld(true);
    for(const m of balls)if(m.visible){
      const p=m.userData;
      ray.set(m.position,p.direction);
      ray.far=p.spec.speed+p.first;
      p.first=0;
      const hit=ray.intersectObjects(surfaces,true)[0];
      if(hit){impact(hit,m.material,p.spec);m.visible=false;}
      else{
        m.position.addScaledVector(p.direction,ray.far);
        if(--p.life<=0)m.visible=false;
      }
    }
    for(const m of spray)if(m.visible){
      m.position.add(m.userData.v);m.userData.v.y-=.005;
      if(--m.userData.life<=0)m.visible=false;
    }
    for(let i=marks.length-1;i>=0;i--){
      const mark=marks[i],{surface,local}=mark.userData;
      let root=surface;
      while(root.parent)root=root.parent;
      if(root!==scene){mark.removeFromParent();marks.splice(i,1);continue;}
      surface.updateWorldMatrix(true,false);
      mark.matrix.multiplyMatrices(surface.matrixWorld,local);
      mark.matrixWorldNeedsUpdate=true;
    }
  }
  function reset(){
    equip(false);select("paint");state.swings=state.strikes=state.washed=0;
    for(const m of marks)m.removeFromParent();
    marks.length=0;state.shots=state.hits=0;
    for(const m of [...balls,...spray])m.visible=false;
    hopper.material=ink[0];
  }
  function dispose(){
    reset();
    gun.removeFromParent();
    for(const m of [...balls,...spray])m.removeFromParent();
    for(const resource of [cube,tube,round,shape,dark,shell,trim,...ink,...paint,...accents.values()])resource.dispose();
  }
  return {gun,state,select,equip,step,reset,dispose};
}

export const paintball=equipment;

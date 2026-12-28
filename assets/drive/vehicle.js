import {Group,BoxGeometry,CylinderGeometry,Mesh,MeshStandardMaterial,MeshBasicMaterial,Vector3,
  CircleGeometry,BufferGeometry,Float32BufferAttribute,DoubleSide} from 'three/webgpu';
import {motor} from './motion.js';
import {trail} from './trail.js';

export function release(group){
  const owned=new Set();
  group.removeFromParent();
  group.traverse(m=>{
    if(m.isMesh){owned.add(m.material);owned.add(m.geometry);m.dispose();}
  });
  for(const item of owned)item.dispose();
}

// Tapered panels, wider at the sill. Local nose is -Z.
function panel(w,l,h,roof,front,back){
  const pos=[];
  for(const upper of [false,true]){
    const x=(upper?roof:w)/2;
    const a=-l/2+(upper?front:0),b=l/2-(upper?back:0),y=h*(upper?.5:-.5);
    pos.push(-x,y,a,x,y,a,x,y,b,-x,y,b);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,3,2,6,3,6,7,0,3,7,0,7,4,1,5,6,1,6,2]);
  const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return flat;
}
export function vehicle(kind,surface,options={}){
  const sim=motor(kind,surface,options);
  const group=new Group(),frame=new Group(),body=new Group(),pod=new Group();
  const trace=options.trail===false?null:trail(surface,options);
  if(trace)group.add(trace.marks,trace.grit);
  group.add(frame);
  frame.add(body);
  const buggy=kind==='buggy',truck=kind==='truck',armed=options.armed??buggy;
  const paint=options.color??(buggy?0xff9c24:truck?0x5288c9:0xf03529);
  const dark=0x182130,glass=0x193b50,alloy=0x9bafbc,trim=options.trim??0xfff4dc;
  const box=new BoxGeometry(),cache=new Map();
  function part(parent,geo,color,x,y,z,lit=false){
    const key=String(color)+lit;
    if(!cache.has(key))cache.set(key,lit?new MeshBasicMaterial({color}):
      new MeshStandardMaterial({color,roughness:color===glass?.21:.58,metalness:.17}));
    const m=new Mesh(geo,cache.get(key));m.position.set(x,y,z);parent.add(m);return m;
  }
  function bar(c,x,y,z,w,h,d,parent=body,lit=false){
    const m=part(parent,box,c,x,y,z,lit);m.scale.set(w,h,d);return m;
  }
  const deck=buggy?.88:truck?1.06:.81;
  bar(dark,0,deck-.36,0,1.76,.28,4.05);
  part(body,panel(2,4.22,.45,1.94,.2,.08),paint,0,deck-.09,0);
  const roof=deck+(truck?.93:buggy?.82:.69);
  const cab=truck?-.46:.1;
  part(body,panel(1.79,truck?1.94:2.54,roof-deck-.1,1.43,truck?.35:.7,truck?.08:.43),glass,0,(roof+deck+.1)/2,cab);
  bar(paint,0,roof,cab+.135,1.48,.09,truck?1.56:1.49);
  bar(trim,0,roof+.052,cab+.135,.28,.02,1.45);
  bar(trim,0,deck+.144,-1.56,.28,.022,.69);
  bar(dark,0,deck-.21,2.098,1.9,.3,.08);
  bar(dark,0,deck-.16,-2.062,1.25,.22,.08);
  bar(trim,0,deck-.23,2.15,.47,.13,.03);
  bar(0xff3322,0,deck+.02,2.045,1.65,.052,.04,body,true);
  const brake=[],wheels=[];
  for(const sign of [-1,1]){
    bar(0xfffaac,sign*.73,deck+.005,-2.04,.46,.12,.08,body,true);
    brake.push(bar(0xff2717,sign*.69,deck-.14,2.16,.45,.115,.04,body,true));
    bar(alloy,sign*.64,deck-.4,2.1,.26,.105,.22);
    bar(dark,sign*1.02,deck+.32,-.67,.23,.13,.19);
    bar(trim,sign*.995,deck-.1,0,.036,.12,1.8);
    bar(paint,sign*.806,deck+.33,cab+.28,.083,.65,.12).rotation.z=sign*.19;
    if(truck)bar(dark,sign*.87,deck+.26,1.28,.14,.25,1.52);
    else bar(dark,sign*.62,deck+.26,1.8,.1,.32,.14);
  }
  if(truck)bar(dark,0,deck+.14,1.28,1.67,.06,1.54);
  else bar(buggy?dark:paint,0,deck+.43,1.82,2.1,.078,.37);
  for(const front of [1,-1])for(const side of [-1,1]){
    const pivot=new Group(),rotor=new Group();
    pivot.position.set(side*(buggy?1.04:.93),.43,-front*1.36);
    body.add(pivot);pivot.add(rotor);
    const w=buggy?.47:.33;
    for(const [r,depth,c,offset] of [[.43,w,0x141925,0],[.29,w+.023,alloy,0],[.23,w+.03,dark,0],[.095,w+.066,paint,0]]){
      part(rotor,new CylinderGeometry(r,r,depth,20),c,offset,0,0).rotation.z=Math.PI/2;
    }
    for(let i=0;i<3;i++)bar(alloy,side*(w/2+.024),0,0,.03,.48,.048,rotor).rotation.x=i*Math.PI/3;
    bar(dark,side*1.01,deck+.11,-front*1.36,buggy?.54:.35,.095,1.06);
    wheels.push({pivot,rotor,front});
  }
  const tip=new Group();
  if(armed){
    body.add(pod);pod.position.set(0,roof+.25,.18);
    bar(dark,0,0,0,.94,.33,.84,pod);
    bar(paint,0,.1,0,.78,.23,.72,pod);
    bar(alloy,0,.02,-.89,.24,.24,1.28,pod);
    bar(0x77ffff,0,.02,-1.5,.27,.27,.11,pod,true);
    pod.add(tip);tip.position.set(0,.02,-1.58);
  }else{body.add(tip);tip.position.set(0,deck,-2.25);}
  const shadow=new Mesh(new CircleGeometry(1,22),new MeshBasicMaterial({color:0x100f19,transparent:true,opacity:.48,depthWrite:false,side:DoubleSide}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.44,2.55,1);frame.add(shadow);
  function sync(){
    const v=sim.state;
    const paved=surface.track?.nearest(v.x,v.z).onRoad;
    frame.position.set(v.x,v.y+(paved?.065:0),v.z);frame.rotation.y=-v.yaw;
    body.rotation.set(v.pitch,0,v.roll,'ZXY');
    const h=surface.height(v.x,v.z),a=Math.sin(v.yaw),b=Math.cos(v.yaw);
    const slope=(x,z)=>(surface.height(v.x+x,v.z+z)-surface.height(v.x-x,v.z-z))/2;
    shadow.position.y=h-v.y+.059;
    shadow.rotation.set(-Math.PI/2+Math.atan(slope(a,-b)),0,Math.atan(slope(b,a)),'ZXY');
    wheels.forEach(({pivot,rotor,front},i)=>{
      pivot.rotation.y=front>0?-v.steer:0;
      pivot.position.y=.43+v.wheels[i];
      rotor.rotation.x=v.spin;
    });
    brake.forEach(m=>m.scale.y=v.brake?.18:.062);
    return v;
  }
  function aim(target){
    if(!armed)return;
    pod.rotation.set(0,0,0);
    if(!target)return;
    const local=pod.worldToLocal(new Vector3(target.x,target.y,target.z));
    pod.rotation.set(Math.atan2(local.y,Math.hypot(local.x,local.z)),Math.atan2(-local.x,-local.z),0,'YXZ');
  }
  function muzzle(){
    const origin=tip.getWorldPosition(new Vector3());
    return {origin,direction:tip.getWorldDirection(new Vector3()).negate()};
  }
  sync();
  return {group,frame,state:sim.state,step(input,dt){sim.step(input,dt);trace?.update(sim.state);return sync();},
    reset(p){sim.reset(p);trace?.reset();aim(null);return sync();},aim,muzzle,dispose:()=>release(group)};
}

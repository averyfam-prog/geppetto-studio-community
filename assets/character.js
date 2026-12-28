import {motion} from './motion.js';
import {Group,Mesh,BoxGeometry,MeshStandardMaterial,SphereGeometry,CylinderGeometry,Vector3,Quaternion} from 'three/webgpu';
import {range} from './environment.js';

const down=new Vector3(0,-1,0), tau=2*Math.PI;
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

// Equal-length links. Solve in the hip's parent space with a forward
// knee (rear legs) or backward elbow (front legs). Keep soles level.
function solve(leg,x,y,z,length){
  const {hip,knee,foot,axis,bend,rotation,pole}=leg;
  const distance=axis.set(x,y,z).length();
  axis.normalize();
  bend.set(0,0,pole).addScaledVector(axis,-pole*axis.z).normalize();
  bend.multiplyScalar(Math.sqrt(Math.max(0,length*length-distance*distance))/2);
  axis.multiplyScalar(distance/2);
  hip.quaternion.setFromUnitVectors(down,axis.add(bend).normalize());
  rotation.setFromUnitVectors(down,axis.set(x/2,y/2,z/2).sub(bend).normalize());
  knee.quaternion.copy(hip.quaternion).invert().multiply(rotation);
  foot.quaternion.copy(rotation).invert();
}

export function character({skeleton='biped',height,legs=1,width=1,color,accent='#ffcf72',
  style,headSize=1,reach=1,back=1}={}){
  const quad=skeleton==='quadruped';
  if(!quad && skeleton!=='biped') throw Error('Expected biped or quadruped');
  style??=quad?'fox':'explorer';
  if(!(quad?['fox','wolf','horse','cat','dog']:['explorer','robot']).includes(style))throw Error('Style does not match skeleton');
  const robot=style==='robot',horse=style==='horse',cat=style==='cat',dog=style==='dog',wolf=style==='wolf';
  range('headSize',headSize,.75,1.35);
  range('reach',reach,.55,1.4);
  range('back',back,.78,1.3);
  height??=quad?1.1:1.8;
  color??=quad?'#c25732':'#16786f';
  range('height',height,.2,10);
  range('legs',legs,.75,1.25);
  range('width',width,.8,1.3);
  for(const value of [color,accent]){
    if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value)) throw Error('Expected #rrggbb');
  }
  const group=new Group(), joints={}, limbs=[], arms=[];
  const cube=robot?new BoxGeometry(2,2,2):null;
  const sphere=new SphereGeometry(1,10,8), link=new CylinderGeometry(.85,1,1,8);
  const palette=[color,accent,'#282438','#ffebce','#754233'].map(c=>
    new MeshStandardMaterial({color:c,flatShading:true}));
  function joint(parent,name,x=0,y=0,z=0){
    const node=joints[name]=new Group();
    node.name=name;
    node.position.set(x,y,z);
    parent.add(node);
    return node;
  }
  function part(parent,index,x,y,z,w,h,d,geometry=sphere){
    const mesh=new Mesh(geometry,palette[index]);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow=true;
    parent.add(mesh);
    return mesh;
  }

  const length=(quad ? .61:.51)*legs, sole=quad ? .05:.04;
  const rest=sole+.98*length;
  const neck=horse ? .38:.22;
  const scale=height/(rest+(quad?neck+.24*headSize:.37+.15*headSize));
  const root=joint(group,'root');
  root.scale.setScalar(scale);
  const pelvis=joint(root,'pelvis'), spine=joint(pelvis,'spine');
  const head=joint(spine,'head',0,quad?neck:.37,quad?-.53*back:0);
  head.scale.setScalar(headSize);
  let tail;
  if(quad){
    part(spine,0,0,.035,0,.19*width,.21,.56*back);
    part(spine,3,0,.02,-.34*back,.18*width,.21,.19*back);
    if(horse){
      part(spine,0,0,.23,-.42*back,.14,.27,.14).rotation.x=-.48;
      part(spine,1,0,.28,-.32*back,.09,.22,.085).rotation.x=-.48;
    }
    const snout=horse ? .24:cat ? .07:wolf ? .175:.15;
    part(head,0,0,0,0,.18,.17,.2);
    part(head,horse?0:3,0,horse?-.09:-.055,-.17,.115,horse ? .11:.085,snout);
    part(head,2,0,horse?-.125:-.03,-.15-snout,horse ? .105:.055,horse ? .07:.045,.04);
    tail=joint(spine,'tail',0,.09,.44*back);
    const radius=cat||dog ? .042:horse ? .067:wolf ? .09:.105;
    part(tail,horse?1:0,0,0,.26*reach,radius,radius,.34*reach);
    part(tail,horse?1:3,0,0,.54*reach,radius*.76,radius*.76,.145*reach);
  }else if(robot){
    part(spine,0,0,.12,0,.14*width,.135,.105,cube);
    part(spine,1,0,.15,-.107,.075,.033,.008,cube);
    part(head,0,0,0,0,.15,.128,.12,cube);
    part(head,2,0,.01,-.12,.136,.052,.012,cube);
    part(head,1,0,-.078,-.12,.052,.009,.01,cube);
  }else{
    part(spine,0,0,.12,0,.145*width,.19,.11);
    part(spine,4,0,.15,.112,.12,.14,.07);
    part(head,0,0,0,.015,.15,.15,.15);
    part(head,3,0,-.01,-.055,.118,.12,.108);
    part(spine,1,0,.258,0,.151*width,.045,.14);
    part(spine,1,.06,.19,-.105,.037,.085,.018).rotation.z=.35;
  }
  for(const side of [-1,1]){
    const name=side<0?'left':'right';
    part(head,robot?1:2,side*(quad ? .083:.052),0,quad?-.173:robot?-.136:-.154,.016,.023,.016);
    if(quad){
      if(dog){
        part(head,1,side*.171,-.025,.01,.055,.17,.105).rotation.z=side*.27;
      }else{
        part(head,0,side*.113,.145,.03,.065,.113,.05).rotation.z=-side*.3;
        part(head,1,side*.113,.15,-.005,.035,.073,.02).rotation.z=-side*.3;
      }
      if(cat)for(const sign of [-1,1]){
        part(head,3,side*.145,-.067+sign*.018,-.205,.107,.006,.006).rotation.z=side*sign*.19;
      }
    }else{
      const arm=joint(spine,name+'Shoulder',side*.16*width,.205);
      arm.scale.setScalar(reach);
      // Keep the arm thickness independent of length.
      const elbow=joint(arm,name+'Elbow',0,-.158);
      part(arm,0,0,-.074,0,.054,.113,.055);
      part(elbow,4,0,-.063,0,.043,.092,.043);
      part(elbow,1,0,-.143,0,.044,.049,.043);
      joint(elbow,name+'Hand',0,-.143);
      for(const pivot of [arm,elbow])for(const child of pivot.children)if(child.isMesh){
        child.scale.x/=reach;child.scale.z/=reach;
      }
      arms.push({arm,elbow,side});
    }
    for(const front of quad?[false,true]:[false]){
      const id=name+(quad?(front?'Front':'Rear'):'');
      const hip=joint(pelvis,id+'Hip',side*(quad ? .125:.074)*width,0,quad?(front?-.33:.33)*back:0);
      const knee=joint(hip,id+'Knee',0,-length/2);
      const foot=joint(knee,id+'Foot',0,-length/2);
      const r=quad ? .065:.052;
      part(hip,quad?0:2,0,-length/4,0,r,length/2,r,link);
      part(knee,quad?0:4,0,-length/4,0,r*.78,length/2,r*.78,link);
      part(knee,quad?0:2,0,0,0,r,r,r);
      part(foot,2,0,0,-.033,.056,sole,.091);
      limbs.push({hip,knee,foot,side,front,pole:front?1:-1,
        axis:new Vector3(),bend:new Vector3(),rotation:new Quaternion()});
    }
  }

  let phase,time,crouch,forward,right,fast,gallop,air,landing;
  function pose(foot){
    const speed=Math.hypot(forward,right);
    const moving=smooth(speed/.35);
    const bob=Math.sin(tau*phase*2);
    pelvis.position.y=rest+length*(moving*(.022*bob-.085)-.32*crouch-.085*landing);
    spine.position.y=.006*Math.sin(time*3);
    spine.rotation.x=-.24*crouch-.09*fast-.15*air;
    head.rotation.x=-spine.rotation.x*.8;
    head.rotation.y=.055*Math.sin(time*1.8);
    if(tail){
      tail.rotation.y=.26*Math.sin(time*4+phase*tau);
      tail.rotation.x=(horse?1.13:cat?-.95:dog?-.52:wolf ? .6:.32)-.4*fast;
    }
    for(const {arm,elbow,side} of arms){
      arm.rotation.x=side*.65*moving*Math.cos(tau*phase)*forward/(speed||1)-.2*crouch;
      arm.rotation.z=side*(.09+.65*air+.25*Math.abs(right)/(speed||1)*moving);
      elbow.rotation.x=.21+.88*fast+.4*crouch;
    }
    const duty=.62-.23*fast-.09*gallop;
    // Widen the stance and shorten lateral strides to keep feet apart.
    const lateral=Math.abs(right)/(speed||1);
    const strideLength=length*(.7-.4*lateral);
    const stride=strideLength*moving;
    const cos=Math.cos(group.rotation.y),sin=Math.sin(group.rotation.y);
    let pelvisY=pelvis.position.y;
    for(const leg of limbs){
      // Walk has four beats, trot pairs diagonals, gallop groups
      // the rear pair and then the front pair with a short suspension.
      const side=leg.side>0?1:0;
      const offset=side*(.5-.37*gallop)+(leg.front ? .25+.25*fast:0);
      const p=(phase+offset)%1;
      const swing=clamp((p-duty)/(1-duty));
      const travel=stride*(.5-Math.min(1,p/duty)+smooth(swing))/(speed||1);
      const lift=length*(.17+.13*fast)*moving*Math.sin(Math.PI*swing);
      const stance=leg.side*.15*length*lateral*moving;
      leg.x=stance+right*travel*(1-air);
      leg.z=-forward*travel*(1-air)+(leg.front?1:-1)*air*.17*length;
      const x=(leg.hip.position.x+leg.x)*scale,z=(leg.hip.position.z+leg.z)*scale;
      const terrainOffset=foot?foot(group.position.x+cos*x+sin*z,group.position.z-sin*x+cos*z)/scale:0;
      leg.y=sole+lift*(1-air)+air*.18*length+terrainOffset;
      // Lower the hips where a downhill foot would otherwise exceed its reach.
      pelvisY=Math.min(pelvisY,leg.y+Math.sqrt(length**2-leg.x**2-leg.z**2));
    }
    pelvis.position.y=pelvisY;
    for(const leg of limbs){
      solve(leg,leg.x,leg.y-pelvisY,leg.z,length);
    }
    return speed*duty/(strideLength*scale*Math.max(moving,.15));
  }

  function reset(){
    phase=time=crouch=forward=right=fast=gallop=air=landing=0;
    pose();
  }
  function step(dt,{forward:f=0,right:r=0,crouch:c=false}={},contact){
    range('dt',dt,0,.25);
    range('forward',f,-100,100);
    range('right',r,-100,100);
    if(typeof c!=='boolean') throw Error('Expected boolean crouch');
    if(!dt) return;
    const blend=1-Math.exp(-16*dt);
    forward+=(f-forward)*blend;
    right+=(r-right)*blend;
    crouch+=(Number(c)-crouch)*blend;
    const speed=Math.hypot(forward,right)/height;
    fast=smooth((speed-.85)/.65);
    gallop=quad?smooth((speed-2.1)/1.35):0;
    time+=dt;
    air+=((contact?.airborne?1:0)-air)*blend;
    landing=contact?.landed?1:landing*(1-blend);
    const hz=pose(contact?.foot);
    phase=(phase+dt*hz)%1;
  }
  function dispose(){
    group.removeFromParent();
    cube?.dispose();
    sphere.dispose();
    link.dispose();
    for(const material of palette) material.dispose();
  }
  reset();
  return {group,joints,step,reset,dispose};
}

// Third-person controller. The rig can also be driven separately by an NPC.
export function player({character:options={},walk=1.35,run=4,turn=2.6,...world}={}){
  range('walk',walk,.01,100);
  range('run',run,walk,100);
  range('turn',turn,0,20);
  const rig=character(options);
  const {group}=rig;
  const height=options.height??(options.skeleton==='quadruped'?1.1:1.8);
  const body=motion(group,height,world);
  const {state}=body;
  const heading={dx:0,dz:-1};
  function reset(){
    rig.reset();
    body.reset();
    group.rotation.set(0,0,0);
    heading.dx=0;
    heading.dz=-1;
  }
  function step(dt,{forward=0,right=0,steer=0,sprint=false,crouch=false,jump=false}={}){
    range('dt',dt,0,.25);
    for(const [name,value] of Object.entries({forward,right,steer})) range(name,value,-1,1);
    if(typeof jump!=='boolean'||typeof sprint!=='boolean'||typeof crouch!=='boolean') throw Error('Expected boolean sprint, crouch and jump');
    if(!dt)return state;
    const speed=(crouch||body.low()?walk*.5:sprint?run:walk)/Math.max(1,Math.hypot(forward,right));
    const f=forward*speed,r=right*speed;
    group.rotation.y-=steer*turn*dt;
    heading.dx=-Math.sin(group.rotation.y);
    heading.dz=-Math.cos(group.rotation.y);
    const {x,z}=group.position,wasGrounded=state.grounded;
    body.step(dt,(f*heading.dx-r*heading.dz)*dt,(f*heading.dz+r*heading.dx)*dt,crouch,jump);
    const vx=(group.position.x-x)/dt,vz=(group.position.z-z)/dt;
    const limit=n=>Math.max(-100,Math.min(100,n));
    rig.step(dt,{forward:limit(vx*heading.dx+vz*heading.dz),
      right:limit(-vx*heading.dz+vz*heading.dx),crouch:state.crouched},
      {airborne:!state.grounded,landed:!wasGrounded&&state.grounded,foot:state.grounded?body.foot:null});
    return state;
  }
  reset();
  return {group,joints:rig.joints,heading,state,follow:body.follow,step,reset,dispose:rig.dispose};
}

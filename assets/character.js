import {animals,animalSurface} from './quadruped.js';
import {sketchTools} from './sketch.js';
import {outfit} from './adventure.js';
import {humanSurface} from './human.js';
import {contour,sleeve} from './contour.js';
import {dressRig} from './appearance.js';
import {playerInput} from './player-controls.js';
import {motion} from './motion.js';
import {Bone,Group,Mesh,BoxGeometry,MeshStandardMaterial,SphereGeometry,CylinderGeometry,Vector3,Quaternion} from 'three/webgpu';
import {range} from './environment.js';

const fitTools=sketchTools();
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
  style,details,drawing,meshMode='classic',shoulders=1,waist=1,hips=1,headSize=1,reach=1,back=1}={}){
  const quad=skeleton==='quadruped';
  if(!quad && skeleton!=='biped') throw Error('Expected biped or quadruped');
  style??=quad?'fox':'explorer';
  if(!(quad?['fox','wolf','horse','cat','dog']:['explorer','robot']).includes(style))throw Error('Style does not match skeleton');
  const robot=style==='robot',horse=style==='horse',cat=style==='cat',dog=style==='dog',wolf=style==='wolf';
  if(!['classic','sculpted','adventure'].includes(meshMode))throw Error('Invalid mesh mode');
  const sculpted=meshMode!=='classic'&&!quad&&!robot;
  const animal=quad&&meshMode==='adventure';
  const adventure=sculpted&&meshMode==='adventure';
  for(const [name,n] of Object.entries({shoulders,waist,hips}))range(name,n,.85,1.15);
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
  // Always start from the unchanged concept so repeated adjustments are reversible.
  const fit=drawing===undefined?null:fitTools.drawing(drawing);
  const literal=(fit?.literal??0)/100;
  const blend=(from,to)=>from+literal*(to-from);
  const thickness=fit?blend(1,fit.limb):1;
  const drawn={width,legs,reach,headSize};
  // Map the same drawing measurements into an adult adventurer's proportions.
  if(adventure){
    headSize=.515+.19*(headSize-1);
    width=.79+.39*(width-1);
    legs=1.035+.45*(legs-1);
    reach=1.24+.44*(reach-1);
  }
  if(literal){
    color=fitTools.inkColor(color,fit);
    const limit=details?.cape||details?.wings||details?.backpack? .9:1.3;
    width=blend(width,Math.max(.36,Math.min(limit,fit.torso*.8+drawn.width*.2)));
    headSize=blend(headSize,Math.min(adventure?1.06:1.42,.75*fit.head+.25*drawn.headSize));
    legs=blend(legs,drawn.legs);
    reach=blend(reach,drawn.reach);
    if(quad)back=blend(back,Math.max(.68,Math.min(1.45,1+(back-1)*1.6)));
    if(!details)details={};
  }
  const group=new Group(), joints={}, limbs=[], arms=[];
  const cube=robot?new BoxGeometry(2,2,2):null;
  const sphere=new SphereGeometry(1,adventure?12:20,adventure?8:14), link=new CylinderGeometry(.85,1,1,8);
  const palette=[color,accent,'#282438',adventure?'#cf8f69':'#ffebce','#754233'].map(c=>
    new MeshStandardMaterial({color:c,flatShading:false}));
  const extras=[],updates=[];
  const paints=new Map();
  function paint(hex){
    if(typeof hex!=='string'||!/^#[a-f0-9]{6}$/i.test(hex))throw Error('Invalid detail color');
    if(!paints.has(hex)){
      paints.set(hex,palette.length);
      palette.push(new MeshStandardMaterial({color:hex,flatShading:false}));
    }
    return paints.get(hex);
  }
  function joint(parent,name,x=0,y=0,z=0){
    const node=joints[name]=sculpted||animal?new Bone():new Group();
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

  const length=animal?animals[style].length*(1+(legs-1)*(.52+.48*literal)):(quad ? .61:.51)*legs, sole=quad ? .05:.04;
  const rest=sole+.98*length;
  const d=details||{};
  const stick=!quad&&!robot&&thickness<.45;
  const inkLegs=d.pants?paint(d.pants):stick?0:adventure?paint('#353439'):2;
  const footwear=adventure&&d.boots?paint(d.boots):stick?0:adventure?paint('#482919'):2;
  const neck=d.longNeck&&horse ? .82:animal?animals[style].neck:horse ? .38:.22;
  const headY=adventure? .407+Math.max(0,headSize-.6)*.139:.37;
  const scale=height/(rest+(quad?neck+.24*headSize:headY+.15*headSize));
  const root=joint(group,'root');
  root.scale.setScalar(scale);
  const pelvis=joint(root,'pelvis'), spine=joint(pelvis,'spine');
  const head=joint(spine,'head',0,quad?neck:headY,animal?-.74*back:quad?-.53*back:0);
  head.scale.setScalar(headSize);
  let tail;
  if(animal){
    tail=joint(spine,'tail',0,.12,.544*back);
  }else if(quad){
    const trunk=contour([[-.57,0,0],[-.51,.112,.14],[-.39,.178,.213],[-.26,.184,.225],
      [-.09,.164,.19],[.12,.149,.17,.02],[.25,.151,.179,.017],[.37,.171,.192],
      [.48,.143,.15],[.55,.078,.088],[.57,0,0]],extras,32);
    part(spine,0,0,.035,0,width,back,1,trunk).rotation.x=Math.PI/2;
    if(!horse)part(spine,0,0,.132,-.411*back,.142,.219,.156).rotation.x=-.54;
    if(horse){
      part(spine,0,0,neck*.6,-.42*back,.14,neck*.71,.14).rotation.x=-.1824/neck;
      if(!details)part(spine,1,0,.28,-.32*back,.09,.22,.085).rotation.x=-.48;
    }
    const snout=d.antlers ? .135:horse ? .24:cat ? .07:wolf ? .175:.15;
    const skull=contour([[-.205,0,0],[-.158,.102,.105],[-.07,.164,.156],[.045,.179,.171],
      [.134,.158,.14],[.188,.113,.106],[.219,.071,.084],[.231,0,0]],extras,32);
    part(head,0,0,0,0,1,1,1,skull).rotation.x=-Math.PI/2;
    const muzzle=contour([[-1,0,0],[-.72,.91,.95],[-.15,1,1],[.48,.89,.83],[.83,.76,.72],[1,0,0]],extras);
    part(head,horse?0:3,0,horse?-.09:-.065,-.17,.115,snout,horse ? .11:.085,muzzle).rotation.x=-Math.PI/2;
    part(head,2,0,horse?-.095:-.04,-.154-snout,horse ? .087:.044,horse ? .056:.031,.03);
    tail=joint(spine,'tail',0,.09,.44*back);
    const radius=cat||dog ? .042:horse ? .067:wolf ? .09:.105;
    const brush=contour([[-.05,0,0],[0,.42,.42],[.1,.69,.69],[.25,.94,.94,-.02],
      [.39,1,1,-.04],[.53,.82,.82,-.085],[.62,.41,.41,-.14],[.68,0,0,-.22]],extras);
    const size=d.fluffy ? .115:radius;
    part(tail,horse?(d.mane?paint(d.mane):1):0,0,0,0,size,reach,size,brush).rotation.x=Math.PI/2;
  }else if(robot){
    part(spine,0,0,.12,0,.14*width,.135,.105,cube);
    part(spine,1,0,.15,-.107,.075,.033,.008,cube);
    part(head,0,0,0,0,.15,.128,.12,cube);
    part(head,2,0,.01,-.12,.136,.052,.012,cube);
    part(head,1,0,-.078,-.12,.052,.009,.01,cube);
  }else if(!sculpted){
    const torso=contour([[-.06,0,0],[-.043,.103,.065],[0,.131,.091],[.048,.108,.078],
      [.095,.111,.081],[.163,.145,.104],[.203,.162,.093],[.23,.142,.079],
      [.249,.082,.062],[.276,.058,.052],[.297,0,0]],extras,32);
    part(spine,0,0,0,0,width,1,1,torso);
    if(!details)part(spine,4,0,.15,.112,.12,.14,.07);
    const face=contour([[-.128,0,0,-.063],[-.12,.058,.072,-.051],[-.094,.095,.108,-.032],
      [-.052,.127,.14,-.014],[-.012,.137,.155,-.003],[.045,.14,.152],[.092,.126,.129],
      [.127,.088,.091],[.145,.046,.052],[.15,0,0]],extras,36);
    part(head,3,0,0,0,1,1,1,face);
    part(head,3,0,-.027,-.157,.016,.021,.013);
    for(const side of [-1,1])part(head,3,side*.134,-.019,0,.024,.04,.021);
    if(!details)part(spine,1,0,.258,0,.151*width,.045,.14);
    if(!details)part(spine,1,.06,.19,-.105,.037,.085,.018).rotation.z=.35;
  }
  if(sculpted&&!adventure){
    part(head,3,0,-.027,-.157,.016,.021,.013);
    for(const side of [-1,1])part(head,3,side*.134,-.019,0,.024,.04,.021);
    if(!details){
      part(spine,4,0,.15,.112,.12,.14,.07);
      part(spine,1,0,.258,0,.151*width,.045,.14);
      part(spine,1,.06,.19,-.105,.037,.085,.018).rotation.z=.35;
    }
  }
  for(const side of [-1,1]){
    const name=side<0?'left':'right';
    if(!animal&&!adventure&&!(d.eyes||d.mask||d.smile||d.glasses))part(head,robot?1:2,side*(quad ? .079:.052),quad? .046:0,quad?-.183:robot?-.136:-.146,.016,.023,.016);
    if(quad&&!animal){
      if(dog){
        part(head,1,side*.171,-.025,.01,.055,.17,.105).rotation.z=side*.27;
      }else{
        part(head,0,side*.113,.145,.03,.065,.113,.05).rotation.z=-side*.3;
        part(head,1,side*.113,.15,-.005,.035,.073,.02).rotation.z=-side*.3;
      }
      if(cat)for(const sign of [-1,1]){
        part(head,3,side*.145,-.067+sign*.018,-.205,.107,.006,.006).rotation.z=side*sign*.19;
      }
    }else if(!quad){
      const arm=joint(spine,name+'Shoulder',side*(adventure? .166:.146)*width*(sculpted?shoulders:1),adventure? .267:.201);
      arm.scale.setScalar(reach);
      // Keep the arm thickness independent of length.
      const elbow=joint(arm,name+'Elbow',0,-.158);
      if(robot){
        part(arm,0,0,-.079,0,.039*thickness,.079,.039*thickness,link);
        part(elbow,4,0,-.071,0,.033*thickness,.077,.033*thickness,link);
      }else if(!sculpted)sleeve(arm,elbow,.052*thickness,0,part,extras,updates,reach);
      if(!sculpted)part(elbow,1,0,-.143,0,.044,.049,.043);
      joint(elbow,name+'Hand',0,-.143);
      for(const pivot of [arm,elbow])for(const child of pivot.children)if(child.isMesh&&child.frustumCulled){
        child.scale.x/=reach;child.scale.z/=reach;
      }
      arms.push({arm,elbow,side});
    }
    for(const front of quad?[false,true]:[false]){
      const id=name+(quad?(front?'Front':'Rear'):'');
      const hip=joint(pelvis,id+'Hip',side*(animal? .111:quad ? .125:.074)*width*(animal?(front?shoulders:hips):sculpted?hips:1),0,quad?(front?-.33:.33)*back:0);
      const knee=joint(hip,id+'Knee',0,-length/2);
      const foot=joint(knee,id+'Foot',0,-length/2);
      if(!sculpted&&!animal){
        const r=(quad ? .065:.052)*thickness;
        const trouser=quad?0:inkLegs;
        if(!robot)sleeve(hip,knee,(quad? .084:.065)*thickness,trouser,part,extras,updates);
        else{
          part(hip,trouser,0,-length/4,0,r,length/2,r,link);
          part(knee,trouser,0,-length/4,0,r*.78,length/2,r*.78,link);
          part(knee,trouser,0,0,0,r,r,r);
        }
        part(foot,stick?0:2,0,0,-.033,stick? .031:.056,sole,stick? .064:.091);
      }
      limbs.push({hip,knee,foot,side,front,pole:front?1:-1,
        axis:new Vector3(),bend:new Vector3(),rotation:new Quaternion()});
    }
  }

  if(animal){
    const mesh=animalSurface({style,literal,joints,headSize,width,back,reach,length,thickness,shoulders,hips,waist,
      d,part,paint,extras,materials:[palette[0],palette[3],palette[2],palette[d.mane?paint(d.mane):1]]});
    extras.push(mesh.geometry,mesh.skeleton);
  }
  if(sculpted){
    const mesh=humanSurface({adventure,thickness,joints,width,headSize,reach,length,shoulders,waist,hips,
      materials:[palette[0],palette[inkLegs],palette[3],palette[footwear]]});
    extras.push(mesh.geometry,mesh.skeleton);
  }
  if(adventure)outfit({literal,stick,joints,part,paint,width,shoulders,waist,hips,length,reach,extras,d,accent,color});
  else if(details||animal)dressRig({details:animal?{...d,spots:undefined,smile:false,eyes:undefined,mane:d.mane||(horse&&!d.antlers?accent:undefined)}:d,animal,sculpted,joints,part,paint,width,back,quad,robot,neck,length,extras});
  // A local -Z grip keeps the cutting edge independent of elbow bend.
  let blade;
  function sword(){
    const grip=new Group();
    joints.rightHand.add(grip);
    grip.position.y=-.02;
    function piece(color,x,y,z,w,h,d){
      const geometry=new BoxGeometry(w,h,d);
      extras.push(geometry);
      const mesh=new Mesh(geometry,palette[paint(color)]);
      mesh.position.set(x,y,z);
      mesh.castShadow=true;
      grip.add(mesh);
    }
    piece('#603923',0,0,0,.032,.032,.19);
    piece('#dda646',0,0,-.086,.17,.034,.035);
    piece('#d1e0ec',0,0,-.31,.052,.016,.42);
    piece('#f4faff',0,.009,-.31,.016,.007,.42);
    piece('#dfa84c',0,0,.108,.046,.046,.04);
    const tip=new Group();
    tip.position.z=-.52;
    grip.add(tip);
    const vertical=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2);
    // A guard covers the chest from the right hip toward the left
    // shoulder. A small forward angle keeps the tip clear of the face.
    const across=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),.92)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),1.31));
    return {grip,tip,vertical,across,local:new Quaternion()};
  }
  let phase,time,crouch,forward,right,fast,gallop,air,landing;
  function pose(foot,action){
    const speed=Math.hypot(forward,right);
    const moving=smooth(speed/.35);
    const bob=Math.sin(tau*phase*2);
    // Biped stance rises over the planted foot. Blend back to the
    // running suspension curve as speed increases. Keep crawl and trot.
    const walk=quad?0:(1-fast)*(1-crouch)*(1-air);
    const support=.5-.5*Math.cos(tau*2*(phase-.04));
    const runDrop=.022*bob-.085;
    const loadPhase=(phase%.5)*2;
    const transfer=Math.sin(Math.PI*Math.min(1,loadPhase*2))**2;
    const walkDrop=-.043+.06*support+.011*transfer;
    pelvis.position.y=rest+length*(moving*(runDrop+(walkDrop-runDrop)*walk)-.32*crouch-.085*landing);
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
    if(blade)blade.grip.visible=false;
    if(!quad){
      const beat=Math.sin(tau*phase)*moving;
      spine.rotation.y=.145*beat;
      spine.rotation.z=.048*beat-.055*right/(speed||1)*moving;
      head.rotation.y-=spine.rotation.y*.8;
      head.rotation.z=-spine.rotation.z*.78;
      spine.rotation.x-=.055*moving;
      for(const {side,arm,elbow} of arms){
        arm.rotation.order='XYZ';
        arm.rotation.y=0;
        elbow.rotation.x+=.14*moving*(1+side*beat);
      }
    }
    // Blend two-handed actions on top of the current gait before skinning.
    if(action?.name==='sword'){
      if(quad)throw Error('Sword requires a biped');
      const {progress=0,ready=false}=action;
      range('action progress',progress,0,1);
      blade??=sword();
      const {grip}=blade;
      grip.visible=true;
      // Outward high guard, seven-tick diagonal cut and a longer return.
      // Positive local X means the wielder's right when facing -Z.
      const frame=progress*30;
      const load=smooth(frame/9),cut=smooth((frame-9)/7);
      const recover=smooth((frame-16)/14);
      const wind=load-cut,through=cut-recover;
      const guard=Number(ready)*(1-wind-through);
      const {arm,elbow}=arms[1];
      // Lead with the shoulders. The free arm trails the torso through
      // contact, then settles back into the moving gait during recovery.
      const twist=-.62*wind+.84*through;
      spine.rotation.y+=twist;
      spine.rotation.x+=.06*wind-.19*through;
      spine.rotation.z+=.065*wind-.09*through;
      head.rotation.y-=twist*.68;
      // Lower the hips into the two-link leg solve, leaving the foot
      // targets and physical capsule intact. Keep the guard behind the edge.
      pelvis.position.y-=length*.073*Number(ready)*(1-crouch)*(1-air)*(1-.62*moving);
      const free=arms[0];
      free.arm.rotation.x+=(.66-free.arm.rotation.x)*guard;
      free.arm.rotation.z+=(-.34-free.arm.rotation.z)*guard;
      free.arm.rotation.y=-.26*guard;
      free.elbow.rotation.x+=(2.06-free.elbow.rotation.x)*guard;
      free.arm.rotation.x+=.22*wind-.48*through;
      free.arm.rotation.z-=.08*wind+.19*through;
      free.elbow.rotation.x+=.18*wind+.07*through;
      arm.rotation.order='YXZ';
      arm.rotation.x=.12+.24*guard+1.76*wind+.82*through+.08*bob*moving;
      arm.rotation.z=.32+.28*wind-.58*through;
      arm.rotation.y=.27*guard-.32*wind+.67*through;
      const restWeight=1-wind-through;
      elbow.rotation.x=.34+.68*restWeight+.25*guard+.39*wind-.14*through;
      grip.rotation.set(-.23+1.04*guard+.85*wind-.23*through,
        -.24-.53*wind+.74*through,-.65*(wind+through),'YXZ');
      // Cancel the walking lean while at rest. Use a quaternion blend so
      // either resting pose is stable through gait and recovery.
      const local=blade.local;
      grip.quaternion.slerp(local.copy(spine.quaternion).invert().multiply(ready?blade.across:blade.vertical),restWeight);
      grip.quaternion.premultiply(local.copy(arm.quaternion).invert())
        .premultiply(local.copy(elbow.quaternion).invert());
    }else if(action){
      if(quad)throw Error('Carry actions require a biped');
      const {name,progress=0}=action;
      range('action progress',progress,0,1);
      let weight=1,lean=0,shoulder=2.68,elbow=.54;
      if(name==='pickup'){
        weight=smooth(progress*3);
        const lift=smooth((progress-.36)/.64);
        lean=-.9*(1-lift)*weight;
        shoulder=1.32+1.36*lift;
        elbow=.25+.29*lift;
      }else if(name==='throw'){
        const load=smooth(progress/.4),swing=smooth((progress-.4)/.35);
        weight=1-smooth((progress-.75)/.25);
        lean=(.28*load-.75*swing)*weight;
        shoulder+=.55*load-2*swing;
        elbow+=.21*load-.63*swing;
      }else if(name!=='carry')throw Error('Unknown biped action');
      spine.rotation.x+=lean;
      head.rotation.x-=lean*.6;
      for(const {arm,elbow:joint,side} of arms){
        arm.rotation.x+=(shoulder-arm.rotation.x)*weight;
        arm.rotation.z+=(side*.06-arm.rotation.z)*weight;
        joint.rotation.x+=(elbow-joint.rotation.x)*weight;
      }
    }
    const duty=.62-.23*fast-.09*gallop;
    // Widen the stance and shorten lateral strides to keep feet apart.
    const lateral=Math.abs(right)/(speed||1);
    const strideLength=length*(.7-.4*lateral+(quad?0:.15*fast));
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
      // Match swing endpoint velocity to stance to avoid a hard stop
      // just before heel contact. Only alter horizontal travel in flight.
      const tangent=walk*(1-duty)/duty*swing*(1-swing)*(2*swing-1);
      const travel=stride*(.5-Math.min(1,p/duty)+smooth(swing)+tangent)/(speed||1);
      const arc=Math.sin(Math.PI*swing);
      // Lift the trailing heel through double support. Peak knee bend
      // comes early in swing, then the leg reaches for the next landing.
      const release=clamp((p-.5)*2);
      const roll=Math.sin(Math.PI*release)**2*(1.36-.72*release);
      const originalLift=(.17+.13*fast)*(quad?arc:arc*arc);
      const lift=length*moving*(originalLift+walk*(.145*roll-originalLift));
      const stance=leg.side*.15*length*lateral*moving;
      leg.x=stance+right*travel*(1-air);
      leg.z=-forward*travel*(1-air)+(leg.front?1:-1)*air*.17*length;
      const x=(leg.hip.position.x+leg.x)*scale,z=(leg.hip.position.z+leg.z)*scale;
      const terrainOffset=foot?foot(group.position.x+cos*x+sin*z,group.position.z-sin*x+cos*z)/scale:0;
      leg.y=sole+lift*(1-air)+air*.18*length+terrainOffset;
      // Lower the hips where a downhill foot would otherwise exceed its reach.
      const reach=length*(1-.0015*walk*moving);
      pelvisY=Math.min(pelvisY,leg.y+Math.sqrt(Math.max(0,reach**2-leg.x**2-leg.z**2)));
    }
    pelvis.position.y=pelvisY;
    for(const leg of limbs){
      solve(leg,leg.x,leg.y-pelvisY,leg.z,length);
    }
    for(const update of updates)update();
    return speed*duty/(strideLength*scale*Math.max(moving,.15));
  }

  function reset(){
    phase=time=crouch=forward=right=fast=gallop=air=landing=0;
    pose();
  }
  function step(dt,{forward:f=0,right:r=0,crouch:c=false,action}={},contact){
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
    const hz=pose(contact?.foot,action);
    phase=(phase+dt*hz)%1;
  }
  function dispose(){
    group.removeFromParent();
    for(const geometry of extras)geometry.dispose();
    cube?.dispose();
    sphere.dispose();
    link.dispose();
    for(const material of palette) material.dispose();
  }
  reset();
  return {group,joints,step,reset,dispose,get bladeTip(){return blade?.grip.visible?blade.tip:null;}};
}

// Shared first- and third-person controller. The rig can also be driven separately by an NPC.
export function player({character:options={},walk=1.35,run=4,turn=2.6,view='third',onActivate,onGrab,onDrop,...world}={}){
  if(!['first','third'].includes(view))throw Error('Expected first or third view');
  range('walk',walk,.01,100);
  range('run',run,walk,100);
  range('turn',turn,0,20);
  const actions={activate:onActivate,grab:onGrab,drop:onDrop};
  for(const fn of Object.values(actions))if(fn!==undefined&&typeof fn!=='function')throw Error('Expected player action callback');
  const held=new Set();
  const rig=character(options);
  const {group}=rig;
  const height=options.height??(options.skeleton==='quadruped'?1.1:1.8);
  const body=motion(group,height,world);
  const {state}=body;
  const heading={dx:0,dz:-1};
  const melee={active:false,contact:false,progress:0};
  let elapsed=Infinity,sprinting=false;
  const cameras=new WeakMap();
  let generation=0,pitch=0,hiddenByCamera=false;
  // Smooth the desired orbit before the existing wall, beam and terrain
  // checks. Never interpolate a resolved camera through a wall.
  function follow(camera,dt,options={}){
    const {cinematic=true,snap=false,orbit=0,distance=3.6}=options;
    range('dt',dt,0,.25);
    range('distance',distance,.3,40);
    range('orbit',orbit,-1e6,1e6);
    let s=cameras.get(camera);
    if(!s){
      s={base:camera.fov,applied:camera.fov};
      cameras.set(camera,s);
    }
    const mode=options.view??view;
    if(!['first','third'].includes(mode))throw Error('Expected first or third view');
    if(mode==='first'){
      if(group.visible){hiddenByCamera=true;group.visible=false;}
      camera.position.copy(group.position);
      camera.position.y+=height*(state.crouched ? .72 : .91);
      camera.rotation.set(pitch,group.rotation.y+orbit,0,'YXZ');
      if(camera.fov!==s.base){camera.fov=s.applied=s.base;camera.updateProjectionMatrix();}
      s.generation=undefined;
      return;
    }
    if(hiddenByCamera){group.visible=true;hiddenByCamera=false;}
    const yaw=group.rotation.y;
    const immediate=snap||s.generation!==generation||!cinematic;
    const delta=immediate?0:Math.atan2(Math.sin(s.yaw-yaw),Math.cos(s.yaw-yaw));
    const decay=immediate?0:Math.exp(-10*dt);
    const combat=cinematic&&melee.active?1:0;
    s.combat=combat+((s.combat??0)-combat)*decay;
    s.yaw=yaw+(Math.abs(delta)>.85?0:delta*decay);
    s.generation=generation;
    if(camera.isPerspectiveCamera){
      if(camera.fov!==s.applied)s.base=camera.fov;
      const target=s.base+(cinematic&&sprinting?5:0)+2*combat;
      const next=target+(camera.fov-target)*decay;
      s.applied=Math.abs(next-target)<.001?target:next;
      if(camera.fov!==s.applied){camera.fov=s.applied;camera.updateProjectionMatrix();}
    }
    const boom=Math.min(40,distance+.32*s.combat);
    const lift=options.lift??1.1;
    range('lift',lift,-10,20);
    // Orbit the avatar until terrain or a ceiling limits the boom. Allow
    // the remaining look angle without pushing the camera through solids.
    const angle=Math.atan2(lift,boom)-pitch;
    const radius=Math.hypot(boom,lift);
    body.follow(camera,dt,{...options,orbit:orbit+(s.yaw-yaw)+.13*s.combat,
      distance:pitch?Math.max(.3,Math.min(40,radius*Math.cos(angle))):boom,
      lift:pitch?Math.max(-10,Math.min(20,radius*Math.sin(angle))):lift});
    if(pitch)camera.rotation.set(Math.max(-1.55,Math.min(1.55,-angle)),s.yaw+orbit+.13*s.combat,0,'YXZ');
  }
  function reset(){
    elapsed=Infinity;sprinting=false;generation++;pitch=0;held.clear();
    Object.assign(melee,{active:false,contact:false,progress:0});
    rig.reset();
    body.reset();
    group.rotation.set(0,0,0);
    heading.dx=0;
    heading.dz=-1;
  }
  function step(dt,input={}){
    let {forward=0,right=0,steer=0,lookX=0,lookY=0,sprint=false,crouch=false,jump=false,action}=input;
    range('dt',dt,0,.25);
    for(const [name,value] of Object.entries({forward,right,steer})) range(name,value,-1,1);
    if(typeof jump!=='boolean'||typeof sprint!=='boolean'||typeof crouch!=='boolean') throw Error('Expected boolean sprint, crouch and jump');
    melee.contact=false;
    if(!dt)return state;
    const speed=(crouch||body.low()?walk*.5:sprint?run:walk)/Math.max(1,Math.hypot(forward,right));
    const f=forward*speed,r=right*speed;
    range('lookX',lookX,-1e6,1e6);
    range('lookY',lookY,-1e6,1e6);
    pitch=Math.max(-1.55,Math.min(1.55,pitch-lookY));
    group.rotation.y-=steer*turn*dt+lookX;
    heading.dx=-Math.sin(group.rotation.y);
    heading.dz=-Math.cos(group.rotation.y);
    const {x,z}=group.position,wasGrounded=state.grounded;
    body.step(dt,(f*heading.dx-r*heading.dz)*dt,(f*heading.dz+r*heading.dx)*dt,crouch,jump);
    for(const name of ['activate','grab','drop']){
      if(!actions[name])continue;
      if(!input[name])held.delete(name);
      else if(!held.has(name)){held.add(name);actions[name]();}
    }
    const vx=(group.position.x-x)/dt,vz=(group.position.z-z)/dt;
    sprinting=sprint&&!state.crouched&&Math.hypot(vx,vz)>walk;
    const limit=n=>Math.max(-100,Math.min(100,n));
    if(action?.name==='sword'&&action.progress===undefined){
      if(action.attack&&elapsed>=.5-1e-9)elapsed=0;
      const previous=elapsed;
      elapsed+=dt;
      melee.active=elapsed<.5-1e-9;
      melee.contact=previous<.21&&elapsed>=.21;
      melee.progress=Math.min(1,elapsed/.5);
      action={...action,progress:melee.progress};
    }else{
      elapsed=Infinity;
      melee.active=false;
      melee.progress=0;
    }
    rig.step(dt,{forward:limit(vx*heading.dx+vz*heading.dz),
      right:limit(-vx*heading.dz+vz*heading.dx),crouch:state.crouched,action},
      {airborne:!state.grounded,landed:!wasGrounded&&state.grounded,foot:state.grounded?body.foot:null});
    return state;
  }
  reset();
  return {group,joints:rig.joints,heading,state,melee,get bladeTip(){return rig.bladeTip;},input:playerInput,setSolids:body.setSolids,follow,step,reset,dispose:rig.dispose};
}

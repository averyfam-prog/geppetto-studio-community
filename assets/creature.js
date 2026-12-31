import * as T from 'three/webgpu';


export const creaturePlans=Object.freeze({
  bird:{legs:2,wings:2,moves:['walk','fly','glide','perch']},
  quadruped:{legs:4,wings:0,moves:['walk','run']},
  fish:{legs:0,wings:0,moves:['swim']},
  humanoid:{legs:2,wings:0,moves:['walk','run']},
  insect:{legs:6,wings:2,moves:['walk','fly']},
  snake:{legs:0,wings:0,moves:['slither','swim']}
});
for(const x of Object.values(creaturePlans)){Object.freeze(x.moves);Object.freeze(x)}

export function creatureSpec(input={}){
  const {species=input.body??'bird',body='bird',roles=[],abilities=[],color='#99704a',accent='#ead2a0',
    scale=1,speed=1,tail=1,span=1,head=1,accessory='none'}=input;
  const plan=Object.hasOwn(creaturePlans,body)?creaturePlans[body]:null;
  const {legs=plan?.legs,wings=plan?.wings,moves=plan?.moves}=input;
  if(![species,body].every(s=>typeof s==='string'&&s.trim()&&s.length<=80)||
     ![roles,abilities,moves].every(a=>Array.isArray(a)&&a.length<=32&&a.every(s=>typeof s==='string'&&s.trim()))||!moves.length)
    throw Error('Supply a species, body and movement list. Custom bodies need explicit anatomy.');
  if(![legs,wings].every(x=>Number.isInteger(x)&&x>=0&&x<=16))throw Error('Choose 0 to 16 limbs per type');
  if(![color,accent].every(c=>/^#[\da-f]{6}$/i.test(c))||![scale,speed,tail,span,head].every(x=>Number.isFinite(x)&&x>=.1&&x<=4))throw Error('Use hex colors and measurements from 0.1 to 4');
  if(!['none','crest','collar','horns'].includes(accessory))throw Error('Choose crest, collar, horns or none');
  return structuredClone({species,body,roles,abilities,color,accent,scale,speed,tail,span,head,accessory,legs,wings,moves});
}

// Procedural previews use the same tick interface in Workshop and game projects.
export function creature(input={}){
  const spec=creatureSpec(input),group=new T.Group(),joints={},resources=new Set();
  const {body,legs,wings,span,head,tail}=spec;
  group.scale.setScalar(spec.scale);
  function joint(parent,id,x,y,z){
    const j=new T.Group();j.name=id;j.position.set(x,y,z);parent.add(j);joints[id]=j;return j;
  }
  const shape=new T.SphereGeometry(1,16,10);
  resources.add(shape);
  const colors=new Map();
  function oval(parent,x,y,z,a,b,c,color=spec.color){
    if(!colors.has(color)){
      const m=new T.MeshStandardMaterial({color,roughness:.72});
      colors.set(color,m);resources.add(m);
    }
    const o=new T.Mesh(shape,colors.get(color));o.position.set(x,y,z);o.scale.set(a,b,c);parent.add(o);return o;
  }
  const root=joint(group,'root',0,0,0),snake=body==='snake',fish=body==='fish',bird=body==='bird',human=body==='humanoid';
  const y=snake?.13:legs?.62:.5;
  const neck=joint(root,'head',0,human?1.36:y+(bird?.34:snake?0:.12),human?0:snake?-.93:-.53);
  neck.scale.setScalar(head);
  oval(neck,0,0,0,.21,.205,.235,spec.accent);
  for(const side of [-1,1])oval(neck,side*.14,.04,-.16,.04,.04,.04,'#171820');
  if(bird)oval(neck,0,-.04,-.27,.11,.065,.15,'#df9634');
  if(spec.accessory==='crest')oval(neck,0,.22,.05,.05,.15,.15);
  if(spec.accessory==='collar')oval(neck,0,-.16,0,.22,.055,.23,'#48a19c');
  if(spec.accessory==='horns')for(const s of [-1,1])oval(neck,s*.13,.21,.04,.04,.18,.04);
  if(!snake)oval(root,0,human?.88:y,0,.27,human?.43:fish?.32:.26,human?.2:.57);
  if(human)for(const s of [-1,1])oval(joint(root,'arm'+s,s*.3,1.15,0),0,-.28,0,.08,.35,.085);
  if(body==='insect')for(const s of [-1,1])oval(neck,s*.12,.19,-.12,.014,.21,.014);
  const segments=Array.from({length:snake?18:human?0:4},(_,i)=>{
    const j=joint(root,'tail'+i,0,y,(snake?-.84:.43)+i*.11*tail);
    const r=(snake?.135:.16)*(1-i/(snake?22:5));
    oval(j,0,0,0,r,r,.16*tail);
    return j;
  });
  if(fish)for(const s of [-1,1]){
    oval(root,s*.25,y,0,.2,.04,.16,spec.accent);
    oval(segments.at(-1),0,s*.13,.13,.04,.22,.125,spec.accent).rotation.x=s*.65;
  }
  const feet=Array.from({length:legs},(_,i)=>{
    const side=i%2?1:-1,j=joint(root,'leg'+i,side*.16,y,legs>2?-.29+Math.floor(i/2)*.58/Math.max(1,Math.ceil(legs/2)-1):0);
    oval(j,0,-y*.48,0,.06,y*.53,.06);
    oval(j,0,-y+.055,-.06,.082,.055,.14,spec.accent);
    return j;
  });
  const fans=Array.from({length:wings},(_,i)=>{
    const side=i%2?1:-1,j=joint(root,'wing'+i,side*.15,y+.12,Math.floor(i/2)*.23-.11);
    oval(j,side*.4*span,0,0,.48*span,.07,.27);
    const tip=joint(j,'tip'+i,side*.72*span,0,0);
    for(let k=0;k<7;k++)oval(tip,side*(.23-.018*k)*span,0,k*.065-.2,(.4-.02*k)*span,.033,.064,k%2?spec.color:spec.accent).rotation.y=-side*(k-2)*.11;
    return [j,tip,side];
  });
  function update(tick,move=spec.moves[0]){
    for(const joint of Object.values(joints))joint.rotation.set(0,0,0);
    const t=tick*spec.speed/60,air=['fly','glide'].includes(move),walk=['walk','run'].includes(move);
    const phase=t*(move==='run'?12:6);
    root.position.y=air?.45+.07*Math.sin(t*3):walk?.04*Math.abs(Math.sin(phase)):0;
    for(const [j,tip,s] of fans){
      j.rotation.y=air?0:-s*1.13;
      j.rotation.z=s*(air?(move==='fly'?.65*Math.sin(t*8):.15):-.25/span);
      tip.rotation.z=s*(move==='fly'?.35*Math.sin(t*8-.8):-.08);
    }
    feet.forEach((j,i)=>j.rotation.x=air?-1.1:walk?.55*Math.sin(phase+Math.PI*(i%2+Math.floor(i/2))):0);
    segments.forEach((j,i)=>j.position.x=Math.sin(t*5-i*.48)*(snake?.15:fish?.055*i:.024*i));
    neck.rotation.y=.13*Math.sin(t*2);
  }
  update(0);
  return {spec,group,joints,update,dispose(){group.removeFromParent();for(const r of resources)r.dispose();resources.clear()}};
}

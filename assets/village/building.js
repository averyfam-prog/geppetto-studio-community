import {roomBounce} from './lighting.js';
import {cottageDetail} from './detail.js';
import {Color,Group} from 'three/webgpu';
import {random} from '../../simulation.js';
import {range,point} from '../environment.js';
import {craft,release} from './craft.js';

export const styles=['cottage','inn','smithy','bookshop','hall'];
const timber=0x502e25,wood=0x99542f,iron=0x36333a,gold=0xe4ab47,rock=0x958579;
const schemes={
  cottage:[0xffdfa2,0xc78939,0x387678],inn:[0xffe8bf,0xa03422,0x8d2e28],
  smithy:[0xb5aba0,0x46566a,0x34504f],bookshop:[0xf4cc96,0x506778,0x305969],
  hall:[0xe8d4b3,0x7f3e33,0x743934]
};
export function building({seed=42,kind='cottage',width=8,depth=7,storeys=kind==='cottage'?1:2,
  pitch=.78,door=1.95,plaster,roof,trim,material,story=false,furnished=true}={}){
  if(!styles.includes(kind))throw Error('Unknown building style');
  range('seed',seed,0,4294967295,true);
  range('width',width,7,16);range('depth',depth,6,14);
  range('storeys',storeys,1,2,true);range('pitch',pitch,.45,1.35);range('door',door,1.6,2.5);
  const [p,r,t]=schemes[kind],wall=plaster??p,tile=roof??r,paint=trim??t;
  function surface(color){
    if(color===wall)return 'plaster';
    if(color===tile)return 'roof';
    if(color===iron||color===gold)return 'metal';
    if(color===rock||color===0x99543e)return 'stone';
    if([wood,timber,paint,0xad7044].includes(color))return 'wood';
  }
  const rng=random(seed),blocks=[];
  const a=width/2,b=depth/2,H=storeys===1?3.55:5.95,peak=H+a*pitch;
  const m=craft(material,surface,story?roomBounce(a,b,H,new Color(wall),new Color(wood)):null);
  const cloth=(...args)=>m.part('fabric',...args);
  const box=(...args)=>m.part('box',...args);
  const solid=(x,z,w,d)=>blocks.push({x,z,w,d});
  const wing=a-door/2;
  // Floor is flush with the street. The space below the lintel is empty.
  box(wood,0,-.065,0,width,.18,depth);
  for(let i=0;i<depth*4;i++)box(0xad7044,0,.025,-b+.125+i*.25,width,.018,.237,0,0,0,.7+rng()*.32);
  box(wall,0,H/2,-b,width,H,.22);solid(0,-b,width,.26);
  box(wall,0,(H+2.55)/2,b,door,H-2.55,.22);
  for(const s of [-1,1]){
    const mid=s*(a-wing/2);
    box(wall,s*a,H/2,0,.22,H,depth);solid(s*a,0,.26,depth+.24);
    box(wall,mid,H/2,b,wing,H,.22);solid(mid,b,wing,.28);
    for(const z of [-b,b]){
      m.face([-a,H,z],[a,H,z],[0,peak,z],wall);
      box(timber,0,H+a*pitch/2,z,.21,a*pitch,.32);
      for(let i=1;i<4;i++){
        const x=s*a*i/4,h=(a-Math.abs(x))*pitch;
        box(timber,x,H+h/2,z,.115,h,.3);
      }
      for(const y of [.35,3.22,H]){
        if(z===b&&y<1)box(timber,mid,y,z,wing,.19,.33);
        else box(timber,0,y,z,width+.38,.2,.34);
      }
      for(const x of [s*a,s*door/2])box(timber,x,H/2,z,.22,H,.36);
      if(storeys===2)box(timber,s*(a-.58),3.9,z,.18,1.68,.32,-s*.66);
    }
    for(const y of [.35,3.22,H])box(timber,s*a,y,0,.34,.2,depth+.2);
    for(let i=0;i<=4;i++)box(timber,s*a,H/2,-b+i*depth/4,.34,H,.18);
    for(const j of [-1,1])box(timber,s*a,1.64,j*b*.75,.32,Math.hypot(2.8,b*.44),.18,0,j*Math.atan(b*.44/2.8));
    // Overlapping courses, uneven thatch ends or clay/slate shingles.
    const angle=-s*Math.atan(pitch),span=(a+.63)*Math.hypot(1,pitch);
    box(timber,s*(a+.63)/2,peak-(a+.63)*pitch/2,0,span,.22,depth+1.38,angle);
    const rows=Math.ceil(span/.6),cols=Math.ceil((depth+1.4)/.85);
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const x=(a+.63)*(i+.5)/rows;
      box(tile,s*x,peak-x*pitch+.16,(j+.5-cols/2)*(depth+1.4)/cols,
        span/rows+.075,.22+rng()*.045,(depth+1.4)/cols+.01,angle*.93,0,0,.79+rng()*.33);
    }
    for(const z of [-b-.7,b+.7])box(timber,s*(a+.65)/2,peak-(a+.65)*pitch/2+.07,z,span+.12,.37,.15,angle);
    for(let row=0;row<storeys;row++){
      const y=1.72+row*2.85;
      for(const z of [b+.16,-b-.16]){
        box(timber,mid,y,z,1.5,1.63,.16);
        for(const dx of [-.29,.29])for(const dy of [-.32,0,.32])
          box(story?new Color(0xffad46).multiplyScalar(3):0xffc865,mid+dx,y+dy*1.42,z+Math.sign(z)*.09,.5,.37,.08);
        box(wood,mid,y-.85,z,1.8,.13,.53);
        for(const k of [-1,1]){
          box(paint,mid+k*.96,y,z,.38,1.44,.13);
          for(const dy of [-.5,.5])box(timber,mid+k*.96,y+dy,z+Math.sign(z)*.07,.39,.09,.06);
        }
      }
    }
    if(story)cottageDetail(m,seed,a,b,H,mid,s,paint);
    // Planters and a sheltered porch.
    box(wood,mid,.67,b+.42,1.55,.36,.5);
    for(let i=0;i<9;i++){
      const x=mid+(rng()-.5)*1.44;
      m.part('rock',0x4e802e,x,.93,b+.44,.36,.34,.4);
      m.part('ball',i%2?0xf96c53:0xffce44,x,1.08+rng()*.12,b+.52,.16,.17,.14);
    }
    for(let i=0;i<Math.floor(wing/.6);i++)box(rock,s*(door/2+.31+i*.6),.18,b,.57,.36,.42,0,0,0,.7+rng()*.5);
    box(timber,s*(door/2+.05),2.5,b+.48,.14,1.2,.15,0,.83);
    box(iron,s*(door/2+.3),2.1,b+.48,.33,.48,.33);
    box(story?new Color(0xffcd65).multiplyScalar(3):0xffce54,s*(door/2+.3),2.1,b+.48,.35,.32,.35);
  }
  box(timber,0,peak+.23,0,.42,.39,depth+1.7);
  box(tile,0,2.98,b+.61,door+1.39,.18,1.48,0,.26);
  box(timber,0,2.77,b+1.31,door+1.5,.19,.14);
  box(paint,door/2+.12,1.19,b-.74,.14,2.35,1.48);
  solid(door/2+.12,b-.74,.14,1.48);
  // A projecting trade sign reads from either direction along a street.
  const sx=-a+.48;
  box(timber,sx,3.2,b+.94,.13,.15,2.2);
  for(const offset of [-.35,.35])box(iron,sx,2.97,b+1.36+offset,.046,.47,.046);
  box(gold,sx,2.48,b+1.36,.12,.94,1.23);
  box(paint,sx,2.48,b+1.36,.15,.83,1.12);
  for(const sign of [-1,1]){
    const ex=sx+sign*.091;
    if(kind==='bookshop'||kind==='hall'){
      for(const j of [-1,1])box(0xffe8c7,ex,2.47,b+1.36+j*.19,.055,.44,.32,0,-j*.11);
    }else if(kind==='smithy'){
      box(wood,ex,2.43,b+1.34,.06,.61,.09,0,.49);
      box(0xece9db,ex,2.64,b+1.45,.07,.21,.54,0,.49);
    }else{
      m.part('barrel',gold,ex,2.44,b+1.35,.085,.42,.54);
      m.part('ball',0xfff2cd,ex,2.66,b+1.35,.09,.14,.59);
    }
  }
  // Brick chimney with a cap and contrasting bands.
  for(let i=0;i<9;i++)box(i%2?rock:0x99543e,a*.62,peak-2.25+i*.43,-b*.53,.85,.42,.91);
  box(timber,a*.62,peak+1.38,-b*.53,1.08,.22,1.11);
  if(kind==='hall'){
    m.part('barrel',rock,0,peak+.56,0,2,1.7,2);
    m.part('cone',tile,0,peak+2.85,0,2.65,3.5,2.65);
    m.part('ball',gold,0,peak+4.68,0,.35,.35,.35);
  }
  if(furnished){
    box(timber,0,3.43,0,width,.16,depth);
    for(let i=0;i<=4;i++)box(wood,0,3.24,(i-2)*depth/5,width,.29,.22);
    for(const s of [-1,1]){
      box(paint,s*(a-.14),1.93,0,.05,1.98,1.35);
      for(const y of [1.25,2.58])box(gold,s*(a-.17),y,0,.055,.09,1.38);
      box(timber,s*(a-.2),.31,0,.12,.46,depth);
    }
    cloth(paint,0,.046,.4,2.45,.017,depth*.58);
    for(const s of [-1,1])box(gold,s*1.09,.056,.4,.07,.015,depth*.56);
    // A stone hearth and hood against the back wall.
    box(iron,0,.8,-b+.28,2,1.6,.42);
    for(const s of [-1,1])for(let j=0;j<4;j++)box(rock,s*.99,.2+j*.4,-b+.52,.42,.38,.86);
    box(rock,0,2.48,-b+.42,1.9,1.5,.72);
    box(timber,0,1.7,-b+.5,2.77,.24,1.22);
    for(let i=0;i<9;i++){
      const x=(rng()-.5)*1.32,h=.41+rng()*.79;
      if(!story)m.part('cone',i%2?0xff741e:0xffcf40,x,.43,-b+.69,.36,h,.35);
    }
    if(story){
      box(rock,0,.076,-b+.86,1.74,.12,1.06);
      const coals=random(seed^0x1be74);
      for(let i=0;i<52;i++)m.part('rock',i%3?0x351d1b:new Color(1.28,.105,.002),
        (coals()-.5)*1.39,.17,-b+.62+coals()*.58,.08+coals()*.1,.095,.12,0,0,i);
      for(let i=0;i<3;i++)m.part('barrel',0x241916,0,.23+i*.068,-b+.78+i*.15,
        .134,1.26,.15,1.54+i*.1,0,i%2?-.26:.24);
    }
    solid(0,-b+.53,2.55,1.1);
    for(const s of [-1,1]){
      box(wood,s*1.81,1.95,-b+.2,.88,1.17,.12);
      cloth(paint,s*1.81,1.95,-b+.28,.73,1.01,.06);
      m.part('ball',gold,s*1.81,1.95,-b+.33,.38,.44,.09);
      box(0xf8d68b,s*.88,2.01,-b+.73,.14,.36,.14);
      m.part('cone',0xffa040,s*.88,2.29,-b+.73,.15,.24,.14);
    }
    if(kind==='cottage'){
      box(wood,a-1,.36,0,1.52,.61,3.3);
      box(0xffe4bd,a-1,.71,0,1.46,.22,3.2);
      cloth(paint,a-1,.846,.43,1.48,.14,2.36);
      m.part('ball',0xfff4cf,a-1,.93,-1.14,1.16,.28,.66);
      solid(a-1,0,1.58,3.36);
    }
    const tx=-a+1.23;
    box(wood,tx,.86,.14,1.43,.16,3);
    for(const s of [-1,1])for(const k of [-1,1])box(timber,tx+.55*s,.4,.14+k*1.27,.15,.81,.15);
    for(let i=0;i<5;i++)m.part(kind==='smithy'?'box':'barrel',kind==='smithy'?iron:gold,tx+rng()*.54,1.09,i*.5-.94,.26,.34,.26);
    solid(tx,.14,1.45,3);
    const books=kind==='bookshop'||kind==='hall';
    if(books){
      box(timber,a-.42,1.35,0,.52,2.7,3.6);
      for(let i=0;i<4;i++){
        box(wood,a-.61,.36+i*.61,0,.62,.09,3.7);
        for(let j=0;j<15;j++){
          const h=.3+rng()*.21;
          box([paint,0xb0412f,gold,0x497855][j%4],a-.77,.42+i*.61+h/2,(j-7)*.23,.28,h,.2);
        }
      }
      solid(a-.53,0,1,3.7);
    }else if(kind==='smithy'){
      box(timber,a-1,.41,0,1,.8,.8);
      box(iron,a-1,.92,0,.68,.45,.78);
      box(iron,a-1,1.23,0,.75,.21,1.59);
      solid(a-1,0,1,1.6);
    }else if(kind!=='cottage'){
      for(let i=-1;i<=1;i++){
        m.part('barrel',wood,a-.85,.66,i*1.15,1,1.31,1);
        for(const y of [.25,1.03])m.part('barrel',iron,a-.85,y,i*1.15,1.03,.1,1.03);
      }
      solid(a-.85,0,1.07,3.43);
    }
  }
  const group=m.finish();
  if(story&&furnished){
    const bed=new Group();bed.name='Fire bed';bed.position.z=-b+.65;group.add(bed);
  }
  group.name=kind;
  return {group,kind,width,depth,door,blocks,chimney:{x:a*.62,y:peak+1.52,z:-b*.53},entrance:{x:0,z:b},dispose:()=>release(group)};
}

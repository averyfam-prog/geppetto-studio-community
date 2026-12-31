import {Group} from 'three/webgpu';
import {npc} from '../npc.js';
import {random} from '../../simulation.js';
import {range} from '../environment.js';
import {craft,release} from './craft.js';

export const trades=['miller','gardener','merchant','baker','weaver','forester'];
const choose=(rng,values)=>values[Math.floor(rng()*values.length)];
export function villager({seed=42,trade=trades[seed%6],coat,skin,scale=1,
  speed=1.22,x=0,z=0,yaw=0,route=[]}={}){
  range('seed',seed,0,4294967295,true);range('scale',scale,.65,1.4);
  if(!trades.includes(trade))throw Error('Unknown village trade');
  const rng=random(Math.imul(seed^0x31af,0x9e3779b9)),wool=coat??choose(rng,[0x862b34,0x266366,0x4f6651,0xa04d23,0x564778,0x3d5381]);
  const face=skin??choose(rng,[0xf2b081,0xbd7451,0x99573e,0xf5bf91]);
  const hair=choose(rng,[0x6b3521,0x43251c,0xbf6326,0xbbb1a0]),linen=0xffe5b6,boot=0x472820;
  const apron=['miller','weaver','baker'].includes(trade),hat=trade==='baker'?linen:wool;
  const brain=npc({x,z,yaw,speed,route,accel:3,turn:3.5,arrive:.45,reaction:'ignore'});
  const group=new Group(),model=new Group(),m=craft();
  model.scale.setScalar(scale);group.add(model);
  m.part('skirt',wool,0,.98,0,.59,.6,.42);
  m.part('ball',wool,0,1.23,0,.61,.39,.41);
  m.part('box',boot,0,.98,0,.54,.093,.38);
  m.part('box',0xe5b34d,0,.98,-.2,.105,.082,.04);
  m.part('barrel',linen,0,1.395,0,.4,.12,.39);
  if(apron){
    m.part('skirt',wool,0,.615,0,.73,.68,.58);
    m.part('box',linen,0,.7,-.239,.36,.47,.05,.04,.18);
  }
  m.part('ball',face,0,1.625,0,.48,.54,.44);
  m.part('ball',hair,0,1.67,.073,.53,.55,.45);
  m.part('ball',face,0,1.59,-.217,.086,.102,.086);
  for(const s of [-1,1]){
    m.part('ball',0x342127,s*.091,1.648,-.201,.04,.052,.04);
    m.part('ball',face,s*.226,1.606,.012,.082,.105,.06);
    m.part('box',hair,s*.092,1.69,-.2,.078,.016,.025,s*.12);
    if(!apron)m.part('ball',hair,s*.05,1.524,-.2,.134,.051,.045,s*.19);
  }
  if(trade==='forester'||trade==='merchant'){
    m.part('barrel',hat,0,1.825,0,.78,.061,.71);
    m.part('skirt',hat,0,1.94,0,.5,.245,.5);
    m.part('ball',0xf4b23c,-.23,2.01,.04,.082,.33,.067,.36);
  }else{
    m.part('ball',hat,0,1.859,.01,.614,.277,.59);
    m.part('barrel',trade==='baker'?linen:boot,0,1.802,0,.523,.075,.52);
  }
  const torso=m.finish();model.add(torso);
  const limbs=[];
  for(const s of [-1,1])for(const leg of [false,true]){
    const limb=craft();
    if(leg){
      limb.part('barrel',0x473e45,0,-.236,0,.204,.48,.215);
      limb.part('barrel',boot,0,-.56,0,.192,.343,.22);
      limb.part('box',boot,0,-.743,-.052,.207,.144,.32);
    }else{
      limb.part('ball',wool,0,-.13,0,.227,.392,.254);
      limb.part('barrel',linen,0,-.371,0,.166,.24,.155);
      limb.part('ball',face,0,-.539,-.012,.154,.193,.175);
    }
    const pivot=limb.finish();
    pivot.position.set(s*(leg?.132:.305),leg?.815:1.337,0);
    pivot.rotation.z=leg?0:s*.117;model.add(pivot);
    limbs.push({pivot,sign:s*(leg?1:-1)});
  }
  let phase=0;
  function pose(y){
    const state=brain.state;
    group.position.set(state.x,y,state.z);group.rotation.y=-state.yaw;
    torso.position.y=.034*Math.abs(Math.sin(phase));
    for(const {pivot,sign} of limbs)pivot.rotation.x=sign*Math.sin(phase)*.48;
  }
  function step(dt,height=()=>0){
    const s=brain.step(dt);
    phase+=s.speed*dt*4.8/scale;
    pose(height(s.x,s.z));return s;
  }
  pose(0);
  function snapshot(){return {...brain.snapshot(),phase}}
  function validate(s){
    if(!Number.isFinite(s?.phase))return false;
    const before=brain.snapshot();
    try{brain.restore(s);return true}catch{return false}finally{brain.restore(before)}
  }
  function restore(s){
    if(!validate(s))throw Error('Invalid villager state');
    brain.restore(s);phase=s.phase;pose(0);
  }
  return {group,trade,state:brain.state,step,snapshot,validate,restore,reset(){brain.reset();phase=0;pose(0);},dispose:()=>release(group)};
}

import {forest} from './foliage.js';
import {contacts} from './lighting.js';
import {hearths} from './hearth.js';
import {weatherLayer} from './weather.js';
import {verge} from './detail.js';
import {materialBank} from './materials.js';
import {Group,PointLight} from 'three/webgpu';
import {random} from '../../simulation.js';
import {point,range} from '../environment.js';
import {craft,release} from './craft.js';
import {building,styles} from './building.js';
import {villager,trades} from './people.js';
import {countryside} from './valley.js';
export {building,villager,countryside};

function overlaps(b,x,z,r){
  return Math.abs(x-b.x)<r+b.w/2&&Math.abs(z-b.z)<r+b.d/2;
}
export function village({seed=42,rows=3,lane=12,spacing=14,residents=10,
  kinds=styles,architecture={},plots={},landscape=true,style='storybook',weather='clear',season='summer',trees=440,relief=1}={}){
  if(!['storybook','classic'].includes(style))throw Error('Unknown village style');
  if(!['clear','rain','snow'].includes(weather))throw Error('Unknown village weather');
  const chimneys=[];
  const story=style==='storybook';
  range('seed',seed,0,4294967295,true);range('rows',rows,1,5,true);
  range('lane',lane,10,18);range('spacing',spacing,13,18);range('residents',residents,0,30,true);
  if(!Array.isArray(kinds)||!kinds.length||kinds.some(k=>!styles.includes(k)))throw Error('Invalid building kinds');
  const material=story?materialBank(weather):null;
  const decor=craft(material,c=>c===0xc1a68a?'paving':c===0xb29a80?'stone':
    c===0xb69773?'soil':
    [0x4f3225,0x563624,0x7a4b29,0x9d6332].includes(c)?'wood':null);
  const rng=random(seed),group=new Group(),houses=[],people=[],blocks=[];
  const half=(rows-1)*spacing/2,head=-half-12,edge=lane/2;
  const clearing=Math.ceil(Math.hypot(half+22,edge+11))+4;

  const box=(...a)=>decor.part('box',...a);
  function plot(kind,x,z,side,width,depth){
    const local=plots[houses.length]??{};
    kind=local.kind??kind;
    const cottage=kind==='cottage'||kind==='smithy';
    const {plaster,roof,trim,storeys,door:opening,pitch,furnished}={...architecture[kind],...local};
    // Consume the usual draw even for a custom pitch so later lots stay put.
    const defaultPitch=architecture[kind]?.pitch??(.59+rng()*.43);
    const h=building({kind,story,material,width,depth,plaster,roof,trim,door:opening,furnished,seed:(seed+houses.length*37)>>>0,
      storeys:storeys??(cottage?1:2),pitch:pitch??defaultPitch});
    h.group.position.set(x,0,z);h.group.rotation.y=side*Math.PI/2;
    group.add(h.group);
    const place=(u,v)=>side?{x:x+side*v,z:z-side*u}:{x:x+u,z:z+v};
    chimneys.push({...place(h.chimney.x,h.chimney.z),y:h.chimney.y});
    const inside={x,z,w:side?depth:width,d:side?width:depth};
    for(const b of h.blocks)blocks.push({...place(b.x,b.z),w:side?b.d:b.w,d:side?b.w:b.d});
    const door=place(0,depth/2),approach=place(0,depth/2+2);
    houses.push({id:houses.length,kind,group:h.group,inside,door,approach,yaw:-side*Math.PI/2});
    if(side){
      box(0xb69773,side*-edge/2,.009,z,edge,.018,2.65);
      // Flower beds stop short of each door.
      for(const sign of [-1,1]){
        const bx=x+side*(depth/2+1.04),bz=z+sign*(width/2-.53);
        const w=1.35,d=1.6;
        box(0x664733,bx,.23,bz,w,.46,d);
        blocks.push({x:bx,z:bz,w,d});
        for(let j=0;j<12;j++){
          const px=bx+(rng()-.5)*w,pz=bz+(rng()-.5)*d;
          decor.part('rock',0x426c26,px,.58,pz,.51,.62,.44);
          decor.part('ball',j%2?0xf86c42:0xffce3a,px,.86,pz,.21,.18,.22);
        }
      }
    }
  }
  for(let i=0;i<rows;i++)for(const s of [-1,1]){
    const d=6.6+rng()*2.4,w=7.6+rng()*2.45;
    const kind=kinds[(i*2+(s===1?1:0))%kinds.length];
    plot(kind,s*(edge+d/2),half-i*spacing,-s,w,d);
  }
  plot(kinds.includes('hall')?'hall':kinds[0],0,head-4,0,10,8);
  const roadEnd=half+12,roadWidth=lane*.57;
  const chips=random(seed^0x541732);
  box(0xb29a80,0,.002,(head+roadEnd)/2,roadWidth,.019,roadEnd-head+.1);
  for(let i=0;i<(roadEnd-head)/.54;i++){
    for(let j=-4;j<=4;j++){
      const w=roadWidth/9;
      if(story){
        decor.part('paving',0xc1a68a,(j+(i%2?.21:-.21))*w,.014,head+.25+i*.54,
          w-.019-chips()*.018,.032,.51,0,0,(chips()-.5)*.036,.68+rng()*.43);
      }else box(0xc1a68a,(j+(i%2?.21:-.21))*w,.012,head+.25+i*.54,w-.031,.02,.5,0,0,0,.68+rng()*.43);
    }
  }
  for(let i=0;i<rows;i++)for(const sign of [-1,1]){
    const x=sign*(edge-1.22),z=half-i*spacing-5.75;
    blocks.push({x,z,w:.27,d:.27});
    box(0x4f3225,x,1.63,z,.17,3.26,.17);
    box(0x563624,x-sign*.32,3.14,z,.99,.13,.13);
    box(0x432623,x-sign*.68,2.75,z,.47,.76,.43);
    box(0xffb939,x-sign*.68,2.75,z,.49,.51,.45);
    decor.part('cone',0x33313b,x-sign*.68,3.12,z,.79,.39,.76);
    if(i+1<rows){
      for(let j=0;j<4;j++){
        const bx=sign*(edge+1.25+j*2),bz=half-i*spacing-spacing/2;
        blocks.push({x:bx,z:bz,w:2,d:.24});
        box(0x7a4b29,bx,.65,bz,.2,1.3,.21);
        for(const y of [.42,1])box(0x9d6332,bx,y,bz,2,.15,.12);
      }
    }
  }
  for(let i=0;i<rows*95;i++){
    const x=(rng()>.5?1:-1)*(roadWidth/2+.48+rng()*(edge-roadWidth/2-.65));
    const z=head+2+rng()*(roadEnd-head-3);
    if(Math.abs(z)<=half+2&&Math.abs((z+half+spacing*2)%spacing-spacing/2)>spacing/2-1.55)continue;
    const h=.2+rng()*.38;
    decor.part('cone',0x4c882d,x,h/2,z,.18,h,.18,rng()-.5);
    if(i%3)decor.part('rock',[0xff8050,0xffec99,0xf682bf,0xe9defc][i%4],x,h,z,.18,.15,.17);
  }
  const laneTrees=[];
  for(const s of [-1,1])for(const z of [half+7,head+2]){
    const x=s*(edge+1.3);
    blocks.push({x,z,w:.72,d:.72});
    decor.part('barrel',0x643b2d,x,2.3,z,.76,4.8,.76);
    if(story)laneTrees.push({x,y:0,z,h:8.8,color:season==='autumn'?0xca6126:0x748f28,fir:false});
    else for(let i=0;i<9;i++){
      const a=i*2.4;
      decor.part('rock',season==='autumn'?0xca6126:0x748f28,x+Math.sin(a)*1.65,4.1+.35*i,z+Math.cos(a)*1.33,
        3.5,3.3,3.7,.1,0,a,.74+.055*i);
    }
  }
  forest(group,laneTrees);
  group.add(decor.finish());
  if(story&&landscape)group.add(verge({seed,edge,head,roadEnd,roadWidth,houses,material,season}));
  // Each resident follows a closed, unobstructed street circuit in world space.
  const names=['Edith','Giles','Nell','Oswin','Agnes','Hugh','Mabel','Wren','Elin','Rowan','Maud','Alden'];
  for(let i=0;i<residents;i++){
    const s=i%2?1:-1,near=half+3+rng()*4,far=head+3+rng()*3;
    const side=1.25+rng()*.93;
    const reverse=i%4===1||i%4===2;
    const end=reverse?near:far,back=reverse?far:near;
    const route=[{x:s*side,z:end},{x:-s*side,z:end},{x:-s*side,z:back},{x:s*side,z:back}];
    const walker=villager({x:s*side,z:near-(near-far)*(i+.5)/residents,yaw:reverse?Math.PI:0,route,
      seed:(seed+101*i)>>>0,trade:trades[i%trades.length],scale:.89+rng()*.18,speed:.85+rng()*.6});
    walker.name=names[i%names.length]+(i>=names.length?' '+(1+Math.floor(i/names.length)):'');
    people.push(walker);group.add(walker.group);
  }
  const land=landscape?countryside({seed,clearing,trees,season,relief,story,material,snowCover:story&&weather==='snow'}):null;
  if(land)group.add(land.group);
  if(story){
    group.userData.storybook=true;
    group.userData.street={seed,rows,half,spacing,edge,roadWidth,head,roadEnd};
  }
  if(!story)group.userData.classicVillage=true;
  const air=story&&land?weatherLayer(group,land,chimneys,seed,weather):null;
  const height=land?.height??(()=>0),radius=land?.radius??clearing;
  const feet=story?contacts(group,people):null;
  const fires=story?hearths(group,houses,seed):null;
  const lamp=new PointLight(story?0xffdbaf:0xffbc70,0,8);
  group.add(lamp);
  const locate=(x,z)=>houses.find(h=>overlaps(h.inside,x,z,0))??null;
  const trunks=land?.trunks??[];
  // Use the same obstacles for player movement and camera retraction.
  // Return fresh boxes so editing a game's copy cannot change v.move().
  function playerOptions(){
    const solids=[...blocks,...trunks].map(b=>({...b,bottom:-1000,top:1000}));
    return {ground:(x,z)=>height(x,z)+.04,solids,worldRadius:radius};
  }
  function blocked(x,z,r=.3){
    point(x,z);range('radius',r,.1,.55);
    return Math.hypot(x,z)>radius-r||blocks.some(b=>overlaps(b,x,z,r))||trunks.some(b=>overlaps(b,x,z,r));
  }
  function move(p,dx,dz,r=.3){
    point(p.x,p.z);point(dx,dz);
    const steps=Math.ceil(range('displacement',Math.hypot(dx,dz),0,64)/.095);
    let {x,z}=p;
    for(let i=0;i<steps;i++){
      if(!blocked(x+dx/steps,z,r))x+=dx/steps;
      if(!blocked(x,z+dz/steps,r))z+=dz/steps;
    }
    return {x,y:height(x,z)+.04,z};
  }
  function step(dt,focus){
    range('dt',dt,0,1/30);point(focus.x,focus.z);
    for(const person of people){
      const s=person.step(dt);
      person.group.visible=Math.hypot(s.x-focus.x,s.z-focus.z)>.66;
    }
    feet?.();
    const house=locate(focus.x,focus.z);
    air?.step(dt,focus,!!house);
    fires?.step(dt,house,focus);
    if(house)lamp.position.set(house.inside.x,2.6,house.inside.z);
    lamp.intensity+=((house?(story?6:18):0)-lamp.intensity)*(1-Math.exp(-dt*10));
    return house;
  }
  return {group,houses,people,playerOptions,move,step,blocked,locate,height,radius,fog:land?.fog,
    start:{x:0,z:half+6,y:.04,yaw:0},
    reset(){fires?.reset();air?.reset();for(const person of people){person.reset();person.group.visible=true;}feet?.();lamp.intensity=0;},
    dispose(){fires?.dispose();lamp.dispose();land?.dispose();release(group);}};
}

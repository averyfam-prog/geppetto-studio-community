import * as T from 'three/webgpu';
import {random} from '../simulation.js';
import {scenery,propKinds} from './scenery.js';
import {environment} from './climate.js';

import {settingsList} from './setting-list.js';
export {settingsList};
export function setting({scene,camera,id='alpine-pass',seed=42,scale=1,tier='standard',weather='clear',...overrides}={}){
 const selected=settingsList.find(p=>p.id===id);
 if(!selected||!['light','standard'].includes(tier)||!['clear','rain','fog'].includes(weather)||
   !Number.isInteger(seed)||!(scale>=.25&&scale<=4))throw Error('Invalid setting');
 const {ground,road,props,landmark,climate,hour=id==='moonlit-forest'?0:12,placement=[],cameraPose=[0,2.1,7]}={...selected,...overrides};
 const rng=random(seed),light=tier==='light',group=new T.Group(),list=[];
 const prior={background:scene.background,fog:scene.fog,climate:scene.userData.climate};
 const env=environment({scene,camera,seed},{preset:climate,hour,light,rain:weather==='rain'?.4:0,fogDistance:weather==='fog'?22:55});
 const c=env.settings;
 scene.background=new T.Color(c.horizon);
 const key=new T.DirectionalLight(c.key,1.1+2*c.sun);key.position.set(7,10,4);
 group.add(key,new T.HemisphereLight(c.fill,ground,1.5));
 group.scale.setScalar(scale);scene.add(group);
 const geo=new T.BoxGeometry(),mats=new Map();
 function box(color,x,y,z,w,h,d,angle=0){
   if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color}));
   const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=angle;group.add(m);
 }
 box(ground,0,-.31,0,80,.5,80);
 box(road,0,-.1,-3,4,.2,24);
 const iron=0x384451,gold=0xf0a13c;
 function prop(kind,x,z,s=1){
   if(propKinds.includes(kind)){
     list.push({kind,x,z,scale:s,...(kind==='cliff'&&id==='desert-canyon'?{color:0xbb5937}:{})});return;
   }
   const part=(col,u,v,w,h,d,r)=>box(col,x+u*s,v*s,z,w*s,h*s,d*s,r);
   if(kind==='house'){
    part(0xc98254,0,1.3,3,2.6,2.8);part(iron,0,.9,.75,1.8,2.85);
    for(const side of [-1,1]){
     part(id==='snowy-village'?0xfafcff:0x883333,side*.83,3,2.16,.24,3.4,-side*.56);
     part(0xffdd88,side*.97,1.34,.52,.7,2.88);
    }
   }else if(kind==='gear'){
    part(iron,0,1,.4,2,.4);
    for(let i=0;i<6;i++)part(gold,0,1.25,.3,2,.18,i*Math.PI/6);
    part(iron,0,1.25,.64,.64,.28);
   }else if(kind==='crane'){
    part(gold,0,2,.34,4,.4);part(gold,.38,4,3.4,.28,.4);part(iron,1.7,3.25,.05,1.5,.06);part(iron,1.7,2.35,.5,.5,.5);
   }else if(kind==='furnace'){
    part(iron,0,1.6,2.5,3.2,2.5);part(0xff5912,0,.95,1.6,1.4,2.56);part(0x763c28,0,4,1,2,1);
   }else if(kind==='barrier'||kind==='workbench'){
    for(const side of [-1,1])part(iron,side*.75,.5,.2,1,.3);
    part(kind==='barrier'?gold:0x975735,0,1,2,.25,kind==='barrier'?.2:1);
   }else throw Error('Unknown prop '+kind);
 }
 // Keep silhouettes beyond the navigable strip, with a distinct skyline for each biome.
 const snowy=id==='alpine-pass'||id==='snowy-village',arid=id==='desert-canyon';
 if(snowy||arid){
   for(let i=-4;i<=4;i++){
     const h=(7+Math.abs(i)*2+rng()*6),x=i*7;
     const stone=arid?0x984b38:0x647186;
     if(arid){box(stone,x,h/2,-34,7,h,8);box(0xd48553,x,h*.65,-34,7.1,.65,8.2);}
     else{
       const mesh=new T.Mesh(new T.ConeGeometry(10,h,7),new T.MeshStandardMaterial({color:stone,flatShading:true}));
       mesh.position.set(x,h/2,-32);group.add(mesh);
       const cap=new T.Mesh(new T.ConeGeometry(3.3,h*.32,7),new T.MeshStandardMaterial({color:0xeffaff,flatShading:true}));
       cap.position.set(x,h*.84,-32);group.add(cap);
     }
   }
 }else if(id==='moonlit-forest'||id==='flooded-wetlands'){
   for(let i=-6;i<=6;i++)prop(i%2?'conifer':'deciduous',i*3,-24-rng()*4,1+rng());
 }else if(id==='medieval-market'||id==='ancient-ruins'){
   for(const x of [-9,-5,5,9])prop(id==='medieval-market'?'house':'ruin',x,-19,1.6);
 }else if(id==='mechanical-workshop'||id==='industrial-foundry'){
   for(let i=-3;i<=3;i++){box(iron,i*4,3.8,-21,.4,7.6,.45);box(iron,i*4,7.5,-21,4.1,.35,.45);}
 }
 if(id==='moonlit-forest'){
   const glow=new T.PointLight(0xffda84,35,9);glow.position.set(0,2.5,-13);group.add(glow);
   for(const side of [-1,1])for(let i=0;i<4;i++)prop('lantern',side*1.9,2-i*4,1);
 }
 const count=light?5:9;
 for(let i=0;i<count;i++)for(const side of [-1,1]){
   const kind=props[(i*2+(side>0?1:0))%props.length];
   prop(kind,side*(4.6+rng()*1.6),5-i*20/count,.75+rng()*.35);
 }
 prop(landmark,0,-15,1.25);
 for(const item of placement)prop(item.kind,item.x,item.z,item.scale);
 const kit=scenery(list,{seed,light});group.add(kit.group);
 function view(pose=cameraPose){camera.position.fromArray(pose).multiplyScalar(scale);camera.lookAt(0,1.15*scale,-10*scale);}
 view();
 return {group,view,ground:()=>0,spawn:{x:0,y:0,z:4*scale},goal:{x:0,y:0,z:-10*scale},
   walkable:(x,z)=>Math.abs(x)<=1.3*scale&&z>=-10*scale&&z<=6*scale,
   step(tick){kit.update(tick);env.step(tick);},
   dispose(){env.dispose();kit.dispose();for(const child of group.children)if(child.geometry&&child.geometry!==geo){child.geometry.dispose();child.material.dispose();}group.removeFromParent();geo.dispose();for(const m of mats.values())m.dispose();
     scene.background=prior.background;scene.fog=prior.fog;scene.userData.climate=prior.climate;}};
}
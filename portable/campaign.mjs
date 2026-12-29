import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {Script} from 'node:vm';
import {createHash,randomUUID} from 'node:crypto';
import {compileJourney} from './journey.mjs';
import {z} from 'zod';

const id=z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const schema=z.object({
  id, start:id, zones:z.array(z.object({id,chapter:id,seed:z.number().int().min(0).max(4294967295)}).strict()).min(1)
}).strict();

export function campaignFiles(folder,journey=false){
  const config=schema.parse(JSON.parse(readFileSync(join(folder,'campaign.json'),'utf8')));
  if(journey){
    const {scripts,runtime}=compileJourney(folder,config);
    const digest=createHash('sha256').update(JSON.stringify(scripts)).digest('hex');
    return {scripts,bootstrap:'\n// Zone digest '+digest+'\n'+runtime+';('+launch.toString()+')('+JSON.stringify(config)+');'};
  }
  const ids=new Set(config.zones.map(zone=>zone.id));
  if(ids.size!==config.zones.length||!ids.has(config.start))throw Error('Use unique zone IDs and a valid start zone');
  const scripts={};
  const hash=createHash('sha256');
  for(const zone of config.zones){
    const name='zone-'+zone.id+'.js';
    const path=join(folder,name);
    if(!lstatSync(path).isFile())throw Error('Expected a regular file '+name);
    const source=readFileSync(path,'utf8');
    new Script(source,{filename:name});
    if(/\bStudio\.(travel|checkpoint|restart)\s*\(/.test(source.replace(/\/\/[^\n]*/g,'')))
      throw Error(name+' uses a campaign operation on Studio. Call campaign.travel, checkpoint or restart on the builder context.');
    scripts[name]=source;
    hash.update(JSON.stringify([name,source]));
  }
  return {scripts,bootstrap:'\n// Zone digest '+hash.digest('hex')+'\n;('+launch.toString()+')('+JSON.stringify(config)+');'};
}

// Included in scene.js. Each navigation replaces the document and its WebGPU context.
export async function launch(config){
  const query=new URLSearchParams(location.search);
  const preview=query.get('zone');
  const key='studio.campaign.1.'+config.id+(preview!==null?'.preview.'+preview:'');
  const pending=key+'.travel';
  const find=id=>config.zones.find(z=>z.id===id);
  const fresh=()=>({version:1,zone:preview??config.start,entrance:'start',player:{},story:{},zones:{}});
  const read=raw=>{
    const value=JSON.parse(raw);
    if(value?.version!==1||!find(value.zone)||typeof value.entrance!=='string'||
      ![value.player,value.story,value.zones,...Object.values(value.zones??{})].every(
        v=>v&&typeof v==='object'&&!Array.isArray(v)))throw Error('Invalid campaign save');
    return value;
  };
  const staged=sessionStorage.getItem(pending);
  sessionStorage.removeItem(pending);
  const saved=preview===null?localStorage.getItem(key):null;
  const state=staged!==null?read(staged):saved!==null?read(saved):fresh();
  const zone=find(state.zone);
  if(!zone)throw Error('Unknown zone '+state.zone);
  if(!Object.hasOwn(state.zones,zone.id))state.zones[zone.id]={};
  let moving=false,ready=false;
  function save(){
    if(preview===null)localStorage.setItem(key,JSON.stringify(state));
  }
  function navigate(next){
    if(!ready||moving)return false;
    const data=JSON.stringify(next);
    read(data);
    save();
    sessionStorage.setItem(pending,data);
    moving=true;
    document.body.textContent='Loading '+next.zone+'...';
    location.reload();
    return true;
  }
  const campaign=Studio.campaign={
    ...zone,entrance:state.entrance,player:state.player,story:state.story,local:state.zones[zone.id],
    checkpoint(){if(ready&&!moving)save();},
    travel(zone,entrance='start'){return navigate({...state,zone,entrance});},
    restart(){return navigate(fresh());}
  };
  let registration;
  Studio.zone=(build,options={})=>{
    if(registration||typeof build!=='function')throw Error('Register one zone builder');
    registration={build,options};
  };
  await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='zone-'+zone.id+'.js';
    script.onload=resolve;
    script.onerror=()=>reject(Error('Cannot load '+zone.id+'. Reload to return to the checkpoint.'));
    document.body.append(script);
  });
  if(!registration)throw Error('Missing Studio.zone in '+zone.id);
  await Studio.start(ctx=>registration.build({...ctx,campaign}),{...registration.options,seed:zone.seed});
  if(!window.report.errors.length){
    save();
    ready=true;
  }
}

// Shared geometry for the loading study, copied into the editable project.
function landscape(scene,random,kind){
  const T=Studio.THREE;
  const sky={forest:0xf6c996,flight:0x9fd8ed,river:0xf79979}[kind];
  scene.background=new T.Color(sky);
  scene.fog=new T.Fog(sky,9,42);
  function shape(geometry,color,x,y,z){
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({color}));
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  scene.add(new T.HemisphereLight(0xfff9ea,0x9696c0,1.6));
  const light=new T.DirectionalLight(0xffe2ad,2.2);
  light.position.set(-8,6,3);
  scene.add(light);
  const sun=new T.Mesh(new T.CircleGeometry(2.6,48),new T.MeshBasicMaterial({color:0xfff3bc}));
  sun.position.set(-7,3,-16);
  scene.add(sun);
  for(let i=0;i<35;i++){
    const x=(random()-.5)*65;
    shape(new T.ConeGeometry(5+random()*4,7+random()*14,5),0x535881,x,-6,-15-random()*15);
  }
  if(kind!=='flight'){
    shape(new T.BoxGeometry(70,1,65),kind==='forest'?0x668854:0x227e94,0,-2.3,-14);
  }
  for(let i=0;i<90;i++){
    const z=4-random()*26;
    const side=random()>.5?1:-1;
    const x=side*(2+random()*14);
    if(kind==='forest'){
      const h=3+random()*7;
      shape(new T.ConeGeometry(h*.22,h,7),i%2?0x144b47:0x246757,x,h/2-2,z);
    }else if(kind==='flight'){
      shape(new T.IcosahedronGeometry(1+random(),1),0xffffff,x,random()*6-5,z).scale.set(1.6,.38,.8);
    }else{
      shape(new T.IcosahedronGeometry(1+random()*2,0),0x36405a,x+side*2,-1.9,z);
      shape(new T.BoxGeometry(random()*1.2,.02,.06),0xffdaaa,x*.3,-1.78,z);
    }
  }
  const marker=shape(new T.OctahedronGeometry(.64),0xffb941,0,0,1);
  marker.scale.y=1.45;
  return marker;
}

export function initCampaign(folder){
  const ids=['forest','flight','river'];
  const zones=ids.map((id,i)=>({id,chapter:id,seed:42+i}));
  const config={id:'game-'+randomUUID(),start:ids[0],zones};
  writeFileSync(join(folder,'campaign.json'),JSON.stringify(config,null,2)+'\n');
  writeFileSync(join(folder,'entry.js'),landscape.toString()+'\n');
  for(const [i,id] of ids.entries()){
    const next=ids[(i+1)%ids.length];
    writeFileSync(join(folder,'zone-'+id+'.js'),`Studio.zone(({scene,random,campaign:c})=>{
  const marker=landscape(scene,random,'${id}');
  c.local.visits=(c.local.visits||0)+1;
  const hud=document.createElement('button');
  hud.style.cssText='position:fixed;top:8%;padding:1em 1.6em;font:600 16px system-ui;background:#132536;color:white;border:1px solid #ffffff66;border-radius:24px;cursor:pointer';
  hud.textContent=c.chapter+' / visit '+c.local.visits+' / '+(c.player.compass?'compass':'no compass')+' / Enter or tap for ${next}';
  document.body.append(hud);
  function advance(){
    ${i===0?'c.player.compass=true;c.local.solved=true;':''}
    c.travel('${next}',c.id);
  }
  hud.onclick=advance;
  return (dt,keys)=>{
    marker.rotation.y+=dt;
    if(keys.has('Enter'))advance();
  };
});
`);
  }
}

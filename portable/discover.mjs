import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {root} from './config.mjs';
import {settingsList} from '../assets/setting-list.js';
import {catalog,search,card} from '../assets/library.js';
import {templates} from './project.mjs';
import {specialists} from './specialists.mjs';
import {capabilities} from './capabilities.mjs';
const read=p=>readFileSync(join(root,p),'utf8');
const json=p=>JSON.parse(read('assets/'+p+'.json'));
const words=s=>s.toLowerCase().match(/[a-z0-9]+/g)??[];
const aliases={icy:'glacial-lake',cottage:'chalet',cabins:'chalet',cabin:'chalet',bells:'harbor-bell',buildings:'chalet',evergreens:'spruce-grove',surf:'boat-wake'};
const gaps=[
  [/\b(stag|wolf|deer|canine)\b/i,'species-specific rig','Studio.creature'],
  [/\b(gears?|observatory|machinery|winch|towing|tow truck|vehicle recovery|pulley|crane)\b/i,'custom mechanism','Studio.physics'],
  [/\b(dragon|octopus|turbine)\b/i,'custom model',null]
];
const books='VILLAGE ENVIRONMENT WORLDS WATER DRIVE AUDIO CONTROLS CHARACTERS DESIGN JOURNEY TESTING CAMPAIGNS'.split(' ');
let index;
function buildIndex(){
  const rows=[];
  const add=(kind,id,title,action,tags='',extra={})=>rows.push({kind,id,title,action,tags,...extra});
  for(const [id,path] of Object.entries(templates))add('template',id,path,'init DIR '+id,'starter template '+path,{template:id});
  for(const r of json('recipes'))add('recipe',r.id,r.title,'recipe '+r.id,r.tags,{requires:r.requires});
  for(const r of specialists())add('specialist',r.id,r.name,'specialist '+r.id,r.summary);
  for(const {id,props,landmark} of settingsList)add('setting',id,id.replaceAll('-',' ')+' with '+landmark+' and '+props.join(', '),'contract Studio.setting',id,{template:'world',requires:'world'});
  const {surface}=json('contracts');
  const api=json('api');
  for(const [id,info] of Object.entries(surface)){
    const a=api.find(i=>'Studio.'+i.id===id);
    add('contract',id,a?.use??info.type,'contract '+id,id.replace(/([a-z])([A-Z])/g,'$1 $2')+' '+(a?.returns??''),{requires:info.layer});
  }
  for(const book of books){
    const path=(book==='CAMPAIGNS'?'portable/':'assets/')+book+'.md';
    const text=read(path);
    text.split(/(?=^#{1,4} )/m).forEach((part,i)=>{
      if(!part.trim())return;
      // Python re.split includes the empty segment at position zero.
      const id=book.toLowerCase()+'-'+(i+Number(/^#{1,4} /.test(text)));
      add('guide',id,part.trim().split('\n')[0].slice(0,110),'brain read '+id,book);
    });
  }
  return {items:catalog(),rows};
}
export function discover(query,{example=false}={}){
  if(typeof query!=='string'||!query.trim()||query.length>300)throw Error('Supply 1 to 300 characters');
  const {items,rows}=index??=buildIndex();
  const needs=query.trim().split(/\s+(?:and|with|plus)\s+|[,;+]/i).map(s=>s.trim()).filter(Boolean).slice(0,8);
  const matches=[],missing=[];
  for(const need of needs){
    if(/\b(custom|hand-built|my own|keep my)\b/i.test(need)){missing.push({need,reason:'preserve project geometry'});continue;}
    const gap=gaps.find(([pattern])=>pattern.test(need));
    if(gap)missing.push({need,reason:gap[1]});
    const terms=words(need),key=need.toLowerCase(),found=[];
    const rank=(row,score,why)=>{if(score>0)found.push({...row,score,why});};
    if(!gap){
      const hint=terms.map(t=>Object.hasOwn(aliases,t)?aliases[t]:null).find(Boolean);
      for(const [i,item] of search(items,need+(hint?' '+hint:''),5).entries()){
        rank({kind:'asset',id:item.id,title:item.description,template:'world',requires:'studio.json assets',action:'assets card '+item.id},
          key===item.id?200:hint===item.id?95:65-i,'catalog '+item.category);
      }
    }
    for(const row of rows){
      const exact=key===row.id.toLowerCase();
      const fields=new Set(words([row.id,row.title,row.tags].join(' ')));
      const hit=terms.filter(t=>t.length>2&&fields.has(t));
      if(gap&&row.id!==gap[2]&&!exact)continue;
      const marine=/\b(marine|boat|ship|sailing)\b/i.test(need)&&/\b(movement|steering|motion)\b/i.test(need);
      if(row.kind==='setting'&&!exact&&key!==row.id.replaceAll('-',' '))continue;
      const score=exact||row.kind==='setting'?190:marine&&row.id==='Studio.sail'?100:gap?90:hit.length?Math.min(85,60*hit.length/terms.length+(row.kind==='recipe'?15:0)):0;
      rank(row,score,exact?'exact ID':gap?'building block only':hit.join(', '));
    }
    if(!gap)for(const m of capabilities(need).matches){
      const id='Studio.'+m.name;
      const row=rows.find(r=>r.kind==='contract'&&r.id===id);
      if(row)rank({...row,template:m.template,requires:m.assets.join(', ')||row.requires,title:m.limits},70,m.status+' capability');
    }
    found.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    if(!found.length&&!gap)missing.push({need,reason:'no indexed match'});
    matches.push(found);
  }
  const results=[];
  for(let i=0;results.length<5&&matches.some(list=>list[i]);i++)for(const list of matches){
    const row=list[i];
    if(!row||results.length===5||results.some(r=>r.kind===row.kind&&r.id===row.id))continue;
    const {kind,id,title,template,requires,action,why}=row;
    results.push({kind,id,description:title.slice(0,130),compatibility:template??'check project',requires:requires?.slice(0,90),why:why.slice(0,90),action});
  }
  const result={needs,missing,results};
  while(Buffer.byteLength(JSON.stringify(result))>6144&&results.length)results.pop();
  if(example&&results[0]?.kind==='setting')result.example=exampleFor(results[0].id);
  if(example&&results[0]?.kind==='asset'){
    const id=results[0].id;
    result.example={...exampleFor(id),card:card(items.find(i=>i.id===id))};
  }
  return result;
}

function exampleFor(id){
  if(settingsList.some(s=>s.id===id))return {assets:[],entry:"Studio.start(({scene,camera,seed})=>{const s=Studio.setting({scene,camera,seed,id:'"+id+"'});let z=s.spawn.z,t=0;return (_,k)=>{if(k.has('KeyW')&&s.walkable(0,z-.1))z-=.1;s.step(++t);s.view([0,2,z+3]);};},{style:'classic'});"};
  return {assets:[id],entry:'Studio.start(({scene,camera,seed})=>{\n'+
    '  const T=Studio.THREE, group=Assets.make('+JSON.stringify(id)+',seed);\n'+
    '  scene.add(group,new T.HemisphereLight(0xffffff,0xb0bbc8,2));\n'+
    '  let r=1; group.updateMatrixWorld(true);\n'+
    '  group.traverse(o=>{if(o.geometry){o.geometry.computeBoundingSphere();\n'+
    '    const b=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);\n'+
    '    r=Math.max(r,b.center.length()+b.radius);}});\n'+
    '  camera.far=Math.max(camera.far,6*r); camera.updateProjectionMatrix();\n'+
    '  camera.position.set(r,r,2.5*r); camera.lookAt(0,0,0);\n'+
    '  return ()=>{};\n},{style:"classic"});'};
}

// Render only a bundled catalog object in an isolated disposable starter.
export async function previewAsset(id){
  if(!catalog().some(i=>i.id===id)&&!settingsList.some(s=>s.id===id))throw Error('Choose a catalog asset ID');
  const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {pathToFileURL}=await import('node:url');
  const {chromium}=await import('playwright-core');
  const {browser}=await import('./config.mjs');
  const {init,build}=await import('./project.mjs');
  const temp=mkdtempSync(join(tmpdir(),'studio-card-'));
  let app;
  try{
    const dir=join(temp,'sample'),cfg=join(dir,'studio.json');
    init(dir,'world');
    const {assets,entry}=exampleFor(id);
    writeFileSync(cfg,JSON.stringify({...JSON.parse(readFileSync(cfg,'utf8')),assets}));
    writeFileSync(join(dir,'entry.js'),entry);
    const {directory}=build(dir);
    app=await chromium.launch({executablePath:browser()});
    const page=await app.newPage({offline:true,viewport:{width:384,height:256}});
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const status=await page.evaluate(()=>({ready:report.ready,errors:report.errors}));
    if(!status.ready||status.errors.length)throw Error('Asset preview unavailable: '+JSON.stringify(status.errors));
    return (await page.screenshot()).toString('base64');
  }finally{
    try{await app?.close();}finally{rmSync(temp,{recursive:true,force:true});}
  }
}
export async function lookupDiscovery(query,options={}){
  const result=discover(query,options);
  if(options.thumbnail){
    const first=result.results[0];
    if(['asset','setting'].includes(first?.kind))result.png=await previewAsset(first.id);
    else result.preview='Select a catalog asset by exact ID';
  }
  return result;
}

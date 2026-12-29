import {randomBytes} from 'node:crypto';
import {readFileSync,statSync,copyFileSync,existsSync,mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {basename,resolve,join} from 'node:path';
import {zipSync} from 'fflate';
import {listen,readGame,zoneFiles} from './server.mjs';
import {build} from './project.mjs';
import {root} from './config.mjs';

export function previewArgs(args){
  const folders=[];
  let port=8787;
  for(let i=0;i<args.length;i++){
    if(args[i]==='--port'){
      if(!/^\d+$/.test(args[++i])||+args[i]<1||+args[i]>65535)throw Error('Choose a port 1-65535');
      port=Number(args[i]);
    }else if(args[i].startsWith('-'))throw Error('Unknown preview option');
    else folders.push(resolve(args[i]));
  }
  if(!folders.length||folders.length>8)throw Error('Use preview DIR [DIR ...] [--port 8787] for 1-8 trusted projects');
  return {folders:[...new Set(folders)],port};
}

// Only served inside the preview. The ZIP contains the original player bytes.
const replayHook=`
;(()=>{
  if(parent===window||!new URLSearchParams(location.search).has('playback'))return;
  const trace=parent.previewTrace;
  const start=Studio.start;
  Studio.start=(build,options)=>start(build,{...options,replay:trace.inputs,seed:trace.seed});
})();`;

export async function preview({folders,port=0,watch=true}){
  const prefix='/'+randomBytes(20).toString('hex')+'/';
  const routes=new Map();
  for(const file of ['remote.html','remote.js']){
    routes.set(prefix+(file==='remote.html'?'':file),{
      type:file.split('.').pop(),data:readFileSync(join(root,'portable/ui',file))});
  }
  const projects=folders.map(folder=>({name:basename(folder),history:[],error:''}));
  const stamps=[],pending=[];
  let serial=0;
  function publish(){
    routes.set(prefix+'state.txt',{type:'txt',data:JSON.stringify(projects)});
  }
  function refresh(index){
    const project=projects[index], folder=folders[index];
    try{
      const result=build(folder);
      const files=readGame(result.directory);
      const id=String(++serial);
      const base=prefix+id+'/';
      for(const [name,data] of Object.entries(playerFiles(files))){
        routes.set(base+name,{type:name.split('.').pop(),data});
      }
      project.history.unshift({id,at:Date.now(),hash:result.entrySHA256.slice(0,8),warnings:result.warnings??[]});
      if(project.history.length>6){
        const old=project.history.pop();
        for(const route of routes.keys())if(route.startsWith(prefix+old.id+'/'))routes.delete(route);
      }
      project.error='';
    }catch(error){
      project.error=error.message;
      console.error(project.name+': '+error.message);
    }
    publish();
  }
  function stamp(folder){
    let zones;
    try{zones=zoneFiles(folder);}catch{return 'missing';}
    return ['entry.js','studio.json','campaign.json','journey.json','brief.json',...zones].map(name=>{
      try{const s=statSync(join(folder,name));return name+':'+s.mtimeMs+':'+s.size;}
      catch{return 'missing';}
    }).join('/');
  }
  const {server,url}=await listen(routes,port);
  folders.forEach((folder,i)=>{stamps[i]=stamp(folder);refresh(i);});
  let last=Date.now();
  server.on('request',req=>{
    if(req.url===prefix+'state.txt'&&req.headers.host===new URL(url).host)last=Date.now();
  });
  const timer=watch&&setInterval(()=>{
    if(Date.now()-last>180000){server.close();return;}
    folders.forEach((folder,i)=>{
      const next=stamp(folder);
      if(next===stamps[i]){pending[i]=null;return;}
      if(pending[i]!==next){pending[i]=next;return;}
      stamps[i]=next;
      pending[i]=null;
      refresh(i);
    });
  },600);
  server.once('close',()=>clearInterval(timer));
  return {server,url:url+prefix.slice(1),refresh};
}

// Publish only a built player and the dashboard. The installed LAN library
// reads state.txt last so an incomplete build never replaces the last preview.
export function publishLan(folder,library){
  const base=join(library,'preview');
  const catalog=JSON.parse(readFileSync(join(library,'catalog.json'),'utf8'));
  if(!Array.isArray(catalog.games)||!catalog.ip)throw Error('Expected installed LAN library');
  const result=build(folder);
  const files=readGame(result.directory);
  const id=randomBytes(8).toString('hex');
  const dir=join(base,id);
  mkdirSync(base,{recursive:true});
  mkdirSync(dir);
  const state=join(base,'state.txt');
  const old=existsSync(state)?JSON.parse(readFileSync(state,'utf8'))[0]:null;
  const name=basename(resolve(folder));
  const history=old?.name===name?old.history.slice(0,5):[];
  history.unshift({id,at:Date.now(),hash:result.entrySHA256.slice(0,8),warnings:[]});
  for(const [file,data] of Object.entries(playerFiles(files))){
    writeFileSync(join(dir,file),data,{flag:'wx'});
  }
  for(const file of ['remote.js','remote.html']){
    copyFileSync(join(root,'portable/ui',file),join(base,file));
  }
  const tmp=join(base,id+'.tmp');
  writeFileSync(tmp,JSON.stringify([{name,history,error:''}]),{flag:'wx'});
  renameSync(tmp,state);
  return {url:'https://'+catalog.ip+':8443/preview/',id};
}
function playerFiles(files){
  return {...files,'engine.js':Buffer.concat([files['engine.js'],Buffer.from(replayHook)]),
    'offline.zip':zipSync(files,{level:1})};
}

import {methodPositions} from './method-positions.mjs';
import {runtimeAdvice} from './runtime-advice.mjs';
import {sourceReport,summarize} from './source-report.mjs';
import {moduleNames} from './local-js.mjs';
import {createHash,randomBytes} from 'node:crypto';
import {readdirSync,readFileSync,statSync,copyFileSync,existsSync,mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {basename,resolve,join} from 'node:path';
import {listen,readGame,zoneFiles} from './server.mjs';
import {build,playerZip} from './project.mjs';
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
      const before=stamp(folder);
      const result=build(folder);
      const diagnostics=sourceReport(folder);
      if(stamp(folder)!==before){project.error='Source changed. Waiting for the next revision.';publish();return}
      const files=readGame(result.directory);
      const id=String(++serial);
      const base=prefix+id+'/';
      const moduleConfig=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
      const first=files['scene.js'].toString().split('\n').findIndex(s=>s.startsWith('// Studio entry SHA256 '))+1+(moduleConfig.extensions?.length?1:0);
      const positions=methodPositions(folder,moduleConfig,files['scene.js'].toString(),first);
      const advice=';('+runtimeAdvice.toString()+')('+first+','+JSON.stringify(diagnostics.revision)+','+Boolean(moduleConfig.modules||moduleConfig.source)+','+JSON.stringify(positions)+');';
      for(const [name,data] of Object.entries(playerFiles(files,result.metadata,advice))){
        routes.set(base+name,{type:name.split('.').pop(),data});
      }
      project.history.unshift({id,at:Date.now(),hash:result.entrySHA256.slice(0,8),warnings:diagnostics.findings.length?summarize(diagnostics.findings):result.warnings??[],revision:diagnostics.revision});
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
    try{zones=[...moduleNames(JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'))),...zoneFiles(folder),...readdirSync(folder).filter(n=>/^module-[a-z0-9-]+\.json$/.test(n)).sort()];}catch{return 'missing';}
    return ['entry.js','game.json','studio.json','campaign.json','journey.json','brief.json',...zones].map(name=>{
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
  const port=catalog.httpsPort??8443;
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid HTTPS port');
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
  const snapshot=playerFiles(files,result.metadata);
  const manifest=Object.fromEntries(Object.keys(snapshot).sort().map(file=>
    [file,createHash('sha256').update(snapshot[file]).digest('hex')]));
  const hash=createHash('sha256').update(JSON.stringify(manifest)).digest('hex').slice(0,12);
  history.unshift({id,at:Date.now(),hash,manifest,warnings:result.warnings??[]});
  for(const [file,data] of Object.entries(snapshot)){
    writeFileSync(join(dir,file),data,{flag:'wx'});
  }
  for(const file of ['remote.js','remote.html']){
    copyFileSync(join(root,'portable/ui',file),join(base,file));
  }
  const tmp=join(base,id+'.tmp');
  writeFileSync(tmp,JSON.stringify([{name,history,error:''}]),{flag:'wx'});
  renameSync(tmp,state);
  const url='https://'+catalog.ip+':'+port+'/preview/';
  return {url,id,hash,play:url+id+'/index.html',status:'published locally, verify-lan before sharing'};
}
function playerFiles(files,metadata,advice=''){
  return {...files,'engine.js':Buffer.concat([files['engine.js'],Buffer.from(replayHook+advice)]),
    'offline.zip':playerZip(files,metadata,{level:1})};
}

// Read the intended snapshot from disk and check every served byte over TLS.
export async function verifyLan(library,id){
  const {get}=await import('node:https');
  const {isIPv4}=await import('node:net');
  const read=file=>readFileSync(join(library,file));
  const {ip,httpsPort=8443}=JSON.parse(read('catalog.json'));
  if(!isIPv4(ip)||!Number.isInteger(httpsPort)||httpsPort<1||httpsPort>65535)throw Error('Invalid shelf address');
  const {history}=JSON.parse(read('preview/state.txt'))[0];
  const build=id?history.find(item=>item.id===id):history[0];
  if(!build?.manifest||!/^[a-f0-9]{16}$/.test(build.id))throw Error('Publish a new snapshot with a file manifest');
  const ca=read(existsSync(join(library,'private/ca.pem'))?'private/ca.pem':'private/cert.pem');
  const base='https://'+ip+':'+httpsPort+'/preview/'+build.id+'/';
  const mismatches=[];
  for(const [name,expected] of Object.entries(build.manifest)){
    if(!/^[\w-]+\.(js|html|txt|zip)$/.test(name))throw Error('Invalid file name');
    const ok=await new Promise((resolve,reject)=>{
      const request=get(base+name,{ca},response=>{
        const digest=createHash('sha256');
        response.on('data',chunk=>digest.update(chunk));
        response.on('error',reject);
        response.on('end',()=>resolve(response.statusCode===200&&digest.digest('hex')===expected));
      });
      request.setTimeout(10000,()=>request.destroy(Error('Timeout reading '+name)));
      request.on('error',reject);
    });
    if(!ok)mismatches.push(name);
  }
  if(mismatches.length)throw Error('LAN snapshot mismatch: '+mismatches.join(', '));
  return {status:'verified',url:base+'index.html',hash:build.hash,files:Object.keys(build.manifest).length};
}

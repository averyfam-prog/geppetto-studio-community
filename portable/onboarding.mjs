import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {gameTemplates} from './description.mjs';
import {version} from './config.mjs';

export function compatibility(live,choices){
  const expected=[...gameTemplates].sort().join(',');
  const stale=live!==version||typeof choices!=='string'||choices.split(',').sort().join(',')!==expected;
  return {stale,version,templates:gameTemplates,...(stale?{
    recovery:'Reconnect Studio and refresh tool definitions. Meanwhile use the installed launcher with schema voyage or brief voyage.'
  }:{})};
}

export function welcomeResult(base,agent,status,{live,choices,replay=false,skip=false}={}){
  if(!/^[a-z0-9_-]{1,40}$/.test(agent))throw Error('Choose a short lowercase agent ID');
  if(!status.report.ready||!status.report.browser||status.report.localEmbeddings===false||
    status.version!==version||status.report.version!==version||!status.count)
    return {ready:false,why:'Check doctor, browser, sample library and launcher version.',problems:status.report.problems};
  if(live!==undefined||choices!==undefined){
    const check=compatibility(live,choices);
    if(check.stale)return {ready:false,...check};
  }
  const path=join(base,'.studio-welcome-'+agent+'.json');
  const previous=existsSync(path)?JSON.parse(readFileSync(path,'utf8')).version:null;
  const kind=skip?'skip':replay?'replay':!previous?'first':previous===version?'quiet':'upgrade';
  if(!previous){
    try{writeFileSync(path,JSON.stringify({version}),{flag:'wx'});}
    catch(e){if(e.code==='EEXIST')return {ready:true,kind:'quiet'};throw e;}
  }else if(previous!==version){
    const temp=path+'.'+randomUUID();
    writeFileSync(temp,JSON.stringify({version}),{flag:'wx'});
    renameSync(temp,path);
  }
  const message=kind==='first'||kind==='replay'?
    'Welcome to Geppetto Studio! Play a sample, build from an idea or reference image, explore home sharing, or skip.' :
    kind==='upgrade'?'Studio upgraded from '+previous+' to '+version+'. Try a game.json description.':'';
  return {ready:true,kind,version,message};
}

// Query only the launcher started in this process. Never accept a user URL.
export async function agentStart(agent,options){
  const {start}=await import('./desktop.mjs');
  const {root}=await import('./config.mjs');
  const server=await start({open:options.open});
  try{
    const endpoint=new URL(server.url);
    const response=await fetch(endpoint.origin+'/api',{method:'POST',redirect:'error',
      headers:{origin:endpoint.origin,'content-type':'application/json','x-studio-key':endpoint.hash.slice(1)},
      body:JSON.stringify({action:'state'}),signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error('Launcher check failed');
    const result=welcomeResult(root,agent,await response.json(),options);
    console.log(JSON.stringify(result));
    if(!result.ready){server.close();process.exitCode=1;}
  }catch(e){server.close();throw e;}
}

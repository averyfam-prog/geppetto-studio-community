import {readFileSync,realpathSync,statSync} from 'node:fs';
import {join,relative,isAbsolute,sep} from 'node:path';
import {root} from './config.mjs';

function release(tag){
  if(!/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag))throw Error('Expected a stable Studio version');
  return tag.slice(1).split('.').map(BigInt);
}

export function compareVersions(a,b){
  const left=release(a),right=release(b);
  const i=left.findIndex((n,i)=>n!==right[i]);
  return i<0?0:left[i]<right[i]?-1:1;
}

export function kit(folder){
  const path=realpathSync(folder);
  function file(...parts){
    const name=join(path,...parts);
    if(realpathSync(name)!==name||!statSync(name).isFile())throw Error('Expected a regular kit file: '+name);
    return name;
  }
  const version=readFileSync(file('STUDIO_VERSION'),'utf8').trim();
  const {target}=JSON.parse(readFileSync(file('runtime','target.json'),'utf8'));
  if(target!==process.platform+'-'+process.arch)throw Error('Expected a desktop kit for this platform');
  const command=file('runtime',process.platform==='win32'?'node.exe':'node');
  const args=[file('portable','studio.mjs'),'mcp'];
  return {path,version,server:{command,args}};
}

// Only inspect the previous kit. Never start its executable or read a client profile.
export function upgradePlan(from,to=root){
  const previous=kit(from),candidate=kit(to);
  const order=compareVersions(previous.version,candidate.version);
  if(order===0)return {action:'reuse',version:previous.version,path:previous.path};
  if(order>0)throw Error('Refusing a downgrade. Keep the current kit.');
  for(const [parent,child] of [[previous,candidate],[candidate,previous]]){
    const part=relative(parent.path,child.path);
    if(!isAbsolute(part)&&part.split(sep)[0]!=='..')throw Error('Use separate, non-nested kit folders');
  }
  return {action:'switch',previous,version:candidate.version,
    instruction:'Back up the entry. Only replace matching read-only command and args. Preserve all other settings. Restore the backup if live checks fail.'};
}

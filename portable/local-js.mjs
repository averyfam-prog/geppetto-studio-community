import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// An explicit file list keeps validation, preview and connected reads in agreement.
export function moduleNames(config){
  if(config.modules===undefined)return [];
  const list=config.modules;
  if(config.source!==undefined||config.mode!=='world'||['campaign','journey'].includes(config.template)||
     !Array.isArray(list)||!list.length||list.length>64||
     new Set(list).size!==list.length||list.some(x=>typeof x!=='string'||x==='entry.js'||
       !/^[a-z][a-z0-9_-]{0,62}\.js$/.test(x)||/^(con|prn|aux|nul|com\d|lpt\d)\./.test(x)))
    throw Error('modules requires 1-64 distinct lowercase sibling .js files in a JavaScript world');
  return list;
}

export function projectSources(folder,config){
  const files={};
  let bytes=0;
  for(const name of ['entry.js',...moduleNames(config)]){
    const path=join(folder,name),stat=lstatSync(path);
    if(!stat.isFile()||stat.nlink!==1||(bytes+=stat.size)>2*1024*1024)
      throw Error('Expected regular unlinked project sources up to 2 MiB total: '+name);
    files[name]=readFileSync(path,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  }
  return files;
}

export function bundleLocal(folder,config,positions=false){
  const input=JSON.stringify(projectSources(folder,config));
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./local-bundle.mjs',import.meta.url)),...(positions?['--positions']:[])],
    {input,encoding:'utf8',maxBuffer:8*1024*1024,timeout:20000,windowsHide:true});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(result.stderr.trim()||'Unable to bundle local sources');
  return positions?JSON.parse(result.stdout):result.stdout;
}

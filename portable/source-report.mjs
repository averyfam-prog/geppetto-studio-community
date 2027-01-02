import {catalog} from '../assets/library.js';
import {analyze} from '../assets/diagnostics.js';
import {extensionCatalog} from '../assets/extensions.js';
import {projectSources} from './local-js.mjs';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function sourceReport(folder,config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8')),fallback=''){
  const extensions=extensionCatalog(config.extensions);
  const files=config.source==='game.json'?{'generated.js':fallback}:projectSources(folder,config);
  const registration=config.source?undefined:{
    assets:['alpine-lake','forest-pond','mountain-stream',...(config.assets??[])],
    modules:config.modules??[],items:catalog().map(({id,params})=>({id,params}))
  };
  const result=analyze(files,{extensions,registration});
  return {...result,extensions};
}

export function summarize(findings,limit=4){
  const groups=new Map();
  for(const f of findings){
    const id=[f.file,f.id,f.reason,f.repair].join('/');
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(f);
  }
  return [...groups.values()].slice(0,limit).map(([f,...rest])=>
    f.file+' Line '+f.line+':'+f.column+' '+f.id+' '+f.reason+' '+f.repair+
    (rest.length?' (+'+rest.length+' similar)':''));
}

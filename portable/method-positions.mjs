import {SourceMap} from 'node:module';
import {bundleLocal} from './local-js.mjs';

// Generate a second, private map only while previewing a modular project.
// Keep only positions adjacent to instrumented factory calls. Never serve sources.
export function methodPositions(folder,config,scene,first){
  if(!config.modules)return {};
  const {text,map}=bundleLocal(folder,config,true);
  const entry=scene.split('\n').slice(first).join('\n');
  if(!entry.startsWith(text.trimEnd()))return {};
  const sm=new SourceMap(map),positions={};
  text.split('\n').forEach((line,i)=>{
    if(!line.includes('('))return;
    const locations=[];
    for(const m of line.matchAll(/\b[\w$]+\s*\(/g)){
      const r=sm.findEntry(i,m.index);
      if(!r?.originalSource||r.generatedLine!==i)continue;
      const file=r.originalSource.replace(/^project:/,'');
      if(!['entry.js',...config.modules].includes(file))continue;
      locations.push([m.index+1,file,r.originalLine+1,r.originalColumn+1]);
    }
    if(locations.length)positions[i+1+first]=locations;
  });
  return positions;
}

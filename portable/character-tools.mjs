import {samplePose,applyPose} from '../assets/pose.js';
import {characterFile} from '../assets/character-file.js';
import {creature,creaturePlans} from '../assets/creature.js';
import {character} from '../assets/character.js';
import {createHash} from 'node:crypto';
import {version} from './config.mjs';

export const operations=['create','describe','edit','pose','animate','validate','export','library','test'];
const digest=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0,16);
const wrap=fn=>{try{return fn()}catch(e){return {valid:false,reason:e.message,repair:'Check the named field and use contract Studio.character or creature presets. Preserve unfamiliar project species.'}}};
export function characterTool(operation,input={}){
  if(!operations.includes(operation))throw Error('Unknown character operation');
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected a JSON object');
  if(operation==='library'){
    const items=(input.items??[]).map(characterFile);
    return {version,plans:creaturePlans,items:items.map(x=>({name:x.name,kind:x.kind,revision:digest(x)}))};
  }
  return wrap(()=>{
    let file=characterFile(operation==='create'?{
      format:'studio-character',version:1,kind:input.kind??'creature',name:input.name??'New character',
      definition:input.definition??{},gear:input.gear??[],behavior:input.behavior??{},clips:input.clips??[],extension:input.extension,projectData:input.projectData
    }:input.file);
    if(input.revision&&digest(file)!==input.revision)throw Error('Revision changed. Read the current file before editing.');
    if(operation==='edit'){
      const patch=input.patch;
      if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('Expected patch object');
      file=characterFile({...file,...patch,format:file.format,kind:file.kind,version:file.version,
        definition:{...file.definition,...patch.definition}});
    }
    if(operation==='animate'||operation==='pose'){
      const name=input.clip??'motion';
      const prior=file.clips.find(c=>c.name===name);
      const frames=operation==='animate'?input.frames:[...(prior?.frames??[]).filter(f=>f.tick!==input.tick),
        {tick:input.tick,pose:input.pose}].sort((a,b)=>a.tick-b.tick);
      file=characterFile({...file,clips:[...file.clips.filter(c=>c.name!==name),{name,frames}]});
    }
    const rig=file.kind==='rig'?character(file.definition):creature(file.definition);
    try{
      const joints=Object.keys(rig.joints);
      for(const clip of file.clips)for(const f of clip.frames)for(const id of Object.keys(f.pose))
        if(!joints.includes(id))throw Error('Unknown pose joint '+id+'. Choose '+joints.join(', '));
      if(operation==='test'){
        const clip=input.clip===undefined?file.clips[0]:file.clips.find(c=>c.name===input.clip);
        if(input.clip!==undefined&&!clip)throw Error('Choose a saved clip');
        for(let i=0;i<180;i++){
          if(file.kind==='creature')rig.update(i);
          else rig.step(1/60,{});
          applyPose(rig.joints,samplePose(clip?.frames,i));
          rig.group.updateMatrixWorld(true);
          rig.group.traverse(node=>{if(!node.matrixWorld.elements.every(Number.isFinite))throw Error('Nonfinite transform at '+node.name)});
        }
      }
      return {valid:true,version,revision:digest(file),joints,file,...(operation==='test'?{ticks:180}:{}),
        ...(operation==='export'?{json:JSON.stringify(file,null,2)}:{})};
    }finally{rig.dispose()}
  });
}

// Portable data only. Never load code, external resources or credentials from a file.
import {behaviorAt} from './pose.js';
import {creatureSpec} from './creature.js';
import {character} from './character.js';

export function characterFile(value){
  const obj=structuredClone(value);
  if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('Expected character data');
  const legacy=Object.hasOwn(obj,'skeleton')&&obj.format===undefined;
  const {name='Character',kind,definition,clips=[],behavior={},gear=[],extension}=legacy?
    {kind:'rig',definition:obj}:obj;
  if(!legacy&&(obj.format!=='studio-character'||obj.version!==1))throw Error('Unsupported character package version');
  if(typeof name!=='string'||!name.trim()||name.length>80||!['rig','creature'].includes(kind)||!definition||Array.isArray(definition)||typeof definition!=='object')throw Error('Check character name, kind and definition');
  if(!Array.isArray(clips)||clips.length>64||!Array.isArray(gear)||gear.some(s=>typeof s!=='string')||
    !behavior||Array.isArray(behavior)||typeof behavior!=='object')throw Error('Check clips, gear and behavior');
  behaviorAt(0,behavior);
  for(const clip of clips){
    if(typeof clip.name!=='string'||!Array.isArray(clip.frames)||clip.frames.length>512)throw Error('Check clip frames');
    let previous=-1;
    for(const f of clip.frames){
      if(!Number.isInteger(f.tick)||f.tick<=previous||f.tick>=180||!f.pose||typeof f.pose!=='object')throw Error('Use increasing pose ticks 0 to 179');
      previous=f.tick;
      for(const [key,v] of Object.entries(f.pose)){
        if(!/^[\w-]{1,64}$/.test(key)||key in Object.prototype||!Array.isArray(v)||v.length!==3||v.some(a=>!Number.isFinite(a)||Math.abs(a)>Math.PI))throw Error('Check pose angles for '+key);
      }
    }
  }
  if(extension!==undefined&&(!extension||typeof extension.id!=='string'||!Number.isSafeInteger(extension.version)||extension.version<1))throw Error('Pin the extension ID and version');
  if(obj.projectData!==undefined&&(!obj.projectData||typeof obj.projectData!=='object'||Array.isArray(obj.projectData)))
    throw Error('Use an object for projectData');
  if(kind==='rig')character(definition).dispose();
  return {format:'studio-character',version:1,name:name.trim(),kind,
    definition:kind==='rig'?definition:creatureSpec(definition),clips,behavior,gear,...(extension?{extension}:{}),...(obj.projectData===undefined?{}:{projectData:obj.projectData})};
}

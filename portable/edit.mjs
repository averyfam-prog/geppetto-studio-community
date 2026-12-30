import {readFileSync,writeFileSync,renameSync,unlinkSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {expand,readData} from './modules.mjs';
import {resolveGame} from './description.mjs';
import {version} from './config.mjs';

const pathSchema=z.string().min(1).max(256).regex(/^[a-zA-Z0-9_$-]+(?:\.[a-zA-Z0-9_$-]+){0,20}$/)
  .refine(path=>!path.split('.').some(key=>['__proto__','constructor','prototype'].includes(key)));
export const editSchema=z.strictObject({
  revision:z.string().regex(/^[a-f0-9]{64}$/),
  changes:z.array(z.union([z.strictObject({path:pathSchema,value:z.json()}),
    z.strictObject({path:pathSchema,remove:z.literal(true)})])).min(1).max(64).optional(),
  history:z.enum(['undo','redo']).optional(),preview:z.boolean().optional()
}).refine(o=>!!o.changes!==!!o.history);

function snapshot(folder,raw){
  const config=readData(folder,'studio.json');
  if(config.value.version!==version||config.value.source!=='game.json'||lstatSync(join(folder,'entry.js'),{throwIfNoEntry:false}))
    throw Error('Expected a matching game.json project with no entry.js');
  const bytes=raw===undefined?readData(folder,'game.json').bytes:Buffer.from(raw);
  if(bytes.length>65536)throw Error('game.json exceeds 64 KiB');
  const input=JSON.parse(bytes.toString().replace(/^\uFEFF/,''));
  const {value,dependencies}=expand(folder,input);
  const game=resolveGame(value);
  if(config.value.template!==game.template)throw Error('Cannot change template');
  const revision=createHash('sha256').update(config.bytes).update('\0').update(bytes).update('\0').update(dependencies).digest('hex');
  return {revision,input,expanded:value,game,raw:bytes.toString()};
}
function at(value,path){
  for(const key of pathSchema.parse(path).split('.')){
    if(!value||typeof value!=='object'||!Object.hasOwn(value,key))return undefined;
    value=value[key];
  }
  return value;
}
export function getGame(folder,path){
  const {revision,input,expanded,game}=snapshot(folder);
  if(!path)return {revision,value:input};
  const source=at(expanded,path),effective=at(game,path);
  if(source===undefined&&effective===undefined)throw Error('Unknown or unset field '+path);
  return {revision,value:effective??source,explicit:source!==undefined};
}

function apply(input,change){
  const path=change.path.split('.');
  let parent=input;
  for(const [index,key] of path.entries()){
    if(!parent||typeof parent!=='object'||Object.hasOwn(parent,'$module'))
      throw Error('Cannot edit inside a scalar or module. Replace the reference or edit its source.');
    if(Array.isArray(parent)&&!Object.hasOwn(parent,key))throw Error('Replace the list to add an element');
    if(Array.isArray(parent)&&!/^(0|[1-9]\d*)$/.test(key))throw Error('Use a list index');
    if(index===path.length-1){
      if(change.remove){
        if(!Object.hasOwn(parent,key))throw Error('Missing '+change.path);
        if(Array.isArray(parent))parent.splice(Number(key),1);
        else delete parent[key];
      }else parent[key]=change.value;
    }else{
      if(!Object.hasOwn(parent,key))parent[key]={};
      parent=parent[key];
    }
  }
}
function atomic(path,data){
  const temp=path+'.'+randomUUID();
  writeFileSync(temp,data,{flag:'wx',flush:true});
  try{renameSync(temp,path);}catch(error){unlinkSync(temp);throw error;}
}

// Save both sides before switching the source. The current digest selects
// the valid history even if the process stopped between the two renames.
function history(folder,revision){
  const path=join(folder,'.studio-edits.json');
  const stat=lstatSync(path,{throwIfNoEntry:false});
  if(stat){
    if(!stat.isFile()||stat.size>6000000)throw Error('Invalid edit journal');
    const journal=JSON.parse(readFileSync(path,'utf8'));
    for(const side of [journal.after,journal.before])if(side.revision===revision)return side;
  }
  return {revision,undo:[],redo:[]};
}
export function editGame(folder,request,includeGame=false){
  const {revision,changes,history:action,preview}=editSchema.parse(request);
  const lock=join(folder,'.studio-edit.lock');
  if(!preview)writeFileSync(lock,String(process.pid),{flag:'wx'});
  try{
    const current=snapshot(folder);
    if(current.revision!==revision)throw Error('Stale revision. Read the project again.');
    const before=history(folder,revision);
    const undo=before.undo.slice(),redo=before.redo.slice();
    const saved={raw:current.raw,revision};
    let raw,expected;
    if(changes){
      const next=structuredClone(current.input);
      for(const change of changes)apply(next,change);
      raw=JSON.stringify(next,null,2)+'\n';
      undo.push(saved);redo.length=0;
    }else{
      const stack=action==='undo'?undo:redo;
      if(!stack.length)throw Error('Nothing to '+action);
      const entry=stack.pop();
      if(typeof entry==='string')throw Error('Older history has no module revision. Restore a verified backup.');
      raw=entry.raw;
      expected=entry.revision;
      (action==='undo'?redo:undo).push(saved);
    }
    const next=snapshot(folder,raw);
    if(expected&&next.revision!==expected)throw Error('Module changed since this edit. Review its source before restoring.');
    const diff=(changes??[{path:'*'}]).map(({path})=>path==='*'?{before:current.input,after:next.input}:
      {path,before:at(current.input,path),after:at(next.input,path)});
    if(preview)return {revision,preview:true,diff,...(includeGame?{game:next.game}:{})};
    if(next.revision===revision)return {revision,diff};
    const after={revision:next.revision,undo:undo.slice(-10),redo:redo.slice(-10)};
    if(snapshot(folder).revision!==revision)throw Error('Project changed during edit');
    atomic(join(folder,'.studio-edits.json'),JSON.stringify({before,after}));
    if(snapshot(folder).revision!==revision)throw Error('Project changed during edit');
    if(snapshot(folder,raw).revision!==next.revision)throw Error('Module changed during edit');
    atomic(join(folder,'game.json'),raw);
    return {revision:next.revision,diff};
  }finally{if(!preview)unlinkSync(lock);}
}

export function editCommand(command,args){
  const preview=args.at(-1)==='--preview';
  const [dir,field,value,rev,...extra]=preview?args.slice(0,-1):args;
  if(!dir||extra.length||({get:value!==undefined||preview,set:!rev,patch:!value||rev!==undefined,
    undo:!field||value!==undefined,redo:!field||value!==undefined})[command])throw Error('Check edit arguments');
  if(command==='get')return getGame(dir,field);
  if(command==='set')return editGame(dir,{revision:rev,changes:[{path:field,value:JSON.parse(value)}],preview});
  if(command==='patch'&&lstatSync(field).size>131072)throw Error('Patch exceeds 128 KiB');
  if(command==='patch')return editGame(dir,{revision:value,changes:JSON.parse(readFileSync(field,'utf8')),preview});
  return editGame(dir,{revision:field,history:command,preview});
}

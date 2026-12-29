import {z} from 'zod';
import {readFileSync,lstatSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {encounter,renderJourney} from './journey-runtime.mjs';

const id=z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const label=z.string().trim().min(1).max(96);
const point={x:z.number().min(-8).max(8),d:z.number().positive().max(2000)};
const objective=z.object({...point,kind:z.enum(['touch','use','beacon','strike','ring','gate']),
  label,h:z.number().min(2).max(14).optional(),hits:z.number().int().min(1).max(8).optional(),
  gives:id.optional(),needs:id.optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional()}).strict();
const zone=z.object({id,title:label,mode:z.enum(['walk','glide','sail']),
  biome:z.enum(['grove','alpine','coast','dusk','harbor']),seed:z.number().int().min(0).max(4294967295),
  goals:z.array(objective).min(1).max(80),hazards:z.array(z.object(point).strict()).max(120).default([]),
  next:id.nullable()}).strict();
const format=z.object({title:label,cloak:z.string().regex(/^#[a-f0-9]{6}$/i),start:id,
  zones:z.array(zone).min(1).max(200)}).strict();

export function validateJourney(input){
  const result=format.safeParse(input);
  if(!result.success)throw Error(result.error.issues.slice(0,8).map(i=>i.path.join('.')+' '+i.message).join('\n'));
  const data=result.data,byId=new Map(data.zones.map(s=>[s.id,s]));
  if(byId.size!==data.zones.length)throw Error('Duplicate zone ID');
  const items=new Set(),seen=new Set();
  for(let id=data.start;id!==null;){
    if(seen.has(id))throw Error('Cycle entering '+id+' before victory');
    const s=byId.get(id);
    if(!s)throw Error('Missing destination '+id);
    seen.add(id);
    let prev={x:0,d:0,h:6};
    for(const [i,g] of s.goals.entries()){
      const fail=msg=>{throw Error(id+' goals['+i+'] '+msg);};
      if(g.needs&&!items.has(g.needs))fail('requires unavailable '+g.needs+' before reward');
      if(g.gives)items.add(g.gives);
      if(g.hits!==undefined&&g.kind!=='strike')fail('hits only applies to strike');
      if(s.mode!=='walk'&&['strike','use','beacon'].includes(g.kind))fail('strike/use/beacon require walk');
      if((s.mode==='glide')!==(g.h!==undefined))fail('h required only in glide');
      if(s.mode==='walk'){
        if(s.goals.slice(0,i).some(p=>Math.hypot(p.x-g.x,p.d-g.d)<2.5))fail('separate targets by at least 2.5. A use or beacon already checks proximity. Remove any redundant touch step.');
      }else if(g.d-prev.d<Math.max(8,Math.abs(g.x-prev.x),Math.abs((g.h??6)-(prev.h??6)))+2)
        fail('leave more forward distance for steering');
      if(s.hazards.some(p=>Math.hypot(p.x-g.x,p.d-g.d)<3))fail('hazard overlaps target');
      prev=g;
    }
    id=s.next;
  }
  if(seen.size!==byId.size)throw Error('Unreachable zones '+[...byId.keys()].filter(k=>!seen.has(k)).join(', '));
  return data;
}
export function readJourney(folder){
  const file=join(folder,'journey.json'),stat=lstatSync(file);
  if(!stat.isFile()||stat.size>2000000)throw Error('Expected regular journey.json up to 2 MB');
  return validateJourney(JSON.parse(readFileSync(file,'utf8')));
}
export function compileJourney(folder,config){
  const {title,cloak,zones,start}=readJourney(folder);
  config.start=start;
  config.zones=zones.map(({id,seed})=>({id,seed,chapter:id}));
  const scripts={};
  for(const s of zones)scripts['zone-'+s.id+'.js']='Studio.zone(ctx=>Studio.journey(ctx,'+
    JSON.stringify({...s,title:s.title,game:title,cloak})+'),{controls:false});\n';
  const runtime=';Studio.encounter='+encounter.toString()+';Studio.journey='+renderJourney.toString()+';\n';
  return {scripts,runtime};
}

export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function revise(folder,expected,change){
  const data=readJourney(folder);
  if(digest(data)!==expected)throw Error('Stale revision. Read the project again.');
  if(change){
    const i=data.zones.findIndex(s=>s.id===change.id);
    if(i<0)throw Error('Unknown zone');
    data.zones[i]=change;
  }else{
    const backup=join(folder,'journey.verified.json');
    if(!lstatSync(backup).isFile())throw Error('No verified snapshot');
    return saveJourney(folder,JSON.parse(readFileSync(backup,'utf8')));
  }
  return saveJourney(folder,data);
}
export function saveJourney(folder,data,name='journey.json'){
  const valid=validateJourney(data);
  const temp=join(folder,randomUUID()+'.tmp');
  writeFileSync(temp,JSON.stringify(valid,null,2)+'\n',{flag:'wx'});
  renameSync(temp,join(folder,name));
  return digest(valid);
}

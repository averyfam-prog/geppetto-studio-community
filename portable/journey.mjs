import {z} from 'zod';
import {readFileSync,lstatSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {encounter,renderJourney} from './journey-runtime.mjs';

const id=z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const label=z.string().trim().min(1).max(96);
const point={x:z.number().min(-8).max(8),d:z.number().positive().max(2000)};
const objective=z.object({...point,kind:z.enum(['touch','use','beacon','strike','ring','gate','house','lanterns','duel']),
  label,h:z.number().min(2).max(14).optional(),hits:z.number().int().min(1).max(8).optional(),
  lights:z.string().regex(/^[01]{4}$/).optional(),building:z.enum(['mill','inn','observatory']).optional(),
  seconds:z.number().int().min(1).max(300).optional(),consume:z.boolean().optional(),
  gives:id.optional(),needs:id.optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional()}).strict();
const zone=z.object({id,title:label,mode:z.enum(['walk','glide','sail']),
  biome:z.enum(['grove','alpine','coast','dusk','harbor','blossom','cavern']),seed:z.number().int().min(0).max(4294967295),
  goals:z.array(objective).min(1).max(80),hazards:z.array(z.object(point).strict()).max(120).default([]),
  next:id.nullable()}).strict();
const format=z.object({title:label,hero:z.enum(['explorer','robot','fox','cat']).optional(),cloak:z.string().regex(/^#[a-f0-9]{6}$/i),start:id,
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
      if(g.consume){
        if(!g.needs||g.needs===g.gives)fail('consume requires a distinct needs item');
        items.delete(g.needs);
      }
      if(g.gives)items.add(g.gives);
      if(g.hits!==undefined&&!['strike','duel'].includes(g.kind))fail('hits only applies to strike or duel');
      if(g.kind==='lanterns'){
        if(!g.lights||g.lights==='1111')fail('lanterns need a four-bit lights string with at least one zero');
      }else if(g.lights!==undefined)fail('lights is only for lanterns');
      if(g.building!==undefined&&g.kind!=='house')fail('building is only for house');
      if(s.mode!=='walk'&&['strike','use','beacon','house','duel','lanterns'].includes(g.kind))fail(g.kind+' requires walk');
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
// Keep the reviewer's requirements outside the generated game and the player ZIP.
const match=z.object({
  kind:objective.shape.kind.optional(),needs:id.optional(),gives:id.optional(),
  consume:z.boolean().optional(),timed:z.boolean().optional()
}).strict();
const count=z.number().int().min(0).max(200);
const requirement=z.object({
  zone:count.optional(),mode:zone.shape.mode.optional(),biome:zone.shape.biome.optional(),
  hazards:count.optional(),goal:match.optional(),min:count.default(1),max:count.optional()
}).strict();
const contract=z.object({title:label.optional(),animated:z.boolean().optional(),zones:count.optional(),
  requireSteering:z.array(z.number().int().min(1).max(200)).optional(),
  minimumSeconds:z.number().positive().optional(),rules:z.array(requirement).max(100)}).strict();

export function checkBrief(data,input){
  const spec=contract.parse(input);
  const problems=[];
  if(spec.animated&&!data.hero)problems.push('Select an animated hero');
  if(spec.title&&data.title!==spec.title)problems.push('Expected title '+spec.title);
  if(spec.zones!==undefined&&spec.zones!==data.zones.length)problems.push('Expected '+spec.zones+' zones');
  const ordered=[],byId=new Map(data.zones.map(s=>[s.id,s]));
  for(let id=data.start;id!==null;id=byId.get(id).next)ordered.push(byId.get(id));
  for(const number of spec.requireSteering??[]){
    const s=ordered[number-1];
    if(!s||s.mode!=='sail'){
      problems.push('Expected a sailing course at zone '+number);
      continue;
    }
    // Simulate only geometry. Missing cargo or deadlines cannot stand in for steering.
    const goals=s.goals.map(({x,d,kind})=>({x,d,kind}));
    const {state,step}=encounter({...s,goals},{player:{},local:{},checkpoint(){}});
    const forward=new Set(['ArrowUp']);
    const cap=Math.ceil(goals.at(-1).d/.11)+2;
    for(let t=0;t<cap&&!state.failed&&!state.cleared;t++)step(forward);
    if(!state.failed)problems.push(s.id+' can be completed by going straight. Place a rock at x=0 between targets or offset a waypoint by at least 4.');
  }
  for(const {zone,mode,biome,hazards,goal,min,max} of spec.rules){
    const selected=ordered.filter((s,i)=>(zone===undefined||zone===i+1)&&(!mode||s.mode===mode)&&
      (!biome||s.biome===biome)&&(hazards===undefined||s.hazards.length>=hazards));
    const n=goal?selected.flatMap(s=>s.goals).filter(g=>Object.entries(goal).every(([k,v])=>
      (k==='timed'?g.seconds!==undefined:k==='consume'?!!g.consume:g[k])===v)).length:selected.length;
    if(zone===0||max!==undefined&&min>max)throw Error('Invalid brief rule. Use one-based zone numbers and min <= max.');
    if(n<min||max!==undefined&&n>max)
      problems.push(JSON.stringify({zone,mode,biome,hazards,goal})+' expected '+min+'..'+(max??'any')+', found '+n);
  }
  if(problems.length)throw Error('Brief mismatch:\n'+problems.join('\n'));
  return spec;
}

export function readJourney(folder,{review=true,requirements}={}){
  const file=join(folder,'journey.json'),stat=lstatSync(file);
  if(!stat.isFile()||stat.size>2000000)throw Error('Expected regular journey.json up to 2 MB');
  const data=validateJourney(JSON.parse(readFileSync(file,'utf8')));
  const brief=join(folder,'brief.json');
  const st=review&&lstatSync(brief,{throwIfNoEntry:false});
  if(st){
    if(!st.isFile()||st.size>65536)throw Error('Expected regular brief.json up to 64 KiB');
    const spec=checkBrief(data,JSON.parse(readFileSync(brief,'utf8')));
    if(requirements)Object.assign(requirements,spec);
  }
  return data;
}
export function compileJourney(folder,config){
  const {title,cloak,hero,zones,start}=readJourney(folder);
  config.start=start;
  config.zones=zones.map(({id,seed})=>({id,seed,chapter:id}));
  const scripts={};
  for(const s of zones)scripts['zone-'+s.id+'.js']='Studio.zone(ctx=>Studio.journey(ctx,'+
    JSON.stringify({...s,game:title,cloak,hero})+'),{controls:matchMedia("(pointer: coarse)").matches?{preset:"player",stick:"strafe",look:false,stickSprint:false,buttons:[]}:false});\n';
  const runtime=';Studio.encounter='+encounter.toString()+';Studio.journey='+renderJourney.toString()+';\n';
  return {scripts,runtime};
}

export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function revise(folder,expected,change){
  const data=readJourney(folder,{review:false});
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

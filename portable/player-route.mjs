import {z} from 'zod';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {compare,parseScenario,scenario,scenarioSchema} from './scenario.mjs';
import {priorRun} from './visual.mjs';
import {projectSources} from './local-js.mjs';
import {resume} from './stages.mjs';
import {routeWarnings} from './route-warnings.mjs';

const id=z.string().regex(/^[a-zA-Z][\w-]{0,47}$/);
const milestones=['launch','input','interaction','failure','recovery','final','restart','alternate','touch'];
const required=milestones.slice(0,7);
export const routeRequest=z.strictObject({
  scenario:scenarioSchema,scope:z.enum(['fixture','chapter','player']),
  controls:z.array(z.strictObject({code:z.string().min(1).max(100),purpose:z.string().min(1).max(160),
    kind:z.enum(['normal','fast-travel','accessible','chapter','ability','debug','preset','instant-solve']).default('normal')})).max(80),
  requirements:z.array(id).min(1).max(80),
  evidence:z.array(z.strictObject({step:z.number().int().positive(),milestone:z.enum(milestones),requirement:id})).max(200),
  flags:z.array(z.enum(['direct-write','teleport','skipped','test-mode','preset','instant-solve'])).default([])
});
export function gradeRoute(request,report,original=[]){
  const {controls,scope,requirements,evidence,scenario:spec,flags=[]}=request;
  const problems=[...flags],review=[],coverage={},seen=new Set();
  const declared=new Map(controls.map(c=>[c.code,c]));
  if(scope!=='player'||spec.zone)problems.push('partial start');
  if(!report.ok||!report.build||!report.delivery)problems.push('missing successful export');
  if(declared.size!==controls.length)problems.push('duplicate controls');
  let first=Infinity;
  for(const [i,s] of spec.steps.entries()){
    const row=report.steps[i];
    const keys=s.keys??(s.press?[s.press]:s.button?['button:'+s.button]:s.tap?['touch']:s.pointer?['pointer']:s.pad?s.pad.map(i=>'pad:'+i):[]);
    if(s.action)problems.push('injected action');
    for(const code of keys){
      const c=declared.get(code);
      if(c?.kind==='normal'&&/teleport|debug|skip objective|instant solve|preset recovery/i.test(c.purpose))review.push('Review '+code+' purpose');
      if(!c||['debug','preset','instant-solve'].includes(c.kind))problems.push('non-player control '+code);
      if(c?.kind==='chapter')problems.push('chapter start');
      if(!s.button&&!s.tap&&!s.navigate&&!row?.observed.inputs?.length)review.push('unobserved input '+code);
      first=Math.min(first,i+1);
    }
    for(const code of row?.observed.inputs??[]){
      if(/debug|cheat|skip|instant|preset/i.test(code))problems.push('runtime shortcut '+code);
    }
  }
  for(const e of evidence){
    const step=spec.steps[e.step-1],row=report.steps[e.step-1];
    if(!step||!row||row.failures?.length||!requirements.includes(e.requirement))continue;
    if(!step.expect?.some(x=>/^(state\.|text$|stage$|zone$)/.test(x.field)))continue;
    if(e.milestone==='input'&&e.step!==first)continue;
    if(e.milestone==='touch'&&!step.tap&&!(spec.mobile&&step.button))continue;
    (coverage[e.milestone]??=[]).push(e);
    if(!['launch','input'].includes(e.milestone))seen.add(e.requirement);
  }
  const missing=[...new Set([...requirements,...original])].filter(i=>!seen.has(i));
  const gaps=milestones.filter(k=>!coverage[k]);
  let cursor=0;
  for(const key of required){
    const next=coverage[key]?.map(e=>e.step).sort((a,b)=>a-b).find(n=>n>cursor);
    if(!next){problems.push('missing or unordered '+key);break;}
    cursor=next;
  }
  return {status:problems.length||missing.length?'partial':review.length?'review':'verified',
    build:report.build,delivery:report.delivery,coverage,gaps,missing,problems:[...new Set(problems)],review};
}
export function routeRevision(folder){
  const raw=readFileSync(join(folder,'studio.json'),'utf8');
  const cfg=JSON.parse(raw);
  const files=cfg.source?readFileSync(join(folder,'game.json'),'utf8'):projectSources(folder,cfg);
  return createHash('sha256').update(JSON.stringify([raw,files])).digest('hex');
}
export async function playerRoute(folder,input){
  const revision=routeRevision(folder);
  const req=routeRequest.parse(input);
  const spec=parseScenario({...req.scenario,seed:req.scenario.seed??137});
  if(spec.track||spec.steps.some(s=>s.inspect||s.pixels))throw Error('Use a separate inspection run. Export routes run without probes.');
  const config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'));
  const sources=config.source?{}:projectSources(folder,config);
  const warnings=routeWarnings(Object.values(sources).join('\n'));
  const progress=resume(folder,true);
  const ids=progress.stages?.filter(s=>s.id&&s.status!=='deferred').map(s=>s.id)??[];
  const dev=await scenario(folder,spec);
  const idle=await scenario(folder,{...spec,steps:spec.steps.map(s=>s.reload||s.navigate?{reload:true}:{ticks:s.press?2:s.ticks??0})});
  const delivered=await scenario(folder,spec,undefined,true);
  const {report}=priorRun(folder,delivered.runId);
  const result=gradeRoute({...req,scenario:spec},report,ids);
  if(!dev.ok||dev.build!==report.build){result.status='partial';result.problems.push('development build differs or failed');}
  if(warnings.length){
    result.review.push(...warnings);
    if(result.status==='verified')result.status='review';
  }
  const control=priorRun(folder,idle.runId).report;
  const assertions=req.evidence.filter(e=>['interaction','final'].includes(e.milestone));
  if(!idle.ok||idle.build!==report.build||assertions.some(e=>{
    const a=report.steps[e.step-1]?.observed,b=control.steps[e.step-1]?.observed;
    return !a||!b||a.tick!==b.tick||a.seed!==b.seed||a.zone!==b.zone||
      !compare(b,spec.steps[e.step-1]?.expect?.filter(x=>/^(state\.|text$|stage$|zone$)/.test(x.field))).length;
  })){
    result.status='partial';result.problems.push('Idle outcome unchanged or comparison unavailable');
  }
  if(routeRevision(folder)!==revision)throw Error('Source changed during replay');
  const record={...result,revision,runs:[dev.runId,idle.runId,delivered.runId]};
  writeFileSync(join(dirname(delivered.report),'route.json'),JSON.stringify(record,null,2));
  return record;
}

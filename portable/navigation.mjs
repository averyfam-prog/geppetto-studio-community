import {z} from 'zod';
import {scenario,parseScenario,compare,scenarioSchema} from './scenario.mjs';
import {priorRun} from './visual.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/);
const op=z.strictObject({
  kind:z.enum(['approach','wait','checkpoint','retry','input','branch']),
  name:id, target:z.tuple([z.number(),z.number()]).optional(),
  radius:z.number().nonnegative().optional(),limit:z.number().int().positive().max(180).optional(),
  input:scenarioSchema.shape.steps.element.optional(),
  check:scenarioSchema.shape.steps.element.shape.expect.unwrap().element.optional(),
  otherwise:id.optional(),hold:z.array(z.string().max(16)).max(4).optional()
});
export const routeSchema=z.strictObject({name:id,seed:scenarioSchema.shape.seed,zone:scenarioSchema.shape.zone,
 mobile:z.boolean().optional(),steps:z.array(op).min(1).max(100),
 directions:z.tuple([id,id,id,id]).optional()});
export function recorder(plan){
 const names=plan.steps.map(a=>a.name);
 if(new Set(names).size!==names.length)throw Error('Use unique waypoint names');
 let index=0,count=0,best=Infinity,lastProgress=0;
 const trace={name:plan.name,resets:0,branches:[],checkpoints:[]};
 return {trace,next(row){
  while(index<plan.steps.length){
   const {kind,name,target,radius=.1,limit=60,check,input,otherwise,hold=[]}=plan.steps[index];
   const s=row.state??{};
   const advance=()=>{index++;count=0;best=Infinity;};
   const fail=reason=>{
    trace.failure={name,reason,x:s.x,z:s.z,heading:s.heading,nearestObstacle:s.nearestObstacle,lastProgress,tick:row.tick};
    throw Error(JSON.stringify(trace.failure));
   };
   if(kind==='input'||kind==='retry'){
    if(!input&&kind==='input')fail('missing input');
    if(kind==='retry'||input?.reload||input?.navigate)trace.resets++;
    advance();return {...(input??{reload:true}),name};
   }
   if(kind==='approach'){
    if(!target||![s.x,s.z].every(Number.isFinite))fail('need target and numeric statusGame x,z');
    const x=target[0]-s.x,z=target[1]-s.z,d=Math.hypot(x,z);
    if(d<best){best=d;lastProgress=row.tick;}
    if(d<=radius){advance();continue;}
    if(count++>=limit)fail('waypoint timeout');
    const dir=plan.directions??['KeyD','KeyA','KeyS','KeyW'];
    return {name,keys:[dir[Math.abs(x)>=Math.abs(z)?(x>0?0:1):(z>0?2:3)],...hold],ticks:1};
   }
   if(!check)fail('missing check');
   const passed=!compare(row,[check]).length;
   if(kind==='branch'){
    const next=passed?index+1:names.indexOf(otherwise);
    if(next<=index)fail('branch needs later alternative');
    trace.branches.push({name,passed});advance();index=next;continue;
   }
   if(!passed&&kind==='wait'&&count++<limit)return {name,ticks:1};
   if(!passed)fail('condition failed');
   trace.checkpoints.push({name,tick:row.tick,zone:row.zone});advance();
   return {name,expect:[check],capture:true};
  }
 }};
}
export async function navigate(folder,raw){
 const {name,steps,...options}=routeSchema.parse(raw);
 const rec=recorder({...raw,name,steps});
 const base={seed:137,...options};delete base.directions;
 const run=await scenario(folder,{...base,steps:[{}]},undefined,false,rec);
 const report=priorRun(folder,run.runId).report;
 const controls=rec.steps;
 const compact=[];
 for(const a of controls){
  const b=compact.at(-1);
  if(a.keys&&a.ticks===1&&Object.keys(a).length===3&&b?.name===a.name&&String(b.keys)===String(a.keys))b.ticks++;
  else compact.push({...a});
 }
 const file=join(run.out,name+'.route.json');
 writeFileSync(file,JSON.stringify(parseScenario({...base,steps:compact.length?compact:[{}]}),null,2));
 const idle=await scenario(folder,{...base,steps:controls.length?controls.map(a=>a.reload?{reload:true}:{ticks:a.press?2:a.ticks??0}):[{}]});
 const control=priorRun(folder,idle.runId).report;
 const matched=['seed','zone','state'].every(k=>JSON.stringify(report.initial?.[k])===JSON.stringify(control.initial?.[k]))&&report.build===control.build;
 const result={ok:run.ok&&idle.ok&&matched,run:run.runId,idle:idle.runId,matched,file,trace:rec.trace,failure:run.failure,last:run.last?.state,idleState:idle.last?.state};
 writeFileSync(join(run.out,'route-report.json'),JSON.stringify(result,null,2));
 return result;
}

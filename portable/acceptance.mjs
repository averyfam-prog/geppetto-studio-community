import {z} from 'zod';

// A planner supplies an observable contract, never a test program or implementation.
export const behavior=z.strictObject({
  key:z.string().regex(/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter|Shift(Left|Right))$/),
  field:z.string().max(128).regex(/^state(\.[a-zA-Z0-9_]+)+$/),
  ticks:z.number().int().min(1).max(600),
  outcome:z.strictObject({field:z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/),value:z.union([z.number(),z.boolean(),z.string().max(256)])}).optional(),
  effect:z.enum(['increase','decrease','activate','deactivate','unchanged'])
});
export function matches(effect,idle,active){
  switch(effect){
    case 'activate':return idle===false&&active===true;
    case 'deactivate':return idle===true&&active===false;
    case 'unchanged':return ['boolean','number','string'].includes(typeof idle)&&idle===active;
    case 'increase':return Number.isFinite(idle)&&Number.isFinite(active)&&active>idle;
    case 'decrease':return Number.isFinite(idle)&&Number.isFinite(active)&&active<idle;
    default:return false;
  }
}
export async function acceptance(folder,rules=[],execute){
  if(!rules.length)return {ok:true,checks:0,results:[]};
  const run=execute??(await import('./scenario.mjs')).scenario;
  const results=[];
  for(const input of rules){
    const rule=behavior.parse(input);
    const row={...rule,runs:[]};
    for(const mode of ['idle','active']){
      const step={ticks:rule.ticks};
      if(mode==='active')step.keys=[rule.key];
      const result=await run(folder,{seed:137,steps:[step]});
      row.runs.push(result.runId);
      if(!result.ok)return {ok:false,checks:results.length,results,runId:result.runId,failure:result.failure};
      if(rule.outcome){
        const source=result.last?.observed;
        const value=source&&Object.hasOwn(source,rule.outcome.field)?source[rule.outcome.field]:undefined;
        (row.observations??={})[mode]=value;
      }
      row[mode]=rule.field.split('.').reduce((v,k)=>v!=null&&Object.hasOwn(v,k)?v[k]:undefined,result.last);
    }
    if(rule.outcome){
      const {idle,active}=row.observations;
      const expected=rule.outcome.value;
      row.outcomeStatus=typeof idle!==typeof expected||typeof active!==typeof expected?'unverified':
        active===expected&&idle!==expected?'verified':'failed';
    }
    const ok=matches(rule.effect,row.idle,row.active)&&(!rule.outcome||row.outcomeStatus==='verified');
    for(const k of ['idle','active']){
      if(row[k]===undefined)row[k]='[missing]';
      else if(typeof row[k]==='string')row[k]=row[k].slice(0,120);
      else if(typeof row[k]==='object')row[k]='[expected scalar]';
    }
    results.push({...row,ok});
    if(!ok)return {ok:false,checks:results.length,results,runId:row.runs[1],failure:row};
  }
  return {ok:true,checks:results.length,results};
}


// Ordered evidence from matched ordinary-input and idle runs. State alone is not physical proof.
const label=z.string().regex(/^[a-zA-Z][\w-]{0,47}$/);
const measure=z.strictObject({
  kind:z.enum(['approach','attach','loaded','inside','reach','recover','contact','move']),
  actor:label,target:label.optional(),distance:z.number().positive().default(.1),
  ticks:z.number().int().min(1).max(600).default(1)
});
const screen=z.strictObject({field:behavior.shape.field,value:z.union([z.boolean(),z.string().max(128),z.number()]),text:z.string().min(1).max(160)});
export const objective=z.strictObject({
  id:label,field:behavior.shape.field,feedback:z.string().min(1).max(160),
  physical:z.array(measure).min(1).max(16).optional(),story:z.array(screen).min(2).max(16).optional()
}).refine(o=>!!o.physical!==!!o.story,'Choose physical or narrative evidence');
const get=(o,key)=>key.split('.').reduce((a,k)=>a&&Object.hasOwn(a,k)?a[k]:undefined,o);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function testMotion(frames,rules){
  let cursor=0;
  const events=[];
  for(const r of rules){
    let consecutive=0,met=false;
    const first=frames[Math.max(0,cursor-1)]?.objects;
    const start=first?.[r.actor],dest=first?.[r.target];
    for(;cursor<frames.length;cursor++){
      const f=frames[cursor],a=f.objects[r.actor],b=f.objects[r.target];
      if(!a||!start||r.kind!=='move'&&(!b||!dest))return {events,missing:r.actor+' or '+r.target};
      const moved=distance(start.position,a.position);
      const gap=b?distance(a.position,b.position):null;
      const attached=b&&a.parents.includes(r.target);
      const contact=b&&a.min&&b.min&&a.min.every((x,i)=>x<=b.max[i]&&a.max[i]>=b.min[i]);
      const inside=contact&&a.min.every((x,i)=>x>=b.min[i]&&a.max[i]<=b.max[i]);
      const ok={
        move:moved>=r.distance,approach:b&&distance(start.position,dest.position)-gap>=r.distance,
        attach:attached&&!start.parents.includes(r.target),loaded:attached&&moved>=r.distance&&distance(dest.position,b.position)>=r.distance,
        reach:gap!==null&&gap<=r.distance,recover:b&&distance(start.position,dest.position)>r.distance&&gap<=r.distance,
        inside,contact
      }[r.kind];
      consecutive=ok?consecutive+1:0;
      if(consecutive>=r.ticks){
        events.push({kind:r.kind,tick:f.tick,moved,gap});cursor++;met=true;break;
      }
    }
    if(!met)return {events,failed:r.kind};
  }
  return {events,ok:true};
}
function story(rows,rules){
  let index=0;
  const events=[];
  for(const r of rules){
    const count=events.length;
    while(index<rows.length){
      const row=rows[index++];
      if(get(row,r.field)===r.value&&row.text?.includes(r.text)){
        events.push({field:r.field,value:r.value,tick:row.tick,text:r.text});break;
      }
    }
    if(events.length===count)return {events,failed:r.field};
  }
  return {events,ok:events.length===rules.length};
}
export function gradeObjective(input,active,idle){
  const rule=objective.parse(input),unknown=reason=>({id:rule.id,status:'unverified',reason});
  if(!active.ok||!idle.ok||!active.build||active.build!==idle.build)return unknown('Failed or unmatched build');
  const rows=active.rows,controls=idle.rows;
  if(!rows?.length||rows.length!==controls?.length||rows.some((r,i)=>!Number.isInteger(r.tick)||
    r.seed!==controls[i].seed||r.tick!==controls[i].tick||r.segment!==controls[i].segment))return unknown('Unmatched ticks or navigation');
  const last=rows.at(-1),control=controls.at(-1);
  const segment=rows.filter(r=>r.segment===last.segment);
  const check=rule.physical?testMotion:story;
  const trace=series=>rule.physical?series.filter(r=>r.segment===last.segment).flatMap(r=>r.frames??[]):series;
  const a=trace(rows),b=trace(controls);
  if(rule.physical&&(!a.length||a.length!==b.length||a.some((f,i)=>f.tick!==b[i].tick)))return unknown('Missing matched transforms');
  const result=check(a,rule.physical??rule.story),baseline=check(b,rule.physical??rule.story);
  if(result.missing||baseline.missing)return unknown('Missing or ambiguous target: '+(result.missing??baseline.missing));
  const state=get(last,rule.field)===true&&get(control,rule.field)===false;
  const feedback=!!last.text?.includes(rule.feedback)&&!control.text?.includes(rule.feedback);
  const firstInput=(rule.physical?segment:rows).find(r=>r.input);
  const inputSeen=!!firstInput;
  if(rule.physical&&result.ok&&firstInput&&result.events[0].tick<firstInput.frames?.[0]?.tick)
    return unknown('Motion preceded player input');
  const ok=!!(inputSeen&&state&&feedback&&result.ok&&!baseline.ok);
  return {id:rule.id,status:ok?'verified':'failed',state,feedback,inputSeen,
    physical:rule.physical?result:null,narrative:rule.story?result:null,idle:baseline};
}
export async function progression(folder,request){
  const {scenario,parseScenario}=await import('./scenario.mjs');
  const rule=objective.parse(request.objective);
  const spec=parseScenario(request.scenario);
  const targets=[...new Set((rule.physical??[]).flatMap(r=>[r.actor,r.target]).filter(Boolean))];
  const rows=[];
  for(const active of [false,true]){
    const steps=spec.steps.map(s=>{
      const {expect,pixels,...base}=s;
      return active?base:s.navigate?{reload:true}:{ticks:s.press?2:s.ticks??0,...(s.reload?{reload:true}:{})};
    });
    const result=await scenario(folder,{...spec,seed:spec.seed??137,steps,track:targets.length?targets:undefined});
    const {priorRun}=await import('./visual.mjs');
    const {report}=priorRun(folder,result.runId);
    let segment=0;
    const series=[{...report.initial,segment},...report.steps.map(({observed},i)=>{
      const step=steps[i];
      if(step.reload||step.navigate)segment++;
      return {...observed,segment,input:!!(step.keys?.length||step.press||step.tap||step.pad||step.pointer||step.button||step.action)};
    })];
    rows.push({rows:series,ok:report.ok,build:report.build,runId:result.runId});
  }
  const [idle,active]=rows;
  if(spec.steps.some(s=>s.navigate)&&active.rows.some((r,i)=>r.zone!==idle.rows[i]?.zone))
    return {id:rule.id,status:'unverified',reason:'Navigation has no matching idle zone',runs:{idle:idle.runId,active:active.runId}};
  return {...gradeObjective(rule,active,idle),runs:{idle:idle.runId,active:active.runId}};
}

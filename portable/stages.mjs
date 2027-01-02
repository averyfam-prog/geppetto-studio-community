import {z} from 'zod';
import {behavior,acceptance} from './acceptance.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {lstatSync,readFileSync,writeFileSync,renameSync,mkdirSync,unlinkSync} from 'node:fs';
import {projectSources,moduleNames} from './local-js.mjs';
import {version} from './config.mjs';
import {priorRun} from './visual.mjs';

const line=n=>z.string().trim().min(1).max(n);
const hash=s=>createHash('sha256').update(s).digest('hex');
const digest=z.string().regex(/^[a-f0-9]{64}$/);
const run=z.string().regex(/^run-[a-zA-Z0-9_-]{6}$/);
export const stage=z.object({
  name:line(100),objective:line(900),acceptance:z.array(line(240)).min(1).max(6),
  sections:z.array(z.number().int().min(0).max(200)).max(12).optional(),
  modules:z.array(line(66).regex(/^(studio\.json|[a-z][a-z0-9_-]{0,62}\.js)$/)).min(1).max(8).optional(),
  behaviors:z.array(behavior).max(4).optional(),
  regression:z.enum(['previous','all','none']).optional()
}).strict();
export const roadmap=z.object({goal:line(800),vision:z.string().min(1).max(64000),stages:z.array(stage).min(1).max(80)}).strict();
const notes=z.object({next:line(600),architecture:line(800).optional(),decision:line(320).optional(),issue:line(320).optional()});
export const update=notes.extend({digest}).strict();
export const split=z.object({digest,parts:z.array(stage).min(2).max(8)}).strict();
export const requireRun=z.object({digest,runId:run}).strict();
export const finish=z.object({digest,runId:run,review:line(600),architecture:line(800).optional()}).strict();
const id=z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const value=z.union([z.boolean(),z.number(),z.string().max(80)]);
const requirement=z.strictObject({
  id,text:z.string().min(1).max(900),priority:z.enum(['must','should','could']).default('must'),
  prerequisites:z.array(id).max(32).default([]),modules:stage.shape.modules,
  field:behavior.shape.field,positive:value,negative:value,defer:line(300).optional()
}).refine(r=>r.text.trim()&&r.positive!==r.negative,'Give distinct positive and negative outcomes');
export const increments=z.strictObject({
  goal:line(800),vision:roadmap.shape.vision.describe('Copy the exact player brief verbatim, including punctuation and whitespace. Never summarize or add context here.'),requirements:z.array(requirement).min(1).max(80),
  questions:z.array(line(200)).max(32).default([])
});
export const feedback=z.strictObject({digest,requirement});
function addRequirement(data,r,origin){
  const all=[...data.stages.map(s=>s.requirement).filter(Boolean),...data.deferred];
  if(all.some(x=>x.id===r.id))throw Error('Duplicate requirement ID');
  for(const dep of r.prerequisites){
    if(!all.some(x=>x.id===dep&&(!x.defer||r.defer)))throw Error('Missing or deferred prerequisite '+dep);
  }
  const item={...r,origin};
  if(r.defer)data.deferred.push(item);
  else data.stages.push({name:r.id,objective:r.text,modules:r.modules,requirement:item,
    acceptance:[r.field+' equals '+JSON.stringify(r.positive),r.field+' equals '+JSON.stringify(r.negative)],regression:'all'});
}
function outcomes(task,spec){
  const r=task.requirement;
  if(!r)return;
  const matches=v=>spec.steps.findIndex(s=>s.expect?.some(e=>e.field===r.field&&e.op==='eq'&&e.value===v));
  const a=matches(r.positive),b=matches(r.negative);
  if(a<0||b<0||a===b)throw Error('Require both outcomes on distinct steps for '+r.field);
}
function evidence(folder,proof){
  const {report,spec}=priorRun(folder,proof.runId);
  if(!report.ok||!report.checks||hash(JSON.stringify(spec))!==proof.test)throw Error('Invalid run');
  const saved=read(join(location(folder).dir,proof.test+'.scenario.json'));
  if(hash(saved)!==proof.test)throw Error('Scenario changed');
  return hash(JSON.stringify(report));
}
const item=requirement.safeExtend({origin:z.enum(['brief','feedback'])});
const proof=z.object({recheck:z.object({runId:run,evidence:digest,revision:digest}).optional(),evidence:digest.optional(),test:digest.optional(),runId:run,checks:z.number().int().positive(),revision:digest,review:line(600)});
const state=roadmap.extend({stages:z.array(stage.extend({requirement:item.optional(),integration:z.boolean().optional(),required:run.optional(),requiredTest:digest.optional()})).max(80),schema:z.union([z.literal(1),z.literal(2)]),
  briefSource:z.literal('host').optional(),questions:z.array(line(200)).max(32).optional(),deferred:z.array(item).max(80).optional(),
  failures:z.array(line(600)).max(12).optional(),initial:digest.optional(),revision:digest,done:z.array(proof).max(80),
  attempts:z.number().int().nonnegative(),handoff:notes.optional(),architecture:line(800).optional(),
  history:z.array(line(650)).max(400)});
function read(path,max=2097152){
  const st=lstatSync(path);
  if(!st.isFile()||st.nlink!==1||st.size>max)throw Error('Expected bounded regular file '+path);
  return readFileSync(path,'utf8').replace(/^\uFEFF/,'');
}
function sources(folder){
  const raw=read(join(folder,'studio.json'),65536),config=JSON.parse(raw);
  if(config.version!==version||config.source!==undefined||['campaign','journey'].includes(config.template))
    throw Error('Use a matching single-world JavaScript project');
  const files={'studio.json':raw,...projectSources(folder,config)};
  return JSON.stringify(files);
}
function location(folder){
  const dir=join(folder,'.studio');
  const st=lstatSync(dir,{throwIfNoEntry:false});
  if(st&&!st.isDirectory())throw Error('Expected a regular .studio directory');
  return {dir,path:join(dir,'roadmap.json')};
}
function open(folder){
  const {dir,path}=location(folder);
  if(!lstatSync(path,{throwIfNoEntry:false}))return {dir,path};
  const raw=read(path),data=state.parse(JSON.parse(raw));
  if((!data.stages.length&&!data.deferred?.length)||data.done.length>data.stages.length)throw Error('Invalid stage cursor');
  return {dir,path,data,digest:hash(raw)};
}
// Split each multi-outcome stage at most once. Preserve its full contract for integration.
function decompose(data){
  const i=data.done.length,parent=data.stages[i];
  if(data.attempts<3||!parent||parent.integration)return;
  const goals=[...new Set(parent.acceptance)];
  if(goals.length<2||data.stages.length+goals.length>80)return;
  const parts=goals.map((criterion,index)=>({
    name:(String(index+1)+'/'+goals.length+' '+parent.name).slice(0,100),
    objective:criterion,acceptance:[criterion],modules:parent.modules,
    sections:parent.sections,regression:parent.regression
  }));
  parent.integration=true;
  data.stages.splice(i,0,...parts);
  data.attempts=0;
  data.history.push('Automatically split '+parent.name+' into '+parts.length+' outcomes. Original tests remain on the integration stage.');
  data.history=data.history.slice(-400);
  data.handoff={next:'Focus on '+goals[0],issue:data.handoff?.issue};
}
function persist(folder,expected,data){
  decompose(data);
  const {dir,path}=location(folder);
  if(!lstatSync(dir,{throwIfNoEntry:false}))mkdirSync(dir);
  const lock=join(dir,'write.lock'),temp=join(dir,randomUUID()+'.tmp');
  writeFileSync(lock,'',{flag:'wx'});
  try{
    if(open(folder).digest!==expected)throw Error('Roadmap changed. Resume first.');
    const snapshot=sources(folder),revision=hash(snapshot);
    if(data.revision!==revision)throw Error('Source changed while saving');
    const copy=join(dir,revision+'.json');
    if(!lstatSync(copy,{throwIfNoEntry:false}))writeFileSync(copy,snapshot,{flag:'wx'});
    else if(hash(read(copy,16*1024*1024))!==revision)throw Error('Corrupt checkpoint');
    const raw=JSON.stringify(state.parse(data),null,2)+'\n';
    if(Buffer.byteLength(raw)>2097152)throw Error('Roadmap too large');
    writeFileSync(temp,raw,{flag:'wx'});
    renameSync(temp,path);
  }finally{unlinkSync(lock)}
  return resume(folder);
}
export function restore(folder,index,destination){
  const {dir,data}=open(folder);
  const rev=index==='latest'?data?.revision:data?.done[Number(index)-1]?.revision;
  if(!rev||!destination)throw Error('Expected a completed stage number and new destination');
  const raw=read(join(dir,rev+'.json'),16*1024*1024);
  if(hash(raw)!==rev)throw Error('Corrupt checkpoint');
  const files=JSON.parse(raw),names=['studio.json','entry.js',...moduleNames(JSON.parse(files['studio.json']))];
  if(names.some(k=>typeof files[k]!=='string'))throw Error('Invalid snapshot');
  mkdirSync(destination);
  for(const name of names)writeFileSync(join(destination,name),files[name],{flag:'wx'});
  return {destination,revision:rev};
}
function scope(folder,s,task,current){
  const baseline=s.done.at(-1)?.revision??s.initial;
  if(!baseline)return {};
  const raw=read(join(location(folder).dir,baseline+'.json'),16*1024*1024);
  if(hash(raw)!==baseline)throw Error('Corrupt baseline');
  const before=JSON.parse(raw),after=JSON.parse(current);
  const changedFiles=[...new Set([...Object.keys(before),...Object.keys(after)])]
    .filter(name=>before[name]!==after[name]);
  const protectedChanges=task?.modules?changedFiles.filter(name=>!task.modules.includes(name)):[];
  return {changedFiles,protectedChanges};
}
export function resume(folder,progress=false){
  const {data:s,digest}=open(folder);
  if(!s)return {status:'unplanned'};
  const i=s.done.length,task=s.stages[i];
  let revision,sourceError,changes;
  try{
    const current=sources(folder);
    revision=hash(current);
    if(!progress)changes=scope(folder,s,task,current);
  }catch(e){sourceError=e.message.slice(0,300)}

  const gaps=[];
  for(const [index,proof] of s.done.entries()){
    if(s.schema!==2&&!proof.evidence)continue;
    try{
      if(evidence(folder,proof)!==proof.evidence||
        (proof.recheck&&evidence(folder,{...proof,...proof.recheck})!==proof.recheck.evidence))gaps.push(index+1);
    }
    catch{gaps.push(index+1);}
  }
  const status=gaps.length?'blocked':!task&&s.deferred?.length?'partial':task?'active':revision===s.revision?'complete':'changed-after-verification';
  const common={status,digest,schema:s.schema,briefSource:s.briefSource,gaps,questions:s.questions,deferred:s.deferred,
    failures:s.failures,latestFeedback:[...s.stages].reverse().find(t=>t.requirement?.origin==='feedback')?.requirement,revision,sourceError,changed:revision!==s.revision,completed:i,total:s.stages.length};
  if(progress&&s.schema===2)return {...common,stages:[
    ...s.stages.map((x,j)=>({name:x.name,id:x.requirement?.id,origin:x.requirement?.origin,
      priority:x.requirement?.priority,prerequisites:x.requirement?.prerequisites,proof:s.done[j],
      status:gaps.includes(j+1)?'blocked':j<i?revision===(s.done[j].recheck??s.done[j]).revision?'verified':'partial':
        j>i?'pending':sourceError?'blocked':x.required?'exercised':s.attempts?'partial':
        revision!==(s.done.at(-1)?.revision??s.initial)?'built':'current'})),
    ...s.deferred.map(x=>({...x,status:'deferred'}))]};
  if(progress)return {...common,stages:s.stages.map((x,j)=>({name:x.name,status:j<i?'passed':j===i?'current':'pending'}))};
  const sections=s.vision.split(/^###\s+/m);
  const refs=task?.sections?.length?task.sections:[0];
  const brief=refs.map(k=>(sections[k]??'').slice(0,Math.floor(2000/refs.length))).join('\n');
  return {...common,...changes,goal:s.goal,task,brief,architecture:s.architecture,last:s.done.at(-1),
    handoff:s.handoff,attempts:s.attempts,recent:s.history.slice(-2),
    advice:s.attempts>=3?'Split the current task or diagnose the blocker before retrying.':'Use studio_focus for selected lines. Test one observable change.'};
}
function gameplay(spec){
  return spec.steps?.some(x=>x.expect?.some(e=>/^(state|scene|pixels|text|stage|zone)(\.|$)/.test(e.field)));
}
function saveScenario(folder,spec){
  const raw=JSON.stringify(spec),test=hash(raw);
  const file=join(location(folder).dir,test+'.scenario.json');
  if(!lstatSync(file,{throwIfNoEntry:false}))writeFileSync(file,raw,{flag:'wx'});
  else if(hash(read(file))!==test)throw Error('Corrupt scenario');
  return test;
}
export async function manage(folder,action,input={}){
  if(action==='resume'||action==='progress')return resume(folder,action==='progress');
  const {data:s,digest}=open(folder);
  if(action==='increments'){
    if(s)throw Error('Roadmap already exists');
    const {requirements,...base}=increments.parse(input);
    // A client can pin the verbatim player message before a model drafts requirements.
    if(process.env.STUDIO_PLAYER_BRIEF!==undefined){
      base.vision=roadmap.shape.vision.parse(process.env.STUDIO_PLAYER_BRIEF);
      base.briefSource='host';
    }
    const revision=hash(sources(folder));
    const data={...base,schema:2,stages:[],deferred:[],initial:revision,revision,done:[],attempts:0,history:[]};
    for(const r of requirements)addRequirement(data,r,'brief');
    return persist(folder,undefined,data);
  }
  if(action==='feedback'){
    if(!s||digest!==input.digest)throw Error('Roadmap changed. Resume first.');
    if(s.schema!==2)throw Error('Feedback requires a structured increments plan.');
    addRequirement(s,feedback.parse(input).requirement,'feedback');
    return persist(folder,digest,s);
  }
  if(action==='create'){
    if(s)throw Error('Roadmap already exists');
    return persist(folder,undefined,{...roadmap.parse(input),schema:1,initial:hash(sources(folder)),revision:hash(sources(folder)),done:[],attempts:0,history:[]});
  }
  if(action==='reopen'){
    const req=z.object({digest:z.string(),number:z.number().int().positive(),reason:line(600),runId:run}).strict().parse(input);
    if(!s||req.digest!==digest||req.number>s.done.length)throw Error('Expected current digest and a completed stage');
    const {spec}=priorRun(folder,req.runId);
    if(!gameplay(spec))throw Error('Require gameplay assertions');
    const original=JSON.stringify(s,null,2);
    const target=s.stages[req.number-1];
    outcomes(target,spec);
    target.required=req.runId;
    target.requiredTest=saveScenario(folder,spec);
    // Preserve the original roadmap and its evidence. Do not roll back any source.
    writeFileSync(join(location(folder).dir,randomUUID()+'.superseded.json'),original,{flag:'wx'});
    s.done.length=req.number-1;
    s.handoff={next:req.reason};
    s.attempts=0;
    s.revision=hash(sources(folder));
    s.history.push('Reopened '+req.number+' for '+req.runId+' '+req.reason);
    s.history=s.history.slice(-400);
    return persist(folder,digest,s);
  }
  if(!s||!s.stages[s.done.length])throw Error('No active stage');
  if(digest!==input.digest)throw Error('Roadmap changed. Resume first.');
  const i=s.done.length;
  s.revision=hash(sources(folder));
  const task=s.stages[i];
  const recordFailure=(id,failure,context)=>{
    const details=JSON.stringify(failure??{}).slice(0,320);
    s.handoff={...s.handoff,issue:details,next:(context+' '+id+'. '+details).slice(0,600)};
    if(s.schema===2)s.failures=[...(s.failures??[]),s.handoff.next].slice(-12);
    s.attempts++;
    return persist(folder,digest,s);
  };
  if(action==='require'){
    const {runId}=requireRun.parse(input);
    if(task.requiredTest)throw Error('Stage already has a required test. Use '+task.required);
    const {spec,report}=priorRun(folder,runId);
    if(!gameplay(spec))throw Error('Require gameplay assertions');
    outcomes(task,spec);
    task.required=runId;
    task.requiredTest=saveScenario(folder,spec);
    if(!report.ok)return recordFailure(runId,report.failure,'Repair and replay');
  }else if(action==='checkpoint'){
    const {digest:_,...handoff}=update.parse(input);
    s.handoff=handoff;
    s.attempts++;
    if(handoff.architecture)s.architecture=handoff.architecture;
    if(handoff.decision)s.history.push(handoff.decision);
    if(handoff.issue){
      s.history.push(handoff.issue);
      if(s.schema===2)s.failures=[...(s.failures??[]),handoff.issue].slice(-12);
    }
    s.history=s.history.slice(-400);
  }else if(action==='split'){
    const {parts}=split.parse(input);
    // Retain the parent as the integration check so splitting never drops a requirement.
    for(const part of parts){
      if(task.modules){
        if(part.modules?.some(name=>!task.modules.includes(name)))throw Error('Split cannot expand the edit scope');
        part.modules??=task.modules;
      }
      part.regression??=task.regression;
    }
    task.integration=true;
    s.stages.splice(i,0,...parts);
    s.attempts=0;
    delete s.handoff;
  }else if(action==='complete'){
    const {runId,review,architecture}=finish.parse(input);
    if(!task.integration&&s.revision===(s.done.at(-1)?.revision??s.initial))throw Error('No change to configured project sources. Check entry.js and studio.json modules.');
    const {protectedChanges}=scope(folder,s,task,sources(folder));
    if(protectedChanges.length)throw Error('Outside stage scope: '+protectedChanges.join(', ')+'. Restore protected sources before completion.');
    const expected=s.stages[i].requiredTest;
    const spec=expected&&s.stages[i].required===runId?
      JSON.parse(read(join(location(folder).dir,expected+'.scenario.json'))):priorRun(folder,runId).spec;
    if(!gameplay(spec))throw Error('Require gameplay assertions');
    if(expected&&hash(JSON.stringify(spec))!==expected)throw Error('Use the original required scenario '+s.stages[i].required);
    outcomes(task,spec);
    if(resume(folder).gaps.length)throw Error('Missing evidence. Reopen the affected stage.');
    const {scenario}=await import('./scenario.mjs');
    const result=await scenario(folder,spec);
    const test=saveScenario(folder,spec);
    task.requiredTest??=test;
    task.required??=runId;
    if(!result.ok||!result.checks)return recordFailure(result.runId,result.failure,'Stage failed. Repair and replay');
    const independent=await acceptance(folder,task.behaviors);
    if(!independent.ok)return recordFailure(independent.runId,independent.failure,'Independent behavior check failed');
    const rechecks=[];
    if(task.regression!=='none'||s.schema===2){
      for(let n=s.schema===2||task.regression==='all'?1:Math.max(1,i);n<=i;n++){
        const prior=await verifyStage(folder,n);
        if(!prior.ok||!prior.checks)return recordFailure(prior.runId,prior.failure,'Regression in stage '+n+'. Repair and replay');
        if(s.schema===2)rechecks.push({runId:prior.runId,revision:s.revision,
          evidence:evidence(folder,{...s.done[n-1],runId:prior.runId})});
      }
    }
    rechecks.forEach((recheck,index)=>{s.done[index].recheck=recheck;});
    s.done.push({test,runId:result.runId,revision:s.revision,checks:result.checks+independent.checks,review});
    if(s.schema===2)s.done.at(-1).evidence=evidence(folder,s.done.at(-1));
    if(architecture)s.architecture=architecture;
    s.attempts=0;
    delete s.handoff;
  }else throw Error('Expected create, resume, progress, require, checkpoint, split, reopen or complete');
  return persist(folder,digest,s);
}

export function brief(folder,section=0,offset=0){
  const {data}=open(folder);
  const parts=data?.vision.split(/^###\s+/m);
  if(!parts||!Number.isInteger(section)||!Number.isInteger(offset)||offset<0||section<0||section>=parts.length)throw Error('Unknown section or offset');
  const text=parts[section];
  return {section,text:text.slice(offset,offset+2000),next:offset+2000<text.length?offset+2000:null,
    headings:parts.slice(0,60).map(s=>s.trim().split('\n')[0].slice(0,80))};
}
export async function checkBehaviors(folder){
  const {data}=open(folder);
  const task=data?.stages[data.done.length];
  if(!task?.behaviors?.length)throw Error('Declare behaviors on the active stage before testing.');
  return acceptance(folder,task.behaviors);
}
export async function verifyStage(folder,index){
  const {data,dir}=open(folder);
  const test=data?.done[Number(index)-1]?.test;
  if(!test)throw Error('Expected a verified stage number');
  const raw=read(join(dir,test+'.scenario.json'));
  if(hash(raw)!==test)throw Error('Corrupt scenario');
  const {scenario}=await import('./scenario.mjs');
  const {ok,checks,runId,failure}=await scenario(folder,JSON.parse(raw));
  if(!ok)return {ok,checks,runId,failure};
  const independent=await acceptance(folder,data.stages[Number(index)-1].behaviors);
  if(!independent.ok)return independent;
  return {ok,checks:checks+independent.checks,runId,failure};
}


import {reviewFrame} from './quality.mjs';
import {auditUI} from './ui-audit.mjs';
import {z} from 'zod';
import {inspectionSettings,probe,summarize} from './inspect.mjs';
import {runFolder,priorRun,checkMatch,pixelDiff} from './visual.mjs';
import {readFileSync,lstatSync,writeFileSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {build} from './project.mjs';
import {browser,version} from './config.mjs';
import {readGame,listen} from './server.mjs';

const field=z.string().max(128).regex(/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)*$/);
const value=z.union([z.string().max(256),z.boolean(),z.number(),z.null()]);
const assertion=z.object({field,op:z.enum(['eq','contains','excludes','gte','lte']),value}).strict();
const bounded=z.number().int().min(0).max(4096);
const keyCode=z.string().regex(/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Enter|Shift(Left|Right))$/);
const step=z.object({
  name:z.string().min(1).max(96).optional(),
  inspect:z.boolean().optional(),
  pixels:z.object({runId:z.string().regex(/^run-[a-zA-Z0-9_-]{6}$/),
    tolerance:z.number().int().min(0).max(255).optional(),
    region:z.tuple([bounded,bounded,bounded,bounded]).optional()}).strict().optional(),
  press:keyCode.optional(),
  keys:z.array(keyCode).max(8).optional(),
  ticks:z.number().int().min(0).max(3600).optional(),
  action:z.string().regex(/^[a-z][a-zA-Z0-9_-]{0,63}$/).optional(),
  button:z.string().min(1).max(96).optional(),
  tap:z.tuple([bounded,bounded]).optional(),
  reload:z.boolean().optional(),navigate:z.boolean().optional(),capture:z.boolean().optional(),
  expect:z.array(assertion).max(20).optional()
}).strict();
export const scenarioSchema=z.object({
  zone:z.string().regex(/^[a-z][a-z0-9-]{0,47}$/).optional(),
  seed:z.number().int().min(0).max(4294967295).optional(),
  mobile:z.boolean().optional(),steps:z.array(step).min(1).max(200)
}).strict();

export function parseScenario(input){
  const spec=scenarioSchema.parse(input);
  let total=0;
  for(const [i,a] of spec.steps.entries()){
    const fail=why=>{throw Error('Step '+(i+1)+' '+why);};
    if(a.keys?.length===0)delete a.keys;
    if([a.press,a.keys,a.action,a.button,a.tap,a.reload].filter(Boolean).length>1)fail('choose one input type');
    if(a.press&&(a.ticks!==undefined||a.navigate))fail('press uses one down tick and one release tick. Use keys with ticks:1 for navigation');
    if(a.keys&&!a.ticks)fail('keys require positive ticks');
    if(a.navigate&&!(a.keys||a.button||a.tap))fail('navigate needs an action');
    if(a.navigate&&a.ticks>1)fail('navigate permits at most one tick');
    if(!a.pixels&&a.expect?.some(c=>c.field.startsWith('pixels.')))fail('pixel assertions need a reference in pixels.runId');
    if(a.expect?.some(c=>c.field.startsWith('scene.changes')))fail('scene.changes is replay information. Assert scene.targets instead');
    if(a.pixels?.region){
      const [x,y,w,h]=a.pixels.region;
      if(!w||!h||x+w>(spec.mobile?390:1100)||y+h>(spec.mobile?844:640))fail('pixel region outside viewport');
    }
    if(a.tap&&(a.tap[0]>=(spec.mobile?390:1100)||a.tap[1]>=(spec.mobile?844:640)))fail('tap outside viewport');
    total+=a.press?2:(a.ticks??0);
  }
  if(total>36000)throw Error('Use up to 36000 ticks per scenario');
  if(Buffer.byteLength(JSON.stringify(spec,null,2)+'\n')>131072)throw Error('Keep the saved scenario within 128 KiB');
  return spec;
}

export function compare(state,checks=[]){
  const failures=[];
  for(const check of checks){
    const got=check.field.split('.').reduce((v,k)=>v!=null&&Object.hasOwn(v,k)?v[k]:undefined,state);
    const {op,value}=check;
    const numeric=typeof got==='number'&&typeof value==='number';
    const collection=Array.isArray(got)||typeof got==='string'&&typeof value==='string';
    const ok=op==='eq'?got===value:op==='gte'?numeric&&got>=value:op==='lte'?numeric&&got<=value:
      collection&&(got.includes(value)===(op==='contains'));
    if(!ok)failures.push({...check,actual:got===undefined?{missing:true}:got});
  }
  return failures;
}

function readSpec(file){
  const st=lstatSync(file);
  if(!st.isFile()||st.size>131072)throw Error('Expected a regular scenario JSON file up to 128 KiB');
  return JSON.parse(readFileSync(file,'utf8'));
}

export async function scenario(folder,input,replayId){
  const spec=parseScenario(input??readSpec(join(folder,'scenario.json')));
  const scenarioHash=createHash('sha256').update(JSON.stringify(spec)).digest('hex');
  const cfg=spec.steps.some(s=>s.inspect)?inspectionSettings(folder):null;
  const inspectionHash=cfg?createHash('sha256').update(JSON.stringify(cfg)).digest('hex'):undefined;
  const previous=replayId?priorRun(folder,replayId):null;
  if(previous?.report.scenarioHash&&previous.report.scenarioHash!==scenarioHash)throw Error('Saved scenario changed. Start a new scenario.');
  if(previous&&previous.report.inspectionHash!==inspectionHash)throw Error('Inspection settings changed. Start a new scenario.');
  const {directory,warnings}=build(folder),out=dirname(directory);
  const files=readGame(directory);
  const hash=createHash('sha256');
  const routes=new Map();
  for(const name of Object.keys(files).sort()){
    hash.update(name).update(files[name]);
    const data=cfg&&name==='scene.js'?probe()+'\n'+files[name].toString():files[name];
    routes.set('/'+name,{data,type:name.split('.').pop()});
  }
  const viewport=spec.mobile?{width:390,height:844}:{width:1100,height:640};
  const report={version,scenarioHash,inspectionHash,build:hash.digest('hex'),out,viewport,warnings,checks:0,steps:[],ok:false};
  const record=(file,data)=>writeFileSync(join(out,file),JSON.stringify(data,null,2)+'\n');
  record('scenario.json',spec);
  const {chromium}=await import('playwright-core');
  const {server,url}=await listen(routes);
  const errors=[];
  let app,page,timeout,current=0;
  try{
    app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
    timeout=setTimeout(()=>app.close().catch(()=>{}),110000);
    report.browser=app.version();
    page=await app.newPage({viewport,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message.slice(0,500)));
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const query=new URLSearchParams('inspect');
    if(spec.zone)query.set('zone',spec.zone);
    if(spec.seed!==undefined)query.set('seed',spec.seed);
    const ready=()=>page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length,null,{timeout:20000});
    const sample=async()=>{
      const result=await page.evaluate(()=>{
        const data=window.statusGame?.()??null;
        const raw=JSON.stringify(data);
        if(raw.length>16384)throw Error('Keep statusGame() under 16 KiB');
        return {zone:window.Studio?.campaign?.id??null,seed:window.report.seed,
          tick:window.studioTrace?.().inputs.length??0,stage:window.quest?.stage??null,
          text:document.body.innerText.slice(0,2048),state:JSON.parse(raw),
          errors:window.report.errors.slice(0,4)};
      });
      if(errors.length||result.errors.length)throw Error(JSON.stringify([...errors,...result.errors]).slice(0,1200));
      return result;
    };
    await page.goto(url+'index.html?'+query);
    await ready();
    report.initial=await sample();
    for(const [i,a] of spec.steps.entries()){
      current=i+1;
      const act=async()=>{
        if(a.reload){await page.reload();await ready();}
        if(a.tap)await page.touchscreen.tap(...a.tap);
        if(a.action)await page.evaluate(id=>{
          if(!window.studioAction(id))throw Error('Unavailable action '+id);
        },a.action);
        if(a.button){
          const button=page.getByRole('button',{name:a.button,exact:true});
          if(spec.mobile)await button.tap();else await button.click();
        }
        const keys=a.press?[a.press]:(a.keys??[]);
        for(const key of keys)await page.keyboard.down(key);
        try{if(a.press||a.ticks)await page.evaluate(n=>window.studioStep(n),a.press?1:a.ticks);}
        finally{for(const key of keys)await page.keyboard.up(key);}
        if(a.press)await page.evaluate(()=>window.studioStep(1));
      };
      if(a.navigate){
        await Promise.all([page.waitForEvent('framenavigated',{predicate:f=>f===page.mainFrame()}),
          act().catch(e=>{if(!e.message.includes('Execution context was destroyed'))throw e;})]);
      }else await act();
      if(a.navigate)await ready();
      const observed=await sample();
      if(a.inspect){
        observed.ui=await page.evaluate(auditUI);
        const scene=await page.evaluate(config=>{
          const data=window.__studioAnalyze(config);
          if(config.timing){
            const samples=[];
            for(let i=0;i<5;i++){window.studioStep(0);samples.push(window.report.frames.at(-1).cpu)}
            data.timing={medianSubmitMs:samples.sort((a,b)=>a-b)[2]};
          }
          return data;
        },cfg);
        observed.scene={...summarize(scene,cfg.limit),codes:[...new Set(scene.issues.map(i=>i.code))]};
      }
      let image;
      if(a.inspect||a.pixels){
        image=join(out,'step-'+current+'.png');
        const png=await page.screenshot({path:image});
        if(a.inspect)observed.quality=await reviewFrame(app,png,observed.scene,report.steps.at(-1)?.observed.scene,cfg);
        const prior=a.pixels?priorRun(folder,a.pixels.runId):previous?.report.steps[i]?.image?previous:null;
        if(prior){
          checkMatch(prior,spec,i,viewport,observed);
          observed.pixels=await pixelDiff(app,prior,i,png,viewport,a.pixels);
          const before=prior.report.steps[i].observed.scene?.targets;
          if(before&&observed.scene){
            const after=observed.scene.targets;
            observed.scene.changes=Object.keys(before).filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]))
              .map(k=>({name:k,before:before[k],after:after[k]??null}));
          }
        }
      }
      const failures=compare(observed,a.expect);
      report.checks+=a.expect?.length??0;
      const row={step:current,name:a.name,observed,failures,image};
      report.steps.push(row);
      if(!image&&(a.capture||failures.length||current===spec.steps.length)){
        row.image=join(out,'step-'+current+'.png');
        await page.screenshot({path:row.image});
      }
      if(failures.length){report.failure={step:current,name:a.name,failures};break;}
    }
    report.ok=!report.failure;
  }catch(e){
    report.failure={step:current,error:e.message.slice(0,1200)};
    if(page)await page.screenshot({path:join(out,'failure.png'),timeout:2000}).then(()=>{
      report.failure.image=join(out,'failure.png');
    }).catch(()=>{});
  }finally{
    clearTimeout(timeout);server.close();await app?.close();
  }
  if(previous){
    const original=previous.report;
    const reproduced=!!original.failure?.failures?.length;
    report.replayCheck={from:previous.id,originalAssertionFailed:reproduced,
      buildChanged:original.build!==report.build,
      verified:!!(original.scenarioHash===scenarioHash&&reproduced&&report.ok&&report.checks&&original.build!==report.build)};
    if(!original.scenarioHash)report.replayCheck.note='Earlier report lacks a scenario hash. Start a new baseline.';
    else if(!reproduced)report.replayCheck.note='No failing assertion on the earlier build. A passing replay alone cannot verify this repair.';
  }
  record('report.json',report);
  const {steps,initial,...summary}=report;
  return {...summary,runId:basename(out),mode:report.checks?'assertions':'observation',completed:steps.length,
    last:steps.at(-1)?.observed??initial,images:steps.filter(r=>r.image).map(r=>r.image),
    replay:join(out,'scenario.json'),report:join(out,'report.json')};
}

export function replayScenario(folder,runId){
  return scenario(folder,readSpec(join(runFolder(folder,runId),'scenario.json')),runId);
}

export function scenarioCommand(folder,file){
  if(file&&/^run-[a-zA-Z0-9_-]{6}$/.test(file))return replayScenario(folder,file);
  return scenario(folder,file?readSpec(file):undefined);
}

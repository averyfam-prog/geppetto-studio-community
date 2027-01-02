import {reviewFrame} from './quality.mjs';
import {auditUI} from './ui-audit.mjs';
import {z} from 'zod';
import {inspectionSettings,probe,summarize} from './inspect.mjs';
import {captureFrame,scenarioViewport,runFolder,priorRun,checkMatch,pixelDiff} from './visual.mjs';
import {readFileSync,lstatSync,writeFileSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {build,archive} from './project.mjs';
import {unzipSync} from 'fflate';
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
  pointer:z.tuple([bounded,bounded]).optional(),pad:z.array(z.number().int().min(0).max(16)).max(17).optional(),
  tap:z.tuple([bounded,bounded]).optional(),
  reload:z.boolean().optional(),navigate:z.boolean().optional(),capture:z.boolean().optional(),
  expect:z.array(assertion).max(20).optional()
}).strict();
export const scenarioSchema=z.object({
  backend:z.enum(['auto','webgl2']).optional(),scale:z.number().int().min(1).max(2).optional(),
  watch:z.array(z.strictObject({name:z.string().min(1).max(72),floor:z.number().optional(),
    maxSpeed:z.number().positive().optional(),maxStill:z.number().int().positive().optional()})).max(16).optional(),
  track:z.array(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/)).min(1).max(8).optional(),
  zone:z.string().regex(/^[a-z][a-z0-9-]{0,47}$/).optional(),
  seed:z.number().int().min(0).max(4294967295).optional(),
  mobile:z.boolean().optional(),resolution:z.enum(['review','legacy']).optional(),steps:z.array(step).min(1).max(200)
}).strict();

export function parseScenario(input){
  const spec=scenarioSchema.parse(input);
  if(spec.scale===2&&(!spec.mobile||spec.steps.some(a=>a.pixels)))throw Error('Use scale 2 for mobile capture without pixel assertions');
  const viewport=scenarioViewport(spec);
  let total=0;
  for(const [i,a] of spec.steps.entries()){
    const fail=why=>{throw Error('Step '+(i+1)+' '+why);};
    if(a.keys?.length===0)delete a.keys;
    if([a.press,a.keys,a.action,a.button,a.tap,a.pointer,a.pad,a.reload].filter(Boolean).length>1)fail('choose one input type');
    if(a.press&&(a.ticks!==undefined||a.navigate))fail('press uses one down tick and one release tick. Use keys with ticks:1 for navigation');
    if(a.keys&&!a.ticks)fail('keys require positive ticks');
    if(a.navigate&&!(a.keys||a.button||a.tap))fail('navigate needs an action');
    if(a.navigate&&a.ticks>1)fail('navigate permits at most one tick');
    if(!a.pixels&&a.expect?.some(c=>c.field.startsWith('pixels.')))fail('pixel assertions need a reference in pixels.runId');
    if(a.expect?.some(c=>c.field.startsWith('scene.changes')))fail('scene.changes is replay information. Assert scene.targets instead');
    if(a.pixels?.region){
      const [x,y,w,h]=a.pixels.region;
      if(!w||!h||x+w>viewport.width||y+h>viewport.height)fail('pixel region outside viewport');
    }
    if(a.pointer&&(a.pointer[0]>=viewport.width||a.pointer[1]>=viewport.height))fail("pointer outside viewport");
    if(a.pad&&!a.ticks)fail("pad requires ticks");
    if(a.tap&&(a.tap[0]>=viewport.width||a.tap[1]>=viewport.height))fail('tap outside viewport');
    total+=a.press?2:(a.ticks??0);
  }
  if(total>36000)throw Error('Use up to 36000 ticks per scenario');
  if(Buffer.byteLength(JSON.stringify(spec,null,2)+'\n')>131072)throw Error('Keep the saved scenario within 128 KiB');
  if(spec.track&&total>600)throw Error('Trace at most 600 ticks at a time');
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
  return JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
}

export async function scenario(folder,input,replayId,delivered=false,recorder){
  const spec=parseScenario(input??readSpec(join(folder,'scenario.json')));
  const scenarioHash=createHash('sha256').update(JSON.stringify(spec)).digest('hex');
  const cfg=spec.track||spec.steps.some(s=>s.inspect)?inspectionSettings(folder):null;
  const inspectionHash=cfg?createHash('sha256').update(JSON.stringify(cfg)).digest('hex'):undefined;
  const previous=replayId?priorRun(folder,replayId):null;
  if(previous?.report.scenarioHash&&previous.report.scenarioHash!==scenarioHash)throw Error('Saved scenario changed. Start a new scenario.');
  if(previous&&previous.report.inspectionHash!==inspectionHash)throw Error('Inspection settings changed. Start a new scenario.');
  const {directory,warnings}=build(folder),out=dirname(directory);
  let files=readGame(directory),delivery;
  if(delivered){
    const zip=join(out,'player.zip');
    archive(directory,zip);
    const bytes=readFileSync(zip);
    delivery=createHash('sha256').update(bytes).digest('hex');
    files=unzipSync(bytes);
    delete files['game-info.json']; // Library metadata is outside the simulated player.
  }
  const hash=createHash('sha256');
  const routes=new Map();
  for(const name of Object.keys(files).sort()){
    hash.update(name).update(files[name]);
    const data=cfg&&name==='scene.js'?probe()+'\n'+files[name].toString():files[name];
    routes.set('/'+name,{data,type:name.split('.').pop()});
  }
  const viewport=scenarioViewport(spec,previous?.report.viewport);
  const report={version,delivery,scenarioHash,inspectionHash,build:hash.digest('hex'),out,viewport,warnings,checks:0,steps:[],ok:false};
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
    page=await app.newPage({viewport,hasTouch:true,deviceScaleFactor:spec.scale??1,
      ...(viewport.width===1536?{screen:{width:1920,height:1200}}:{}),serviceWorkers:'block'});
    if(spec.backend==='webgl2')await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    if(spec.watch)await page.addInitScript(rules=>{window.__studioWatch=rules},spec.watch);
    if(spec.track)await page.addInitScript(names=>{window.__studioTrack=names},spec.track);
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message.slice(0,500)));
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const query=new URLSearchParams('inspect');
    if(spec.zone)query.set('zone',spec.zone);
    if(spec.seed!==undefined)query.set('seed',spec.seed);
    const ready=()=>page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length,null,{timeout:20000});
    let inputCursor=0;
    const sample=async()=>{
      const result=await page.evaluate(({cursor,trace})=>{
        const data=window.statusGame?.()??null;
        const raw=JSON.stringify(data,(key,v)=>{
          if(typeof v==='number'&&!Number.isFinite(v)||v===undefined)
            throw Error('Tick '+(window.studioTrace?.().inputs.length??0)+' statusGame.'+key+' invalid '+String(v));
          return v;
        });
        if(raw.length>16384)throw Error('Keep statusGame() under 16 KiB');
        return {...(trace?{inputs:[...new Set((window.studioTrace?.().inputs??[]).slice(cursor).flat())].slice(0,80)}:{}),...(window.__studioFrames?{frames:window.__studioFrames()}:{}),zone:window.Studio?.campaign?.id??null,seed:window.report.seed,
          tick:window.studioTrace?.().inputs.length??0,stage:window.quest?.stage??null,
          text:document.body.innerText.slice(0,2048),state:JSON.parse(raw),
          errors:window.report.errors.slice(0,4)};
      },{cursor:inputCursor,trace:delivered});
      inputCursor=result.tick;
      if(errors.length||result.errors.length)throw Error(JSON.stringify([...errors,...result.errors]).slice(0,1200));
      return result;
    };
    await page.goto(url+'index.html?'+query);
    await ready();
    report.initial=await sample();
    if(recorder)recorder.steps=[];
    for(let i=0;recorder||i<spec.steps.length;i++){
      let a=spec.steps[i];
      if(recorder){
        const next=recorder.next(report.steps.at(-1)?.observed??report.initial);
        if(!next)break;
        a=parseScenario({...spec,steps:[...recorder.steps,next]}).steps.at(-1);
        recorder.steps.push(a);
      }
      current=i+1;
      if(a.reload||a.navigate)inputCursor=0;
      const act=async()=>{
        if(a.reload){await page.reload();await ready();}
        if(a.pointer)await page.mouse.click(...a.pointer);
        if(a.pad)await page.evaluate(buttons=>{
          Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{
            index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
            buttons:Array.from({length:17},(_,i)=>({pressed:buttons.includes(i),value:Number(buttons.includes(i))}))
          }]});
        },a.pad);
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
        finally{if(a.pad)await page.evaluate(()=>delete navigator.getGamepads);for(const key of keys)await page.keyboard.up(key);}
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
        const {png,frame}=await captureFrame(page,{path:image},spec.scale);
        report.frame=observed.frame=frame;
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
      if(!image&&(a.capture||failures.length||!recorder&&current===spec.steps.length)){
        row.image=join(out,'step-'+current+'.png');
        report.frame=observed.frame=(await captureFrame(page,{path:row.image},spec.scale)).frame;
      }
      if(failures.length){report.failure={step:current,name:a.name,failures};break;}
    }
    report.ok=!report.failure;
  }catch(e){
    report.failure={step:current,error:e.message.slice(0,1200)};
    if(page)await captureFrame(page,{path:join(out,'failure.png'),timeout:2000},spec.scale).then(({frame})=>{
      report.frame=frame;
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
  for(const failure of report.failure?.failures??[]){
    const state=report.steps.at(-1)?.observed.state;
    if(!failure.actual?.missing||!state||failure.field.startsWith('state.'))continue;
    if(Object.hasOwn(state,failure.field.split('.')[0])){
      report.assertionHint='Use state.'+failure.field+' for window.statusGame(). Keep the game field unchanged.';
      break;
    }
  }
  if(!report.checks)report.verificationNote='Observation only. Zero assertions ran. Add expect to a step and replay to check the requested gameplay. Inspect the captured images separately before claiming visual success.';
  if(recorder){
    spec.steps=recorder.steps.length?recorder.steps:[{}];
    report.scenarioHash=createHash('sha256').update(JSON.stringify(spec)).digest('hex');
    report.navigation=recorder.trace;
    record('scenario.json',spec);
  }
  record('report.json',report);
  const {steps,initial,...summary}=report;
  const last=steps.at(-1)?.observed??initial;
  if(last?.frames)last.frames=last.frames.slice(-1);
  return {...summary,runId:basename(out),mode:report.checks?'assertions':'observation',completed:steps.length,
    last,images:steps.filter(r=>r.image).map(r=>r.image),
    replay:join(out,'scenario.json'),report:join(out,'report.json')};
}

export function replayScenario(folder,runId){
  return scenario(folder,readSpec(join(runFolder(folder,runId),'scenario.json')),runId);
}

export function scenarioCommand(folder,file){
  if(file&&/^run-[a-zA-Z0-9_-]{6}$/.test(file))return replayScenario(folder,file);
  return scenario(folder,file?readSpec(file):undefined);
}

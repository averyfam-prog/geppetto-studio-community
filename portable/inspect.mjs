import {captureFrame,reviewViewport} from './visual.mjs';
import {reviewFrame} from './quality.mjs';
import {auditUI} from './ui-audit.mjs';
import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {buildSync} from 'esbuild';
import {z} from 'zod';
import {browser,root,version} from './config.mjs';
import {build} from './project.mjs';
import {listen,readGame} from './server.mjs';

const uint=max=>z.number().int().min(0).max(max);
export const flags={
  seed:uint(4294967295).optional(),ticks:uint(3600).optional(),
  limit:z.number().int().min(1).max(50).optional(),timing:z.boolean().optional()
};
const label=z.string().trim().min(1).max(72);
const point=z.tuple([z.number().min(-1e6).max(1e6),z.number().min(-1e6).max(1e6)]);
const config=z.strictObject({
  maxSubmitMs:z.number().positive().optional(),
  exceptions:z.array(z.strictObject({code:label,id:label.optional(),reason:label})).max(40).default([]),
  ...flags,groundY:z.number().optional(),terrain:label.optional(),
  groundTolerance:z.number().nonnegative().default(.1),
  overlapTolerance:z.number().nonnegative().default(.05),
  doorRadius:z.number().min(.1).max(.55).default(.3),
  links:z.array(z.strictObject({
    from:label,to:label,maxGap:z.number().nonnegative().optional(),
    forward:z.enum(['x','-x','y','-y','z','-z']).optional(),
    maxAngle:z.number().min(0).max(180).default(30)
  }).refine(a=>a.from!==a.to&&(a.forward||a.maxGap!==undefined))).max(32).optional(),
  objects:z.array(z.strictObject({name:label,solid:z.boolean().optional(),focus:z.boolean().optional(),
    grounded:z.boolean().optional(),offset:z.number().optional()})).max(128).default([]),
  paths:z.array(z.strictObject({id:label,from:point,to:point,radius:z.number().min(0).max(100).default(.3),
    step:z.number().min(.05).max(100).default(.5),padding:z.number().min(0).max(1000).default(4)})).max(16).default([]),
  budgets:z.strictObject({triangles:uint(1e12).optional(),instances:uint(1e9).optional(),inFrustum:uint(1e9).optional()}).default({})
});
export function settings(input={},overrides={}){
  const result=config.safeParse(input);
  if(!result.success)throw Error('inspection.json: '+result.error.issues.slice(0,3).map(i=>i.path.join('.')+' '+i.message).join(', '));
  const cfg={ticks:60,limit:8,timing:false,...result.data,...z.strictObject(flags).parse(overrides)};
  if(cfg.maxSubmitMs)cfg.timing=true;
  if(cfg.groundY!==undefined&&cfg.terrain)throw Error('Choose groundY or terrain.');
  if(new Set(cfg.objects.map(o=>o.name)).size!==cfg.objects.length)throw Error('Use unique inspection object names.');
  if(new Set(cfg.paths.map(o=>o.id)).size!==cfg.paths.length)throw Error('Use unique path IDs.');
  return cfg;
}
export function argumentsFor(args){
  const result={};
  for(let i=0;i<args.length;i++){
    const flag=args[i];
    if(flag==='--timing'){result.timing=true;continue;}
    if(!['--limit','--seed','--ticks'].includes(flag)||!/^\d+$/.test(args[i+1]??''))
      throw Error('Use inspect DIR [--ticks N] [--seed N] [--limit N] [--timing]');
    result[flag.slice(2)]=Number(args[++i]);
  }
  return result;
}
const fixes={
  separatedParts:'Close the measured gap or check the parent transform and pivot.',
  wrongFacing:'Rotate the declared local forward axis toward the target. Check parent rotations.',
  indeterminateFacing:'Use distinct centers and nonzero scale.',
  invalidTransform:'Check numeric position, rotation and scale.',
  invalidBounds:'Check vertex data and instance transforms.',
  checkMaterial:'Check material visibility and opacity.',
  invalidOpacity:'Use a finite opacity between zero and one.',
  emptyView:'Check camera aim, visible geometry and clipping planes.',
  noLighting:'Check lights or add an environment for shaded materials.',
  plotMoved:'Check that the building still matches its collision and door coordinates.',
  doorBlocked:'Check entrance clearance and the actor radius.',
  missingObject:'Check the scene name and sample tick.',
  ambiguousName:'Give each inspected object a unique name.',
  noVisibleBounds:'Check ancestors, layers, geometry and material visibility.',
  skyBeyondFar:'Fit the sky dome inside the camera range or adjust camera.far and call camera.updateProjectionMatrix().',
  outsideFrame:'Check camera aim, distance and clipping planes.',
  partiallyFramed:'Allow more margin around the target.',
  cameraInsideBounds:'Check camera clearance against this solid.',
  noGroundSample:'Specify groundY or a named terrain below the sample.',
  floating:'Lower the base by the gap or adjust the intended offset.',
  buried:'Raise the base by the absolute gap or adjust its offset.',
  boundsOverlap:'Check the two bounds before moving either object.',
  incompleteObstacles:'Declare solids and resolve missing or ambiguous bounds first.',
  gridLimit:'Increase grid step or shrink the search area.',
  gridSnap:'Use a finer grid near the endpoints.',
  startBlocked:'Move the start clear of solids.',
  endBlocked:'Check destination clearance.',
  noGridRoute:'Check gaps, radius, grid spacing and search padding.',
  overBudget:'Reduce visible geometry, instances or mesh count.'
};
export function summarize(report,limit){
  const {issues,...rest}=report;
  const shown=issues.slice(0,limit).map(i=>({...i,id:String(i.id).slice(0,80)}));
  const tips=Object.fromEntries(shown.map(i=>[i.code,fixes[i.code]]));
  const routeVisibility=Object.entries(report.targets??{}).filter(([,t])=>t.screen)
    .map(([id,t])=>({id,framed:t.framed,blockedBy:report.visibility?.find(w=>w.id===id&&w.code==='possible-occlusion')?.by}));
  return {...rest,routeVisibility,total:issues.length,omitted:issues.length-shown.length,issues:shown,tips};
}

// Instrument only the loopback response. Nothing is written to player files.
export function probe(){
  return buildSync({entryPoints:[join(root,'portable/probe.mjs')],bundle:true,
    write:false,format:'iife',minify:true}).outputFiles[0].text;
}
export function inspectionSettings(folder,overrides={}){
  const path=join(folder,'inspection.json');
  const stat=lstatSync(path,{throwIfNoEntry:false});
  if(stat&&(!stat.isFile()||stat.size>65536))throw Error('Use a regular inspection.json file up to 64 KiB.');
  return settings(stat?JSON.parse(readFileSync(path,'utf8')):{},overrides);
}
export async function inspectProject(folder,overrides={}){
  const started=performance.now();
  const cfg=inspectionSettings(folder,overrides);
  const executablePath=browser();
  if(!executablePath)throw Error('Set GEPPETTO_BROWSER to Chrome or Edge with WebGPU or WebGL 2.');
  const {chromium}=await import('playwright-core');
  const {directory}=build(folder);
  const files=readGame(directory);
  files['scene.js']=probe()+'\n'+files['scene.js'].toString();
  const routes=new Map(Object.entries(files).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
  const {server,url}=await listen(routes);
  let app,timeout;
  try{
    app=await chromium.launch({executablePath,headless:true,chromiumSandbox:true});
    const page=await app.newPage({viewport:reviewViewport,deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    await page.goto(url+'index.html?inspect'+(cfg.seed===undefined?'':'&seed='+cfg.seed));
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length,null,{timeout:45000});
    const run=page.evaluate(config=>{
      if(!window.report.ready)throw Error(window.report.errors[0]?.message||'Scene failed to load.');
      window.studioStep(config.ticks);
      const start=performance.now();
      const result=window.__studioAnalyze(config);
      if(config.timing){
        const analysisMs=performance.now()-start;
        const times=[];
        for(let i=0;i<5;i++){
          window.studioStep(0);
          times.push(window.report.frames.at(-1).cpu);
        }
        result.timing={analysisMs:+analysisMs.toFixed(2),medianSubmitMs:+times.sort((a,b)=>a-b)[2].toFixed(2)};
      }
      return {seed:window.report.seed,...result};
    },cfg);
    const report=await Promise.race([run,new Promise((_,reject)=>{
      timeout=setTimeout(()=>reject(Error('Scene sampling timed out. Reduce ticks or scene complexity.')),20000);
    })]);
    errors.push(...await page.evaluate(()=>window.report.errors.map(e=>e.message)));
    if(errors.length)throw Error('Scene errors: '+errors.join(' ').slice(0,400));
    const {png,frame}=await captureFrame(page);
    report.quality=await reviewFrame(app,png,report,undefined,cfg);
    if(cfg.timing)report.timing.elapsedMs=Math.round(performance.now()-started);
    return {version,frame,ticks:cfg.ticks,...summarize(report,cfg.limit),ui:await page.evaluate(auditUI)};
  }finally{clearTimeout(timeout);server.close();await app?.close();}
}

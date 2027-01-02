import {scenario} from './scenario.mjs';
import {priorRun} from './visual.mjs';
export function compareTrace(a,b,tolerance=1e-6){
  if(!Number.isFinite(tolerance)||tolerance<0||tolerance>.01)throw Error('Tolerance must be 0..0.01');
  if(!a.ok||!b.ok||!a.build||a.build!==b.build||!a.steps.length||a.steps.length!==b.steps.length)
    return {ok:false,reason:'Incomplete run or mismatched builds'};
  function diff(x,y,path){
    if(typeof x==='number'&&typeof y==='number')return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=tolerance?null:path;
    if(x===y)return null;
    if(!x||!y||typeof x!=='object'||typeof y!=='object'||Array.isArray(x)!==Array.isArray(y))return path;
    for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
      if(!Object.hasOwn(x,k)||!Object.hasOwn(y,k))return path+'.'+k;
      const mismatch=diff(x[k],y[k],path+'.'+k);
      if(mismatch)return mismatch;
    }
    return null;
  }
  for(const [i,row] of a.steps.entries()){
    for(const key of ['seed','tick','zone','state','frames']){
      const issue=diff(row.observed[key],b.steps[i].observed[key],key);
      if(issue)return {ok:false,step:i+1,field:issue};
    }
  }
  return {ok:true,steps:a.steps.length,tolerance};
}
export async function replayPair(folder,spec,tolerance){
  const runs=[];
  for(let i=0;i<2;i++)runs.push(await scenario(folder,{...spec,seed:spec.seed??137}));
  const reports=runs.map(r=>priorRun(folder,r.runId).report);
  return {...compareTrace(...reports,tolerance),runs:runs.map(r=>r.runId),checks:runs.map(r=>r.checks),
    failures:runs.filter(r=>!r.ok).map(r=>r.failure)};
}

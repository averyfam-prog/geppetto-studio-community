// Source-only evaluation. Keep this file outside the agent's workspace.
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {prepare} from './repair-fixtures.mjs';
import {scenario} from './scenario.mjs';

function step(input,state,ticks=1){
  const action=input==='reload'?{reload:true}:{keys:[input].flat(),ticks};
  return {...action,expect:Object.entries(state).map(([key,value])=>({field:'state.'+key,op:'eq',value}))};
}
const checks={
  gate:[
    step('Enter',{open:false}),step('Digit2',{moon:true,sun:false}),
    step('Enter',{open:false}),step('Digit1',{open:false,sun:true,moon:true}),
    step('Enter',{open:true}),step('Digit2',{open:true}),
    step('reload',{open:false}),step('Digit1',{sun:true,moon:false}),
    step('Enter',{open:false}),step('Digit2',{open:false}),step('Enter',{open:true})
  ],
  dock:[
    step('ArrowLeft',{position:0,won:false},3),step('ArrowRight',{position:5,won:false},5),
    step(['ArrowRight','ArrowLeft'],{position:5,won:false},2),
    step('ArrowRight',{position:7,won:false},2),step('ArrowRight',{position:8,won:true}),
    step('ArrowRight',{position:8,won:true},6),step('ArrowLeft',{position:6,won:true},2)
  ],
  beacon:[
    step('reload',{lit:false}),step('Space',{lit:true},8),step('reload',{lit:false}),
    step('Space',{lit:true}),step('Enter',{lit:true}),step('Space',{lit:false},4),
    step('reload',{lit:true}),step('Space',{lit:false}),step('Enter',{lit:false}),
    step('reload',{lit:false})
  ]
};

const read=file=>JSON.parse(readFileSync(file,'utf8'));
function history(folder){
  const builds=join(folder,'builds');
  if(!existsSync(builds))return [];
  const runs=[];
  for(const dir of readdirSync(builds)){
    const path=join(builds,dir,'report.json');
    if(!dir.startsWith('run-')||!existsSync(path))continue;
    runs.push({dir,time:statSync(path).mtimeMs,report:read(path),spec:read(join(builds,dir,'scenario.json'))});
  }
  return runs;
}

export function matchReplay(runs,before,after){
  const result={};
  const red=runs.filter(r=>r.report.build===before.build&&r.report.failure?.failures?.length);
  result.reproduced=red.length>0;
  for(const r of red){
    const green=runs.find(g=>g.time>r.time&&g.report.build===after.build&&g.report.ok&&
      g.report.checks>0&&isDeepStrictEqual(g.spec,r.spec));
    if(green){result.replay=[r.dir,green.dir];break;}
  }
  return result;
}

async function grade(base){
  const out=mkdtempSync(join(tmpdir(),'studio-repairs-'));
  prepare(out);
  const results=[];
  for(const [id,steps] of Object.entries(checks)){
    const folder=join(base,id),test=join(out,id);
    const result={id,ok:false};
    results.push(result);
    try{
      const runs=history(folder);
      result.runs=runs.length;
      const before=await scenario(test,{steps});
      result.original=before.report;
      if(!before.failure?.failures?.length)throw Error('Expected an assertion failure on the original game');
      writeFileSync(join(test,'entry.js'),readFileSync(join(folder,'entry.js')));
      const after=await scenario(test,{steps});
      result.final=after.report;
      result.repaired=after.ok;
      result.checks=after.checks;
      if(!after.ok)result.failure=after.failure;
      Object.assign(result,matchReplay(runs,before,after));
      result.ok=Boolean(result.repaired&&result.replay);
    }catch(e){result.error=e.message;}
    console.log(JSON.stringify(result));
  }
  writeFileSync(join(out,'score.json'),JSON.stringify(results,null,2));
  console.log(results.filter(r=>r.ok).length+'/'+results.length+' complete. Evidence in '+out);
  if(results.some(r=>!r.ok))process.exitCode=1;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [command,dir]=process.argv.slice(2);
  if(!dir||!['init','grade'].includes(command))throw Error('Use repair-bench.mjs init DIR or grade DIR');
  if(command==='init'){
    mkdirSync(dir);
    prepare(resolve(dir));
  }else await grade(resolve(dir));
}

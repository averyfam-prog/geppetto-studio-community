import {build} from './project.mjs';
import {browser} from './config.mjs';
import {listen,readGame} from './server.mjs';

export const strategies={
  idle:[[180]],
  stationary:[[600,'Space']],
  reverse:[[600,'ArrowDown','Space']],
  circle:[[600,'ArrowUp','ArrowLeft','Space']],
  change:[[100,'ArrowDown','Space'],[120,'ArrowUp','Space'],[360,'ArrowDown','Space']],
  interrupt:[[105,'Space']]
};

export async function exercise(page,seed){
  const results=[],issues=[],advice=[];
  const held=new Set();
  async function step(n,...keys){
    for(const k of held)if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k);}
    for(const k of keys)if(!held.has(k)){await page.keyboard.down(k);held.add(k);}
    return page.evaluate(n=>{
      studioStep(n);
      if(report.errors.length)throw Error(JSON.stringify(report.errors));
      const s=window.gameState;
      if(!s||![s.hp,s.tankHP,s.hits,s.shots,s.x,s.z].every(Number.isFinite))throw Error('Expected vehicleCombat gameState');
      const panel=document.querySelector('[data-studio-hud]');
      return {hp:s.hp,tankHP:s.tankHP,hits:s.hits,shots:s.shots,outcome:s.outcome,x:s.x,z:s.z,
        incoming:s.incoming,started:s.started,warning:s.warning,hud:panel?.innerText};
    },n);
  }
  const start=await step(2);
  for(const [name,inputs] of Object.entries(strategies)){
    let s;
    for(const row of inputs)s=await step(...row);
    const {hud,...state}=s;
    results.push({name,...state});
    if(name==='idle'&&(s.started||s.hp!==100||s.shots))issues.push('Input-free start changed state');
    if(!hud||![s.hp,s.tankHP].every(v=>hud.includes(v+'%'))||s.outcome&&!hud.includes(s.outcome.toUpperCase()))issues.push(name+' HUD mismatch');
    if(s.hits>s.shots||s.hp<0||s.tankHP<0)issues.push(name+' invalid damage');
    if(['stationary','reverse','circle'].includes(name)&&s.outcome==='victory')advice.push({name,inputs,reason:'Single held input combination wins'});
    await step(1,'KeyR');
    const reset=await step(2);
    if(JSON.stringify(reset)!==JSON.stringify(start))issues.push(name+' restart mismatch');
  }
  if(!results.some(s=>s.outcome==='victory'))advice.push({reason:'No tested route won. Check an intended victory route separately.'});
  return {seed,results,issues,advice,valid:!issues.length};
}

export async function balance(folder,seeds=[42]){
  if(!seeds.length||seeds.length>12||seeds.some(n=>!Number.isInteger(n)||n<0||n>4294967295))throw Error('Provide 1-12 unsigned seeds');
  const {chromium}=await import('playwright-core');
  const {directory}=build(folder);
  const routes=new Map(Object.entries(readGame(directory)).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
  const {server,url}=await listen(routes);
  let app;
  try{
    app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
    const runs=[];
    for(const seed of seeds){
      const p=await app.newPage({serviceWorkers:'block'});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
      await p.goto(url+'index.html?inspect&seed='+seed);
      await p.waitForFunction(()=>window.report?.ready||window.report?.errors?.length);
      const run=await exercise(p,seed);
      if(errors.length)throw Error(errors.join(' / '));
      runs.push(run);
      await p.close();
    }
    return {valid:runs.every(r=>r.valid),runs};
  }finally{server.close();await app?.close();}
}

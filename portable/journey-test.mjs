import {join,resolve,dirname} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {browser} from './config.mjs';
import {build,archive} from './project.mjs';
import {listen,readGame} from './server.mjs';
import {readJourney,revise,saveJourney,digest} from './journey.mjs';
import {encounter} from './journey-runtime.mjs';

// Find a lateral path through obstacle rows. Failure means no route was found
// on this grid, not that movement in continuous space is impossible.
function path(zone,start,end){
  const rows=zone.hazards.filter(v=>v.d>start.d&&v.d<end.d);
  if(!rows.length)return [end];
  let states=[{...start,cost:0,via:[]}];
  const n=Math.ceil(end.d-start.d);
  for(let i=1;i<=n;i++){
    const d=start.d+(end.d-start.d)*i/n;
    const next=[];
    for(let j=-17;j<=17;j++){
      const x=j/2;
      if(rows.some(p=>Math.hypot(p.x-x,p.d-d)<2))continue;
      let best;
      for(const from of states){
        const delta=Math.abs(from.x-x);
        if(delta>1.01)continue;
        const cost=from.cost+delta+.01*Math.abs(x-end.x);
        if(!best||cost<best.cost)best={x,d,cost,from};
      }
      if(best)next.push(best);
    }
    states=next;
  }
  let node=states.filter(v=>Math.abs(v.x-end.x)<.7).sort((a,b)=>a.cost-b.cost)[0];
  if(!node)throw Error('No steering route found. Check hazard clearance at distance '+end.d);
  const route=[];
  for(;node.from;node=node.from)route.push({x:node.x,d:node.d});
  return route.reverse();
}

// Enumerate physical switch presses rather than mutating the game state.
export function lampKeys(lights){
  for(let mask=1;mask<16;mask++){
    let candidate=lights;
    const keys=[];
    for(let i=0;i<4;i++)if(mask&(1<<i)){
      candidate^=[12,14,7,3][i];
      keys.push('Digit'+(i+1));
    }
    if(candidate===15)return keys;
  }
  throw Error('No lamp solution');
}

export function traceZone(zone,items=[]){
  const context={player:{items:[...items]},local:{},checkpoint(){}};
  const actions=[];
  for(const [i,g] of zone.goals.entries()){
    // Browser verification reopens each checkpoint. Recreate the same
    // inactive vehicle and require a fresh launch after every restore.
    const {state:p,step}=encounter(zone,context);
    const prefix=zone.id+' goals['+i+'] ';
    let route;
    try{route=path(zone,p,g);}catch(e){throw Error(prefix+e.message);}
    const walk=zone.mode==='walk';
    let next=0;
    const solution=g.kind==='lanterns'?lampKeys(p.lights):[];
    for(let t=0;p.index===i;t++){
      if(t>30000||p.failed)throw Error(prefix+(p.failed||'timeout')+' near '+p.d.toFixed(2)+' after '+t+' ticks');
      while(next+1<route.length&&p.d>=route[next].d-.4)next++;
      const keys=[];
      function axis(v,a,b){if(Math.abs(v)>.075)keys.push(v<0?a:b);}
      axis(route[next].x-p.x,'ArrowLeft','ArrowRight');
      if(walk)axis(g.d-p.d,'ArrowDown','ArrowUp');
      else if(!p.active)keys.push('ArrowUp');
      else if(zone.mode==='glide')axis(g.h-p.h,'ArrowDown','ArrowUp');
      if(['strike','use','beacon','house'].includes(g.kind))keys.push('Space');
      if(g.kind==='duel')keys.push(p.phase==='stunned'?'Space':'ShiftLeft');
      if(g.kind==='lanterns'&&p.near&&solution.length)keys.push(solution.shift());
      step(new Set(keys));
      const prior=actions.at(-1);
      if(prior&&prior.goal===i&&String(prior.keys)===String(keys))prior.ticks++;
      else actions.push({goal:i,keys,ticks:1});
    }
  }
  return {actions,items:context.player.items};
}

export async function verify(folder,{snapshot=true}={}){
  const requirements={};
  const data=readJourney(folder,{requirements}),revision=digest(data);
  if(requirements.minimumSeconds){
    let ticks=0,items=[];
    for(let id=data.start;id;){
      const zone=data.zones.find(s=>s.id===id);
      const trace=traceZone(zone,items);
      items=trace.items;
      ticks+=trace.actions.reduce((sum,a)=>sum+a.ticks,0);
      id=zone.next;
    }
    if(ticks<60*requirements.minimumSeconds)
      throw Error('Route lasts '+(ticks/60).toFixed(1)+' seconds. Need at least '+requirements.minimumSeconds+' seconds. Extend forward distances with meaningful objectives, allowing 6.6 units/second sailing.');
  }
  const {directory}=build(folder),out=dirname(directory);
  const routes=new Map(Object.entries(readGame(directory)).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
  const {chromium}=await import('playwright-core');
  const {server,url}=await listen(routes);
  let app,page,where='startup';
  const results=[],traces={};
  try{
    app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
    page=await app.newPage({viewport:{width:1100,height:640},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const open=async(id)=>{
      await page.waitForFunction(id=>window.report?.errors.length||window.report?.ready&&window.Studio?.campaign?.id===id,id,{timeout:12000});
      const state=await page.evaluate(()=>{if(report.errors.length)throw Error(report.errors[0].message);return statusGame();});
      if(errors.length)throw Error(errors[0]);
      return state;
    };
    const input=async(keys,n)=>{
      for(const key of keys)await page.keyboard.down(key);
      try{await page.evaluate(n=>studioStep(n),n);}
      finally{for(const key of keys)await page.keyboard.up(key);}
    };
    const travel=async(key,id)=>{
      const nav=page.waitForEvent('framenavigated',{timeout:8000});
      await input([key],1).catch(e=>{if(!e.message.includes('context'))throw e;});
      await nav;
      return open(id);
    };
    await page.goto(url+'index.html?inspect');
    let items=[];
    for(let id=data.start;id;){
      const spec=data.zones.find(s=>s.id===id);
      where=id+' arrival';
      const initial=await open(id);
      if(initial.index||String(initial.bag)!==String(items))throw Error('Unexpected arrival state');
      await page.screenshot({path:join(out,id+'-start.png')});
      if(spec.mode!=='walk'){
        await input(['ArrowUp',spec.goals[0].x>=0?'ArrowLeft':'ArrowRight'],Math.ceil(spec.goals[0].d/.1)+5);
        const attempt=await open(id);
        if(!attempt.failed||attempt.index)throw Error('Expected missed first target or collision');
        const retry=await travel('KeyR',id);
        if(retry.failed||retry.index||retry.d!==0)throw Error('Retry failed');
      }
      const trace=traceZone(spec,items);
      traces[id]=trace.actions;
      writeFileSync(join(out,'inputs.json'),JSON.stringify(traces));
      let ticks=0;
      for(const [j,a] of trace.actions.entries()){
        where=id+' goals['+a.goal+'] action '+j+' tick '+ticks;
        await input(a.keys,a.ticks);
        ticks+=a.ticks;
        if(trace.actions[j+1]?.goal===a.goal)continue;
        const state=await open(id);
        if(state.index!==a.goal+1||state.failed)throw Error('Expected objective completion '+JSON.stringify(state));
        await page.reload();
        const restored=await open(id);
        if(restored.index!==state.index||String(restored.bag)!==String(state.bag))throw Error('Progress changed on reload');
      }
      const end=await open(id);
      if(!end.cleared||String(end.bag)!==String(trace.items))throw Error('Reward or exit mismatch');
      items=trace.items;
      results.push({zone:id,goals:end.index,ticks,items});
      await page.screenshot({path:join(out,id+'-end.png')});
      const arrival=await travel('Enter',spec.next??data.start);
      if(!spec.next&&(arrival.index||arrival.bag.length))throw Error('Replay retained progress');
      id=spec.next;
    }
    if(digest(readJourney(folder))!==revision)throw Error('Source changed during test');
    archive(directory,join(out,'player.zip'));
    if(snapshot)saveJourney(folder,data,'journey.verified.json');
    return {revision,results,out};
  }catch(error){
    await page?.screenshot({path:join(out,'failure.png'),timeout:3000}).catch(()=>{});
    throw Error(where+' '+error.message+' at '+out);
  }finally{server.close();await app?.close();}
}

export async function journeyCommand(command,folder,a,b){
  if(command==='test')return verify(folder);
  if(command==='replace')return revise(folder,a,JSON.parse(readFileSync(resolve(b),'utf8')));
  if(command==='restore')return revise(folder,a);
  const data=readJourney(folder,{review:command!=='zone'});
  if(command==='check')return {revision:digest(data),zones:data.zones.map(s=>s.id)};
  if(command==='zone'){
    const zone=data.zones.find(s=>s.id===a);
    if(!zone)throw Error('Unknown zone');
    return {revision:digest(data),zone,incoming:data.zones.filter(s=>s.next===a).map(s=>s.id)};
  }
  throw Error('Use journey check, test, zone, replace or restore');
}

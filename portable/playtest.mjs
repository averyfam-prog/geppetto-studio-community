import {z} from 'zod';
import {readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {browser} from './config.mjs';
import {build} from './project.mjs';
import {listen,readGame} from './server.mjs';

const coord=z.number().int().min(0).max(4096);
const ticks=z.number().int().min(1).max(600);
const label=z.string().min(1).max(120);
export const routeSchema=z.array(z.union([
  z.object({wait:ticks}).strict(),
  z.object({tap:z.tuple([coord,coord]),mobile:z.tuple([coord,coord]).optional()}).strict(),
  z.object({button:label}).strict(),
  z.object({key:z.string().regex(/^(Key[A-Z]|Digit[0-9]|Space|Arrow(Up|Right|Left|Down))$/),ticks}).strict(),
  z.object({text:label}).strict(),
  z.object({stage:z.number().int().min(0)}).strict()
])).min(1).max(80).refine(rows=>rows.some(r=>r.text||r.stage!==undefined),'Include an assertion');

export async function playtest(folder,steps){
  if(!steps){
    const path=join(folder,'playtest.json'),s=lstatSync(path);
    if(!s.isFile()||s.size>32768)throw Error('Use a regular playtest.json up to 32 KiB');
    steps=JSON.parse(readFileSync(path,'utf8'));
  }
  steps=routeSchema.parse(steps);
  const {chromium}=await import('playwright-core');
  const {directory,warnings}=build(folder);
  const files=new Map(Object.entries(readGame(directory)).map(([name,data])=>['/'+name,{data,type:name.split('.').pop()}]));
  const {server,url}=await listen(files);
  let app,timeout;
  try{
    app=await chromium.launch({executablePath:browser(),headless:true,chromiumSandbox:true});
    timeout=setTimeout(()=>app.close().catch(()=>{}),110000);
    const runs=[];
    for(const [width,height] of [[960,620],[390,844]]){
      const page=await app.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      const errors=[];
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
      await page.goto(url+'index.html?inspect&seed=42');
      await page.waitForFunction(()=>window.report?.ready||window.report?.errors?.length,null,{timeout:35000});
      const step=n=>page.evaluate(n=>window.studioStep(n),n);
      await step(2);
      let i=0;
      for(const action of steps){
        ++i;
        try{
          if(action.key){
            await page.keyboard.down(action.key);
            await step(action.ticks);
            await page.keyboard.up(action.key);
          }
          if(action.button){
            const b=page.getByRole('button',{name:action.button,exact:true});
            if(width===390)await b.tap();else await b.click();
          }
          if(action.tap){
            if(width===390)await page.touchscreen.tap(...(action.mobile??action.tap));
            else await page.mouse.click(...action.tap);
          }
          if(action.text&&!(await page.locator('body').innerText()).includes(action.text))throw Error('Missing visible text '+action.text);
          if(action.stage!==undefined&&action.stage!==await page.evaluate(()=>window.quest?.stage))throw Error('Expected stage '+action.stage);
          await step(action.wait??1);
          const error=errors[0]??await page.evaluate(()=>window.report.errors[0]);
          if(error)throw Error(JSON.stringify(error));
        }catch(e){throw Error(width+'px action '+i+' '+e.message.slice(0,300));}
      }
      const screenshot=resolve(directory,'..','playtest-'+width+'.png');
      await page.screenshot({path:screenshot});
      runs.push({width,height,steps:i,screenshot});
      await page.close();
    }
    return {runs,warnings};
  }finally{clearTimeout(timeout);await app?.close();server.close();}
}

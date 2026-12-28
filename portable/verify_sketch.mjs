// Optional browser perturbation benchmark for the six repeatable sketch examples.
import {chromium} from 'playwright-core';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {browser as executable} from './config.mjs';
import {init,build} from './project.mjs';

const out=mkdtempSync(join(tmpdir(),'studio-sketch-'));
const folder=join(out,'game');
init(folder,'workshop');
const {directory}=build(folder);
const browser=await chromium.launch({executablePath:executable(),headless:true,chromiumSandbox:true});
try{
 const page=await browser.newPage();
 await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
 const stats=await page.evaluate(()=>{
  const tools=sketchTools(),{examples,draw}=practiceDrawings();
  const sheet=document.createElement('canvas');sheet.width=320;sheet.height=240;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  const output={};
  for(const kind of ['jitter','gaps','hidden feet','overlap']){
    let correct=0,review=0,refused=0,wrong=0;
    const byTemplate=examples.map(([name])=>({name,hits:0,miss:0,abstain:0}));
    for(let i=0;i<examples.length;i++){
      for(let seed=1;seed<=40;seed++){
        draw(ctx,i,seed,1+seed%6*.5,seed%2===0);
        ctx.fillStyle='white';
        if(kind==='gaps'){
          ctx.fillRect(0,55+seed,320,5);
          ctx.fillRect(0,118+seed,320,6);
          ctx.fillRect(87+seed,0,4,240);
        }
        if(kind==='hidden feet')ctx.fillRect(0,118+seed,320,120);
        if(kind==='overlap'){
          const y=i===4?142:i===3?130:160;
          const copy=document.createElement('canvas');copy.width=320;copy.height=240;
          copy.getContext('2d').drawImage(sheet,0,0);
          ctx.fillRect(0,y,320,240-y);
          ctx.globalCompositeOperation='multiply';
          ctx.drawImage(copy,0,y,160,240-y,40,y,160,240-y);
          ctx.drawImage(copy,160,y,160,240-y,120,y,160,240-y);
          ctx.globalCompositeOperation='source-over';
        }
        const result=tools.read(ctx.getImageData(0,0,320,240));
        if(result.error){refused++;byTemplate[i].abstain++;}
        else if(result.detected===examples[i][1]){correct++;byTemplate[i].hits++;}
        else{wrong++;byTemplate[i].miss++;}
        if(result.uncertain)review++;
      }
    }
    output[kind]={correct,wrong,refused,review,byTemplate};
  }
  return output;
 });
 for(const [kind,{correct,wrong,refused,review}] of Object.entries(stats)){
   console.log(kind,{correct,wrong,refused,review});
 }
 const path=join(out,'results.json');
 writeFileSync(path,JSON.stringify(stats,null,2));
 console.log(path);
}finally{await browser.close();}

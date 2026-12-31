import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {gameAudio} from '../assets/audio.js';

const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  const page=await app.newPage({offline:true});
  await page.addScriptTag({content:'window.mixer='+gameAudio.toString()});
  const data=await page.evaluate(async()=>{
    const rate=24000;
    async function render(mood,seed,seconds,effect){
      const context=new OfflineAudioContext(2,rate*seconds,rate);
      const a=window.mixer({seed,context});
      await a.unlock();
      if(effect){
        a.mute();if(a.fx(effect))throw Error('Muted trigger accepted');
        a.mute(false);
        for(let i=0;i<60;i++)a.fx(effect,{pan:.8});
        if(a.status().voices>40)throw Error('Exceeded effect budget');
      }else{
        a.mood(mood);
        a.music('ambient');
      }
      const buffer=await context.startRendering();
      const channels=[];
      for(let j=0;j<2;j++){
        const samples=buffer.getChannelData(j);
        let sum=0,peak=0,step=0;
        const blocks=[];
        for(let i=0;i<samples.length;i++){
          const x=samples[i];
          if(!Number.isFinite(x))throw Error('Invalid waveform');
          sum+=x*x;peak=Math.max(peak,Math.abs(x));
          if(i)step=Math.max(step,Math.abs(x-samples[i-1]));
          if((i+1)%rate===0){blocks.push(Math.sqrt(sum/rate));sum=0}
        }
        channels.push({peak,step,min:Math.min(...blocks),mean:blocks.reduce((a,b)=>a+b)/seconds});
      }
      a.dispose();return channels;
    }
    const sea=await render('sea',42,90),quiet=await render('dialogue',42,90);
    const effects={};
    for(const name of ['cannon','deck','gravel','grass','parry','slash','splinter','dock','trade'])
      effects[name]=await render(null,42,1,name);
    return {sea,quiet,effects};
  });
  for(const ch of data.sea)assert.ok(ch.min>.0001&&ch.peak<1&&ch.step<.2);
  assert.ok(data.quiet[0].mean<data.sea[0].mean);
  for(const [left,right] of Object.values(data.effects)){
    assert.ok(right.mean>left.mean&&right.peak<1);
  }
  console.log(JSON.stringify(data));
}finally{await app.close()}

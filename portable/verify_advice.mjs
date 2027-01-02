import assert from 'node:assert/strict';
import {init} from './project.mjs';
import {preview} from './preview.mjs';
import {browser} from './config.mjs';
import {chromium} from 'playwright-core';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {unzipSync} from 'fflate';
import {characterPreview} from './character-preview.mjs';
import {samplePose} from '../assets/pose.js';
const root=mkdtempSync('evidence/advice-'),folder=join(root,'world');
console.log(root);
assert.equal(samplePose([{tick:0,pose:{wing1:[0,0,0]}},{tick:10,pose:{wing1:[0,0,1]}}],5).wing1[2],.5);
const image=await characterPreview({file:{name:'tern',format:'studio-character',kind:'creature',version:1,definition:{body:'bird',moves:['fly']}}});
writeFileSync(join(root,'tern.png'),Buffer.from(image.png,'base64'));
init(folder,'world');
writeFileSync(join(folder,'entry.js'),`Studio.start(ctx=>{
  const kind='mistake';
  for(let i=0;i<20;i++){
    try{Studio.wildlife({kind})}catch{}
  }
  Studio.wildlife({kind:['fish'][0]}).dispose();
  return ()=>{};
})`);
const second=join(root,'modules');
init(second,'world');
const config=join(second,'studio.json');
writeFileSync(config,JSON.stringify({...JSON.parse(readFileSync(config)),modules:['flock.js']}));
writeFileSync(join(second,'entry.js'),"import {check} from './flock.js';Studio.start(()=>{check('invalid');return ()=>{}})");
writeFileSync(join(second,'flock.js'),"export function check(kind){\n try {Studio.wildlife({kind})}catch{}\n}");
const {url,server}=await preview({folders:[folder,second],watch:false});
const app=await chromium.launch({executablePath:browser()});
try{
  const [state,other]=await (await fetch(url+'state.txt')).json();
  const base=url+state.history[0].id+'/';
  const p=await app.newPage();
  await p.goto(base+'index.html?inspect');await p.waitForFunction(()=>window.report?.ready);
  const hints=await p.evaluate(()=>window.studioAdvice);
  console.log(hints);
  assert.equal(hints.length,1);
  assert.equal(hints[0].line,4);
  assert(!JSON.stringify(hints).includes('mistake'));
  const offline=unzipSync(new Uint8Array(await (await fetch(base+'offline.zip')).arrayBuffer()));
  assert(!Buffer.from(offline['engine.js']).includes('studioAdvice'));
  assert.deepEqual(await p.evaluate(()=>report.errors),[]);
  await p.goto(url+other.history[0].id+'/index.html?inspect');
  await p.waitForFunction(()=>window.report?.ready);
  const [hint]=await p.evaluate(()=>window.studioAdvice);
  console.log(hint);
  assert.equal(hint.file,'flock.js');assert.equal(hint.line,2);
}finally{await app.close();server.close()}

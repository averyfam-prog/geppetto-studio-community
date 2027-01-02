import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdtempSync,readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {python,browser,root} from './config.mjs';
import {build,init,testGame,payloadDigest,exportTested} from './project.mjs';
import {listen,readGame} from './server.mjs';
const dir=mkdtempSync('evidence/transfer-'),folder=join(dir,'game'),store=join(dir,'store');
console.log(dir);
const command=(...args)=>JSON.parse(execFileSync(python,['-I','-B',join(root,'portable/package_game.py'),...args]));
const {gameId}=init(folder,'voyage',{description:true});
mkdirSync(join(dir,'other'));
const path=join(folder,'game.json'),spec=JSON.parse(readFileSync(path));
const builds=[];
for(const gold of [100,150]){
  writeFileSync(path,JSON.stringify({...spec,economy:{startingGold:gold}}));
  const result=build(folder);
  await testGame(result.directory);
  const file=join(dir,gold+'.zip'),copy=join(dir,'other',gold+'.zip');
  exportTested(result.directory,file);
  copyFileSync(file,copy);
  const manifest=command('verify',copy);
  assert.equal(manifest.payloadSHA256,result.payloadSHA256);
  const installed=command('install',copy,store);
  assert.equal(payloadDigest(join(installed.folder,'game')),result.payloadSHA256);
  builds.push(installed);
}
assert.equal(command('rollback',store,gameId).current,builds[0].current);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const [i,installed] of builds.entries()){
    const game=join(installed.folder,'game');
    const routes=new Map(Object.entries(readGame(game)).map(([file,data])=>['/path/sub/'+file,{data,type:file.split('.').pop()}]));
    const {server,url}=await listen(routes);
    try{
      for(const link of [pathToFileURL(join(game,'index.html')).href,url+'path/sub/index.html']){
        const page=await app.newPage({offline:link.startsWith('file:')});
        await page.goto(link+'?inspect&seed=42');
        await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
        const gold=await page.evaluate(()=>{studioStep(30);return window.gameState.gold;});
        assert.equal(gold,100+i*50);
        assert.deepEqual(await page.evaluate(()=>report.errors),[]);
        await page.close();
        console.log(i,link.startsWith('file:')?'offline':'nested',gold);
      }
    }finally{server.close();}
  }
}finally{await app.close();}

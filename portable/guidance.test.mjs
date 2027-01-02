import test from 'node:test';
import assert from 'node:assert/strict';
import {characterTool as run} from './character-tools.mjs';
import {init} from './project.mjs';
import {focus} from './focus.mjs';
import {sourceReport,summarize} from './source-report.mjs';
import {validate} from './author.mjs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';

test('agent package revision, pose, edit and validation use the same rig',()=>{
  const bird=run('create',{definition:{species:'tern',body:'bird'}});
  assert.ok(bird.valid);
  const raised=run('pose',{...bird,tick:0,pose:{wing0:[0,0,.3]}});
  assert.ok(raised.valid);
  assert(!run('edit',{...raised,revision:bird.revision,patch:{name:'stale'}}).valid);
  assert(!run('pose',{...bird,tick:2,pose:{missing:[0,0,0]}}).valid);
  const edit=run('edit',{...raised,patch:{definition:{head:1.3}}});
  assert.equal(run('test',edit).ticks,180);
  const file=JSON.parse(run('export',edit).json);
  assert.deepEqual(run('validate',{file}).file,edit.file);
  assert.equal(run('library',{items:[file]}).items[0].revision,edit.revision);
  assert.ok(run('test',{file:{skeleton:'biped'}}).valid);
});
test('feedback uses the current revision, groups duplicates and keeps all locations',()=>{
  const dir=join(mkdtempSync(join(tmpdir(),'studio-check-')),'sample');
  init(dir,'world');
  const text="const {controls}=Studio;controls.define('one',{});controls.define('two',{})";
  writeFileSync(join(dir,'entry.js'),text);
  const report=sourceReport(dir),full=validate(dir);
  assert.deepEqual(report.findings,full.findings);
  assert.equal(report.findings.length,2);
  assert.equal(summarize(report.findings).length,1);
  assert.match(focus(dir),/GS102/);
  writeFileSync(join(dir,'entry.js'),"const controls={define(){}};controls.define('one',{})");
  const current=sourceReport(dir);
  assert.notEqual(current.revision,report.revision);
  assert.equal(current.findings.length,0);
});
test('report Workshop edit timing',()=>{
 const dir=join(mkdtempSync(join(tmpdir(),'studio-timing-')),'workshop');
 init(dir,'workshop');
 const times=[],path=join(dir,'entry.js'),base=readFileSync(path,'utf8');
 for(let i=0;i<=30;i++){
   writeFileSync(path,base+'\n// edit '+i);
   const t=performance.now();
   const r=sourceReport(dir);
   const duration=performance.now()-t;
   if(!i)console.log('Workshop first ms',duration,'findings',r.findings.map(f=>f.id));
   else times.push(duration);
 }
 console.log('Workshop p95 ms',times.sort((a,b)=>a-b)[28]);
});

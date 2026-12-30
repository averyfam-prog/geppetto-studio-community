import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {welcomeResult} from './onboarding.mjs';
import {version} from './config.mjs';

test('welcome is local to the kit and agent and defers on failed checks',t=>{
  const base=mkdtempSync(join(tmpdir(),'onboard-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const status={version,count:3,report:{version,ready:true,browser:'browser'}};
  const run=(opts={},id='agent')=>welcomeResult(base,id,status,opts);
  assert.throws(()=>run({},'../bad'));
  status.report.ready=false;
  assert.equal(run().ready,false);
  status.report.ready=true;
  assert(run({live:version,choices:'story,race'}).stale);
  assert.equal(readdirSync(base).length,0);
  assert.equal(run({live:version,choices:'voyage,race,story,skirmish'}).kind,'first');
  assert.equal(run().message,'');
  assert.equal(run({replay:true}).kind,'replay');
  assert.equal(run({skip:true},'second').kind,'skip');
  assert.equal(run({},'second').kind,'quiet');
  writeFileSync(join(base,'.studio-welcome-agent.json'),JSON.stringify({version:'older'}));
  assert.equal(run().kind,'upgrade');
  assert.equal(run().kind,'quiet');
});

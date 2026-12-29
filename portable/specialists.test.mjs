import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {root} from './config.mjs';
import {specialists,specialist,teamSetup,specialistCommand} from './specialists.mjs';

test('role catalog is concise, complete and restricted to known IDs',()=>{
  const cards=specialists();
  assert.equal(new Set(cards.map(c=>c.id)).size,9);
  for(const {id,name,summary} of cards){
    assert(name&&summary);
    assert(specialist({id}).startsWith('# '+name+'\n\n'+summary+'\n\n'));
  }
  for(const id of ['../README','__proto__','constructor','qa.md','QA','']){
    assert.throws(()=>specialist({id}));
  }
  assert.match(specialist({id:'qa'}),/replayCheck\.verified/);
});

test('solo preserves the intended responsibilities without claiming independent QA',()=>{
  for(const delegation of ['unknown','unavailable']){
    const plan=teamSetup({team:'full',delegation});
    assert.equal(plan.mode,'solo');
    assert.deepEqual(plan.assignments,[{owner:'self',roles:specialists().map(c=>c.id)}]);
    assert.match(plan.workflow.join(' '),/self-review/);
  }
  assert.equal(teamSetup().mode,'solo');
  assert.equal(teamSetup({team:'solo',delegation:'available'}).mode,'solo');
});

test('automatic scales by scope and budget and keeps QA separate',()=>{
  for(const [scope,budget,mode] of [['fix','expanded','solo'],['game','lean','solo'],['game','balanced','small'],['feature','balanced','small'],['game','expanded','full']]){
    const plan=teamSetup({scope,budget,delegation:'available'});
    assert.equal(plan.mode,mode);
    assert.equal(plan.proposalOnly,true);
    assert.equal(plan.assignments.length,{solo:1,small:3,full:9}[mode]);
    if(mode!=='solo')assert.deepEqual(plan.assignments.filter(a=>a.roles.includes('qa')),[{owner:'qa',roles:['qa']}]);
  }
});

test('launcher and planner agree and reject invalid options',()=>{
  const run=(...args)=>execFileSync(process.execPath,[join(root,'portable/studio.mjs'),...args],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(run('specialists')),specialists());
  assert.equal(run('specialist','qa').trim(),specialist({id:'qa'}));
  assert.deepEqual(JSON.parse(run('team-setup','automatic','--scope=game','--delegation=available','--budget=expanded')),
    teamSetup({scope:'game',budget:'expanded',delegation:'available'}));
  for(const args of [['solo','full'],['--budget=free'],['--launch'],['--delegation=true'],['manager']]){
    assert.throws(()=>specialistCommand('team-setup',args));
  }
});

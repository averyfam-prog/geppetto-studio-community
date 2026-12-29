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

const propose=(signals=[],options={})=>teamSetup({scope:'game',delegation:'available',signals,...options});
test('automatic starts and returns solo and reserves full teams for complex games',()=>{
  assert.equal(propose().mode,'solo');
  assert.equal(propose([],{budget:'expanded'}).mode,'solo');
  assert.equal(propose(['complex']).mode,'solo');
  assert.equal(propose(['complex'],{scope:'feature',budget:'expanded'}).mode,'solo');
  assert.equal(propose(['complex'],{budget:'expanded'}).assignments.length,9);
  for(const team of ['small','solo','full'])assert.equal(propose(['regression'],{team}).mode,team);
});

test('automatic keeps one author and isolates only requested reviewers',()=>{
  for(const signal of ['repeated-failure','independent-check','regression']){
    const plan=propose([signal,'regression']);
    assert.equal(plan.mode,'targeted');
    assert.equal(plan.proposalOnly,true);
    assert.deepEqual(plan.assignments,[{owner:'self',roles:['producer','gameplay-engineer']},{owner:'qa',roles:['qa']}]);
  }
  for(const [signal,role] of [['visual','visual-inspector'],['playability','playability-reviewer']]){
    const plan=propose([signal]);
    assert.deepEqual(plan.assignments.map(a=>a.owner),['self',role]);
    assert.match(plan.workflow.join(' '),/self-review/);
  }
  assert.equal(propose().assignments.length,1);
});

test('review priority, budget and isolation fallback are explicit',()=>{
  const signals=['playability','visual','regression'];
  const plan=propose(signals);
  assert.deepEqual(plan.assignments.map(a=>a.owner),['self','qa','visual-inspector']);
  assert.deepEqual(plan.deferred,['playability-reviewer']);
  assert.equal(propose(signals,{budget:'expanded'}).assignments.length,4);
  assert.equal(propose(signals,{budget:'lean'}).mode,'solo');
  for(const delegation of ['unknown','unavailable']){
    const p=propose(signals,{delegation});
    assert.equal(p.mode,'solo');
    assert(p.assignments[0].roles.includes('visual-inspector'));
    assert.match(p.workflow.join(' '),/self-review/);
  }
  assert.throws(()=>propose(['other']));
});

test('launcher and planner agree and reject invalid options',()=>{
  const run=(...args)=>execFileSync(process.execPath,[join(root,'portable/studio.mjs'),...args],{encoding:'utf8'});
  assert.deepEqual(JSON.parse(run('specialists')),specialists());
  assert.equal(run('specialist','qa').trim(),specialist({id:'qa'}));
  assert.deepEqual(JSON.parse(run('team-setup','automatic','--scope=game','--delegation=available','--budget=expanded')),
    teamSetup({scope:'game',budget:'expanded',delegation:'available'}));
  assert.deepEqual(JSON.parse(run('team-setup','automatic','--scope=game','--delegation=available','--signals=visual,regression')),
    propose(['visual','regression']));
  for(const args of [['--signals=bogus'],['solo','full'],['--budget=free'],['--launch'],['--delegation=true'],['manager']]){
    assert.throws(()=>specialistCommand('team-setup',args));
  }
});

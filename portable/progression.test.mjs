import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeObjective} from './acceptance.mjs';
const base={id:'home',field:'state.done',feedback:'Home'};
const box=(x,y=0,size=.1,parents=[])=>({position:[x,y,0],min:[x-size,y-size,-size],max:[x+size,y+size,size],parents});
const sample=(on,bad='')=>({ok:true,build:'fixture',rows:[0,1,2,3,4].map(tick=>{
 const x=on&&bad!=='stationary'?tick:0;
 const objects={crate:box(x,bad==='rim'?1.5:0,.1,on&&tick&&bad!=='detached'?['truck']:[]),truck:box(x),home:box(4,0,1.5)};
 if(bad==='missing')delete objects.crate;
 return {seed:137,tick,segment:0,input:on&&tick>0,text:on&&tick===4?'Home':'',state:{done:on&&tick===4},frames:[{tick,objects}]};
})});
for(const [name,kinds] of [['stationary',['approach','reach']],['rim',['inside']],['detached',['attach','loaded']]]){
 test('independent proof '+name,()=>{
  const rule={...base,physical:kinds.map(kind=>({kind,actor:'crate',target:name==='detached'?'truck':'home',ticks:kind==='inside'?2:1}))};
  const idle=sample(false);
  assert.equal(gradeObjective(rule,sample(true,name),idle).status,'failed');
  assert.equal(gradeObjective(rule,sample(true),idle).status,'verified');
  assert.equal(gradeObjective(rule,sample(true,'missing'),idle).status,'unverified');
  assert.equal(gradeObjective(rule,sample(true),{...idle,ok:false}).status,'unverified');
 });
}
test('clue, presentation and verdict must be observed in order',()=>{
 const story=['pinned','presented','verdict'].map(text=>({text,field:'state.'+text,value:true}));
 const active=sample(true),idle=sample(false);
 for(const [i,r] of story.entries()){
  const row=active.rows[i+1];row.text=r.text;row.state[r.text]=true;
 }
 const grade=()=>gradeObjective({...base,story},active,idle).status;
 assert.equal(grade(),'verified');
 active.rows[2].state.presented=false;
 assert.equal(grade(),'failed');
});
test('a late input cannot explain prior movement and a reload breaks physical continuity',()=>{
  const rule={...base,physical:[{kind:'approach',actor:'crate',target:'home'}]};
  const active=sample(true),idle=sample(false);
  active.rows.forEach((r,i)=>r.input=i===4);
  assert.equal(gradeObjective(rule,active,idle).status,'unverified');
  active.rows[4].segment=idle.rows[4].segment=1;
  assert.notEqual(gradeObjective(rule,active,idle).status,'verified');
});

import {assembly} from './assembly.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const design={"bodies":[{"id":"truck","fixed":true,"x":0,"y":0.25,"size":[0.1,0.1,0.1]},{"id":"load","mass":2,"x":4,"y":0.25,"size":[0.5,0.5,0.5],"material":"iron"}],"links":[{"id":"rope","path":["truck","load"],"length":4.2}]};
test('towing builds tension, break interrupts and save resets trajectory',()=>{
 const a=assembly({design});
 const run=()=>Array.from({length:150},(_,i)=>{if(i<110)a.winch('rope',-1.8);a.step();return [a.body('load').x,a.links.get('rope').load];});
 const first=run();assert(first[0][1]===0&&first.some(r=>r[1]>1)&&first.at(-1)[0]<1.5);
 assert.equal(a.trace.length,120);a.release('rope');assert.equal(a.links.get('rope').load,0);
 a.reset();assert.deepEqual(run(),first);
 const copy=JSON.parse(JSON.stringify(a.save()));copy.links[0].limit=1;
 const broken=assembly({design:copy});for(let i=0;i<50;i++){broken.winch('rope',-2);broken.step();}
 assert.equal(broken.links.get('rope').status,'broken');assert.equal(broken.body('load').x,4);
});
test('counterweight lifts, releases, settles and rejects rim balance',()=>{
 const a=assembly({design:{bodies:[{id:'left',x:0,y:4,fixed:true},{id:'right',x:3,y:4,fixed:true},
 {id:'weight',x:0,y:3,mass:4,material:'iron'},{id:'crate',x:3,y:.5,mass:1,material:'iron'}],
 links:[{id:'cable',path:['weight','left','right','crate'],length:7.5}]}});
 for(let i=0;i<50;i++)a.step();assert(a.body('crate').y>1.5);
 a.release('cable');for(let i=0;i<180;i++)a.step();
 const target=x=>a.inside('crate',{x,y:.5,z:0},[.6,.6,.6],{settled:true});
 assert(target(3));assert(!target(3.5));
});
test('platform passenger, plate, switch, door and rotating boom',()=>{
 const a=assembly({design:{bodies:[{id:'deck',y:.5,fixed:true},{id:'player',y:1.5},
 {id:'door',x:6,fixed:true},{id:'tip',z:-2,y:5,fixed:true},{id:'cargo',z:-2,y:3,material:'iron'}],
 links:[{id:'hook',path:['tip','cargo'],length:2}]}});
 for(let i=0;i<90;i++){
  a.move('deck',[.01,.005,0],['player']);a.door('door',a.switch('door',a.plate('deck')>0),0,1);
  a.boom('tip',{x:0,y:5,z:0},2,i/100);a.step();
 }
 assert(Math.abs(a.body('player').x-.9)<.01);assert.equal(a.body('door').y,1);
 assert(a.body('cargo').x<-.3&&a.body('cargo').y>1);assert.equal(a.lever(4,2,1),8);
});
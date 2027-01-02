import test from 'node:test';
import assert from 'node:assert/strict';
import {company} from './company.js';
test('guards hear, pursue, break sight and resume patrol',()=>{
 const c=company({members:[{id:'guard',x:0,z:0,patrol:[{x:3,z:1}]}],memory:.2});
 const mode=o=>c.step(1/60,o)[0].mode;
 assert.equal(mode({sound:{x:10,z:0}}),'investigate');
 assert.equal(mode({threat:{x:1,z:0}}),'chase');
 for(let i=0;i<15;i++)mode({});
 assert.equal(mode({}),'patrol');
});
test('alternative bridge approaches, blocked stalls, recovery and identity',()=>{
 for(const x of [2,-2]){
 let blocked=true,ack=[];
 const c=company({members:[{id:'cart',x:0,z:2}],lost:3,notify:t=>ack.push(t),
   passable:(_,p)=>!blocked&&(Math.abs(p.z)>.8||Math.abs(p.x-x)<.3),cost:p=>Math.abs(p.z)<1?2:1});
 c.command('escort',{route:[{x,z:2},{x,z:-2}]});
 const leader={x:0,z:-3};
 for(let i=0;i<40;i++)c.step(1/60,{leader});
 const u=c.units[0];assert(u.stall>=40&&u.missing);
 blocked=false;
 for(let i=0;i<360;i++)c.step(1/60,{leader});
 assert(u.separation<1&&u.recoveries===1);assert(ack.some(a=>a.includes('recovered')));
 const copy=c.snapshot();c.lead('cart');c.command('hold');c.restore(JSON.parse(JSON.stringify(copy)));
 assert.deepEqual(c.snapshot(),copy);c.glance('cart');assert.deepEqual(c.snapshot(),copy);
 }
});
test('herd and flanking formations, leader changes and fixed-step costs',()=>{
 for(const n of [4,24,96]){
 const c=company({members:Array.from({length:n},(_,i)=>({id:'m'+i,x:i%8,z:Math.floor(i/8)}))});
 c.command('flank');c.lead('m0');c.resumeLeader();
 const t=performance.now();
 for(let i=0;i<180;i++){
 if(i===90)c.command('recall',{formation:'wedge'});
 c.step(1/60,{leader:{x:0,z:-2}});
 }
 console.log(n,(performance.now()-t)/180,'ms per step');
 assert(c.units.every(u=>Number.isFinite(u.state.x)));
 }
});
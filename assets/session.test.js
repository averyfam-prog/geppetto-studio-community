import {session} from './session.js';
import test from 'node:test';
import assert from 'node:assert/strict';
function setup(record=4){
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const opts={gameId:'evidence',storage,record,story:{nodes:{hearing:[
 {when:{needs:{clue:1}},text:'Proof',choices:[{once:'reward',items:{coins:2},ending:'cleared'}]},
 {text:'Unknown',choices:[{ending:'unresolved'}]}]}}};
 return ()=>session(opts);
}
test('verdict, cross-zone escort, checkpoint persistence and retry design',()=>{
 const create=setup(),s=create();s.control('new');s.checkpoint();
 s.book.apply({once:'find',items:{clue:1},objectives:{search:'done'},flags:{escort:true}});
 s.control('zone','court');s.checkpoint(2);s.design('winch',{length:3});s.control('fail','late');
 s.load(2,{retry:true});assert.equal(s.design('winch').length,3);
 assert.equal(s.zone,'court');assert(s.book.state.flags.escort);
 s.book.choose('hearing',0);assert.equal(s.book.state.ending,'cleared');s.checkpoint(3);
 const other=create();other.load(3);assert(!other.book.choose('hearing',0));assert.equal(other.book.state.items.coins,2);
 other.load(1);other.book.choose('hearing',0);assert.equal(other.book.state.ending,'unresolved');
 other.load(2);assert.equal(other.book.state.items.clue,1);
 const before=other.snapshot();assert.throws(()=>other.restore({...before,parts:{}}));assert.deepEqual(other.snapshot(),before);
});
test('bounded ghost copies, slow motion, paused input, undo and disabled recorder',()=>{
 for(const n of [0,4]){
 const s=setup(n)();s.control('new');s.configure({keys:{KeyE:['KeyF']},muted:true,rate:.5});
 s.mark();s.control('zone','two');s.mark();s.control('zone','three');assert(s.rewind(2));assert.equal(s.zone,'start');
 s.control('pause');assert(!s.tick());s.control('pause');
 let count=0;
 for(let i=0;i<20;i++)s.tick(['KeyF'],k=>{if(k.has('KeyE'))count++;});
 assert.equal(count,10);
 const before=s.snapshot();let frames=0;
 s.ghost((f,c)=>{assert.equal(c,2);f.state.settings.muted=false;frames++;},2);
 assert.equal(frames,n);assert.deepEqual(s.snapshot(),before);s.control('title');assert(!s.tick());
 }
});
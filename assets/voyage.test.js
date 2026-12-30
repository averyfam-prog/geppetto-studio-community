import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange,inReach} from './voyage.js';
import {sailingShip,harbor} from './maritime.js';
import {worldWarnings} from './entry-check.js';
import {village} from './village/index.js';

test('trades conserve inventory and reject invalid purchases',()=>{
  const e=exchange(['A','B'],['cloth','oil']);
  assert(!e.trade(0,0,9));assert(!e.trade(0,0,-1));
  assert(e.trade(0,0,8));assert(!e.trade(1,0,1));
  assert(e.trade(1,0,-8));assert.equal(e.gold,180);
  e.reset();assert.equal(e.used(),0);assert.equal(e.gold,100);
  assert.throws(()=>exchange(['A','A'],['a','b']));
});
test('docks and craft provide bounded, reusable geometry',()=>{
  const a={x:0,z:30},b={x:0,z:45};
  for(const z of [30,37,45])assert(inReach({x:1,z},a,b,2));
  assert(!inReach({x:3,z:37},a,b,2));
  const ship=sailingShip();ship.userData.sails(false);
  assert(!ship.children[0].visible);
  for(const root of [ship,harbor()])root.traverse(m=>{
    if(m.geometry)assert(m.geometry.attributes.position.array.every(Number.isFinite));
  });
});
test('geometry surface and destructured aliases',()=>{
  assert.deepEqual(worldWarnings('const T=Studio.THREE; new T.Shape();new T.ExtrudeGeometry();new T.LineSegments();'),[]);
  assert.match(worldWarnings('const {THREE:T}=Studio;new T.Ghost();')[0],/Ghost/);
});
test('custom terrain retains animated fires, classic opts out',()=>{
  for(const style of ['classic','storybook']){
    const town=village({style,seed:42,rows:2,landscape:false});
    town.group.position.y=1.2;
    assert.equal(!!town.group.getObjectByName('Hearth flame'),style==='storybook');
    const room=town.houses[0];
    assert.equal(town.step(1/60,room.inside),room);
    if(style==='storybook')assert(town.group.getObjectByName('Hearth glow').intensity>0);
    town.dispose();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {recorder,routeSchema} from './navigation.mjs';
test('steer with bounds and a useful stall report',()=>{
 const r=recorder(routeSchema.parse({name:'bend',steps:[{kind:'approach',name:'ford',target:[-1,0],limit:1}]}));
 const row={state:{x:0,z:0,nearestObstacle:'rock'},tick:2};
 assert.deepEqual(r.next(row).keys,['KeyA']);assert.throws(()=>r.next(row),/rock/);
});
test('branch skips forward only',()=>{
 const r=recorder({steps:[{name:'fork',kind:'branch',check:{field:'state.x',op:'eq',value:2},otherwise:'fork'}]});
 assert.throws(()=>r.next({state:{x:0}}),/later/);
});
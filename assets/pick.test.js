import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from './library.js';
import {pick} from './inspect.js';

test('pick preserves order, misses, repeated IDs and partial hits',()=>{
  const items=catalog();
  assert.equal(pick(items,['pine trees','satellite dish','alien pine','wind streaks']),
    '1. spruce-grove [culling]\n2. No match\n3. spruce-grove [culling] | matched only pine\n4. current-lines [motion]');
  assert.equal(pick(items,['cloud bank','wind gust']),'1. valley-fog [shader]\n2. wind-gust [sound]');
  for(const phrase of [[],[' '],['x'.repeat(161)],Array(6).fill('pine')])
    assert.throws(()=>pick(items,phrase));
  for(const item of items)
    assert.equal(pick(items,[item.id]),'1. '+item.id+' ['+item.category+']');
});

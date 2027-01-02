import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup} from './author.mjs';
import {discover} from './discover.mjs';
import {contract} from './contracts.mjs';
test('creative cards resolve exact tested examples',()=>{
 for(const id of ['assembly','transitions','sockets','setting','company','session']){
 const api=lookup('api',id);
 assert.equal(api.id,id);
 assert.equal(api.call,contract('Studio.'+id).call);
 const recipe=lookup('recipes',api.recipe);
 assert.equal(discover(recipe.id).results[0].id,api.recipe);
 }
});
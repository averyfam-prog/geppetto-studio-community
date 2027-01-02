import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three/webgpu';
import {setting,settingsList} from './setting.js';
test('settings keep a walkable central path and release scene ownership',()=>{
 for(const {id} of settingsList)for(const weather of ['clear','fog','rain']){
 const scene=new Scene(),camera=new PerspectiveCamera();
 const s=setting({scene,camera,id,seed:137,weather,scale:2,tier:'light',ground:0x778899,hour:13});
 for(let z=s.spawn.z;z>=s.goal.z;z-=.1)assert(s.walkable(0,z)&&s.ground(0,z)===0);
 s.step(1);s.dispose();assert.equal(scene.children.length,0);
 }
});
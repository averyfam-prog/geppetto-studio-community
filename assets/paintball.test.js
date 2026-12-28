import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Mesh,MeshBasicMaterial,BoxGeometry,Vector3} from 'three/webgpu';
import {player} from './character.js';
import {equipment,paintball} from './paintball.js';

test('flame shots carry the configured impact radius',()=>{
  const {scene,hero,wall,marker}=range();
  marker.dispose();
  for(const radius of [undefined,1,4]){
    const impacts=[];
    const gear=equipment({scene,player:hero,presets:radius?{flame:{radius}}:{},
      onImpact:spec=>impacts.push(spec.radius)});
    gear.select('flame');gear.equip(true);
    for(let i=0;i<24;i++){
      hero.step(1/60);
      gear.step(new Vector3(0,1.4,-4),i===8,[wall]);
    }
    assert.deepEqual(impacts,[radius??2]);
    gear.dispose();
  }
  hero.dispose();
});

test('hammer winds up, hits close cover once per swing and cannot hit at range',()=>{
  const {hero,marker,wall,run}=range();
  marker.select('hammer');
  run(44,true,true);
  assert.equal(marker.state.swings,1);
  assert.equal(marker.state.strikes,0);
  wall.position.z=-1.5;
  run(12,true,true);
  assert.equal(marker.state.strikes,0);
  run(32,true,true);
  assert.equal(marker.state.swings,2);
  assert.equal(marker.state.strikes,1);
  run(10,true,true);
  marker.select('paint');
  run(40,false);
  assert.equal(marker.state.strikes,1);
  marker.reset();
  assert.equal(marker.state.swings,0);
  assert.equal(marker.state.strikes,0);
  marker.dispose();hero.dispose();
});

test('equipment keeps in-flight settings and washes only nearby paint',()=>{
  const {scene,hero,wall,marker,run}=range();
  run(7,true,true);
  marker.select('water');
  run(15);
  assert.equal(scene.children.filter(o=>o.userData.surface===wall).length,1);
  run(1,true,true);
  run(14);
  assert.equal(marker.state.washed,1);
  assert.equal(scene.children.filter(o=>o.userData.surface===wall).length,0);
  assert.throws(()=>marker.select('missing'));
  marker.reset();
  assert.equal(marker.state.name,'paint');
  assert.equal(marker.state.washed,0);
  marker.dispose();hero.dispose();
});

test('custom equipment cadence and force reach the impact callback',()=>{
  const {scene,hero,wall,marker}=range();
  marker.dispose();
  const opts={scene,player:hero};
  assert.throws(()=>equipment({...opts,presets:{water:{speed:NaN}}}),RangeError);
  assert.throws(()=>equipment({...opts,presets:{gravity:{interval:0}}}),RangeError);
  const impacts=[];
  const gear=equipment({...opts,presets:{demolition:{interval:8,force:35,speed:10}},
    onImpact:(spec,hit)=>impacts.push([spec.force,hit.object===wall])});
  gear.select('demolition');gear.equip(true);
  for(let i=0;i<15;i++){
    hero.step(1/60);
    gear.step(new Vector3(0,1.4,-4),true,[wall]);
  }
  assert.deepEqual(impacts,[[35,true],[35,true]]);
  gear.dispose();hero.dispose();
});

function range(){
  const scene=new Scene(),hero=player({character:{meshMode:'adventure',height:2,reach:1.12}});
  const wall=new Mesh(new BoxGeometry(4,3,.05),new MeshBasicMaterial());
  wall.position.set(0,1.5,-4);
  scene.add(hero.group,wall);
  const marker=paintball({player:hero,scene,interval:9,limit:3});
  marker.equip(true);
  function run(count,aim=true,fire=false){
    for(let n=0;n<count;n++){
      hero.step(1/60);
      marker.step(aim?new Vector3(0,1.4,-4):null,fire,[wall]);
    }
  }
  return {scene,hero,wall,marker,run};
}

test('paintball raises both hands, recoils, then returns to rest',()=>{
  const {hero,marker,run}=range();
  run(4,false);
  const hands=()=>['leftHand','rightHand'].map(k=>hero.joints[k].getWorldPosition(new Vector3()).y);
  const rest=hands();
  run(7);
  assert.ok(hands().every((h,i)=>h>rest[i]+.1));
  const pitch=marker.gun.rotation.x;
  run(1,true,true);
  assert.equal(marker.state.shots,1);
  assert.ok(marker.gun.rotation.x>pitch);
  run(20,false);
  assert.equal(marker.state.aim,0);
  assert.equal(marker.state.kick,0);
  assert.equal(marker.state.shots,1);
  marker.dispose();
  assert.equal(marker.gun.parent,null);
  hero.dispose();
});

test('swept paintballs hit thin moving surfaces, keep bounded paint and reset',()=>{
  const {scene,hero,marker,wall,run}=range();
  run(43,true,true);
  run(16,false);
  assert.equal(marker.state.shots,5);
  assert.equal(marker.state.hits,5);
  const marks=()=>scene.children.filter(m=>m.userData.surface===wall);
  assert.equal(marks().length,3);
  const mark=marks()[0],x=mark.matrix.elements[12];
  wall.position.x+=2;
  run(1,false);
  assert.ok(Math.abs(mark.matrix.elements[12]-x-2)<1e-6);
  wall.removeFromParent();
  run(1,false);
  assert.equal(marks().length,0);
  marker.reset();
  assert.equal(marker.state.hits,0);
  assert.equal(marker.gun.visible,false);
  marker.dispose();hero.dispose();
});

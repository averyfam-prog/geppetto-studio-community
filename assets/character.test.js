import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion,Group} from 'three/webgpu';
import {character,player} from './character.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y);
const position=node=>node.getWorldPosition(new Vector3());
const snapshot=rig=>Object.values(rig.joints).map(j=>[...j.position,...j.quaternion]);

for(const skeleton of ['biped','quadruped']){
  test(skeleton+' keeps feet level, clear of the ground and on their own side',()=>{
    for(const legs of [.75,1,1.25]){
      const rig=character({skeleton,legs,width:.8});
      const feet=Object.entries(rig.joints).filter(([id])=>id.endsWith('Foot'));
      assert.equal(feet.length,skeleton==='biped'?2:4);
      const ground=position(feet[0][1]).y;
      const rest=position(rig.joints.head).y;
      for(const input of [{forward:1},{forward:4},{right:-1},{right:1,forward:-1},{crouch:true}]){
        for(let i=0;i<100;i++){
          rig.step(1/60,input);
          for(const [id,foot] of feet){
            const p=position(foot);
            assert.ok(p.y>=ground-1e-8);
            assert.ok(id.startsWith('left')?p.x<0:p.x>0);
            near(Math.abs(foot.getWorldQuaternion(new Quaternion()).w),1);
          }
        }
      }
      assert.ok(position(rig.joints.head).y<rest*.9);
      rig.dispose();
    }
  });
  test(skeleton+' reset reproduces a mixed movement trace',()=>{
    const p=player({character:{skeleton}});
    const start=snapshot(p);
    function run(){
      for(let i=0;i<160;i++) p.step(1/60,{forward:1,steer:.3,sprint:i>60});
      return [snapshot(p),p.group.position.toArray(),{...p.heading}];
    }
    const a=run();
    assert.notDeepEqual(a[0],start);
    p.reset();
    assert.deepEqual(snapshot(p),start);
    assert.deepEqual(run(),a);
    const parent=new Group();
    parent.add(p.group);
    p.dispose();
    assert.equal(parent.children.length,0);
  });
}

test('trot pairs diagonals and gallop has airborne frames',()=>{
  const rig=character({skeleton:'quadruped'});
  const {leftFrontFoot,rightRearFoot,leftRearFoot,rightFrontFoot}=rig.joints;
  const feet=[leftFrontFoot,rightRearFoot,leftRearFoot,rightFrontFoot];
  const ground=position(leftFrontFoot).y;
  const airborne=foot=>position(foot).y>ground+1e-6;
  let distinct=false,flight=false;
  for(let i=0;i<240;i++){
    rig.step(1/60,{forward:1.9});
    if(i<60)continue;
    near(position(leftFrontFoot).y,position(rightRearFoot).y);
    near(position(rightFrontFoot).y,position(leftRearFoot).y);
    if(airborne(leftFrontFoot)!==airborne(rightFrontFoot))distinct=true;
  }
  for(let i=0;i<240;i++){
    rig.step(1/60,{forward:4});
    if(i>60&&feet.every(airborne))flight=true;
  }
  assert.ok(distinct&&flight);
});

test('player preserves diagonal speed and turns independently of strafe',()=>{
  const p=player({walk:2,turn:Math.PI});
  for(let i=0;i<60;i++)p.step(1/60,{forward:1,right:1});
  near(p.group.position.length(),2);
  near(p.heading.dx,0);
  p.reset();
  for(let i=0;i<30;i++)p.step(1/60,{steer:1});
  p.step(.25,{forward:1,crouch:true});
  near(p.group.position.x,.25);
  near(p.group.position.z,0);
  assert.throws(()=>p.step(.1,{right:NaN}));
  assert.throws(()=>character({skeleton:'bird'}));
  assert.throws(()=>character({legs:0}));
});

test('a planted foot stays fixed during steady forward motion',()=>{
  for(const skeleton of ['biped','quadruped']){
    const p=player({character:{skeleton},walk:1});
    const foot=p.joints.leftFoot??p.joints.leftFrontFoot;
    const ground=position(foot).y;
    let last,checks=0;
    for(let i=0;i<240;i++){
      p.step(1/60,{forward:1});
      const point=position(foot);
      if(i>120 && Math.abs(point.y-ground)<1e-9){
        if(last){
          near(last.z,point.z);
          checks++;
        }
        last=point;
      }else last=null;
    }
    assert.ok(checks>30);
  }
});

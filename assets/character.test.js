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

test('moving sword has one timed strike, visible tip and deterministic recovery',()=>{
  for(const meshMode of ['classic','adventure']){
    const p=player({character:{meshMode}});
    function strike(){
      p.reset();
      const hits=[],samples=[];
      for(let i=1;i<=48;i++){
        p.step(1/60,{forward:1,action:{name:'sword',ready:true,attack:i===1}});
        const tip=position(p.bladeTip).sub(p.group.position);
        assert(tip.y>0);
        if(p.melee.contact){hits.push(i);assert(tip.z<-.5);}
        samples.push(tip.toArray());
      }
      assert.deepEqual(hits,[13]);
      assert(p.group.position.z<-1);
      assert(!p.melee.active);
      p.step(1/60);
      assert.equal(p.bladeTip,null);
      return samples;
    }
    assert.deepEqual(strike(),strike());
    p.dispose();
  }
});

test('the seven-tick cut descends across the front and repeats twice per second',()=>{
  const p=player({character:{meshMode:'adventure'}});
  const path=[],hits=[],free=[],twist=[];
  for(let n=1;n<=60;n++){
    p.step(1/60,{action:{name:'sword',attack:true,ready:true}});
    path[n]=position(p.bladeTip);
    free[n]=position(p.joints.leftHand);
    twist[n]=p.joints.spine.rotation.y;
    if(p.melee.contact)hits.push(n);
  }
  assert(path[9].x>1&&path[9].y>2);
  assert(path[16].x< -1&&path[16].y<1);
  for(let n=10;n<=16;n++)assert(path[n].y<path[n-1].y);
  assert(path[12].x>0&&path[13].x<0&&path[13].z< -1.4);
  assert(twist[9]<-.55&&twist[16]>.75);
  assert(free[16].z>free[13].z&&free[13].z>free[9].z);
  assert.deepEqual(hits,[13,43]);
  p.dispose();
});

test('upright carry and cross-body guard stay distinct through walking and recovery',()=>{
  const p=player({character:{meshMode:'adventure'}});
  for(const ready of [false,true])for(const forward of [0,1]){
    for(let i=0;i<80;i++){
      p.step(1/60,{forward,action:{name:'sword',attack:i===20,ready}});
      if(!p.melee.active){
        const dir=position(p.bladeTip).sub(position(p.bladeTip.parent)).normalize();
        if(!ready)near(dir.y,1);
        else{
          assert(dir.x<-.65&&dir.y>.45&&dir.y<.75&&dir.z<-.16);
          const hand=position(p.joints.rightHand),tip=position(p.bladeTip);
          assert(hand.x>0&&tip.x<0&&tip.z<p.group.position.z-.38);
        }
      }
    }
  }
  p.dispose();
});

test('guard bends knees over planted feet, raises the off hand and releases for the cut',()=>{
  const p=player({character:{meshMode:'adventure'}});
  const j=p.joints;
  p.step(1/60,{action:{name:'sword'}});
  const foot=position(j.leftFoot),hip=position(j.pelvis),knee=position(j.leftKnee);
  p.step(1/60,{action:{name:'sword',ready:true}});
  near(position(j.leftFoot).distanceTo(foot),0);
  assert(position(j.pelvis).y<hip.y-.04&&position(j.leftKnee).z<knee.z-.04);
  assert(position(j.leftHand).y>position(j.leftElbow).y+.17);
  assert(position(j.leftHand).z>position(j.rightHand).z);
  p.step(1/60,{action:{name:'sword',ready:true,progress:16/30}});
  assert(position(j.leftHand).z>.2);
  p.dispose();
});

test('walk extends the weight-bearing knee and flexes the free leg without locking',()=>{
  const p=player({character:{meshMode:'adventure'}});
  const j=p.joints,base=position(j.leftFoot).y;
  const angle=new Quaternion(),stance=[],swing=[];
  for(let i=0;i<250;i++){
    p.step(1/60,{forward:1});
    if(i<120)continue;
    const bend=j.leftKnee.quaternion.angleTo(angle)*180/Math.PI;
    (position(j.leftFoot).y-base<1e-6?stance:swing).push(bend);
  }
  assert(stance.length>45&&swing.length>45);
  assert(Math.min(...stance)>3&&Math.min(...stance)<12);
  assert(Math.max(...swing)>52&&Math.max(...swing)<70);
  assert(stance.reduce((a,b)=>a+b,0)/stance.length<24);
  p.dispose();
});

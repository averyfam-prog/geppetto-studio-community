import {InstancedMesh,MeshBasicMaterial,OctahedronGeometry,Matrix4,Object3D} from 'three/webgpu';
import {particles} from '../particles.js';

// All effects run on simulation time without drawing from the gameplay RNG.
export function weatherLayer(group,land,chimneys,seed,weather){
  const clear=weather==='clear',snow=weather==='snow';
  const motes=particles(clear?'dust':weather,{seed,count:clear?110:snow?470:680,
    width:22,height:12,radius:clear?.011:snow?.026:.013,
    color:clear?0xffe5ac:snow?0xfffaff:0xbad3de});
  const smoke=new InstancedMesh(new OctahedronGeometry(1,1),
    new MeshBasicMaterial({color:0xffe2cd,transparent:true,opacity:.095,depthWrite:false}),chimneys.length*7);
  const birds=new InstancedMesh(new OctahedronGeometry(1),
    new MeshBasicMaterial({color:0x43334a}),12);
  smoke.frustumCulled=birds.frustumCulled=false;
  smoke.name='Hearth smoke';birds.name='Swifts';
  group.add(smoke,birds,motes.mesh);
  const tuft=[],matrix=new Matrix4(),object=new Object3D();
  group.traverse(o=>{if(o.name==='Wind grass')tuft.push(o);});
  let time=0;
  const start=land.sun.position.clone();
  function step(dt,focus,inside){
    time+=dt;
    const wind=.78+.28*Math.sin(time*.57)+.16*Math.cos(time*1.9);
    const light=.96+.04*Math.cos(time*.23);
    land.sun.intensity=(clear?4:snow?2.2:1.6)*light;
    land.sun.position.x=start.x+start.z*.06*Math.sin(time*.04);
    land.clouds.rotation.y=time*.003;
    land.fog.density=clear?.0016:snow?.0065:.0045;
    for(const patch of tuft)patch.position.x=.033*wind*Math.sin(time*2.3+patch.parent.position.z);
    motes.mesh.visible=!inside;
    motes.step(dt,{x:focus.x,y:(focus.y??0)+3,z:focus.z},wind,.23*wind);
    let i=0;
    for(const p of chimneys)for(let j=0;j<7;j++){
      const age=(time*.22+j/7+Math.abs(p.x*.17))%1;
      const size=(.23+.64*age)*Math.sin(Math.PI*age);
      smoke.setMatrixAt(i++,matrix.makeScale(size,size*.83,size).setPosition(
        p.x+age*age*(2.3+wind),p.y+age*3.9,p.z+age*.62+Math.sin(age*8+time)*.12));
    }
    smoke.instanceMatrix.needsUpdate=true;
    for(let j=0;j<6;j++)for(const side of [-1,1]){
      const a=time*.16+.09*j;
      object.position.set(33*Math.cos(a)+side*.21,11+j*.38+Math.sin(a*4),-17+26*Math.sin(a)+j*.58);
      object.rotation.z=side*Math.sin(time*9+j)*.62;
      object.scale.set(.3,.048,.11);
      object.updateMatrix();
      birds.setMatrixAt(2*j+(side>0?1:0),object.matrix);
    }
    birds.instanceMatrix.needsUpdate=true;
  }
  function reset(){
    time=0;motes.reset();
    step(0,{x:0,z:0},false);
  }
  reset();
  return {step,reset};
}

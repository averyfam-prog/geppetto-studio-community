import {InstancedMesh,PlaneGeometry,MeshBasicNodeMaterial,Matrix4} from 'three/webgpu';
import {uv} from 'three/tsl';

// A single diffuse bounce from the plaster and floor, sampled once per
// furnished part. Estimate solid angle from distance to the enclosing planes.
export function roomBounce(a,b,H,plaster,wood){
  return (color,x,y,z)=>{
    if(y>H||Math.abs(x)>a+.1||Math.abs(z)>b+.1)return;
    const dx=a-Math.abs(x),dz=b-Math.abs(z);
    const corner=Math.max(0,1-Math.max(dx,dz)/1.55);
    const walls=.23/(1+dx*dx)+.18/(1+dz*dz);
    const floor=.27/(1+y*y);
    const ambient=.81-.24*corner-.16*Math.max(0,1-(H-y)/.8);
    for(const k of ['r','g','b'])color[k]*=ambient+walls*plaster[k]+floor*wood[k];
  };
}

// A single soft contact batch grounds walkers even on the mobile tier.
export function contacts(group,people){
  if(!people.length)return;
  const shadow=new MeshBasicNodeMaterial({color:0x1f1020,transparent:true,depthWrite:false});
  shadow.opacityNode=uv().sub(.5).length().smoothstep(.06,.5).oneMinus().pow(1.6).mul(.56);
  const mesh=new InstancedMesh(new PlaneGeometry(1.14,.86).rotateX(-Math.PI/2),shadow,people.length);
  mesh.frustumCulled=false;mesh.name='Foot contact';
  group.add(mesh);
  const matrix=new Matrix4();
  function update(){
    people.forEach(({group},i)=>{
      const s=group.visible?1:0;
      mesh.setMatrixAt(i,matrix.makeScale(s,1,s).setPosition(group.position.x,.037,group.position.z));
    });
    mesh.instanceMatrix.needsUpdate=true;
  }
  update();
  return update;
}

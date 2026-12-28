import {BoxGeometry,CylinderGeometry,SphereGeometry,DodecahedronGeometry,MeshLambertMaterial,
  InstancedMesh,Object3D,Group,Color,Mesh,BufferGeometry,Float32BufferAttribute,DoubleSide} from 'three/webgpu';

export function release(group){
  group.removeFromParent();
  const resources=new Set();
  group.traverse(o=>{
    if(o.isInstancedMesh)resources.add(o);
    if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}
  });
  for(const r of resources)r.dispose();
}

// Record primitive transforms first, so a whole street can share draw calls.
export function craft(){
  const transform=new Object3D(),sets=new Map(),tri=[],rgb=[];
  const shape={
    box:()=>new BoxGeometry(),barrel:()=>new CylinderGeometry(.5,.45,1,10),
    cone:()=>new CylinderGeometry(.02,.5,1,8),rock:()=>new DodecahedronGeometry(.5),
    ball:()=>new SphereGeometry(.5,10,7),skirt:()=>new CylinderGeometry(.31,.5,1,10)
  };
  function part(type,color,x,y,z,w,h,d,rz=0,rx=0,ry=0,shade=1){
    transform.position.set(x,y,z);transform.scale.set(w,h,d);
    transform.rotation.set(rx,ry,rz,'YXZ');transform.updateMatrix();
    if(!sets.has(type))sets.set(type,[]);
    sets.get(type).push([transform.matrix.clone(),new Color(color).multiplyScalar(shade)]);
  }
  function face(a,b,c,color){
    tri.push(...a,...b,...c);
    const v=new Color(color);
    for(let i=0;i<3;i++)rgb.push(v.r,v.g,v.b);
  }
  function finish(shadows=true){
    const group=new Group(),mat=new MeshLambertMaterial({flatShading:true});
    for(const [type,list] of sets){
      const mesh=new InstancedMesh(shape[type](),mat,list.length);
      list.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint);});
      mesh.castShadow=shadows;mesh.receiveShadow=true;group.add(mesh);
    }
    if(tri.length){
      const geo=new BufferGeometry();
      geo.setAttribute('position',new Float32BufferAttribute(tri,3));
      geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      const m=new Mesh(geo,new MeshLambertMaterial({vertexColors:true,flatShading:true,side:DoubleSide}));
      m.castShadow=shadows;m.receiveShadow=true;group.add(m);
    }
    return group;
  }
  return {part,face,finish};
}

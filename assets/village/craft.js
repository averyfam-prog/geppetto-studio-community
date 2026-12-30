import {InstancedBufferAttribute,BoxGeometry,CylinderGeometry,SphereGeometry,DodecahedronGeometry,MeshLambertMaterial,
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

// Open underside sits below the mortar bed. Two inset rings form a
// narrow chipped bevel, with the high face kept below the walker's feet.
function paving(){
  const geo=new BufferGeometry(),p=[],uv=[],indices=[];
  const rim=[[-.41,-.5],[-.5,-.39],[-.5,.44],[-.44,.5],[.38,.5],[.5,.39],[.5,-.42],[.43,-.5]];
  for(const [scale,y] of [[1,-.5],[.98,.19],[.91,.45]]){
    for(const [x,z] of rim){
      const i=p.length/3;
      p.push(x*scale,y,z*scale);uv.push(.5+x*scale,.5-z*scale);
      const j=i%8===7?i-7:i+1;
      if(i>=8)indices.push(i-8,j-8,i,j-8,j,i);
      if(i>=16)indices.push(i,j,24);
    }
  }
  p.push(0,.5,0);uv.push(.5,.5);
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

// Record primitive transforms first, so a whole street can share draw calls.
export function craft(material,family=()=>null,bounce){
  const transform=new Object3D(),sets=new Map(),tri=[],rgb=[];
  const shape={
    paving,box:()=>new BoxGeometry(),barrel:()=>new CylinderGeometry(.5,.45,1,10),
    cone:()=>new CylinderGeometry(.02,.5,1,8),rock:()=>new DodecahedronGeometry(.5),
    ball:()=>new SphereGeometry(.5,10,7),skirt:()=>new CylinderGeometry(.31,.5,1,10)
  };
  function part(type,color,x,y,z,w,h,d,rz=0,rx=0,ry=0,shade=1){
    transform.position.set(x,y,z);transform.scale.set(w,h,d);
    transform.rotation.set(rx,ry,rz,'YXZ');transform.updateMatrix();
    const kind=material&&(type==='fabric'?'cloth':family(color,type));
    if(type==='fabric')type='box';
    const key=type+':'+(kind||'');
    if(!sets.has(key))sets.set(key,[]);
    sets.get(key).push([transform.matrix.clone(),new Color(color).multiplyScalar(shade)]);
  }
  function face(a,b,c,color){
    tri.push(...a,...b,...c);
    const v=new Color(color);
    for(let i=0;i<3;i++)rgb.push(v.r,v.g,v.b);
  }
  function finish(shadows=true){
    const group=new Group(),mat=new MeshLambertMaterial({flatShading:true});
    for(const [key,list] of sets){
      const [type,kind]=key.split(':');
      const mesh=new InstancedMesh(shape[type](),kind?material(kind):mat,list.length);
      const offsets=kind?new Float32Array(list.length*2):null;
      list.forEach(([matrix,tint],i)=>{
        if(kind){
          const e=matrix.elements,x=e[12],y=e[13],z=e[14];
          bounce?.(tint,x,y,z);
          const hash=Math.sin(x*7.91+y*37.13+z*23.47+i*1.17)*13571;
          const f=hash-Math.floor(hash);
          offsets.set([f,Math.abs(hash*13.9)%1],2*i);
          tint.r*=.92+.16*f;tint.b*=1.09-.18*f;
        }
        if(tint.r>2)(mesh.userData.studioPanes??=[]).push(i);
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint);
      });
      if(kind)mesh.geometry.setAttribute('surfaceShift',new InstancedBufferAttribute(offsets,2));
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

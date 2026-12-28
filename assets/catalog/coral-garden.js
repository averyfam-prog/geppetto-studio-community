export default function coralGarden(T,random,p){
  const group=new T.Group(),pose=new T.Object3D();
  const piles=[[],[],[],[],[]];
  const roots=[];
  const pick=(a,b)=>a+(b-a)*random();
  function add(index,x,y,z,w,h,d,tilt,angle,color){
    piles[index].push({root:roots.length-1,x,y,z,w,h,d,tilt,angle,color:new T.Color(color).multiplyScalar(pick(0.72,1.15))});
  }
  for(let i=0;i<p.colonies;i++){
    const x=pick(-0.49,0.49)*p.width,z=pick(-0.49,0.49)*p.depth;
    roots.push([x,z]);
    const r=pick(0.35,1.12)*p.growth;
    add(0,x,r*0.09,z,r*0.62,r*0.36,r*0.46,0,pick(0,6.28),'#486777');
    const a=pick(0,6.28),coral=pick(0,1)<0.66?p.coral:p.tips;
    function branch(bx,by,bz,theta,length,level){
      const dx=Math.sin(theta)*Math.cos(a), dz=-Math.sin(theta)*Math.sin(a);
      const dy=Math.cos(theta),w=length*0.115;
      add(1,bx+dx*length/2,by+dy*length/2,bz+dz*length/2,
        w,length*1.12,w,-theta,a,level?coral:p.tips);
      if(!level) return;
      const nx=bx+dx*length,ny=by+dy*length,nz=bz+dz*length;
      for(const sign of [-1,1]){
        const angle=T.MathUtils.clamp(theta*0.66+sign*pick(0.2,0.86),-1.26,1.26);
        branch(nx,ny,nz,angle,length*pick(0.61,0.89),level-1);
      }
    }
    if(i%3!==0) for(let j=-1;j<=1;j++)
      branch(x,0.27*r,z,j*0.63,r*pick(0.22,0.38),3);
    for(let j=0;j<(i%3===0?9:3);j++){
      const angle=pick(0,6.28),offset=pick(0.12,0.56)*r;
      const sx=x+offset*Math.cos(angle),sz=z-offset*Math.sin(angle);
      const h=pick(0.33,0.92)*r,w=pick(0.052,0.13)*r,tilt=-pick(0,0.3);
      add(2,sx,h*0.5,sz,w,h,w,tilt,angle,p.sponge);
      const shift=-Math.sin(tilt)*h*0.5;
      add(3,sx+shift*Math.cos(angle),h*0.5*(1+Math.cos(tilt)),sz-shift*Math.sin(angle),
        w*0.78,w*0.14,w*0.78,tilt,angle,'#502651');
    }
    for(let j=0;j<20;j++){
      const angle=pick(0,6.28),offset=pick(0.45,0.87)*r,h=pick(0.26,0.83)*r;
      add(4,x+Math.cos(angle)*offset,h*0.35,z-Math.sin(angle)*offset,
        0.047*r,h,0.022*r,pick(-0.61,0.05),angle,p.grass);
    }
  }
  const shapes=[new T.IcosahedronGeometry(1,0),new T.CylinderGeometry(0.7,1,1,5),
    new T.CylinderGeometry(1,0.58,1,9),new T.CylinderGeometry(1,1,1,9),new T.ConeGeometry(1,1,4)];
  const mat=new T.MeshLambertMaterial({flatShading:true});
  const meshes=shapes.map((shape,index)=>{
    const mesh=new T.InstancedMesh(shape,mat,piles[index].length);
    group.add(mesh);
    return mesh;
  });
  group.userData.plant=height=>{
    const bases=roots.map(([x,z])=>height(x+group.position.x,z+group.position.z));
    if(!bases.every(Number.isFinite)) throw Error('plant requires finite world heights');
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i];
      piles[i].forEach(({root,x,y,z,w,h,d,tilt,angle,color},j)=>{
        pose.position.set(x,y+bases[root]-group.position.y,z);
        pose.scale.set(w,h,d);
        pose.rotation.set(0,angle,tilt,'YXZ');
        pose.updateMatrix();
        mesh.setMatrixAt(j,pose.matrix);
        mesh.setColorAt(j,color);
      });
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
    }
  };
  group.userData.plant(()=>0);
  group.userData.skipReflection=true;
  return group;
}

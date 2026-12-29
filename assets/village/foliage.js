import {BufferGeometry,Float32BufferAttribute,InstancedMesh,MeshLambertMaterial,
  Color,DoubleSide,Object3D} from 'three/webgpu';
import {random} from '../../simulation.js';

// Share a single crown per species. Silhouette detail is real geometry
// that also participates in the shadow pass.
function crown(fir){
  const rng=random(fir?142:591),points=[],colors=[];
  function facet(a,b,c,t){
    points.push(...a,...b,...c);
    for(let k=0;k<3;k++)colors.push(t,t,t*.92);
  }
  const count=fir?65:68;
  for(let i=0;i<count;i++){
    const angle=i*2.4,level=i/count;
    const radius=fir?(.26-.21*level)*(.77+rng()*.29):.28*Math.sqrt(1-(2*level-1)**2)*(.69+.31*rng());
    const y=fir?.31+level*.66:.49+.45*level;
    const u=Math.sin(angle),v=Math.cos(angle);
    const pos=(r,h,w)=>[u*r+v*w,y+h,v*r-u*w];
    const width=fir?radius*.49:.072+rng()*.058;
    const light=.59+level*.58+rng()*.38;
    if(!fir){
      const center=pos(radius*.84,0,0);
      const top=[center[0],y+width*.88,center[2]],bottom=[center[0],y-width*.81,center[2]];
      const ring=Array.from({length:6},(_,k)=>pos(radius*.84+width*Math.sin(k*Math.PI/3),
        width*(rng()-.5)*.46,width*Math.cos(k*Math.PI/3)));
      ring.forEach((p,j)=>{
        const next=ring[(j+1)%6];
        facet(top,p,next,light);facet(bottom,next,p,light*.7);
      });
      continue;
    }
    const tip=pos(radius,-width*.38,0);
    const peak=pos(radius*.54,width*.83,0);
    for(const side of [-1,1]){
      const wing=pos(radius*.69,-width*.18,side*width);
      facet(peak,tip,wing,light);
      facet(peak,wing,pos(fir?0:radius*.18,0,0),light*.81);
      facet(wing,tip,pos(radius*.62,-width*.73,0),light*.63);
      facet(peak,wing,pos(radius*1.07,-width*.58,side*width*.58),light*.91);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

export function forest(group,trees){
  const obj=new Object3D();
  for(const fir of [false,true]){
    const list=trees.filter(t=>t.fir===fir);
    if(!list.length)continue;
    const mesh=new InstancedMesh(crown(fir),new MeshLambertMaterial({
      vertexColors:true,side:DoubleSide,flatShading:true}),list.length);
    mesh.name=fir?'Spruces':'Broadleaf crowns';
    list.forEach(({x,y,z,h,color},i)=>{
      obj.position.set(x,y,z);obj.rotation.y=i*2.4;
      obj.scale.set(h,h,h*(.91+.13*Math.sin(i)));
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new Color(color).multiplyScalar(.91+.19*Math.cos(i*3.72)));
    });
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
}

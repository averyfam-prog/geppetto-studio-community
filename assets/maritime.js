import * as T from 'three/webgpu';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random} from '../simulation.js';

// Batch opaque details into one draw per finish. All coordinates are metres.
import {projectUV} from './materials.js';
function workshop(group,materials,base='oak'){
  const bins=new Map();
  function part(geo,color,x,y,z,rx=0,ry=0,rz=0,lit=false){
    const g=geo.index?geo.toNonIndexed():geo;
    if(g!==geo)geo.dispose();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const rgb=new T.Color(color),a=new Float32Array(3*g.attributes.position.count);
    for(let i=0;i<a.length;i+=3)rgb.toArray(a,i);
    g.setAttribute('color',new T.BufferAttribute(a,3));
    const kind=lit?'light':!materials?'classic':[oak,timber,0x895235].includes(color)?'oak':color===brass?'brass':base;
    if(!bins.has(kind))bins.set(kind,[]);
    bins.get(kind).push(g);
  }
  const box=(c,x,y,z,w,h,d,...rest)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,...rest);
  function beam(c,a,b,r=.04){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r,r,axis.length(),6);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
    part(g,c,...a.map((v,i)=>(v+b[i])/2));
  }
  function finish(){
    for(const [kind,batch] of bins){
      const glowing=kind==='light';
      const Material=glowing?T.MeshBasicMaterial:T.MeshStandardMaterial;
      const geo=mergeGeometries(batch);
      const textured=materials&&!glowing;
      const mesh=new T.Mesh(textured?projectUV(geo):geo,textured?materials.get(kind,{vertexColors:true}):
        new Material({vertexColors:true,side:T.DoubleSide}));
      if(glowing)mesh.userData.lantern=true;
      mesh.castShadow=mesh.receiveShadow=!glowing;
      group.add(mesh);
      batch.forEach(g=>g.dispose());
    }
    return group;
  }
  return {box,beam,part,finish};
}

const timber=0x59311e,oak=0x985835,rope=0x30232a,brass=0xd09a50;
const glow=new T.Color(3.2,1.34,.34);

// Local bow -Z, waterline y=0. Curved cross sections keep deck and rails aligned.
export function sailingShip({flag='#933129',canvas='#efe1bf',seed=42,materials}={}){
  const rng=random(seed),ship=new T.Group(),{box,beam,part,finish}=workshop(ship,materials);
  const sections=[[-8,.08],[-6.3,1.56],[-4,2.16],[1,2.35],[4,2.25],[6.6,1.75]];
  const profile=[[-.22,-1.35],[-.85,-.42],[-1,.78],[-.92,1.62],[.92,1.62],[1,.78],[.85,-.42],[.22,-1.35]];
  const faces=[];
  for(let i=1;i<sections.length;i++){
    const ring=([z,w])=>profile.map(([x,y])=>[x*w,y,z]);
    const a=ring(sections[i-1]),b=ring(sections[i]);
    for(let j=0;j<8;j++){
      const k=(j+1)%8;
      faces.push(...a[j],...a[k],...b[j],...b[j],...a[k],...b[k]);
    }
    for(const side of [-1,1]){
      const edge=side<0?3:4;
      for(const y of [.82,1.55,2.02]){
        const rail=p=>[p[0]*(y<1?1.1:1),y,p[2]];
        beam(y===2.02?timber:brass,rail(a[edge]),rail(b[edge]),.065);
      }
      for(let n=0;n<4;n++){
        const [x,,z]=a[edge].map((v,j)=>v+(b[edge][j]-v)*n/4);
        beam(timber,[x,1.57,z],[x,2.04,z],.05);
        if(i>=2&&n%2===0)box(rope,x*1.06,1.17,z,.22,.32,.42);
      }
    }
  }
  for(const [z,w] of [sections[0],sections.at(-1)]){
    for(let j=0;j<8;j++){
      faces.push(0,0,z);
      for(const [x,y] of [profile[j],profile[(j+1)%8]])faces.push(x*w,y,z);
    }
  }
  const hull=new T.BufferGeometry();
  hull.setAttribute('position',new T.Float32BufferAttribute(faces,3));hull.computeVertexNormals();
  part(hull,timber,0,0,0);
  box(oak,0,2.14,5.15,3.42,1.24,3.04);
  box(timber,0,2.8,5.15,3.8,.2,3.47);
  for(let i=-3;i<=3;i++)box(glow,i*.43,2.25,6.69,.3,.56,.05,0,0,0,true);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)box(glow,1.72*s,2.25,4+i*.69,.04,.53,.4,0,0,0,true);
    beam(brass,[s*1.53,2.84,6.48],[s*1.53,3.7,6.48],.055);
    box(glow,s*1.53,3.65,6.48,.29,.45,.29,0,0,0,true);
  }
  beam(oak,[0,1.5,-6],[0,3.55,-10.8],.115);
  const sails=new T.Group();ship.add(sails);
  const cloth=materials?materials.get("sailcloth").clone():new T.MeshStandardMaterial({color:canvas,side:T.DoubleSide,roughness:1});
  if(materials)cloth.color.set(canvas);
  for(const [z,h,w] of [[-4.6,11,6.6],[0,13.5,8.2],[4.1,9.6,5]]){
    beam(timber,[0,1.6,z],[0,h,z],.128);
    for(const side of [-1,1])for(let i=-1;i<=1;i++)
      beam(rope,[side*1.78,1.7,z+i*.87],[0,h*.78,z],.023);
    for(let i=0;i<3;i++){
      const span=w*(1-i*.19),y=h*(.52+i*.18),drop=h*(i?.16:.28);
      beam(oak,[-span/2,y,z],[span/2,y,z],.082);
      for(let k=0;k<6;k++){
        const x=span*(k-2.5)/6;
        beam(0xb2a48d,[x-span/12,y-.16,z],[x+span/12,y-.16,z],.135+rng()*.054);
      }
      for(const s of [-1,1])beam(rope,[s*span/2,y,z],[0,h,z],.019);
      const g=new T.PlaneGeometry(span*.94,drop,12,7),p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=p.getX(j)/span,v=p.getY(j)/drop;
        p.setXYZ(j,p.getX(j)*(1-v*.11),p.getY(j)+u*u*.5,
          -(.11+.82*Math.cos(v*Math.PI))*(1-u*u*3)+.035*Math.sin(39*u));
      }
      g.computeVertexNormals();
      const sail=new T.Mesh(g,cloth);sail.position.set(0,y-drop/2,z-.13);sails.add(sail);
    }
    if(materials){
      const pennant=new T.Mesh(new T.PlaneGeometry(2.12,.73,10,2),new T.MeshStandardMaterial({color:flag,side:T.DoubleSide}));
      pennant.position.set(0,h-.37,z+1);pennant.rotation.y=-Math.PI/2;
      pennant.userData.pennant=true;sails.add(pennant);
    }else box(flag,0,h-.37,z+1,.065,.73,2.12,.09,0,0);
    for(let i=0;i<4;i++)box(oak,rng()-.5,1.84,z+rng(),.39,.43,.44);
  }
  for(const [a,b] of [[-10.8,-4.6],[-4.6,0],[0,4.1],[4.1,6.5]])
    beam(rope,[0,a===-10.8?3.55:a===0?13:10,a],[0,b===0?13:b===6.5?2.3:9.5,b],.025);
  if(materials){
    const cloths=sails.children.map(m=>[m,m.geometry.attributes.position.array.slice()]);
    ship.userData.wind=(tick,wind)=>{
      for(const [m,rest] of cloths){
        const p=m.geometry.attributes.position,uv=m.geometry.attributes.uv;
        for(let i=0;i<p.count;i++){
          const u=uv.getX(i),v=uv.getY(i);
          const motion=m.userData.pennant?u*.38*Math.sin(9*u-tick*.15):Math.sin(v*Math.PI)*.22*Math.sin(6*u+tick*.07);
          p.setZ(i,rest[i*3+2]+wind*motion);
        }
        p.needsUpdate=true;
      }
    };
  }
  ship.userData.sails=open=>{sails.visible=!!open;};
  return finish();
}

// A quay with a navigable central lane and layered distant architecture.
export function harbor({seed=42,roof=0x814533,materials,distant=false}={}){
  const rng=random(seed),root=new T.Group(),{box,part,beam,finish}=workshop(root,materials,'masonry');
  const stone=0x827773;
  if(distant){
    box(stone,0,-3,-8,60,6,68);
    box(oak,0,-.25,36,4,.5,21);
    for(const side of [-1,1]){
      for(let i=0;i<6;i++)
        part(new T.DodecahedronGeometry(1).scale(30,13+rng()*27,31),0x435360,side*(53+i*14),-7,-rng()*90);
      for(let i=0;i<4;i++){
        const z=14-14*i;
        box(0xc6a687,side*11,3,z,9,6,10);
        part(new T.ConeGeometry(7,4,4),roof,side*11,8,z,0,Math.PI/4);
      }
    }
    for(let i=0;i<7;i++){
      box(0x625958,0,i*3.5-16,-48-i*8,98,38,10);
      for(let j=-4;j<=4;j++){
        const h=5+rng()*4;
        box(0xb69b84,j*10,3+i*3.5+h/2,-48-i*8,9,h,8);
        part(new T.ConeGeometry(6,3,4),roof,j*10,3+i*3.5+h,-48-i*8,0,Math.PI/4);
      }
    }
    for(let j=-2;j<=2;j++)box(stone,j*10,32,-101,10,j%2?18:10,10);
    return finish();
  }
  box(stone,0,-3,-8,58,5.96,68);
  for(let i=-14;i<=14;i++){
    box(0xa79b87,i*2,-.24,25.95,1.98,.51,.72);
    if(Math.abs(i)>1)box(stone,i*2,.25,26,1.96,.48,.67);
  }
  for(let i=0;i<52;i++)box(i%3?oak:0x895235,0,-.09,26+i*.4,4.3,.19,.389);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const z=26+4*i;
      beam(timber,[side*2,-3,z],[side*2,.62,z],.16);
      if(i%2===0){
        beam(timber,[side*2,0,z],[side*2,2.26,z],.084);
        box(glow,side*2,2.24,z,.29,.47,.29,0,0,0,true);
        box(rope,side*2,2.55,z,.41,.17,.41);
      }
    }
    for(let i=0;i<24;i++){
      const z=25-i*2.8,x=side*(29+rng()*4),y=2+rng()*5;
      part(new T.DodecahedronGeometry(1).scale(5,y,5),0x655e60,x,0,z,rng(),rng());
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const x=(4+i*2.57)*side;
      for(let j=0;j<3;j++)box(0x998779,x,.007,24.8-j*1.42,2.53,.022,1.4);
      if(i%3===1){
        beam(rope,[x,0,25],[x,2.6,25],.064);
        box(glow,x,2.47,25,.29,.47,.29,0,0,0,true);
        box(timber,x,2.8,25,.43,.18,.43);
      }
      if(i%3===2)for(let j=0;j<4;j++){
        const a=x+rng()*1.5,z=22+rng()*2;
        box(oak,a,.42,z,.94,.84,.85);
        for(const y of [.12,.7])box(timber,a,y,z,.98,.072,.9);
      }
    }
    for(let i=0;i<12;i++){
      const x=(56+rng()*85)*side,z=25-rng()*115;
      part(new T.DodecahedronGeometry(1,1).scale(29,10+rng()*35,27),0x435360,x,-7,z,0,rng());
    }
  }
  // Distinct approaches are visible from offshore.
  const shore=seed%2?1:-1;
  for(let i=0;i<3;i++){
    const x=shore*(25+i*7),z=18-i*11,h=9+i*3;
    part(new T.CylinderGeometry(2.3,3.4,h,12),0xb5a28b,x,h/2-1,z);
    part(new T.ConeGeometry(3.05,3.8,12),roof,x,h+1.4,z);
    for(let j=-1;j<=1;j++)box(glow,x+j*.92,h-2.5,z+2.27,.43,.98,.17,0,0,0,true);
  }
  // Stepped ridgeline, distant houses and a crenellated keep.
  for(let i=0;i<7;i++){
    const z=-48-i*8,y=2+i*3.5;
    box(0x625958,0,y-19,z,98,38,9);
    for(let j=-6;j<=6;j++){
      const x=j*7.2+rng()*2,h=3+rng()*5;
      if(rng()<.28){
        part(new T.DodecahedronGeometry(1).scale(3,4,3),0x384333,x,y+2,z);
        continue;
      }
      box([0xc6a687,0xa99075,0xdfc7ad][i%3],x,y+h/2,z,5.7,h,6);
      part(new T.ConeGeometry(4.8,2.7,4),j%2?roof:0x3d424e,x,y+h+1.35,z,0,Math.PI/4);
      for(let n=-1;n<2;n++)box(glow,x+n*1.5,y+h-1.76,z+3.02,.68,1.23,.05,0,0,0,true);
    }
  }
  for(let i=-2;i<=2;i++){
    const h=9+(i%2?6:0);
    box(stone,10*i,27+h/2,-101,10,h,10);
    for(let j=-2;j<=2;j++)box(stone,10*i+j*2,27+h,-96,1.2,2,1.4);
    box(glow,10*i,25+h,-95.96,.72,1.5,.1,0,0,0,true);
  }
  return finish();
}

import {BoxGeometry,Color,InstancedMesh,MeshBasicMaterial,Object3D,OctahedronGeometry,
  MeshLambertMaterial,DoubleSide,PlaneGeometry} from 'three/webgpu';
import {random} from '../simulation.js';

// Use construction coordinates rather than inspecting game objects. Keep
// every decoration above head height or off the walking lane.
export function dressStreet(root,style,low){
  const {seed,rows,half,spacing,edge,roadWidth,head,roadEnd}=root.userData.street;
  const rng=random(seed^0x34ed521);
  const neon=style==='sci-fi',arcade=style==='retro',night=style==='dark-fantasy';
  const ink=style==='cel';
  const frame=new Object3D(),bars=[],gems=[],cloth=[];
  const paint=(list,tint,x,y,z,w,h,d,rz=0,ry=0,gain=1)=>{
    frame.position.set(x,y,z);frame.scale.set(w,h,d);
    frame.rotation.set(0,ry,rz);frame.updateMatrix();
    list.push([frame.matrix.clone(),new Color(tint).multiplyScalar(gain)]);
  };
  const aqua=0x43efff,pink=0xff3889;
  for(let i=0;i<rows;i++){
    const z=half-i*spacing-5.75;
    if(neon||arcade){
      for(const side of [-1,1]){
        const x=side*(edge-1.22),c=side===1?pink:aqua;
        paint(bars,c,x,2.38,z+.12,.062,3.28,.062,0,0,2.9);
        paint(bars,c,x*.91,3.95,z,.09,1.02,.09,side*.99,0,2.9);
        if(neon){
          for(let j=0;j<10;j++)paint(bars,j%5?c:0xffffff,x*.76,3.25+j*.078,z,
            .26+rng()*.68,.034,.04,0,0,2.2);
          paint(bars,aqua,side*edge,3.26,z+5.75,.39,.041,spacing*.77,0,0,3);
        }
      }
      continue;
    }
    // A suspended strand sags most in the middle of the span.
    const length=edge-.35,count=28;
    const y=u=>4.57+1.69*u*u;
    for(let n=0;n<count;n++){
      const a=n*2/count-1,b=a+2/count;
      const dx=length*(b-a),dy=y(b)-y(a);
      paint(bars,0x46352c,length*(a+b)/2,(y(a)+y(b))/2,z,
        Math.hypot(dx,dy)+.02,.02,.019,Math.atan2(dy,dx));
      if(n%2)continue;
      const x=length*a;
      if(ink){
        paint(cloth,[0xf33c50,0xffcd49,0x19beba,0xf9efe1][n/2%4],x,y(a)-.31,z,
          .47,.61,1,Math.sin(n)*.16);
      }else{
        paint(bars,0x4e3024,x,y(a)-.09,z,.012,.18,.014);
        paint(gems,night?0xff8229:0xffcd6e,x,y(a)-.23,z,.093,.15,.093,0,0,night?7:3.4);
      }
    }
  }
  if(neon||arcade){
    const bz=roadWidth*.47;
    for(const s of [-1,1]){
      paint(bars,s>0?pink:aqua,s*bz,.041,(head+roadEnd)/2,.039,.012,roadEnd-head,0,0,2.2);
      for(let z=head+1;z<roadEnd;z+=1.6){
        paint(bars,aqua,s*(bz-.18),.04,z,.18,.008,.055,0,0,1.8);
        if(arcade)paint(bars,0x7a51ff,0,.04,z,2*bz,.006,.024,0,0,.77);
      }
    }
    if(arcade)for(let x=-2;x<=2;x++)paint(bars,0x974cff,x*bz/3,.04,(head+roadEnd)/2,
      .025,.006,roadEnd-head,0,0,.74);
  }
  function batch(list,geometry,material){
    const mesh=new InstancedMesh(geometry,material,list.length);
    list.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c);});
    mesh.name='Street accents';
    root.add(mesh);
  }
  if(bars.length)batch(bars,new BoxGeometry(),new MeshBasicMaterial());
  if(gems.length)batch(gems,new OctahedronGeometry(.99,1),new MeshBasicMaterial());
  if(cloth.length){
    const pennant=new PlaneGeometry();
    const attr=pennant.attributes.position;
    attr.setX(2,-.018);attr.setX(3,.018);
    batch(cloth,pennant,new MeshLambertMaterial({side:DoubleSide}));
  }
  if(ink||arcade)return;
  const sparks=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial(),low?55:158);
  sparks.frustumCulled=false;
  sparks.name='Drifting sparks';
  root.add(sparks);
  const data=Array.from({length:sparks.count},(_,i)=>{
    sparks.setColorAt(i,new Color(neon?aqua:night?0xff8c31:0xffe5ac).multiplyScalar(night?6:2));
    return [(rng()>.5?-1:1)*(.75+rng()*(edge-1)),head+(roadEnd-head)*rng(),rng(),rng()];
  });
  return t=>{
    for(let i=0;i<sparks.count;i++){
      const [x,z,phase,rate]=data[i];
      const a=(phase+t*(.035+.075*rate))%1;
      const size=(night?.022:.012)*Math.sin(a*Math.PI)*(.83+.17*Math.cos(t*4+i));
      frame.position.set(x+.43*Math.sin(a*9+i),.12+5*a,z+.33*Math.cos(i+t*.7));
      frame.rotation.set(0,0,0);frame.scale.set(size,size*(neon?2.7:1.22),size);
      frame.updateMatrix();sparks.setMatrixAt(i,frame.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  };
}

export function lightTrack(group,style){
  const {track,height}=group.userData.studioTrack;
  const retro=style==='retro',tech=style==='sci-fi';
  const night=style==='dark-fantasy';
  const list=[],item=new Object3D();
  const step=track.length/Math.ceil(track.length/3);
  for(let i=0;i<Math.round(track.length/step);i++)for(const side of [-1,1]){
    const off=side*(track.width/2+.4);
    const a=track.at(i*step,off),b=track.at((i+1)*step,off);
    const y=height(a.x,a.z),dy=height(b.x,b.z)-y;
    const color=night?0xff982d:tech||retro?(side<0?0x32dfff:0xff329d):0xffeea4;
    if(retro||tech){
      const length=Math.hypot(b.x-a.x,b.z-a.z);
      item.rotation.set(Math.atan2(-dy,length),Math.atan2(b.x-a.x,b.z-a.z),0,'YXZ');
      item.position.set((a.x+b.x)/2,y+dy/2+.17,(a.z+b.z)/2);
      item.scale.set(.135,.085,Math.hypot(length,dy)+.03);item.updateMatrix();
      list.push([item.matrix.clone(),color]);
    }
    if(i%5)continue;
    item.position.set(a.x,y+.73,a.z);
    item.rotation.set(0,-a.yaw,0);
    item.scale.set(.12,1.26,.16);item.updateMatrix();
    list.push([item.matrix.clone(),color]);
    if(tech&&i%15===0){
      item.position.y+=2.3;item.scale.set(.12,3.5,.18);item.updateMatrix();
      list.push([item.matrix.clone(),color]);
      item.position.y+=1.6;item.scale.set(.11,2.9,.13);item.rotation.z=side*.94;
      item.position.x-=side*1.12*Math.cos(a.yaw);item.position.z-=side*1.12*Math.sin(a.yaw);
      item.updateMatrix();list.push([item.matrix.clone(),color]);
    }
  }
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),list.length);
  list.forEach(([matrix,c],i)=>{
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new Color(c).multiplyScalar(retro||tech||night?4:1.16));
  });
  group.add(mesh);
}

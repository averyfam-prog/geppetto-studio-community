import {Float32BufferAttribute,Mesh,MeshBasicNodeMaterial,PlaneGeometry,DoubleSide,MeshBasicMaterial,
  InstancedMesh,OctahedronGeometry,Matrix4,Color,PointLight} from 'three/webgpu';
import {attribute,uv,vec3,uniform,mx_noise_float,smoothstep,mix} from 'three/tsl';
import {random} from '../../simulation.js';

// Two independently advected sheets behind the logs. Keep all noise in
// simulation time, including the light pulse and looping ember trajectories.
function flameMaterial(clock){
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:DoubleSide});
  material.forceSinglePass=true;
  const t=clock.add(attribute('firePhase','float')),x=uv().x.sub(.5),y=uv().y;
  const curl=mx_noise_float(vec3(x.mul(4),y.mul(3).sub(t.mul(1.8)),t.mul(.75)));
  const u=x.add(curl.mul(y.add(.12)).mul(.24));
  const plume=mx_noise_float(vec3(u.mul(9),y.mul(3).sub(t.mul(3.7)),t));
  const fine=mx_noise_float(vec3(u.mul(23),y.mul(9).sub(t.mul(6)),t.mul(2)));
  const heat=y.negate().add(.61).sub(u.abs().mul(1.02)).add(plume.mul(.54))
    .add(fine.mul(.17)).add(curl.mul(.23));
  const edge=smoothstep(0,.11,y).mul(smoothstep(.35,.49,x.abs()).oneMinus())
    .mul(smoothstep(.77,1,y).oneMinus());
  const orange=mix(vec3(1.1,.072,.002),vec3(1.66,.53,.008),smoothstep(.02,.22,heat));
  material.colorNode=mix(orange,vec3(2.45,1.61,.21),smoothstep(.23,.53,heat));
  material.opacityNode=edge.mul(smoothstep(-.12,.12,heat)).mul(.94);
  return material;
}

export function hearths(group,houses,seed){
  const clock=uniform(0),fires=[],rng=random(seed^0x4ab37),matrix=new Matrix4();
  const light=new PointLight(0xff762e,0,5.6);
  light.name='Hearth glow';group.add(light);
  // Share the shader across every fire. The per-sheet offset is vertex
  // data so a new house never introduces a unique shader constant.
  let flame,sparkGeometry,sparkMaterial;
  for(const h of houses){
    const base=h.group.getObjectByName('Fire bed');
    if(!base)continue;
    const offset=rng()*9;
    for(let i=0;i<2;i++){
      const plane=new PlaneGeometry(1.54,1.33);
      plane.setAttribute('firePhase',new Float32BufferAttribute(new Float32Array(4).fill(offset+i*2.6),1));
      const sheet=new Mesh(plane,flame??=flameMaterial(clock));
      sheet.name='Hearth flame';
      sheet.position.set(0,.81,.07+i*.19);
      sheet.rotation.y=i?.12:-.12;
      base.add(sheet);
    }
    sparkGeometry??=new OctahedronGeometry(1);
    sparkMaterial??=new MeshBasicMaterial({color:new Color(2,.62,.028)});
    const sparks=new InstancedMesh(sparkGeometry,sparkMaterial,23);
    sparks.frustumCulled=false;sparks.name='Rising embers';base.add(sparks);
    const start=Array.from({length:sparks.count},()=>[rng(),rng()-.5,rng()]);
    fires.push({h,base,sparks,start,offset});
  }
  function step(dt,room,focus){
    clock.value+=dt;
    const t=clock.value;
    let power=0;
    for(const {h,base,sparks,start,offset} of fires){
      base.visible=room===h||Math.hypot(h.inside.x-focus.x,h.inside.z-focus.z)<19;
      if(!base.visible)continue;
      for(let i=0;i<start.length;i++){
        const [phase,x,z]=start[i],age=(phase+t*(.46+z*.61))%1;
        const r=.009*Math.sin(age*Math.PI)*(.72+.25*Math.sin(26*t+i));
        sparks.setMatrixAt(i,matrix.makeScale(r,r*2.4,r).setPosition(
          x*1.15+.08*Math.sin(i+age*9),.22+age*1.24,.12+.26*z));
      }
      sparks.instanceMatrix.needsUpdate=true;
      if(room===h){
        light.position.set(0,.86,base.position.z+.69).applyAxisAngle(group.up,h.group.rotation.y).add(h.group.position);
        const a=t+offset;
        power=4.7+.5*Math.sin(a*6)+.31*Math.sin(a*13.47)+.22*Math.cos(a*23);
      }
    }
    light.intensity+=(power-light.intensity)*(1-Math.exp(-dt*14));
  }
  function reset(){clock.value=0;light.intensity=0;step(0,null,{x:0,z:0});}
  reset();
  return {step,reset,dispose:()=>light.dispose()};
}

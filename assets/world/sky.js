import {MeshBasicNodeMaterial,MeshLambertNodeMaterial,Mesh,SphereGeometry,BackSide,
  HemisphereLight,DirectionalLight,Color,Vector3,Group,Fog} from 'three/webgpu';
import {uniform,positionWorld,normalWorld,attribute,uv,wgslFn} from 'three/tsl';

const moods={
  daylight:['#276bb4','#d3eaf1','#fff0cb','#fffefe','#b5d4f5','#b99775',2.16,1.65,0.72],
  dawn:['#61578e','#ffd6a2','#ffb578','#ffedca','#e3c4cd','#a26969',2.35,1.46,0.25],
  overcast:['#526b85','#ccd5d5','#e0ecf4','#f3f5f8','#dee6f3','#a09382',0.9,2.22,0.55],
  moonlight:['#06102d','#536598','#b1d3ff','#788fbd','#647cbb','#624859',0.94,1.35,0.36]
};
// The sky and material share this continuous cloud map and velocity.
// Project the ground toward the sun to sample the corresponding shadow.
const clouds=`
  fn wHash(p:vec2f)->f32{
    var u=fract(vec3f(p.x,p.y,p.x)*0.1031);
    u+=vec3f(dot(u,u.yzx+vec3f(33.33)));
    return fract((u.x+u.y)*u.z);
  }
  fn wNoise(p:vec2f)->f32{
    let i=floor(p);
    let r=fract(p);
    let f=r*r*(3.0-2.0*r);
    return mix(mix(wHash(i),wHash(i+vec2f(1,0)),f.x),
      mix(wHash(i+vec2f(0,1)),wHash(i+vec2f(1,1)),f.x),f.y);
  }
  fn wCloud(p:vec2f,t:f32)->f32{
    let a=p-vec2f(t*0.021,t*0.008);
    return 0.57*wNoise(a)+0.27*wNoise(a*2.37)+0.116*wNoise(a*5.4)+0.044*wNoise(a*13.2);
  }`;
// WGSL helpers are provided once per shader through the TSL function includes.
const cloud=wgslFn(`
  fn worldCloud(p:vec2f,t:f32)->f32{return wCloud(p,t);}
  `+clouds);
const sky=wgslFn(`
  fn worldSky(tex:vec2f,zenith:vec3f,horizon:vec3f,sun:vec3f,glow:vec3f,
    cotton:vec3f,origin:vec3f,clock:f32,coverage:f32,night:f32)->vec3f{
    let a=tex.x*6.283185;
    let b=(tex.y-0.5)*3.141593;
    let dir=vec3f(-cos(a)*cos(b),sin(b),sin(a)*cos(b));
    let light=length(dir-sun);
    let base=mix(horizon,zenith,1.0-exp(-max(0.0,dir.y)*3.7));
    let halo=0.45*exp(-light*5.9)+1.6*(1.0-smoothstep(0.037,0.04,light));
    let point=origin.xz+dir.xz*(3.6-origin.y)/max(0.035,dir.y);
    let noise=worldCloud(point*0.56,clock);
    let veil=smoothstep(0.47,0.66,noise+coverage*0.43-0.18)*smoothstep(0.01,0.22,dir.y)*smoothstep(0.0,0.21,coverage);
    let white=cotton*(1.22-0.55*noise)+glow*exp(-light*4.0)*0.25;
    let grid=tex*vec2f(390,230);
    let stars=night*step(0.935,wHash(floor(grid)))*(1.0-smoothstep(0.02,0.14,length(fract(grid)-vec2f(0.5))))*smoothstep(0.0,0.24,dir.y);
    return mix(base+glow*halo+vec3f(stars),white,veil);
  }`,[cloud]);
const shade=wgslFn(`
  fn worldShade(p:vec3f,col:vec3f,sun:vec3f,clock:f32,coverage:f32)->vec3f{
    let uvw=(p.xz+sun.xz*max(0.0,3.6-p.y)/sun.y)*0.56;
    let amount=worldCloud(uvw,clock);
    return col*(1.0-0.35*smoothstep(0.43,0.72,amount+coverage*0.43-0.18)*smoothstep(0.0,0.21,coverage));
  }`,[cloud]);
const granite=wgslFn(`
  fn groundPigment(p:vec3f,n:vec3f,tint:vec3f,alpine:f32,canopy:f32)->vec3f{
    let q=p.xz+vec2f(0.37,0.88)*p.y;
    let m=wNoise(q*9.6);
    let veins=wNoise(q*vec2f(26.0,34.0)+m*3.0);
    let grain=wNoise(q*174.0);
    let pebble=wNoise(q*438.0);
    let fleck=0.56*m+0.30*veins+0.10*grain+0.04*pebble;
    let grade=1.0-clamp(n.y,0.0,1.0);
    let stone=smoothstep(0.15,0.31,grade+fleck*0.1);
    let snow=alpine*smoothstep(0.85,1.08,p.y+(fleck-0.5)*0.47-grade*0.49);
    let earth=tint*vec3f(1.02,1.04,0.95)*(0.66+fleck*0.6+0.12*grain);
    let band=0.5+0.5*sin(p.y*126.0+p.z*19.0+11.0*m+veins*5.0);
    let strata=vec3f(0.23,0.205,0.203)*(0.28+fleck+0.34*band+0.17*grain);
    let base=mix(earth,strata,stone*smoothstep(0.015,0.16,p.y));
    let sunbreak=smoothstep(0.51,0.72,veins*0.55+grain*0.36+pebble*0.09);
    let shadow=smoothstep(0.03,0.85,canopy)*(1.0-0.79*sunbreak);
    let light=mix(vec3f(1.0),vec3f(0.31,0.43,0.57),shadow);
    return mix(base,vec3f(0.82,0.92,1.0)*(0.74+0.5*fleck),snow)*light;
  }`,[cloud]);

export function atmosphere(land,options,radius){
  const mood=options.mood??'daylight';
  if(!Object.hasOwn(moods,mood)) throw Error('mood must be '+Object.keys(moods).join(', '));
  const [top,edge,key,white,up,down,power,fill,alt]=moods[mood];
  const sun=new Vector3(-0.57,alt,-1).normalize();
  const group=new Group(),clock=uniform(0),light=uniform(sun),eye=uniform(new Vector3());
  const clouds=uniform(options.clouds??(mood==='overcast'?0.87:0.48));
  const surface=new MeshBasicNodeMaterial({side:BackSide,fog:false,depthWrite:false});
  surface.colorNode=sky(uv(),uniform(new Color(top)),uniform(new Color(edge)),light,
    uniform(new Color(key)),uniform(new Color(white)),eye,clock,clouds,uniform(mood==='moonlight'?1:0));
  const distance=land.tile*radius;
  const dome=new Mesh(new SphereGeometry(distance*1.6,56,32),surface);
  dome.userData.studioSky=true;
  dome.frustumCulled=false;
  dome.renderOrder=-1000;
  const hemi=new HemisphereLight(up,down,fill*1.19);
  const lamp=new DirectionalLight(key,power);
  lamp.position.copy(sun).multiplyScalar(100);
  group.add(dome,hemi,lamp);
  const fog=new Fog(edge,distance*0.31,distance*0.99);
  function material(ground){
    const m=new MeshLambertNodeMaterial();
    const p=positionWorld.div(land.tile),rgb=attribute('color','vec3');
    const col=ground?granite(p,normalWorld,rgb,uniform(land.cfg.habitat==='alpine'?1:0),attribute('canopy','float')):rgb;
    m.colorNode=shade(p,col,light,clock,clouds);
    return m;
  }
  const materials={terrain:material(true),decor:material(false)};
  return {group,fog,sun,materials,distance,mood,
    lighting:{sun:sun.toArray(),sunlight:key,ambient:mood==='moonlight'?up:'#ffffff',glint:power/2},
    update(tick,x,y,z){
      clock.value=tick/60;
      dome.position.set(x,y,z);
      eye.value.copy(dome.position).divideScalar(land.tile);
    },
    dispose(){dome.dispose();dome.material.dispose();dome.geometry.dispose();Object.values(materials).forEach(m=>m.dispose());}
  };
}

import {wetRoads} from './reflection.js';
import {fxaa} from 'three/addons/tsl/display/FXAANode.js';
import {dressStreet,lightTrack} from './street-art.js';
import {ao} from 'three/addons/tsl/display/GTAONode.js';
import {BackSide,Color,MeshBasicNodeMaterial,NeutralToneMapping,RenderPipeline} from 'three/webgpu';
import {mrt,output,cameraPosition,getViewPosition,mx_noise_float,pass,positionWorld,uniform,uv,
  vec3,vec4,wgslFn,glslFn} from 'three/tsl';
import {bloom} from 'three/addons/tsl/display/BloomNode.js';

// Sun, skylight, ground bounce, horizon, zenith, windows, exposure, glow.
export const looks={
  cinematic:[0xffdfb4,0xb4dafa,0xb09076,0xf1c39e,0x194677,0xffbc67,.99,.16],
  'dark-fantasy':[0x718fff,0x859ef2,0x682651,0x704576,0x070e29,0xff7625,.88,.34],
  cel:[0xfff2d5,0xe2f6ff,0xdda6ac,0xffefbf,0x267de0,0xffd77a,1.18,0],
  'sci-fi':[0x71eafa,0x7196e9,0x974079,0x178699,0x070e30,0x35f3ff,.96,.29],
  retro:[0xff95a0,0x9389f8,0xf13e91,0xff447e,0x260954,0x59faff,.96,.21]
};

export function artStyle(name){
  if(name===undefined||name==='classic')return name;
  if(typeof name!=='string'||!Object.hasOwn(looks,name))throw Error('Unknown Studio art style: '+String(name));
  return name;
}

// A dedicated village pass already supplies its own lighting and grading.
// Unmarked scenes, including standalone examples, get cinematic by default.
export function sceneStyle(scene,requested){
  if(requested!==undefined)return artStyle(requested);
  let village=false,classic=false;
  scene.traverseVisible(node=>{
    if(node.userData.storybook)village=true;
    if(node.userData.classicVillage)classic=true;
  });
  return village?'storybook':classic?'classic':'cinematic';
}

// All screen effects share one scene pass. The sky is shaded on the dome
// itself so it is also visible in water and never painted over foreground.
function paintSky(mesh,name,clock,low,webgl,c){
  const profile=c?[0,0,0,c.horizon,c.zenith]:looks[name];
  const falloff=c?(.34+.76*c.scatter).toFixed(4):'.72';
  const altitude=c?c.sun.toFixed(4):mesh.userData.studioSky==='village'?'.451':'.159';
  const sky=new MeshBasicNodeMaterial({side:BackSide,fog:false,depthWrite:false});
  const ray=positionWorld.sub(cameraPosition).normalize();
  const p=ray.mul(3.9).add(vec3(clock.mul(c ? .052*c.wind : .019),0,0));
  const clouds=mx_noise_float(p);
  const fine=low?clouds:mx_noise_float(p.mul(3.9).add(vec3(0,0,clock.mul(.028))));
  const shade=webgl?glslFn(`
    vec3 heavens(vec3 d,float t,float base,float detail,vec3 edge,vec3 top){
      float h=clamp(d.y,0.,1.);
      vec3 sun=normalize(vec3(-.116,${altitude},-1.));
      float r=distance(d,sun);
      float vapor=base+.32*detail-(${c?(.6-c.cloud).toFixed(4):'.1'});
      vec3 c=mix(edge,top,smoothstep(0.,${falloff},h));
      float cloud=smoothstep(-.09,.26,vapor)*smoothstep(.015,.23,h);
      float halo=exp(-r*6.);
      vec2 starP=d.xy/(.12+abs(d.z))*186.;
      float star=fract(sin(dot(floor(starP),vec2(127.1,311.7)))*43758.545);
      float stars=step(.975,star)*(1.-smoothstep(.01,.19,length(fract(starP)-.5)));
      ${skyCode[name].replaceAll('vec3f','vec3').replaceAll('vec2f','vec2').replace('let xy','vec2 xy').replaceAll('let ','float ')}
      return max(c,vec3(0.));
    }`):wgslFn(`
    fn heavens(d:vec3f,t:f32,base:f32,detail:f32,edge:vec3f,top:vec3f)->vec3f{
      let h=clamp(d.y,0.,1.);
      let sun=normalize(vec3f(-.116,${altitude},-1.));
      let r=distance(d,sun);
      let vapor=base+.32*detail-(${c?(.6-c.cloud).toFixed(4):'.1'});
      var c=mix(edge,top,smoothstep(0.,${falloff},h));
      let cloud=smoothstep(-.09,.26,vapor)*smoothstep(.015,.23,h);
      let halo=exp(-r*6.);
      let starP=d.xy/(.12+abs(d.z))*186.;
      let star=fract(sin(dot(floor(starP),vec2f(127.1,311.7)))*43758.545);
      let stars=step(.975,star)*(1.-smoothstep(.01,.19,length(fract(starP)-.5)));
      ${skyCode[name]}
      return max(c,vec3f(0.));
    }`);
  sky.colorNode=shade(ray,clock,clouds,fine,uniform(new Color(profile[3])),uniform(new Color(profile[4])));
  const original=mesh.material;
  mesh.material=sky;
  sky.addEventListener('dispose',()=>original.dispose());
}

const skyCode={
  cinematic:`
      c=mix(c,mix(vec3f(.39,.48,.63),vec3f(1.2,1.02,.87),smoothstep(-.1,.3,detail)),cloud*.86);
      c+=vec3f(1.,.73,.38)*(halo*1.6+5.*(1.-smoothstep(.033,.036,r)))*(1.-cloud*.83);`,
  'dark-fantasy':`
      c+=vec3f(.55,.72,1.)*(stars+halo*.55);
      let disk=1.-smoothstep(.102,.104,r);
      c=mix(c,vec3f(1.43,1.78,2.21)*(.93+.22*detail),disk);
      c=mix(c,vec3f(.08,.047,.14)+halo*.16,cloud*.89);`,
  cel:`
      c=mix(c,vec3f(.66,.81,1.),step(-.02,vapor)*.8);
      c=mix(c,vec3f(1.,.99,.92),step(.045,vapor));
      c+=vec3f(1.,.72,.24)*(1.-smoothstep(.075,.077,r));`,
  'sci-fi':`
      c+=stars*vec3f(.72,.9,1.)+halo*vec3f(.1,.22,.46);
      let xy=vec2f(d.x-sun.x,d.y-sun.y);
      let ring=length(vec2f(xy.x,(xy.y-.34*xy.x)*5.));
      let disk=1.-smoothstep(.115,.117,r);
      let rim=pow(clamp(r/.117,0.,1.),5.);
      c=mix(c,vec3f(.028,.08,.2)+rim*vec3f(.21,.78,1.)+detail*.05,disk);
      c+=vec3f(.26,1.1,1.4)*(1.-smoothstep(.001,.008,abs(ring-.21)))*(1.-disk*step(0.,xy.y-.34*xy.x));
      c+=cloud*vec3f(.05,.14,.24);`,
  retro:`
      let disk=1.-smoothstep(.143,.145,r);
      let stripe=max(step(.025,d.y-sun.y),smoothstep(.21,.24,fract(h*47.)));
      c=mix(c,mix(vec3f(2.,.07,.28),vec3f(1.9,1.43,.21),smoothstep(-.14,.13,d.y-sun.y)),disk*stripe);
      c+=vec3f(1.,.1,.28)*halo+stars*.48;`
};

function lightScene(scene,name,clock,low,webgl){
  const c=scene.userData.climate;
  const [key,fill,bounce,edge,,window]=c?[c.key,c.fill,c.ground,c.horizon,c.zenith,0xffac4e]:looks[name];
  const streets=[],tracks=[],surfaces=[];
  let village=false;
  const night=name==='dark-fantasy'||name==='sci-fi';
  if(scene.fog)scene.fog.color.setHex(edge);
  scene.traverse(o=>{
    if(o.userData.street&&o.userData.storybook)streets.push(o);
    if(o.userData.studioTrack)tracks.push(o);
    if(o.userData.studioWater)surfaces.push(o);
    if(o.userData.studioSky==='village')village=true;
    if(o.isDirectionalLight)o.color.setHex(key).multiplyScalar(night?.65:name==='retro'?.67:1);
    if(o.isHemisphereLight){
      o.color.setHex(fill).multiplyScalar(night?.96:1.16);
      o.groundColor.setHex(bounce).multiplyScalar(night?.76:.96);
    }
    if(c&&o.isDirectionalLight){
      o.position.set(-11.6,c.sun*100,-100);
      o.intensity=.8+c.sun*2.1;
      o.shadow.radius=2+4*c.cloud;
    }
    if(c&&o.userData.lantern)o.material.color.set(0xffbc70).multiplyScalar(1+2.6*(1-c.sun));
    if(o.userData.studioSky)paintSky(o,name,clock,low,webgl,c);
    if(o.userData.studioClouds)o.visible=false;
    if(o.userData.studioPanes){
      const tint=new Color();
      for(const i of o.userData.studioPanes)
        o.setColorAt(i,tint.setHex(window).multiplyScalar(night?10:2.1));
      o.instanceColor.needsUpdate=true;
    }
  });
  for(const water of surfaces)water.userData.configure({
    sun:[-.116,c?.sun??(village?.451:.159),-1],sunlight:'#'+new Color(key).getHexString(),
    glint:night?.31:.84
  });
  for(const track of tracks)lightTrack(track,name);
  const updates=streets.map(root=>dressStreet(root,name,low)).filter(Boolean);
  return {village,street:streets[0]?.userData.street,updates};
}

const grades={
  cinematic:`
      let sun=normalize(vec3f(-.116,sunHeight,-1.));
      let shine=pow(max(0.,dot(ray,sun)),10.);
      let curtain=.52+.26*sin(ray.x*46.+ray.y*21.+.08*t)+.19*sin(ray.x*73.+ray.y*36.+.14*t);
      let shafts=shine*curtain*smoothstep(2.,55.,z);
      c=mix(c,vec3f(.34,.51,.66),mist*.42);
      c=c*vec3f(1.03,1.,.96)+vec3f(.016,.026,.037)/(1.+l*12.);
      c=mix(vec3f(l),c, .82);
      c+=vec3f(1.,.72,.39)*shafts*.38;
      c=pow(max(c,vec3f(0.)),vec3f(1.13));`,
  'dark-fantasy':`
      let bank=exp(-abs(world.y-1.2)*.51)*smoothstep(9.,34.,z);
      let swirl=.55+.25*sin(world.x*.44+t*.19)+.2*sin(world.z*.6-world.x*.31-t*.25);
      let warm=smoothstep(.05,.55,c.r-c.b);
      c=mix(c*vec3f(.61,.78,1.04)+vec3f(.014,.017,.034),c*vec3f(1.27,.91,.72),warm);
      c=mix(c,vec3f(.14,.12,.23),mist*.42+bank*swirl*.48);
      c+=vec3f(.02,.036,.082)*smoothstep(6.,45.,z);
      c+=vec3f(.21,.21,.23)*sqrt(max(0.,l))*exp(-z*.05);`,
  cel:`
      let ink=smoothstep(.016,.057,edge)+.51*smoothstep(.12,.42,slope);
      let v=sqrt(max(.00001,l));
      let bands=(floor(v*6.)+smoothstep(.43,.57,fract(v*6.)))/6.;
      c=mix(vec3f(l),c,1.29)*mix(1.,pow(max(.12,bands)/max(.12,v),2.),.73);
      c=mix(max(c,vec3f(.018,.021,.041)),vec3f(.012,.009,.036),min(1.,ink)*.92);`,
  'sci-fi':`
      let rim=smoothstep(.017,.22,edge)*.42;
      let lines=abs(fract(world.y*.45)-.5);
      let scan=(1.-smoothstep(.003,.019,lines))*smoothstep(5.,14.,z)*(1.-smoothstep(23.,66.,z))*.14;
      c+=vec3f(.06,.45,.62)*scan;
      let pulse=pow(.5+.5*cos(z*.98-t*1.25),12.);
      c=mix(c*vec3f(.48,.85,1.12),vec3f(.035,.27,.38),mist*.55);
      c+=vec3f(.018,.29,.44)*(rim+.08*mist*pulse);
      c+=vec3f(.16,.13,.21)*sqrt(max(0.,l))*exp(-z*.05);
      c+=vec3f(.34,.016,.21)*smoothstep(.03,.36,c.r-c.g);`,
  retro:`
      let dither=(fract(52.982*fract(dot(pixel,vec2f(.06711,.00584))))-.5)*.05;
      c=mix(c,vec3f(.27,.025,.36),mist*.38);
      c=pow(floor(max(sqrt(max(c,vec3f(0.)))+dither,vec3f(0.))*13.+.5)/13.,vec3f(2.));
      c+=vec3f(.021,.004,.048)+vec3f(.34,.12,.45)*smoothstep(.04,.28,edge);
      c*=.93+.07*cos(pixel.y*3.14159);`
};

function streetLight(name,{edge,half,spacing,rows}){
  if(!['dark-fantasy','sci-fi','retro'].includes(name))return '';
  const amber=name==='dark-fantasy';
  return `let side=abs(world.x);
    let wall=${edge.toFixed(4)};
    let dist=abs(world.z-${half.toFixed(4)}+5.75);
    let period=${spacing.toFixed(4)};
    let dz=abs(dist-period*round(dist/period));
    let deltaLamp=vec3f(side-wall+1.65,world.y-2.65,dz);
    let falloff=1./(1.+dot(deltaLamp,deltaLamp));
    let emission=${amber?'vec3f(2.2,.51,.064)':'mix(vec3f(.055,.8,1.28),vec3f(1.6,.086,.56),step(0.,world.x))'};
    let limit=${((rows-1)*spacing/2).toFixed(4)};
    let offset=abs(world.z-${half.toFixed(4)}+5.75+limit);
    let lane=(1.-smoothstep(wall,wall+.38,side))*(1.-smoothstep(limit,limit+.48*period,offset));
    c+=emission*lane*(falloff*.68+exp(-dz*.54-abs(side-wall+1.9)*.88)*.19);
  `;
}

export function artPipeline(renderer,scene,camera,tier,name){
  const webgl=renderer.backend.isWebGLBackend;
  const climate=scene.userData.climate;
  const low=tier==='mobile'||webgl||climate?.light,clock=uniform(0);
  const glow=climate?.bloom??looks[name][7];
  const {village,street,updates}=lightScene(scene,name,clock,low,webgl);
  renderer.toneMapping=NeutralToneMapping;
  renderer.toneMappingExposure=climate?.exposure??looks[name][6];
  if(!low)wetRoads(scene,tier);
  const detail=[];
  scene.traverse(o=>{
    if(low&&o.isDirectionalLight&&o.castShadow)o.shadow.mapSize.set(1024,1024);
    if(o.userData.studioBorders)for(const lod of o.children){
      const level=lod.levels[1],distance=low?19:level.distance;
      detail.push(scale=>{level.distance=distance*scale;});
    }
    if(o.name==='Drifting sparks'){
      const count=o.count;
      detail.push(scale=>{o.count=Math.round(count*scale);});
    }
  });
  if(webgl)return {render(t,scale=1){
    clock.value=t;
    for(const apply of detail)apply(scale);
    for(const update of updates)update(t);
    renderer.render(scene,camera);
  }};
  const pipe=new RenderPipeline(renderer);
  const scenePass=pass(scene,camera,{samples:0});
  const selective=!!(climate&&!low&&glow);
  if(selective){
    // Depth-tested HDR highlights from lit geometry only. Sky and sea never contribute.
    const lit=uniform(0).onObjectUpdate(({object})=>
      object.userData.lantern||object.userData.studioPanes||object.userData.studioFlash?1:0);
    scenePass.setMRT(mrt({output,lights:vec4(output.rgb.mul(lit),output.a)}));
  }
  const image=scenePass.getTextureNode();
  const depth=scenePass.getTextureNode('depth');
  const view=getViewPosition(uv(),depth.r,uniform(camera.projectionMatrixInverse));
  const world=uniform(camera.matrixWorld).mul(vec4(view,1)).xyz;
  const grade=wgslFn(`
    fn studioGrade(rgb:vec3f,coord:vec2f,world:vec3f,eye:vec3f,t:f32)->vec3f{
      let diff=world-eye;
      let z=max(length(diff),.001);
      let ray=diff/z;
      let mist=1.-exp(-max(0.,z-12.)*.014);
      let l=dot(rgb,vec3f(.2126,.7152,.0722));
      let edge=fwidth(z)/z;
      let slope=fwidth(l)/(.22+l);
      let pixel=floor(coord/max(fwidth(coord),vec2f(.00001)));
      var c=rgb;
      ${street?streetLight(name,street):''}
      let sunHeight=${climate?climate.sun.toFixed(4):village?'.451':'.159'};
      ${grades[name]}
      ${climate?'c=mix(c,vec3f(.31,.34,.53),mist*exp(-abs(world.y)*.19)*'+Math.min(.45,climate.fog*32).toFixed(4)+');':''}
      let delta=coord-.5;
      return max(c,vec3f(0.))*(1.-dot(delta,delta)*${name==='dark-fantasy'?'1.1':name==='cel'?'.08':'.58'});
    }`);
  let source=tier==='ultra'&&name!=='retro'?fxaa(image).rgb:image.rgb;
  if(name==='cinematic'&&!low&&!camera.isOrthographicCamera){
    const occlusion=ao(depth,null,camera);
    occlusion.resolutionScale=tier==='ultra'?1:.5;
    occlusion.samples.value=tier==='ultra'?16:8;
    occlusion.radius.value=.64;
    source=source.mul(occlusion.getTextureNode().r.mul(.62).add(.38));
  }
  function graded(input){
    const result=grade(input,uv(),world,cameraPosition,clock);
    if(!climate||climate.grade===1)return result;
    return input.mul(1-climate.grade).add(result.mul(climate.grade));
  }
  let color=graded(source);
  if(!low&&glow)color=color.add(bloom(selective?scenePass.getTextureNode('lights'):image,glow,.46,climate ? .92 : .78).rgb);
  pipe.outputNode=vec4(color,image.a);
  // Under sustained load keep the art direction while dropping the
  // extra depth and glow passes. Restore them as the budget recovers.
  const full=pipe.outputNode;
  const lean=!low&&glow?vec4(graded(image.rgb),image.a):full;
  let lastScale;
  return {render(t,scale=1){
    if(scale!==lastScale){
      const output=scale<=.5?lean:full;
      if(pipe.outputNode!==output){pipe.outputNode=output;pipe.needsUpdate=true;}
      for(const apply of detail)apply(scale);
      lastScale=scale;
    }
    clock.value=t;
    for(const update of updates)update(t);
    pipe.render();
  }};
}

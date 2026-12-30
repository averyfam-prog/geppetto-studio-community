import {dualShader} from './dual-shader.js';
// One shared shader implementation for the catalog's horizontal water presets.
// Lengths are in physical water units. The XZ footprint is independent of wave scale.
import {Matrix4,Vector4} from 'three/webgpu';
import {riverCourse} from './channel.js';
import {isolateMirror} from './reflection.js';
import {cameraPosition, cameraFar, cameraNear, linearDepth, modelWorldMatrix,
  positionLocal, positionWorld, positionView, reflector, screenUV, uniform, vec2, vec3, vec4,
  attribute, uv,
  viewportLinearDepth, viewportSharedTexture, viewportDepthTexture} from 'three/tsl';

const displace=dualShader(`
  fn studioSwell(local: vec3f, world: vec3f, t: f32, phase: f32,
                 wind: vec2f, settings: vec3f, drift: f32) -> vec3f {
    let dir = vec2f(-wind.y,wind.x);
    let coord = world.xz/settings.x-wind*t*drift;
    let u = dot(coord,wind)/settings.z;
    let v = dot(coord,dir)/settings.z;
    let h = 0.55*sin(u*6.283+phase-t*1.7)
          + 0.30*sin(u*3.67+v*4.7+t*1.14)
          + 0.15*sin(v*8.02-u*4.18+t*2.14+phase);
    return local + vec3f(0.0,settings.x*settings.y*h,0.0);
  }`,`
  vec3 studioSwell(vec3 local, vec3 world, float t, float phase,
                 vec2 wind, vec3 settings, float drift) {
    vec2 dir = vec2(-wind.y,wind.x);
    vec2 coord = world.xz/settings.x-wind*t*drift;
    float u = dot(coord,wind)/settings.z;
    float v = dot(coord,dir)/settings.z;
    float h = 0.55*sin(u*6.283+phase-t*1.7)
          + 0.30*sin(u*3.67+v*4.7+t*1.14)
          + 0.15*sin(v*8.02-u*4.18+t*2.14+phase);
    return local + vec3(0.0,settings.x*settings.y*h,0.0);
  }`);

const detail=dualShader(`
  fn studioChop(world: vec3f, eye: vec3f, t: f32, phase: f32, sampleXZ: vec2f, tangent: vec2f,
                wind: vec2f, settings: vec3f, drift: f32, strength: f32) -> vec3f {
    let dir = vec2f(-wind.y,wind.x);
    let coord = sampleXZ/settings.x-wind*t*drift;
    let u = dot(coord,wind)/settings.z;
    let v = dot(coord,dir)/settings.z;
    let a = cos(u*6.283+phase-t*1.7);
    let b = cos(u*3.67+v*4.7+t*1.14);
    let c = cos(v*8.02-u*4.18+t*2.14+phase);
    let slope = settings.y/settings.z*vec2f(3.456*a+1.101*b-0.627*c,1.41*b+1.203*c);
    let d = distance(world,eye)/(settings.x*settings.z);
    let q = vec2f(u,v)*32.0;
    let warp = 1.8*sin(q.y*0.63+q.x*0.14+t*0.57)+sin(q.x*0.48+phase-t*0.39);
    let broad = sin(q.x+warp-t*2.23)+0.57*sin(1.7*q.x+q.y+warp+t*2.9);
    let fine = cos(3.1*q.x-q.y+2.7*warp-t*4.8)+0.5*sin(5.3*q.x+2.1*q.y+t*4.0);
    let chop = strength*0.055*(broad+fine*(1.0-smoothstep(2.0,14.0,d)))/(1.0+0.035*d);
    let dv = strength*0.046*sin(q.y+q.x*0.6+warp+t)/(1.0+0.05*d);
    let n = -tangent*(slope.x+chop)-vec2f(-tangent.y,tangent.x)*(slope.y+dv);
    return normalize(vec3f(n.x,1.0,n.y));
  }`,`
  vec3 studioChop(vec3 world, vec3 eye, float t, float phase, vec2 sampleXZ, vec2 tangent,
                vec2 wind, vec3 settings, float drift, float strength) {
    vec2 dir = vec2(-wind.y,wind.x);
    vec2 coord = sampleXZ/settings.x-wind*t*drift;
    float u = dot(coord,wind)/settings.z;
    float v = dot(coord,dir)/settings.z;
    float a = cos(u*6.283+phase-t*1.7);
    float b = cos(u*3.67+v*4.7+t*1.14);
    float c = cos(v*8.02-u*4.18+t*2.14+phase);
    vec2 slope = settings.y/settings.z*vec2(3.456*a+1.101*b-0.627*c,1.41*b+1.203*c);
    float d = distance(world,eye)/(settings.x*settings.z);
    vec2 q = vec2(u,v)*32.0;
    float warp = 1.8*sin(q.y*0.63+q.x*0.14+t*0.57)+sin(q.x*0.48+phase-t*0.39);
    float broad = sin(q.x+warp-t*2.23)+0.57*sin(1.7*q.x+q.y+warp+t*2.9);
    float fine = cos(3.1*q.x-q.y+2.7*warp-t*4.8)+0.5*sin(5.3*q.x+2.1*q.y+t*4.0);
    float chop = strength*0.055*(broad+fine*(1.0-smoothstep(2.0,14.0,d)))/(1.0+0.035*d);
    float dv = strength*0.046*sin(q.y+q.x*0.6+warp+t)/(1.0+0.05*d);
    vec2 n = -tangent*(slope.x+chop)-vec2(-tangent.y,tangent.x)*(slope.y+dv);
    return normalize(vec3(n.x,1.0,n.y));
  }`);

// A bounded ring buffer keeps splashes cheap. Inactive slots skip the ripple math.
const disturb=dualShader(`
  fn studioDisturb(world: vec3f, normal: vec3f, t: f32, scale: f32,
                   a: vec4f, b: vec4f, c: vec4f, d: vec4f) -> vec3f {
    let events = array<vec4f,4>(a,b,c,d);
    var tilt = vec2f(0.0);
    for(var i=0; i<4; i++) {
      let impulse = events[i];
      let age = t-impulse.z;
      if(impulse.w>0.0 && age>=0.0 && age<3.0) {
        let delta = (world.xz-impulse.xy)/scale;
        let r = max(0.001,length(delta));
        let front = r-age*1.45;
        let wave = cos(30.0*front)*exp(-11.0*front*front);
        let fade = (1.0-smoothstep(0.0,3.0,age))*smoothstep(0.0,0.07,age)/(1.0+age);
        tilt += (delta/r)*(impulse.w*0.48*wave*fade);
      }
    }
    return normalize(normal+vec3f(tilt.x,0.0,tilt.y));
  }`,`
  vec3 studioDisturb(vec3 world, vec3 normal, float t, float scale,
                   vec4 a, vec4 b, vec4 c, vec4 d) {
    vec4 events[4] = vec4[4](a,b,c,d);
    vec2 tilt = vec2(0.0);
    for(int i=0; i<4; i++) {
      vec4 impulse = events[i];
      float age = t-impulse.z;
      if(impulse.w>0.0 && age>=0.0 && age<3.0) {
        vec2 delta = (world.xz-impulse.xy)/scale;
        float r = max(0.001,length(delta));
        float front = r-age*1.45;
        float wave = cos(30.0*front)*exp(-11.0*front*front);
        float fade = (1.0-smoothstep(0.0,3.0,age))*smoothstep(0.0,0.07,age)/(1.0+age);
        tilt += (delta/r)*(impulse.w*0.48*wave*fade);
      }
    }
    return normalize(normal+vec3(tilt.x,0.0,tilt.y));
  }`);

// Looking up through the surface. The bright cone approximates the angular
// window into air. Beyond it the diver sees the colour of the deeper water.
const fromBelow=dualShader(`
  fn studioWindow(world: vec3f,eye: vec3f,N: vec3f,shallow: vec3f,deep: vec3f,
                  sun: vec3f,sunlight: vec3f) -> vec4f {
    let V=normalize(world-eye);
    let cosA=clamp(dot(N,V),0.0,1.0);
    let opening=smoothstep(0.625,0.71,cosA);
    let shaft=max(0.0,dot(V,refract(-sun,N,0.751)*-1.0));
    let glint=pow(shaft,128.0);
    let outer=mix(deep,shallow,0.12+0.26*cosA);
    let inner=mix(shallow,vec3f(0.73,0.94,1.0),0.58)+sunlight*glint;
    return vec4f(mix(outer,inner,opening),mix(0.95,0.47,opening));
  }`,`
  vec4 studioWindow(vec3 world,vec3 eye,vec3 N,vec3 shallow,vec3 deep,
                  vec3 sun,vec3 sunlight) {
    vec3 V=normalize(world-eye);
    float cosA=clamp(dot(N,V),0.0,1.0);
    float opening=smoothstep(0.625,0.71,cosA);
    float shaft=max(0.0,dot(V,refract(-sun,N,0.751)*-1.0));
    float glint=pow(shaft,128.0);
    vec3 st_outer=mix(deep,shallow,0.12+0.26*cosA);
    vec3 st_inner=mix(shallow,vec3(0.73,0.94,1.0),0.58)+sunlight*glint;
    return vec4(mix(st_outer,st_inner,opening),mix(0.95,0.47,opening));
  }`);

const illuminate=dualShader(`
  fn studioWater(world: vec3f, eye: vec3f, N: vec3f, depthGap: f32, reflection: vec3f,
                 tint: vec3f, deep: vec3f, sun: vec3f, sunlight: vec3f,
                 params: vec4f, t: f32, phase: f32, scale: f32, foamWidth: f32,
                 waveHeight: f32, breakers: f32, transport: vec2f, debugView: f32,
                 ambient: vec3f) -> vec4f {
    let V = normalize(eye-world);
    let facing = clamp(dot(V,N),0.0,1.0);
    let fresnel = 0.04+0.96*pow(1.0-facing,4.0);
    let path = max(depthGap,0.0)/scale;
    let depth = path*max(0.07,V.y);
    let transmission = exp(-path/params.x);
    let body = mix(deep,tint,exp(-(depth*1.4+path*0.36)/params.x));
    let weight = params.y*(0.34+0.66*fresnel)*(1.0-0.36*transmission);
    let gloss = max(dot(reflect(-V,N),sun),0.0);
    let glint = params.w*(1.65*pow(gloss,540.0)+0.19*pow(gloss,48.0));
    let xz = world.xz/scale;
    let q = xz - transport*t;
    let drift = sin(q.x*8.0+phase+t+sin(q.y*4.0))+cos(q.y*11.0-q.x*3.0-t*1.71);
    let pulse = 0.74+0.26*sin(t*1.63+drift+0.83*xz.y);
    let bank = 1.0-smoothstep(0.0,foamWidth*pulse,depth);
    let folds = sin(q.y*16.0+drift*3.0+t*1.3)+cos(q.x*17.0+drift*2.1);
    let grain = sin(q.x*42.0+q.y*17.0+folds*1.8)*cos(q.y*37.0+folds*2.1)
                +0.32*sin(dot(q,vec2f(93.0,47.0))+folds*4.0);
    let crest = smoothstep(0.34,0.82,waveHeight+drift*0.085)*breakers;
    let contrast = 1.0-smoothstep(0.012,0.065,max(fwidth(q.x),fwidth(q.y)));
    let lace = smoothstep(-0.15,0.7,grain*contrast+drift*0.32+bank*0.33);
    let foam = clamp(params.z*(bank+crest)*(0.1+1.04*lace),0.0,1.0);
    if(debugView==1.0){return vec4f(reflection,1.0);}
    if(debugView==2.0){return vec4f(vec3f(1.0-transmission),1.0);}
    if(debugView==3.0){return vec4f(vec3f(foam),1.0);}
    if(debugView==4.0){return vec4f(N*0.5+0.5,1.0);}
    let shaded = mix(body*ambient,reflection,weight)+sunlight*glint;
    let opacity = clamp(1.0-0.88*transmission+weight+glint+foam,0.0,1.0);
    return vec4f(mix(shaded,vec3f(0.88,0.96,0.94)*ambient,foam),opacity);
  }`,`
  vec4 studioWater(vec3 world, vec3 eye, vec3 N, float depthGap, vec3 reflection,
                 vec3 tint, vec3 deep, vec3 sun, vec3 sunlight,
                 vec4 params, float t, float phase, float scale, float foamWidth,
                 float waveHeight, float breakers, vec2 transport, float debugView,
                 vec3 ambient) {
    vec3 V = normalize(eye-world);
    float facing = clamp(dot(V,N),0.0,1.0);
    float fresnel = 0.04+0.96*pow(1.0-facing,4.0);
    float path = max(depthGap,0.0)/scale;
    float depth = path*max(0.07,V.y);
    float transmission = exp(-path/params.x);
    vec3 body = mix(deep,tint,exp(-(depth*1.4+path*0.36)/params.x));
    float weight = params.y*(0.34+0.66*fresnel)*(1.0-0.36*transmission);
    float gloss = max(dot(reflect(-V,N),sun),0.0);
    float glint = params.w*(1.65*pow(gloss,540.0)+0.19*pow(gloss,48.0));
    vec2 xz = world.xz/scale;
    vec2 q = xz - transport*t;
    float drift = sin(q.x*8.0+phase+t+sin(q.y*4.0))+cos(q.y*11.0-q.x*3.0-t*1.71);
    float pulse = 0.74+0.26*sin(t*1.63+drift+0.83*xz.y);
    float bank = 1.0-smoothstep(0.0,foamWidth*pulse,depth);
    float folds = sin(q.y*16.0+drift*3.0+t*1.3)+cos(q.x*17.0+drift*2.1);
    float grain = sin(q.x*42.0+q.y*17.0+folds*1.8)*cos(q.y*37.0+folds*2.1)
                +0.32*sin(dot(q,vec2(93.0,47.0))+folds*4.0);
    float crest = smoothstep(0.34,0.82,waveHeight+drift*0.085)*breakers;
    float contrast = 1.0-smoothstep(0.012,0.065,max(fwidth(q.x),fwidth(q.y)));
    float lace = smoothstep(-0.15,0.7,grain*contrast+drift*0.32+bank*0.33);
    float foam = clamp(params.z*(bank+crest)*(0.1+1.04*lace),0.0,1.0);
    if(debugView==1.0){return vec4(reflection,1.0);}
    if(debugView==2.0){return vec4(vec3(1.0-transmission),1.0);}
    if(debugView==3.0){return vec4(vec3(foam),1.0);}
    if(debugView==4.0){return vec4(N*0.5+0.5,1.0);}
    vec3 shaded = mix(body*ambient,reflection,weight)+sunlight*glint;
    float opacity = clamp(1.0-0.88*transmission+weight+glint+foam,0.0,1.0);
    return vec4(mix(shaded,vec3(0.88,0.96,0.94)*ambient,foam),opacity);
  }`);

export function waterSurface(T, random, p, style) {
  const group=new T.Group();
  const material=new T.MeshBasicNodeMaterial();
  let course=style.course?riverCourse(T,style.course):null;
  const geometry=course?course.geometry:new T.PlaneGeometry(8,6,128,96).rotateX(-Math.PI/2);
  const mesh=new T.Mesh(geometry,material);
  mesh.userData.skipReflection=true;
  mesh.frustumCulled=false;
  group.add(mesh);

  const clock=uniform(0), phase=uniform(random()*Math.PI*2);
  const direction=uniform(new T.Vector2(1,0));
  const settings=uniform(new T.Vector3(1,p.swell,style.period));
  const drift=uniform(style.flow??0);
  const sun=uniform(new T.Vector3(-0.4,0.32,-1).normalize());
  const sunlight=uniform(new T.Color('#ffe0a1'));
  const ambient=uniform(new T.Color('#ffffff'));
  const optics=uniform(new Vector4(p.clarity,p.reflection,p.foam,1));
  const band=uniform(style.band);
  const debug=uniform(0);
  const coords=course?vec3(uv().x,0,uv().y):modelWorldMatrix.mul(vec4(positionLocal,1)).xyz;
  const tangent=course?attribute('streamDirection','vec2').normalize():direction;
  const axis=course?vec2(1,0):direction;
  material.positionNode=displace(positionLocal,coords,clock,phase,axis,settings,drift);
  const impacts=Array.from({length:4},()=>uniform(new Vector4(0,0,0,0)));
  let slot=0;
  const ripples=uniform(p.ripples);
  const shallow=uniform(new T.Color(p.shallow)),deep=uniform(new T.Color(p.deep));
  const waves=detail(positionWorld,cameraPosition,clock,phase,course?uv():positionWorld.xz,tangent,
    axis,settings,drift,ripples);
  const normal=disturb(positionWorld,waves,clock,settings.x,...impacts);
  const reflectionTint=uniform(new T.Color('#ffffff'));
  let reflectionNode, reflectionEvery=1, lastTick=-Infinity, currentTick=0;
  let reflected=vec3(0.0);
  if(p.reflection>0){
    const image=reflector({resolutionScale:p.resolution,bounces:false});
    reflectionNode=image.reflector;
    isolateMirror(reflectionNode);
    image.target.rotation.x=-Math.PI/2;
    mesh.add(image.target);
    // Opt-in reuse for expensive scenes. Reproject each shaded point into the
    // last capture. An uncorrected screen texture slides when the camera banks.
    const capture=uniform(new Matrix4());
    const reuse=uniform(0);
    let lastCamera;
    const renderMirror=reflectionNode.updateBefore.bind(reflectionNode);
    reflectionNode.updateBefore=frame=>{
      const camera=frame.camera;
      if(optics.value.y===0 && lastCamera===camera) return;
      const elapsed=currentTick-lastTick;
      if(reflectionEvery>1 && camera===lastCamera && elapsed>=0 && elapsed<reflectionEvery){
        reuse.value=1;
        return;
      }
      const result=renderMirror(frame);
      if(result!==false){
        reuse.value=0;
        lastCamera=camera;
        lastTick=currentTick;
        capture.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      }
      return result;
    };
    const clip=capture.mul(vec4(positionWorld,1));
    const previous=clip.xy.div(clip.w.max(0.001)).mul(-0.5).add(0.5);
    const sample=reuse.mix(screenUV.flipX(),previous);
    image.uvNode=sample.add(normal.xz.mul(0.048)).clamp(0.002,0.998);
    reflected=image.rgb.mul(reflectionTint);
    material.addEventListener('dispose',()=>image.dispose());
  }
  // Sample opaque depth before this transparent draw. No per-frame terrain callbacks.
  const gap=viewportLinearDepth.sub(linearDepth()).mul(cameraFar.sub(cameraNear))
    .mul(positionView.length()).div(positionView.z.abs().max(0.001));
  const waveHeight=positionWorld.y.sub(modelWorldMatrix.element(3).y)
    .div(settings.x.mul(settings.y).max(0.0001));
  const color=illuminate(positionWorld,cameraPosition,normal,gap,reflected,
    shallow,deep,sun,sunlight,
    optics,clock,phase,settings.x,band,waveHeight,uniform(style.crest??0),tangent.mul(drift),debug,ambient);
  material.colorNode=color.rgb;
  material.opacityNode=color.a;
  material.transparent=true;
  material.depthWrite=false;
  // Optional screen-space refraction. The ordinary surface keeps using
  // hardware blending and incurs no colour buffer copy. Reject offsets that
  // would pull an opaque foreground object into a submerged pixel.
  const bend=uniform(0);
  let refractionEnabled=false;
  function refraction(amount){
    bend.value=amount;
    if(refractionEnabled===(amount>0)) return;
    refractionEnabled=amount>0;
    if(refractionEnabled){
      const offset=normal.xz.mul(bend).mul(gap.div(settings.x).clamp(0,1));
      const target=screenUV.add(offset).clamp(0.002,0.998);
      const behind=linearDepth(viewportDepthTexture(target)).greaterThan(linearDepth());
      const through=viewportSharedTexture(behind.select(target,screenUV)).rgb;
      material.colorNode=color.a.mix(through,color.rgb);
      material.opacityNode=uniform(1);
    }else{
      material.colorNode=color.rgb;
      material.opacityNode=color.a;
    }
    material.needsUpdate=true;
  }
  const data=group.userData;
  data.studioWater=true;
  let underside=null;
  data.underside=(enabled=true)=>{
    if(!enabled){
      if(underside) underside.visible=false;
      return;
    }
    if(!underside){
      const back=new T.MeshBasicNodeMaterial();
      const tint=fromBelow(positionWorld,cameraPosition,normal,shallow,deep,sun,sunlight);
      back.positionNode=material.positionNode;
      back.colorNode=tint.rgb;
      back.opacityNode=tint.a;
      back.side=T.BackSide;
      back.transparent=true;
      back.depthWrite=false;
      underside=new T.Mesh(mesh.geometry,back);
      underside.frustumCulled=false;
      underside.userData.skipReflection=true;
      group.add(underside);
    }
    underside.visible=true;
  };
  if(course){
    let bankMesh=null;
    data.banks=options=>{
      const next=options===false?null:course.banks({phase:phase.value,...options});
      if(bankMesh){
        group.remove(bankMesh);
        bankMesh.geometry.dispose();
        bankMesh.material.dispose();
      }
      bankMesh=next;
      if(bankMesh) group.add(bankMesh);
      return bankMesh;
    };
    data.setCourse=(points,options)=>{
      const next=riverCourse(T,points,options);
      data.banks(false);
      mesh.geometry.dispose();
      mesh.geometry=next.geometry;
      if(underside) underside.geometry=next.geometry;
      course=next;
      return group;
    };
    data.sampleCourse=(x,z,out)=>course.sample(x-group.position.x,z-group.position.z,out);
    data.courseAt=(along,across=0,out)=>{
      const point=course.at(along,across,out);
      point.x+=group.position.x;
      point.z+=group.position.z;
      return point;
    };
    data.courseLength=()=>course.length;
    data.bankAt=(along,side,fraction=0,out={})=>{
      if(!bankMesh) throw Error('Call banks() before bankAt');
      bankMesh.userData.bankAt(along,side,fraction,out);
      out.x+=group.position.x;
      out.y+=group.position.y;
      out.z+=group.position.z;
      return out;
    };
    // Keep the center of an object inside the dry edge by a caller's chosen radius.
    data.constrain=(x,z,radius=0,out={})=>{
      if(!Number.isFinite(radius)||radius<0) throw Error('constrain expects a nonnegative radius');
      const p=data.sampleCourse(x,z,out);
      const limit=Math.max(0,p.width*(bankMesh?0.43:0.5)-radius);
      const side=T.MathUtils.clamp(p.across,-limit,limit);
      const clamped=side!==p.across||p.pastStart||p.pastEnd;
      if(clamped) data.courseAt(p.along,side,out);
      else {out.x=x;out.z=z;}
      out.clamped=clamped;
      return out;
    };
  }
  // Use Three's per-camera layer mask to skip tiny details on the mirror pass only.
  data.reflectionLayers=(camera,mask)=>{
    if(!camera?.isPerspectiveCamera||!Number.isInteger(mask))
      throw Error('reflectionLayers expects a perspective camera and an integer layer mask');
    if(reflectionNode) reflectionNode.getVirtualCamera(camera).layers.mask=mask;
    lastTick=-Infinity;
  };
  data.refreshReflection=()=>{lastTick=-Infinity;};
  // Continuous values for weather changes and slider drags. Keep the same
  // geometry, material, render target, current impulse ring and shader graph.
  data.tune=options=>{
    const limits={swell:[0,0.5],ripples:[0,2],foam:[0,2],clarity:[0.1,10],
      reflection:[0,1],resolution:[0.25,1]};
    for(const [key,v] of Object.entries(options)){
      if(key==='shallow'||key==='deep'){
        if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v)) throw Error(key+' expects #rrggbb');
      }else if(!Object.hasOwn(limits,key)||!Number.isFinite(v)||v<limits[key][0]||v>limits[key][1]){
        throw Error('Invalid live water parameter '+key);
      }
    }
    if(options.reflection>0 && !reflectionNode)
      throw Error('Create the surface with reflection above zero before fading it in');
    if(options.shallow) shallow.value.set(options.shallow);
    if(options.deep) deep.value.set(options.deep);
    if(options.resolution && reflectionNode && reflectionNode.resolutionScale!==options.resolution){
      reflectionNode.resolutionScale=options.resolution;
      data.refreshReflection();
    }
    if(options.reflection>0 && optics.value.y===0) data.refreshReflection();
    settings.value.y=options.swell??settings.value.y;
    ripples.value=options.ripples??ripples.value;
    optics.value.x=options.clarity??optics.value.x;
    optics.value.y=options.reflection??optics.value.y;
    optics.value.z=options.foam??optics.value.z;
    return group;
  };
  data.update=tick=>{
    if(tick<currentTick) data.refreshReflection();
    currentTick=tick;
    clock.value=tick/60;
  };
  // A walker is optional. Preserve the existing water clock, waves and
  // collision surface. Only emit ripples when a foot crosses shallow water.
  let lastFoot=null,travel=0;
  data.footsteps=(position,tick)=>{
    if(!position){lastFoot=null;travel=0;return false;}
    const {x,y,z}=position;
    if(![x,y,z,tick].every(Number.isFinite))throw Error('Expected foot position and tick');
    const inside=course?data.sampleCourse(x,z,{}).inside:
      Math.abs(x-group.position.x)<=4*group.scale.x&&Math.abs(z-group.position.z)<=3*group.scale.z;
    const depth=data.heightAt(x,z,tick)-y;
    if(!inside||depth<-.04||depth>.76){lastFoot=null;travel=0;return false;}
    const d=lastFoot?Math.hypot(x-lastFoot.x,z-lastFoot.z):0;
    const enter=!lastFoot||tick<lastFoot.tick||d>2;
    lastFoot={x,z,tick};
    travel=enter?0:travel+d;
    if(!enter&&travel<.58)return false;
    travel=0;
    data.impact(x,z,tick,enter?.55:.35);
    return true;
  };
  data.impact=(x,z,tick,strength=1)=>{
    if(![x,z,tick,strength].every(Number.isFinite)||strength<0||strength>3)
      throw Error('impact expects finite x, z, tick and strength 0..3');
    impacts[slot].value.set(x,z,tick/60,strength);
    slot=(slot+1)%impacts.length;
  };
  data.clearImpacts=()=>{
    for(const target of impacts) target.value.w=0;
    slot=0;
    lastFoot=null;travel=0;
  };
  data.inspect=mode=>{
    const index=['beauty','reflection','depth','foam','normal'].indexOf(mode);
    if(index<0) throw Error('Expected beauty, reflection, depth, foam or normal');
    debug.value=index;
  };
  // Keep at least six samples per swell where the device budget permits.
  // Keep segment counts even and move the sheet by complete cells in follow().
  let nx=128,nz=96;
  function refine(){
    if(course||!style.crest)return;
    const mobile=globalThis.matchMedia?.('(pointer:coarse)').matches;
    const max=mobile?192:384;
    const cells=(span,min)=>Math.max(min,Math.min(max,32*Math.ceil(
      span*6/(32*settings.value.x*settings.value.z))));
    const x=cells(group.scale.x*8,128),z=cells(group.scale.z*6,96);
    if(x===nx&&z===nz)return;
    mesh.geometry.dispose();
    mesh.geometry=new T.PlaneGeometry(8,6,x,z).rotateX(-Math.PI/2);
    if(underside)underside.geometry=mesh.geometry;
    nx=x;nz=z;
  }
  data.fit=({width,length=width,level=0,units=Math.max(1,width/76,length/57)}={})=>{
    if(course) throw Error('Use setCourse for a river ribbon');
    if(![width,length,level,units].every(Number.isFinite)||Math.min(width,length,units)<=0)
      throw Error('fit expects positive width, length and units with a finite level');
    group.scale.set(width/8,1,length/6);
    group.position.y=level;
    settings.value.x=units;
    refine();
    return group;
  };
  data.configure=options=>{
    for(const [key,value] of Object.entries(options)){
      if(key==='sun'){
        if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite)||Math.hypot(...value)<1e-6)
          throw Error('sun expects a nonzero [x,y,z] direction toward the light');
        sun.value.set(...value).normalize();
      }else if(key==='sunlight'||key==='reflectionTint'||key==='ambient'){
        if(!/^#[0-9a-f]{6}$/i.test(value)) throw Error(key+' expects #rrggbb');
        ({sunlight,reflectionTint,ambient})[key].value.set(value);
      }else{
        if(!Number.isFinite(value)) throw Error(key+' must be finite');
        if(key==='heading') direction.value.set(Math.cos(value*Math.PI/180),Math.sin(value*Math.PI/180));
        else if(key==='flow') drift.value=value;
        else if(key==='units' && value>0) settings.value.x=value;
        else if(key==='wavelength' && value>0) settings.value.z=value;
        else if(key==='foamWidth' && value>0) band.value=value;
        else if(key==='glint' && value>=0) optics.value.w=value;
        else if(key==='refraction' && value>=0 && value<=0.15) refraction(value);
        else if(key==='reflectionEvery' && Number.isInteger(value) && value>=1 && value<=6){
          reflectionEvery=value;
          data.refreshReflection();
        }
        else throw Error('Invalid water setting '+key);
      }
    }
    refine();
    return group;
  };
  data.follow=(x,z)=>{
    if(course) throw Error('A river ribbon stays on its course');
    if(!Number.isFinite(x)||!Number.isFinite(z)) throw Error('follow expects finite x and z');
    const dx=Math.abs(group.scale.x)*8/nx, dz=Math.abs(group.scale.z)*6/nz;
    group.position.x=Math.round(x/dx)*dx;
    group.position.z=Math.round(z/dz)*dz;
  };
  // Matching analytic surface for particles and visual buoyancy. No GPU readback.
  const localSample={};
  data.heightAt=(x,z,tick)=>{
    const t=tick/60, wind=direction.value, s=settings.value;
    const river=course && data.sampleCourse(x,z,localSample);
    const u=((river?river.along:x*wind.x+z*wind.y)/s.x-t*drift.value)/s.z;
    const v=(river?river.across:-x*wind.y+z*wind.x)/(s.x*s.z);
    return group.position.y+s.x*s.y*(
      0.55*Math.sin(u*6.283+phase.value-t*1.7)
      +0.30*Math.sin(u*3.67+v*4.7+t*1.14)
      +0.15*Math.sin(v*8.02-u*4.18+t*2.14+phase.value));
  };
  // Sample the same two triangles as PlaneGeometry at the contact point.
  data.surfaceAt=(x,z,tick)=>{
    if(course||!style.crest)return data.heightAt(x,z,tick);
    const dx=group.scale.x*8/nx,dz=group.scale.z*6/nz;
    const u=(x-group.position.x)/dx,v=(z-group.position.z)/dz;
    const a=u-Math.floor(u),b=v-Math.floor(v);
    const x0=x-a*dx,z0=z-b*dz,h=data.heightAt;
    const east=h(x0+dx,z0,tick),south=h(x0,z0+dz,tick);
    return a+b<=1?(1-a-b)*h(x0,z0,tick)+a*east+b*south:
      (a+b-1)*h(x0+dx,z0+dz,tick)+(1-b)*east+(1-a)*south;
  };
  data.surfaceInfo=()=>({columns:nx,rows:nz,crestLimit:group.position.y+settings.value.x*settings.value.y,
    cellWidth:group.scale.x*8/nx,cellLength:group.scale.z*6/nz});
  // Average the swell slope over a footprint. Avoid tracking the tiny
  // fragment-only ripples with floating scenery and vehicles.
  data.normalAt=(x,z,tick,radius=0.05*settings.value.x,out=new T.Vector3())=>{
    if(![x,z,tick,radius].every(Number.isFinite)||radius<=0)
      throw Error('normalAt expects finite x,z,tick and positive radius');
    const h=data.heightAt;
    return out.set(h(x-radius,z,tick)-h(x+radius,z,tick),2*radius,
      h(x,z-radius,tick)-h(x,z+radius,tick)).normalize();
  };
  const up=new T.Vector3(0,1,0),tilt=new T.Vector3(),rotation=new T.Quaternion();
  data.float=(object,tick,yaw=0,lift=0,radius)=>{
    if(!object?.isObject3D||![yaw,lift].every(Number.isFinite))
      throw Error('float expects an object, tick, yaw in radians and lift');
    const {x,z}=object.position;
    data.normalAt(x,z,tick,radius,tilt);
    object.position.y=data.surfaceAt(x,z,tick)+lift;
    object.quaternion.setFromUnitVectors(up,tilt).multiply(rotation.setFromAxisAngle(up,yaw));
    return object;
  };
  data.floatAt=(object,x,z,tick,{yaw=0,lift=0,radius}={})=>{
    if(!object?.isObject3D||![x,z,tick,yaw,lift].every(Number.isFinite)||
        (radius!==undefined&&(!Number.isFinite(radius)||radius<=0)))
      throw Error('floatAt expects object, x, z, tick and optional {yaw,lift,radius}');
    object.position.set(x,0,z);
    return data.float(object,tick,yaw,lift,radius);
  };
  data.flowAt=(x,z,out=new T.Vector3())=>{
    const river=course && data.sampleCourse(x,z,localSample);
    const speed=drift.value*settings.value.x;
    if(river && !river.inside) return out.set(0,0,0);
    return out.set(river?river.dx:direction.value.x,0,river?river.dz:direction.value.y).multiplyScalar(speed);
  };
  data.configure({heading:style.heading??25});
  data.update(0);
  return group;
}

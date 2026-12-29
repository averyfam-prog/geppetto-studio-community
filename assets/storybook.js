import {isolateMirror} from './reflection.js';
import {RenderPipeline,NeutralToneMapping,PCFShadowMap} from 'three/webgpu';
import {wgslFn,cameraPosition,pass,reflector,screenUV,texture,positionWorld,vec4,vec3,uv,getViewPosition,uniform,smoothstep,mix} from 'three/tsl';
import {bloom} from 'three/addons/tsl/display/BloomNode.js';
import {ao} from 'three/addons/tsl/display/GTAONode.js';

// Integrate low-altitude haze up to the visible surface. Project a soft
// broken cloud layer along the direction of the afternoon sun.
const shafts=wgslFn(`
  fn storyShafts(eye: vec3f, endPoint: vec3f, drift: f32) -> f32 {
    let ray=endPoint-eye;
    let lengthM=min(76.0,length(ray));
    let stride=normalize(ray)*lengthM/8.0;
    var density=0.0;
    for(var i=0;i<8;i++){
      let p=eye+stride*(f32(i)+0.5);
      let q=p.xz+vec2f(0.75,-1.896)*p.y+vec2f(drift,0.0);
      let cloud=sin(q.x*0.31+q.y*0.11)+0.68*cos(q.x*0.56-q.y*0.23)+0.38*sin(q.x*0.91);
      density+=smoothstep(0.15,1.55,cloud)*(1.0-smoothstep(3.0,42.0,p.y));
    }
    return density*lengthM*0.00034;
  }`);

// Activate only for marked environments. The HUD stays in the DOM.
export function createPipeline(renderer,scene,camera,tier){
  let enabled=false,sky;
  scene.traverseVisible(node=>{
    if(node.userData.storybook)enabled=true;
    if(node.name==='Cloud layer')sky=node;
  });
  if(!enabled)return;
  renderer.shadowMap.type=PCFShadowMap;
  renderer.toneMapping=NeutralToneMapping;
  renderer.toneMappingExposure=1.12;
  if(tier==='mobile'){
    scene.traverse(node=>{
      if(node.isDirectionalLight&&node.castShadow)node.shadow.mapSize.set(1024,1024);
      if(node.name==='Street borders')for(const lod of node.children)lod.levels[1].distance=19;
    });
    return {render:()=>renderer.render(scene,camera)};
  }
  // One low-resolution planar capture for the entire rainy street.
  // Mobile still gets wet roughness and darkening without an extra pass.
  const roads=[];
  scene.traverseVisible(o=>{if(o.material?.userData.wetStreet)roads.push(o);});
  for(const road of roads){
    const mat=road.material;
    const reflection=reflector({resolutionScale:tier==='ultra'?.5:.3,bounces:false});
    isolateMirror(reflection.reflector);
    reflection.target.rotation.x=-Math.PI/2;
    reflection.target.position.y=.026;
    road.userData.skipReflection=true;
    road.add(reflection.target);
    const patch=texture(mat.roughnessMap,positionWorld.xz.mul(.29)).b;
    const ripple=texture(mat.normalMap,positionWorld.xz.mul(.8)).rg.sub(.5);
    reflection.uvNode=screenUV.flipX().add(ripple.mul(.045)).clamp(.002,.998);
    const wet=smoothstep(.26,.64,patch);
    mat.emissiveNode=reflection.rgb.mul(wet.mul(.43).add(.055));
    mat.addEventListener('dispose',()=>reflection.dispose());
  }
  const pipeline=new RenderPipeline(renderer);
  const world=pass(scene,camera,{samples:0});
  const color=world.getTextureNode();
  const depth=world.getTextureNode('depth');
  const contact=ao(depth,null,camera);
  contact.resolutionScale=tier==='ultra'?1:.5;
  contact.samples.value=tier==='ultra'?16:8;
  contact.radius.value=.46;
  const ambient=contact.getTextureNode().r.mul(.58).add(.42);
  const glow=bloom(color,.19,.52,.84);
  // Reconstruct world height from the opaque depth. Fog stays shallow
  // around the player and gathers in the distance below the peaks.
  const view=getViewPosition(uv(),depth.r,uniform(camera.projectionMatrixInverse));
  const point=uniform(camera.matrixWorld).mul(vec4(view,1)).xyz;
  const mist=smoothstep(16,130,view.z.negate())
    .mul(smoothstep(3,60,point.y).oneMinus()).mul(.32);
  const lit=mix(color.rgb.mul(ambient),vec3(.56,.47,.55),mist);
  const drift=uniform(0);
  const haze=shafts(cameraPosition,point,drift).mul(vec3(1,.71,.37));
  pipeline.outputNode=vec4(lit.add(glow.rgb).add(haze),color.a);
  return {render:()=>{drift.value=(sky?.rotation.y??0)*93;pipeline.render();}};
}

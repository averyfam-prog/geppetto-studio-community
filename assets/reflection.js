import {reflector,screenUV,texture,positionWorld,smoothstep} from 'three/tsl';
// Reading the main MSAA depth buffer inside a single-sample reflection pass
// is invalid on WebGPU. Omit screen effects and other reflective surfaces.
// Keep the riverbed, banks, and all ordinary scene materials in the mirror.
export function isolateMirror(node){
  const capture=node.updateBefore.bind(node);
  const hidden=[];
  let busy=false;
  node.updateBefore=frame=>{
    if(busy) return false;
    busy=true;
    try{
      frame.scene.traverseVisible(o=>{
        if(o.userData.skipReflection){
          o.visible=false;
          hidden.push(o);
        }
      });
      return capture(frame);
    }finally{
      for(const o of hidden) o.visible=true;
      hidden.length=0;
      busy=false;
    }
  };
}

export function wetRoads(scene,tier){
  // One low-resolution planar capture for the entire rainy street.
  // Mobile still gets wet roughness and darkening without an extra pass.
  const roads=[];
  scene.traverseVisible(o=>{if(o.material?.userData?.wetStreet)roads.push(o);});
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
}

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

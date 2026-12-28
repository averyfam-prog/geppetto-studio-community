// Shared by the offline gallery and the selected factories in an export.
// No filesystem, model or catalog is needed by a running scene.
export function installAssets(Studio, definitions, audio, music) {
  const inspecting=typeof window!=='undefined' && new URLSearchParams(location.search).has('inspect');
  const seen=inspecting?[]:null;
  function resolveOptions(id, overrides={},snap=false){
    if (!Object.hasOwn(definitions, id)) throw Error('Asset not packed: ' + id);
    if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides))
      throw Error('Expected a parameter object for ' + id);
    const [params] = definitions[id];
    for (const key of Object.keys(overrides)) {
      if (!Object.hasOwn(params, key)) throw Error(id + ': unknown ' + key + '. Use ' + Object.keys(params).join(', '));
    }
    const p = {};
    for (const [key, rule] of Object.entries(params)) {
      const given = Object.hasOwn(overrides, key);
      if(snap && !given) continue;
      if (typeof rule === 'string') {
        const value = given ? overrides[key] : rule;
        if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw Error(id + '.' + key + ' expects #rrggbb');
        p[key] = value;
      } else {
        const [initial, min, max, step] = rule;
        const value = given ? overrides[key] : initial;
        const ticks = Number.isFinite(value) ? (value - min) / step : NaN;
        const valid=Number.isFinite(ticks) && value>=min && value<=max;
        // Keep decimal half-steps such as (1.15 - 0.2) / 0.1 from rounding down.
        const nearest=valid?Number((min+Math.round(ticks+Number.EPSILON*Math.max(1,ticks)*4)*step).toPrecision(13)):null;
        if (!valid || (!snap && Math.abs(ticks - Math.round(ticks)) > 1e-7))
          throw Error(id + '.' + key + ' expects ' + min + '..' + max + ' step ' + step + ', got ' + String(value).slice(0,50)+
            (valid?'. Nearest valid value '+nearest:''));
        p[key] = snap?nearest:value;
      }
    }
    return p;
  }
  function createGroup(id, seed, overrides) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw Error('Use a uint32 seed');
    const p=resolveOptions(id,overrides);
    const create=definitions[id][1];
    const group = create(Studio.THREE, Studio.random(seed), Object.freeze(p));
    if (!group?.isGroup) throw Error(id + ' must return a THREE.Group');
    return group;
  }
  function make(...args) {
    try {
      const group=createGroup(...args);
      if(seen) seen.push([args[0],new WeakRef(group)]);
      return group;
    }
    catch(error) {
      // A rejected start() in a file:// document can suppress unhandledrejection.
      // The engine forwards console errors to its visible overlay and report.
      if (typeof window !== 'undefined' && window.report) console.error(error.message);
      throw error;
    }
  }
  // Optional one-time framing for studies. Use current world transforms, not
  // placement guesses. Do not change the field of view or simulate gameplay.
  function frame(camera, groups, margin=1.15) {
    if(!camera?.isPerspectiveCamera || camera.parent || !Array.isArray(groups) ||
       !Number.isFinite(margin) || margin<1 || margin>4)
      throw Error('frame expects a free perspective camera, an array and margin 1 to 4');
    const boxes=[];
    for(const group of groups) {
      group.updateWorldMatrix(true,true);
      group.traverseVisible(o=>{
        if(!o.geometry) return;
        const bounds=o.isInstancedMesh?o:o.geometry;
        bounds.computeBoundingBox();
        const box=bounds.boundingBox.clone().applyMatrix4(o.matrixWorld);
        if(!box.isEmpty()) boxes.push(box);
      });
    }
    if(!boxes.length) throw Error('No visible geometry to frame');
    const union=boxes[0].clone();
    for(const b of boxes) union.union(b);
    const center=union.getCenter(new Studio.THREE.Vector3());
    const slope=Math.tan(camera.getEffectiveFOV()*Math.PI/360);
    let z=-Infinity;
    for(const {min,max} of boxes) {
      const halfW=Math.max(max.x-center.x,center.x-min.x);
      const halfH=Math.max(max.y-center.y,center.y-min.y);
      z=Math.max(z,max.z+Math.max(camera.near*2,margin*Math.max(halfH,halfW/camera.aspect)/slope));
    }
    if(!Number.isFinite(z) || z-union.min.z>=camera.far) throw Error('Scene exceeds camera range');
    camera.position.set(center.x,center.y,z);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
  }
  function attached() {
    const ids=new Set();
    for(const [id,ref] of seen){
      let node=ref.deref();
      while(node?.visible){
        if(node.isScene) { ids.add(id); break; }
        node=node.parent;
      }
    }
    return [...ids];
  }
  // Inspection only. Render one frame without a given asset, restoring
  // visibility before returning. No simulation ticks or inputs are consumed.
  function omit(id) {
    const changed=[];
    try {
      for(const [key,ref] of seen){
        const group=ref.deref();
        if(key===id && group?.visible){
          changed.push(group);
          group.visible=false;
        }
      }
      window.studioStep(0);
    } finally {
      for(const group of changed) group.visible=true;
    }
  }
  const api=inspecting ? {make,frame,attached,omit} : {make,frame};
  if(audio)api.audio=audio;
  if(music){
    api.sound=audio({volume:.4});
    if(inspecting){
      const counts=new Map(api.sound.effects.map(id=>[id,{played:0,dropped:0}]));
      const fx=api.sound.fx;
      api.sound.fx=(id,options)=>{
        const accepted=fx(id,options);
        const count=counts.get(id);
        if(count)count[accepted?'played':'dropped']++;
        return accepted;
      };
      api.cues=()=>Object.fromEntries(Array.from(counts,([id,row])=>[id,{...row}]));
    }
    api.sound.bind(music);
  }
  api.snap=(id,overrides)=>resolveOptions(id,overrides,true);
  if(Studio.THREE.drive)api.drive=Studio.THREE.drive;
  if(Studio.THREE.world){
    api.world=(...args)=>Studio.THREE.world(make,...args);
    api.worldPlan=Studio.THREE.worldPlan;
  }
  if(Studio.THREE.waterscape){
    api.waterscape=(id,seed,params,options)=>Studio.THREE.waterscape(
      Studio.THREE,Studio.random(seed),id,make(id,seed,params),options);
  }
  return Object.freeze(api);
}

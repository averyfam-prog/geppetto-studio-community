/** @typedef {{x:number,z:number}} GroundPoint */
/** @typedef {{x:number,y:number,z:number}} SpacePoint */
function finite(value,path){
  if(!Number.isFinite(value))throw RangeError(path+' expected a finite number, got '+String(value));
  return value;
}
function delta(a,b,axes){
  return finite(Math.hypot(...axes.map(k=>finite(a?.[k],'a.'+k)-finite(b?.[k],'b.'+k))),'distance');
}
/** @param {GroundPoint} a @param {GroundPoint} b */
export function distanceXZ(a,b){return delta(a,b,['x','z']);}
/** @param {SpacePoint} a @param {SpacePoint} b */
export function distanceXYZ(a,b){return delta(a,b,['x','y','z']);}
export function checkPose(node,tick){
  for(const field of ['position','scale','rotation','quaternion']){
    const v=node[field];
    for(const axis of field==='quaternion'?'xyzw':'xyz'){
      if(!Number.isFinite(v?.[axis]))finite(v?.[axis],'Tick '+tick+' '+(node.name||node.type)+' '+field+'.'+axis);
    }
  }
  if(Math.abs(node.quaternion.lengthSq()-1)>.001)throw Error('Tick '+tick+' '+node.name+' invalid quaternion length');
}
export function motionGuard(options){
  const tracked=new Map();
  return (scene,tick)=>{
    scene.traverse(node=>{
      checkPose(node,tick);
      const rule=options.find(r=>r.name===node.name);
      if(!rule)return;
      const old=tracked.get(node),pos=node.position;
      const speed=old?distanceXYZ(old.pos,pos)*60:0;
      const still=old&&speed<1e-6?old.still+1:0;
      tracked.set(node,{pos:pos.clone(),still});
      const issue=pos.y<rule.floor?'fall y='+pos.y:speed>rule.maxSpeed?'speed='+speed:
        still>=rule.maxStill?'stalled for '+still+' ticks':null;
      if(issue)throw Error('Tick '+tick+' '+node.name+' '+issue+'; inspect transform and movement update');
    });
  };
}

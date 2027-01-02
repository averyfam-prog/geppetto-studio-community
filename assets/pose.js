// Fixed-tick pose offsets. A missing joint is ignored during preview for compatibility.
export function samplePose(frames,tick){
  if(!frames?.length)return {};
  const b=frames.find(f=>f.tick>=tick)??frames.at(-1);
  const a=frames.findLast(f=>f.tick<=tick)??frames[0];
  const u=a===b?0:(tick-a.tick)/(b.tick-a.tick);
  return Object.fromEntries([...new Set([...Object.keys(a.pose),...Object.keys(b.pose)])].map(id=>
    [id,[0,1,2].map(i=>(a.pose[id]?.[i]??0)*(1-u)+(b.pose[id]?.[i]??0)*u)]));
}
export function applyPose(joints,pose,weight=1){
  for(const [id,angles] of Object.entries(pose)){
    if(!Object.hasOwn(joints,id))continue;
    const r=joints[id].rotation;
    r.x+=angles[0]*weight;r.y+=angles[1]*weight;r.z+=angles[2]*weight;
  }
}
export function behaviorAt(tick,settings={},distance=Infinity){
  const {mode='idle',radius=1,awareness=2,pace=1}=settings;
  if(!['idle','patrol','follow','flee','guard'].includes(mode)||![radius,awareness,pace].every(v=>Number.isFinite(v)&&v>=0&&v<=20))throw Error('Check behavior mode and ranges 0 to 20');
  const awake=distance<=awareness;
  const t=tick*pace/60;
  const x=mode==='patrol'?radius*Math.sin(t):awake&&['follow','flee'].includes(mode)?(mode==='flee'?-1:1)*Math.min(distance,radius):0;
  return {x,alert:awake&&mode!=='idle',attack:awake&&mode==='guard'};
}

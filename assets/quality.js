// Fit perspective player views to phones within the tier's pixel and edge limits.
export function fitPlayerView([width,height],w,h){
  if(!(w>0&&h>0))return [width,height];
  const scale=Math.min(width/Math.max(w,h),Math.sqrt(width*height/(w*h)));
  return [w,h].map(v=>Math.max(1,Math.floor(v*scale)));
}

// Adapt pixels, never simulation time.
// Inspection is fixed for repeatable visual comparisons.
export function qualityPlan({mode='auto',adaptiveDetail=false,mobile=false,fallback=false,fixed=false}={}){
  if(!['auto','mobile','high','ultra'].includes(mode))throw Error('Unknown quality');
  const tier=mode!=='auto'?mode:fallback?'mobile':'high';
  const sizes=[[960,540],[1280,720],[1600,900],[1920,1080]];
  const ceiling=tier==='mobile'?1:3;
  // Touch changes the initial pixel budget, not the available effects.
  let level=mobile&&mode==='auto'?1:ceiling,count=0,total=0,good=0,cooldown=90,detail=1;
  return {tier,get detail(){return detail;},get size(){return sizes[level].slice();},
    sample(ms){
      if(fixed||mode!=='auto'||!(ms>0&&ms<1000))return false;
      ms=Math.min(ms,150);
      if(cooldown){cooldown--;return false;}
      total+=ms;
      if(++count<90)return false;
      const average=total/count;
      count=total=0;
      good=average<17.7?good+1:0;
      // Reduce cosmetic range and costly effects after exhausting the pixel budget.
      // Recover in reverse order to avoid oscillation.
      if(adaptiveDetail&&((average>23&&level===0&&detail>.5)||(good>=4&&detail<1))){
        detail+=average>23?-.25:.25;
        cooldown=120;good=0;
        return false;
      }
      const next=average>23?Math.max(0,level-1):good>=4?Math.min(ceiling,level+1):level;
      if(next===level)return false;
      level=next;cooldown=120;good=0;
      return true;
    }};
}

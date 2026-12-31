// Heuristics are deliberately separate from pass/fail assertions.
export function quality(data,width,height,scene,previous,{exceptions=[],maxSubmitMs}={}){
  const light=(x,y)=>{
    const i=4*(y*width+x);
    return (.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;
  };
  const warnings=[...(scene.visibility??[])];
  let sum=0,second=0,n=0,dark=0,bright=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=light(x,y);
    if(v<.06)dark++;
    if(v>.94)bright++;
    if(y>=height*.4&&y<height*.55){sum+=v;second+=v*v;n++}
  }
  const deviation=Math.sqrt(Math.max(0,second/n-(sum/n)**2));
  if(deviation<.025)warnings.push({code:'uniform-horizon',deviation});
  for(const [code,value] of [['very-dark',dark],['washed-out',bright]])
    if(value>width*height*.82)warnings.push({code,fraction:value/(width*height)});
  for(const [id,target] of Object.entries(scene.targets??{})){
    if(!target.framed||!target.screen)continue;
    const [x,y]=target.screen.map((v,i)=>Math.round(v*(i?height:width)));
    const r=Math.max(2,Math.round(target.heightFraction*height*.6));
    if(x-r<0||x+r>=width||y-r<0||y+r>=height)continue;
    const contrast=Math.max(...[[r,0],[-r,0],[0,r],[0,-r]].map(([dx,dy])=>Math.abs(light(x+dx,y+dy)-light(x,y))));
    if(contrast<.04)warnings.push({code:'low-local-contrast',id,contrast});
  }
  const a=previous?.counts?.triangles,b=scene.counts?.triangles;
  if(a>0&&b>0&&Math.max(a/b,b/a)>2)warnings.push({code:'geometry-jump',from:a,to:b});
  const measured=scene.timing?.medianSubmitMs;
  if(measured>maxSubmitMs)warnings.push({code:'expensive-view',medianSubmitMs:measured,maxSubmitMs});
  const accepted=[],review=[];
  for(const warning of warnings){
    const match=exceptions.find(rule=>rule.code===warning.code&&(rule.id===undefined||rule.id===warning.id));
    if(match)accepted.push({...warning,reason:match.reason});
    else review.push(warning);
  }
  return {warnings:review.slice(0,40),accepted:accepted.slice(0,40),limits:'Submit timing measures CPU submission only. Approximate projected bounds, center rays against declared solids and a low resolution image including HUD. Compare adjacent poses to investigate detail switches.'};
}

export async function reviewFrame(app,png,scene,previous,config){
  const page=await app.newPage({offline:true});
  try{
    const pixels=await page.evaluate(async text=>{
      const blob=new Blob([Uint8Array.from(atob(text),c=>c.charCodeAt(0))],{type:'image/png'});
      const image=await createImageBitmap(blob);
      const ctx=new OffscreenCanvas(160,90).getContext('2d');
      ctx.drawImage(image,0,0,160,90);image.close();
      return Array.from(ctx.getImageData(0,0,160,90).data);
    },png.toString('base64'));
    return quality(pixels,160,90,scene,previous,config);
  }finally{await page.close()}
}

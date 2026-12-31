import * as T from 'three/webgpu';

// Port local coordinates share one orientation with the walking controller.
// A pier points toward local +Z. Heading zero sails toward world -Z.
export function archipelago(ports,layout){
  if(layout===true||layout===undefined)layout=ports.map((_,i)=>({x:300*Math.floor(i/2),z:i%2?260:0,angle:i%2?Math.PI:0}));
  if(!Array.isArray(layout)||layout.length!==ports.length||new Set(ports).size!==ports.length)
    throw Error('Supply one location per distinct port');
  const sites=layout.map(({x,z,angle=0,radius=14},i)=>{
    if(![x,z,angle,radius].every(Number.isFinite)||radius<=0)throw Error('Invalid port location');
    const c=Math.cos(angle),s=Math.sin(angle);
    const world=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
    const local=(a,b)=>({x:c*(a-x)-s*(b-z),z:s*(a-x)+c*(b-z)});
    const berth=world(-5,41);
    return {id:ports[i],x,z,angle,radius,world,local,berth,heading:Math.PI-angle,
      distance:(a,b)=>Math.hypot(a-berth.x,b-berth.z)};
  });
  const nearest=(x,z)=>sites.reduce((a,b)=>a.distance(x,z)<=b.distance(x,z)?a:b);
  function blocked(x,z){
    return sites.some(site=>{
      const p=site.local(x,z);
      return (Math.abs(p.x)<35&&p.z<33&&p.z>-115)||(Math.abs(p.x)<4&&p.z>=33&&p.z<48);
    });
  }
  function draw(canvas,x,z,yaw,target,full=false){
    const ctx=canvas.getContext('2d'),r=canvas.width/2;
    const scale=r*.8/Math.max(50,...sites.map(s=>s.distance(x,z)));
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();ctx.translate(r,r);
    ctx.fillStyle='#081b29e8';ctx.strokeStyle='#ddbf81';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,r-3,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.font=(full?18:15)+'px system-ui';ctx.textAlign='center';ctx.fillStyle='#ffeab4';ctx.fillText('N',0,20-r);
    for(const site of sites){
      const a=(site.berth.x-x)*scale,b=(site.berth.z-z)*scale;
      ctx.fillStyle=site.id===target?'#ffd065':'#e0eacd';
      ctx.beginPath();ctx.arc(a,b,5,0,Math.PI*2);ctx.fill();
      ctx.fillText(site.id,a,b+(b>0?-11:20),r*.85);
    }
    ctx.rotate(yaw);ctx.fillStyle='#69ead8';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,8);ctx.lineTo(-7,8);ctx.fill();ctx.restore();
  }
  return {sites,nearest,blocked,draw};
}

// Transition thresholds are screen-space radii. The lower exit threshold prevents chatter.
// During a blend only the two temporary layers use transparent materials.
// Keep the originals intact, including shared maps and per-instance colors.
function fadeLayer(root){
  const copies=new Map(),originals=new Map();
  function copy(m){
    if(!copies.has(m)){
      const clone=m.clone();
      clone.transparent=true;clone.depthWrite=false;
      copies.set(m,clone);
    }
    return copies.get(m);
  }
  function restore(){
    for(const [node,material] of originals)node.material=material;
    originals.clear();
  }
  return {
    show(value){
      root.visible=value>0;
      if(value<=0||value>=1){restore();return}
      if(!originals.size)root.traverse(node=>{
        if(!node.material)return;
        originals.set(node,node.material);
        node.material=Array.isArray(node.material)?node.material.map(copy):copy(node.material);
      });
      for(const [src,dst] of copies)dst.opacity=src.opacity*value;
    },
    dispose(){restore();for(const clone of copies.values())clone.dispose();copies.clear()}
  };
}
export function regions(scene,sites,create,{enter=.23,exit=.18,radius=32,blendTicks=0}={}){
  if(!Number.isSafeInteger(blendTicks)||blendTicks<0||blendTicks>600)throw Error('Expected zero to 600 blend ticks');
  if(!(enter>exit&&exit>0&&radius>0))throw Error('Invalid region thresholds');
  const groups=sites.map((site,i)=>{
    const root=new T.Group(),far=create(site,i,false),near=create(site,i,true);
    root.name=site.id;root.position.set(site.x,0,site.z);root.rotation.y=site.angle;
    root.add(far,near);scene.add(root);near.visible=false;
    return {root,far,near,site,detail:false,amount:null,high:fadeLayer(near),low:fadeLayer(far)};
  });
  function update(camera,active){
    for(const item of groups){
      const {root,far,near,site}=item;
      const projected=radius/(Math.max(.1,camera.position.distanceTo(root.position))*Math.tan(camera.fov*Math.PI/360));
      item.detail=active===site.id||projected>(item.detail?exit:enter);
      const target=Number(item.detail);
      if(!blendTicks||item.amount===null)item.amount=target;
      else item.amount+=Math.sign(target-item.amount)*Math.min(1/blendTicks,Math.abs(target-item.amount));
      if(Math.abs(target-item.amount)<1e-8)item.amount=target;
      const eased=item.amount*item.amount*(3-2*item.amount);
      item.high.show(eased);item.low.show(1-eased);
    }
  }
  return {groups,update,dispose(){for(const {root,high,low} of groups){high.dispose();low.dispose();root.removeFromParent()}}};
}

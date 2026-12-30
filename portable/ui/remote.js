const $=id=>document.getElementById(id);
const game=$('game'), prior=$('prior'), builds=$('build'), projects=$('project');
let state=[], selected, comparing=false, recorder, busy=false;
const current=()=>state[Number(projects.value)];
const previous=()=>selected&&current()?.history[current().history.findIndex(b=>b.id===selected.id)+1];
const app=()=>game.contentWindow;
const canvas=()=>game.contentDocument.querySelector('canvas');
const label=b=>'#'+b.id+' · '+new Date(b.at).toLocaleTimeString()+' · '+b.hash;
function save(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function stop(){
  recorder?.();
}
function load(trace){
  stop();
  window.previewTrace=trace;
  const old=previous();
  comparing=Boolean(comparing&&old);
  prior.hidden=!comparing;
  $('compare').textContent=comparing?'Close comparison':'Compare previous';
  $('compare').disabled=!old;
  const path=b=>b.id+'/index.html'+(trace?'?playback&seed='+trace.seed:'');
  prior.src=comparing?path(old):'about:blank';
  game.src=selected?path(selected):'about:blank';
  if(selected){
    $('zip').href=selected.id+'/offline.zip';
    $('zip').download='studio-'+selected.hash+'.zip';
  }else $('zip').removeAttribute('href');
  $('info').textContent=selected?'Loading…':'Waiting for a successful build';
}
function choose(latest){
  const p=current();
  const b=latest?p.history[0]:p.history.find(b=>b.id===builds.value)??p.history[0];
  const changed=b?.id!==selected?.id;
  selected=b;
  builds.replaceChildren(...p.history.map(item=>new Option(label(item),item.id)));
  if(b)builds.value=b.id;
  $('note').textContent=p.error||b?.warnings.join(' ')||'';
  if(changed||latest||comparing&&!previous())load();
  $('compare').disabled=!previous();
}
async function poll(){
  if(busy)return;
  busy=true;
  try{
    const response=await fetch('state.txt',{signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(!state.length)projects.replaceChildren(...data.map((p,i)=>new Option(p.name,i)));
    const changed=JSON.stringify(state)!==JSON.stringify(data);
    if(changed){state=data;choose(false);}
    if($('live').checked&&selected?.id!==current().history[0]?.id)choose(true);
    $('link').textContent='Connected';
  }catch{$('link').textContent='Disconnected · retrying';}
  finally{busy=false;}
}
projects.onchange=()=>choose(true);
builds.onchange=()=>{$('live').checked=false;choose(false);};
$('restart').onclick=()=>load();
$('compare').onclick=()=>{comparing=!comparing;load();};
$('replay').onclick=()=>{
  const {seed,inputs}=app().studioTrace();
  load({seed,inputs:inputs.slice()});
};
$('full').onclick=()=>{game.focus();game.requestFullscreen();};
game.onload=()=>{if(selected)app().focus();};
$('png').onclick=()=>{
  const id=selected.id;
  app().studioStep(0);
  canvas().toBlob(blob=>{
    if(blob)save(blob,'frame-'+id+'.png');
    else $('note').textContent='Capture unavailable in this browser.';
  });
};
// Assemble canvas-encoded VP8 frames into an animated WebP (silent, 10 fps).
function bytes(n,size=4){
  return Uint8Array.from({length:size},(_,i)=>n>>>(8*i));
}
function chunk(tag,data){
  return new Blob([tag,bytes(data.size),data,bytes(0,data.size%2)]);
}
async function payload(blob){
  // Chrome may prepend VP8X and ICCP. ANMF needs only the coded image.
  const view=new DataView(await blob.arrayBuffer());
  for(let i=12;i+8<=view.byteLength;){
    const size=view.getUint32(i+4,true);
    const tag=view.getUint32(i);
    if(tag===0x56503820||tag===0x5650384c)return blob.slice(i,i+8+size+(size%2));
    i+=8+size+(size%2);
  }
  throw Error('Missing WebP frame');
}
function movie(frames,width,height){
  const dimensions=[bytes(width-1,3),bytes(height-1,3)];
  const body=new Blob(['WEBP',chunk('VP8X',new Blob([bytes(2),...dimensions])),
    chunk('ANIM',new Blob([bytes(0,6)])),...frames.map(frame=>
      chunk('ANMF',new Blob([bytes(0,6),...dimensions,bytes(100,3),bytes(2,1),frame])))]);
  return new Blob(['RIFF',bytes(body.size),body],{type:'image/webp'});
}
$('record').onclick=()=>{
  if(recorder){stop();return;}
  const id=selected.id, frames=[], source=canvas(), copy=document.createElement('canvas');
  copy.width=960;copy.height=540;
  const ctx=copy.getContext('2d',{alpha:false});
  const timer=setInterval(()=>{
    app().studioStep(0);
    ctx.drawImage(source,0,0,copy.width,copy.height);
    frames.push(new Promise(resolve=>copy.toBlob(resolve,'image/webp',.8)));
    if(frames.length>=300)stop();
  },100);
  recorder=async()=>{
    clearInterval(timer);
    recorder=null;
    $('record').textContent='Record clip';
    $('record').classList.remove('active');
    const images=await Promise.all(frames);
    if(images.length<2||images.some(f=>f?.type!=='image/webp')){
      $('note').textContent='Record at least two frames in a WebP-capable browser.';
      return;
    }
    save(movie(await Promise.all(images.map(payload)),copy.width,copy.height),'clip-'+id+'.webp');
  };
  $('record').textContent='Stop & save';
  $('record').classList.add('active');
  app().focus();
};
$('report').onclick=()=>{
  const results=[game,...(comparing?[prior]:[])].map((frame,i)=>{
    const w=frame.contentWindow;
    const {frames,...report}=w.report??{};
    return {build:i?previous():selected,report,frames:frames?.length,trace:w.studioTrace?.()};
  });
  save(new Blob([JSON.stringify({project:current().name,results})],{type:'application/json'}),'studio-report.json');
};
function status(){
  const w=app(), r=w.report, ready=Boolean(selected&&r?.ready);
  for(const id of ['full','png','record','replay'])$(id).disabled=!ready;
  $('report').disabled=!selected;
  if(!selected)return;
  const describe=frame=>{
    const win=frame.contentWindow, report=win.report;
    if(report?.errors.length)return report.errors[0].message;
    if(!report?.ready)return 'Loading…';
    const n=win.studioTrace().inputs.length;
    const playback=window.previewTrace;
    return (playback?(n===playback.inputs.length?'Replay complete':'Replaying'):'Playing')+
      ' · '+n+' ticks · '+(report.vendor|| (report.backend==='webgl2'?'WebGL 2':'WebGPU'));
  };
  $('info').textContent='#'+selected.id+'  '+describe(game)+(comparing?'   /   #'+previous()?.id+'  '+describe(prior):'');
}
poll();
setInterval(poll,1500);
setInterval(status,400);

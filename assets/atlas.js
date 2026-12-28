/* global atlasCSS, Assets, Studio, readWorldPrompt, worldPrompt */
document.title='World Atlas · Geppetto Studio';
const style=document.createElement('style');
style.textContent=atlasCSS;
document.head.append(style);
const panel=document.createElement('main');
panel.innerHTML=`
  <header><div><small>GEPPETTO &nbsp; / &nbsp; STUDIO</small><h1>World Atlas</h1></div>
    <button id="hide" aria-label="Hide settings" title="Hide settings">×</button></header>
  <label class="line" for="world">Landscape
    <select id="world"><option value="swiss-alps">Swiss Alps</option><option value="old-forest">Old Forest</option><option value="river-country">River Country</option></select>
  </label>
  <label class="line" for="mood">Light
    <select id="mood"><option value="daylight">Daylight</option><option value="dawn">Dawn</option><option value="overcast">Overcast</option><option value="moonlight">Moonlight</option></select>
  </label>
  <label class="line" for="view">Camera
    <select id="view"><option value="route">Perspective</option><option value="map">Isometric</option></select>
  </label>
  <div class="line"><label for="seed">Seed</label>
    <div class="pair"><input type="number" min="0" max="4294967295" required id="seed" inputmode="numeric"><button id="roll" title="Next seed">Next</button></div>
  </div>
  <div class="tune">
    <label for="clouds">Clouds<input type="range" min="0" max="100" id="clouds"><output for="clouds"></output></label>
    <label for="density">Trees<input type="range" min="0" max="200" step="1" id="density"><output for="density"></output></label>
    <label for="horizon">Horizon<input type="range" min="0" max="7" id="horizon"><output for="horizon"></output></label>
  </div>
  <div class="caption"><small>ROUTE</small><span id="progress"></span></div>
  <button id="chart" title="Choose a point on the route" aria-label="Choose a point on the route by height, or use previous and next site">
    <canvas id="map" width="320" height="168"></canvas><span id="pin"></span>
  </button>
  <div class="row"><button id="back" aria-label="Previous site">‹ Site</button><button id="start">Origin</button><button id="ahead" aria-label="Next site">Site ›</button></div>
  <div class="row"><button id="travel">Follow route</button><button id="copy">Copy prompt</button></div>
  <details id="details"><summary>View or restore prompt</summary>
    <textarea id="prompt" rows="4" aria-label="World Atlas prompt" spellcheck="false"></textarea>
    <div class="row"><button id="restore">Restore</button><button id="defaults">Reset world</button></div>
  </details>
  <div role="status" id="status"></div>`;
document.body.append(panel);
const byId=id=>document.getElementById(id);
const openAtlas=document.createElement('button');
openAtlas.textContent='World Atlas';
openAtlas.id='openAtlas';
openAtlas.hidden=true;
document.body.append(openAtlas);
function toggle(hidden){
  panel.hidden=hidden;
  openAtlas.hidden=!hidden;
}
byId('hide').onclick=()=>toggle(true);
openAtlas.onclick=()=>toggle(false);
panel.addEventListener('keydown',e=>e.stopPropagation());
const settings=['world','mood','seed','clouds','density','horizon'];
const [preset,light,number,clouds,trees,horizon]=settings.map(byId);
const text=byId('prompt'),details=byId('details'),label=byId('status');
const map=byId('map'),context=map.getContext('2d');
function slider(elem){
  elem.nextElementSibling.textContent=elem.value+(elem===horizon?'':'%');
}
for(const elem of [clouds,trees,horizon]) elem.oninput=()=>slider(elem);
const horizons={'swiss-alps':4,'old-forest':0,'river-country':2};
function defaults(id,seed){
  return {id,seed,start:0,options:{mood:'daylight',clouds:0.48,density:1,horizon:horizons[id]}};
}
function populate({id,seed,options}){
  preset.value=id;
  light.value=options.mood;
  number.value=seed;
  clouds.value=Math.round(options.clouds*100);
  trees.value=Math.round(options.density*100);
  horizon.value=options.horizon;
  for(const elem of [clouds,trees,horizon]) slider(elem);
}
function bounded(s){return Math.max(-100000,Math.min(100000,s));}
const query=new URLSearchParams(location.search);
let restored;
if(query.has('look')){
  try{restored=readWorldPrompt(query.get('look'));}
  catch{ /* A damaged link opens the default view. */ }
}
const isometric=!!restored?.isometric;
Studio.start(({scene,camera,seed})=>{
  let w,state,s=0,elapsed=0,flying=false,range,base,center,dirty=false;
  let focus;
  function orient(){
    if(isometric){
      const p=w.routeAt(s);
      focus=w.mapView(camera,p.x,p.z,w.tile*2);
    }else{
      w.frame(camera,s);
      focus=camera.position;
    }
  }
  const colors={water:[46,117,147],shore:[208,186,129],rock:[130,127,116],snow:[230,233,221],
    meadow:[129,157,93],forest:[56,107,78],trail:[185,147,92]};
  function chart(){
    const {width,height}=map;
    range=w.tile*6;
    base=s-range*0.25;
    center=w.riverAt(s).x;
    const dx=range/height;
    const picture=context.createImageData(width,height);
    const X=x=>width/2+(x-center)/dx;
    const Y=d=>height-(d-base)/dx;
    for(let j=0;j<height;j+=2) for(let i=0;i<width;i+=2){
      const x=center+(i-width/2)*dx,z=-base-(height-j)*dx;
      const sample=w.sample(x,z);
      const rgb=colors[sample.biome],h=sample.height/w.tile;
      const f=sample.height<0?1+Math.max(-0.25,h*1.6):
        (1+Math.min(0.28,h*0.32)-Math.min(0.23,sample.slope*0.22))*(h%0.18<0.014?0.84:1);
      for(const d of [0,1,width,width+1]){
        const k=(i+j*width+d)*4;
        for(let a=0;a<3;a++) picture.data[k+a]=rgb[a]*f;
        picture.data[k+3]=255;
      }
    }
    context.putImageData(picture,0,0);
    context.beginPath();
    for(let j=0;j<=height;j++){
      const p=w.routeAt(base+dx*j);
      context.lineTo(X(p.x),height-j);
    }
    context.lineWidth=4;context.strokeStyle='#14262d9c';context.stroke();
    context.lineWidth=2;context.strokeStyle='#ffdc89';context.stroke();
    const step=w.landmark(1).s-w.landmark(0).s;
    for(const p of w.sites(Math.floor(base/step)-1,8)){
      const x=X(p.x),y=Y(p.s);
      context.fillStyle='#182b32';context.fillRect(x-5,y-5,10,10);
      context.fillStyle='#fff0c3';context.fillRect(x-3,y-3,6,6);
    }
  }
  function position(){
    if(s>base+range*0.88||s<base+range*0.08) chart();
    const pin=byId('pin');
    pin.style.top=(100-100*(s-base)/range)+'%';
    pin.style.left=(50+100*(w.routeAt(s).x-center)*map.height/(map.width*range))+'%';
    byId('progress').textContent=Math.round(s).toLocaleString('en-US')+' m';
    byId('back').disabled=s<=-100000;
    byId('ahead').disabled=s>=100000;
  }
  function pause(){
    flying=false;
    byId('travel').textContent='Follow route';
  }
  function seek(distance){
    pause();
    s=bounded(Math.round(distance));
    elapsed=0;
    orient();
    w.water.userData.refreshReflection();
    w.update(0,focus);
    position();
    state.start=s;
    text.value=worldPrompt(state);
    dirty=false;
    label.textContent='';
    if(window.studioStep) window.studioStep(0);
  }
  function apply(next){
    if(!!next.isometric!==isometric){
      const url=new URL(location.href);
      url.searchParams.set('look',worldPrompt(next));
      location.replace(url);
      return;
    }
    if(w) w.dispose();
    state=next;
    populate(next);
    w=Assets.world(next.id,next.seed,next.options).userData;
    w.mount(scene,camera);
    s=next.start;
    chart();
    seek(s);
  }
  function change(){
    if(!number.checkValidity()){
      label.textContent='Enter a whole seed from 0 to 4294967295.';
      return;
    }
    const id=preset.value;
    if(id!==state.id) horizon.value=horizons[id];
    apply({id,isometric,seed:+number.value,start:id===state.id?Math.round(s):0,
      options:{mood:light.value,clouds:clouds.value/100,density:trees.value/100,horizon:+horizon.value}});
  }
  for(const id of settings) byId(id).onchange=change;
  byId('view').value=isometric?'map':'route';
  byId('view').onchange=()=>apply({...state,start:Math.round(s),isometric:!isometric});
  byId('roll').onclick=()=>{number.value=(+number.value+1)>>>0;change();};
  byId('start').onclick=()=>seek(0);
  byId('defaults').onclick=()=>apply({...defaults(state.id,42),isometric});
  function visit(direction){
    const anchor=w.landmark(0).s,step=w.landmark(1).s-anchor;
    const distance=isometric?0:w.tile*(state.id==='old-forest'?0.43:0.74);
    const first=anchor-distance;
    const k=(s-first+direction)/step;
    const index=direction>0?Math.floor(k)+1:Math.ceil(k)-1;
    const point=w.landmark(index);
    seek(point.s-distance);
    const right=point.x>w.routeAt(point.s).x;
    label.textContent=point.kind.replace('-',' ')+(isometric?' site':' ahead on the '+(right?'right':'left'));
  }
  byId('back').onclick=()=>visit(-1);
  byId('ahead').onclick=()=>visit(1);
  byId('chart').onclick=e=>{
    const box=map.getBoundingClientRect();
    if(e.detail) seek(base+range*(box.bottom-e.clientY)/box.height);
    else visit(1);
  };
  byId('travel').onclick=()=>{
    if(flying){seek(s);return;}
    if(s>=100000) seek(0);
    flying=true;
    details.open=false;
    label.textContent='';
    byId('travel').textContent='Pause';
  };
  details.ontoggle=()=>{if(details.open&&flying) seek(s);};
  text.oninput=()=>{dirty=true;};
  byId('restore').onclick=()=>{
    let next;
    try{next=readWorldPrompt(text.value);}
    catch(error){label.textContent=error.message;return;}
    apply(next);
    label.textContent='Restored';
  };
  byId('copy').onclick=async()=>{
    if(flying) seek(s);
    if(dirty){text.value=worldPrompt(state);dirty=false;}
    try{
      await navigator.clipboard.writeText(text.value);
      label.textContent='Copied the current view';
    }catch{
      details.open=true;
      text.select();
      label.textContent='Use Ctrl+C or ⌘C to copy.';
    }
  };
  const id=query.get('world');
  apply(restored??defaults(Object.hasOwn(horizons,id)?id:'swiss-alps',seed));
  return (dt,keys,tick)=>{
    if(flying){
      s=bounded(w.advance(s,dt*w.tile*0.31).s);
      orient();
      if(tick%6===0) position();
      if(s>=100000){
        pause();
        state.start=100000;
        text.value=worldPrompt(state);
      }
    }
    w.update(elapsed++,focus);
  };
},{orthographic:isometric});

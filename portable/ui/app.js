'use strict';
const $=id=>document.getElementById(id);
const view=$('view');
let data,session,noticeTimer,previewTimer;
const token=location.hash.slice(1)||sessionStorage.getItem('studio');
if(token)sessionStorage.setItem('studio',token);
history.replaceState(null,'','/');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arrow='<span class="arr" aria-hidden="true">→</span>';
const icon=path=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
const plug=icon('M7 12l5 5m-3-7 5 5m-7-3-2 2a3.54 3.54 0 0 0 5 5l2-2M3 21l2-2M17 12l2-2a3.54 3.54 0 0 0-5-5l-2 2 5 5Zm2-7 2-2');
const books=icon('M3 4h4v16H3z M7 4h5v16H7z M4 8h2 M8 16h3 M14 6l4-1 4 14-4 1z');
const state={name:'Autumn in the Vale',season:'autumn',music:'adventure',seed:126};
function notice(text){
  $('notice').textContent=text;$('notice').hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,8000);
}
async function api(action,extra={}){
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Key':token||''},body:JSON.stringify({action,...extra})});
  if(r.status===403)throw Error('Open the private link printed by the Studio launcher.');
  const obj=await r.json();
  if(!r.ok)throw Error(obj.error);
  return obj;
}
function render(html,tab){
  clearTimeout(previewTimer);
  $('notice').hidden=true;
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.action===tab));
  view.innerHTML=html;view.focus({preventScroll:true});window.scrollTo(0,0);
}
function card(action,image,title,body,link,alt=false){
  return '<button class="card" data-action="'+action+'"><span class="symbol '+(alt?'ochre':'')+'">'+image+'</span><span><h3>'+title+'</h3><p>'+body+'</p><span class="link">'+link+' '+arrow+'</span></span></button>';
}
async function home(){
  data=await api('state');session=data.current;
  $('version').textContent=data.version;
  $('library').href=data.library;
  const healthy=data.report.ready&&data.report.localEmbeddings!==false;
  $('check').textContent=healthy?'Studio ready':'Check setup';
  $('check').className='dot'+(healthy?'':' warn');
  const resume=session&&!session.published;
  render(`<section class="hero">
    <div class="kicker">Guided tutorial</div>
    <h1>Make your<br><em>first game.</em></h1>
    <p>Choose a season and soundtrack for Wrenlow. Explore your village, then save a copy to play offline.</p>
    <div class="actions"><button class="btn gold" data-action="${resume?'preview':'design'}">${resume?'Resume tutorial':'Start tutorial'} ${arrow}</button>
    <a class="ghost" target="_blank" rel="noopener" href="${data.library}games/wrenlow/">▷ &nbsp;Play original</a></div>
    </section><section class="cards">
    ${card('connection',plug,'MCP Connection','Check the local Studio tools and ABrain knowledge library or copy settings for your agent.','View connection')}
    ${card('library',books,'Game library','Revisit your local builds or download a complete game to play offline.', 'Open library · '+data.count+(data.count===1?' game':' games'),true)}
    </section>`,'home');
}
function check(){
  const r=data.report;
  $('details').innerHTML='<h2>Studio check</h2><p>Your toolkit runs on this computer.</p>'+
    [['Game builder',r.ready?'Ready':'Needs attention'],['Node.js',r.node],['ABrain',r.localEmbeddings?'Local embeddings ready':r.bundled?'Check model files':'Source checkout'],['Browser',r.browser?'Detected':'Use Chrome or Edge'],['Graphics',navigator.gpu?'WebGPU API present':'WebGL 2 fallback at launch']].map(([k,v])=>'<div class="line"><b>'+k+'</b><span>'+v+'</span></div>').join('')+
    '<p class="note">'+esc([...r.problems,r.advice].join(' '))+'</p><pre>'+esc(data.root)+'</pre>';
  $('modal').showModal();
}
const promptFor=folder=>'Read skills/geppetto-studio/SKILL.md. Use the bundled launcher and ABrain guides. '+(folder?'Open projects/'+folder+' and explain the village settings. Suggest three ways to change the adventure. Keep the published copy intact.':'Run doctor, then help me plan a small game. Ask what I want the player to do before building.');
function copyBox(text){return '<textarea id="copyText" aria-label="Text to copy" readonly>'+esc(text)+'</textarea><button class="btn secondary" data-action="copy">Copy to clipboard</button>';}
async function connectionPage(){
  const config=await api('connection');
  render(`<h1>MCP Connection</h1>
    <p>Use any coding agent that can launch a local MCP server over stdio.</p>
    <div class="split"><section>
    <div class="kicker">Local diagnostics</div><h2>Test Studio and ABrain</h2>
    <p>Start a temporary server, check its tools and read a guide from a local search result.</p>
    <button class="btn" data-action="verify-mcp">Run diagnostics</button>
    <p id="diagnostic" role="status"></p>
    <h2>Confirm agent access</h2>
    <p>Ask your agent to call <code>studio_info</code> and search for village with <code>abrain_search</code>. Check in a new chat after setup. Local diagnostics alone cannot confirm agent access.</p>
    </section><section class="panel"><div class="kicker">Read-only tools</div>
    <h2>Local server settings</h2>
    <p>The install prompt asks your agent to register <b>geppetto</b>. For manual setup, use the command and arguments below in your client. Keep each argument separate.</p>
    ${copyBox(JSON.stringify(config,null,2))}
    <p class="note">Reload your client if needed. Update the paths if you move Studio.</p>
    </section></div>`,'connection');
}
function steps(i){
  return '<div class="steps">'+['Personalize','Playtest','Save locally'].map((name,k)=>'<span class="pill '+(i===k?'on':'')+'"><b>'+(i>k?'✓':k+1)+'</b>'+name+'</span>').join('')+'<small>First game tutorial</small></div>';
}
function design(){
  render(steps(0)+`<h1>Shape your valley</h1><p>Build a new copy of Geppetto’s Wrenlow explorer. The original stays in your library.</p>
    <div class="split"><section><img class="photo" src="${data.library}games/wrenlow/cover.png" alt="Wrenlow’s timbered village and mountain peaks">
    <div class="kicker">Original game · Wrenlow-in-the-Vale</div>
    <p>Players explore seven interiors and find six flags. Try a different season or seed to change the scenery while keeping those rules.</p>
    <p class="note">Your title appears in the library. The village inside the game keeps its original name.</p></section>
    <form id="project" class="panel">
      <label>Library title<input name="name" required maxlength="52" value="${esc(state.name)}"></label>
      <fieldset><legend>Season</legend><div class="row">${['summer','autumn'].map(v=>'<label class="radio"><input type="radio" name="season" value="'+v+'" '+(state.season===v?'checked':'')+'>'+v[0].toUpperCase()+v.slice(1)+'</label>').join('')}</div></fieldset>
      <div class="row"><label>Soundtrack<select name="music"><option value="adventure">Lantern Trail</option><option value="ambient">Tidal Glass</option><option value="silent">No music</option></select></label>
      <label>World seed<input type="number" name="seed" required min="0" max="4294967295" value="${state.seed}"></label></div>
      <p class="note">A seed is a number that recreates the same landscape. Try 42 for the original or 126 for a different view.</p>
      <button class="btn">Build &amp; play ${arrow}</button>
    </form></div>`);
  $('project').elements.music.value=state.music;
  $('project').onsubmit=async e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.target));
    Object.assign(state,values,{seed:Number(values.seed)});
    await task(e.target.querySelector('button'),'Building…',async()=>{session=await api('create',state);preview();});
  };
}
function preview(){
  render(steps(1)+`<section class="play"><h2>${esc(session.name)}</h2>
    <p class="tight">Click inside the game. Walk with W/S or ↑/↓ and turn with A/D or ←/→. Visit a house, then press J to check your journal.</p>
    <iframe id="player" title="Play your first game" allow="autoplay; fullscreen" src="${session.preview}"></iframe>
    <p role="status" class="tight" id="loading">Starting graphics…</p>
    <div class="actions"><button class="btn" id="publish" data-action="publish" disabled>Add to library ${arrow}</button>
    <button class="btn secondary" data-action="design">Try another build</button><button class="link" data-action="full">Full screen ↗</button></div>
    <p class="note">Try another build to compare seasons with the same seed. Keep this editable project in <code>projects/${session.id}</code>.</p></section>`);
  previewTimer=setTimeout(()=>{if($('loading'))$('loading').textContent='Still loading. Check hardware acceleration and WebGPU or WebGL 2 support and try again.';},30000);
}
window.addEventListener('message',e=>{
  if(!$('player')||e.source!==$('player').contentWindow||e.origin!==new URL(session.preview).origin||e.data?.type!=='studio-preview'||e.data.id!==session.id)return;
  clearTimeout(previewTimer);
  $('loading').textContent=e.data.ready?'Game ready. When you’re happy with it, save this build to your local library.':'The game could not start. Check hardware acceleration and WebGPU or WebGL 2 support.';
  $('publish').disabled=!e.data.ready;
});
async function publish(){
  session=await api('publish',{id:session.id});
  const url=data.library+'games/'+session.id+'/';
  render(steps(2)+`<div class="split"><section><div class="kicker sub">Saved locally</div><h1>Your game is in the library.</h1>
    <p><b>${esc(session.name)}</b> is ready to play on this computer. Download the ZIP and extract it into a new folder. Open index.html to play offline. Keep the project below for editing.</p>
    <div class="actions"><a class="btn" target="_blank" rel="noopener" href="${url}">Play game ↗</a><a class="btn secondary" download="${session.id}.zip" href="${url}offline.zip">Download ZIP</a></div>
    <p class="note">Your editable project</p><pre>${esc(session.folder)}</pre><button class="link" data-action="home">← Back to Studio</button></section>
    <section class="panel"><h2>Make it yours</h2><p>Open the Studio folder in your agent. Try this prompt to go beyond scenery and music.</p>
    ${copyBox(promptFor(session.id))}<div class="space"><button class="link" data-action="connection">MCP Connection ${arrow}</button></div></section></div>`);
}
async function task(b,label,fn){
  const old=b.innerHTML;
  b.disabled=true;b.textContent=label;
  try{await fn();}catch(err){notice(err.message);}
  finally{b.disabled=false;b.innerHTML=old;}
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action;
  try{
    if(action==='home')await home();
    if(action==='library')$('library').click();
    if(action==='check')check();
    if(action==='close')$('modal').close();
    if(action==='connection')await connectionPage();
    if(action==='verify-mcp')await task(b,'Checking...',async()=>{
      const status=$('diagnostic');
      status.className='';status.textContent='Checking the local server and ABrain...';
      try{
        const {tools}=await api('verify-mcp');
        status.className='success';
        status.textContent='Local check passed. '+tools+' tools available. ABrain search and read verified.';
      }catch(err){status.textContent='Local check failed. '+err.message;}
    });
    if(action==='copy'){
      $('copyText').select();
      try{await navigator.clipboard.writeText($('copyText').value);b.textContent='Copied';}
      catch{b.textContent='Text selected. Use Copy to finish.';}
    }
    if(action==='design')design();
    if(action==='preview')preview();
    if(action==='publish')await task(b,'Publishing…',publish);
    if(action==='full')await $('player').requestFullscreen();
  }catch(err){notice(err.message);}
});
home().catch(e=>{view.textContent=e.message;});

'use strict';
const $=id=>document.getElementById(id);
const view=$('view');
let data,selected,agentList,session,noticeTimer,previewTimer;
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
    <p>Turn Wrenlow’s village into your own game. Pick a season and soundtrack, then play and save your version.</p>
    <div class="actions"><button class="btn gold" data-action="${resume?'preview':'design'}">${resume?'Resume tutorial':'Start tutorial'} ${arrow}</button>
    <a class="ghost" target="_blank" rel="noopener" href="${data.library}games/wrenlow/">▷ &nbsp;Play original</a></div>
    </section><section class="cards">
    ${card('agents',plug,'Connect your agent','Give your coding agent access to Studio tools and ABrain’s game guides.','Set up an agent')}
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
async function agents(){
  agentList=await api('agents');
  selected=selected||agentList.agents.find(a=>a.state==='configured')?.id||'codex';
  agentPage();
}
function agentPage(saved){
  const all=agentList.agents;
  const agent=all.find(a=>a.id===selected);
  render(`<h1>Connect your agent</h1><p>Pick the app you use to write games. Studio adds a read-only MCP server for toolkit and ABrain lookups.</p>
    <div class="split"><section>${[...all,{id:'other',label:'Other agent',scope:'Manual'}].map(a=>`<button class="choice ${selected===a.id?'selected':''}" aria-pressed="${selected===a.id}" data-action="choose" data-id="${a.id}">${a.label}<small>${a.state==='configured'?'Configured':a.scope}</small></button>`).join('')}</section><section class="panel" id="settings"></section></div>`,'agents');
  const panel=$('settings');
  if(!agent){
    panel.innerHTML='<h2>Manual connection</h2><p>Merge the server entry into your agent’s MCP settings and restart the agent. If it only supports files, ask it to read skills/geppetto-studio/SKILL.md.</p>'+copyBox(JSON.stringify(agentList.manual,null,2));
    return;
  }
  const done=agent.state==='configured';
  panel.innerHTML=`<div class="kicker">${agent.scope==='User'?'User profile · all projects':'This Studio folder only'}</div>
    <h2>${agent.label}</h2><pre>${esc(agent.file)}</pre>`+
    (done?`<p class="success">${saved?'Settings saved · '+saved.tools+' tools verified':'Geppetto entry present'}</p>
      ${saved?.backup?'<details><summary>Backup location</summary><pre>'+esc(saved.backup)+'</pre></details>':''}
      <p>Reopen ${agent.label} in the folder below. Approve the connection if prompted, then ask the agent to call studio_info.</p>
      <pre>${esc(data.root)}</pre><p class="tight">Try this prompt next.</p>${copyBox(promptFor(session?.id))}`:
     agent.state==='available'?`<p>Studio will check the tools, back up any existing file and add one server named <b>geppetto</b>. Your model and credentials stay unchanged.</p>
       <button class="btn" data-action="configure">Configure ${agent.label} ${arrow}</button>
       <p class="note">The agent may ask you to trust this folder or approve the connection. You can also use Studio without an agent.</p>`:
       `<p>${agent.state==='conflict'?'A different Geppetto entry already exists.':'Studio could not safely update this file.'} Your settings are unchanged. Review the file and use the manual connection if needed.</p><button class="btn secondary" data-action="choose" data-id="other">Show manual setup</button>`)+
    '<div class="space"><button class="link" data-action="home">← Back to Studio</button></div>';
}
function steps(i){
  return '<div class="steps">'+['Personalize','Playtest','Publish'].map((name,k)=>'<span class="pill '+(i===k?'on':'')+'"><b>'+(i>k?'✓':k+1)+'</b>'+name+'</span>').join('')+'<small>First game tutorial</small></div>';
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
    <p class="note">Each build creates a new project. You can continue editing this one in <code>projects/${session.id}</code>.</p></section>`);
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
    <p><b>${esc(session.name)}</b> is ready to play on this computer. Download a ZIP to keep the complete player together.</p>
    <div class="actions"><a class="btn" target="_blank" rel="noopener" href="${url}">Play game ↗</a><a class="btn secondary" download="${session.id}.zip" href="${url}offline.zip">Download ZIP</a></div>
    <p class="note">Your editable project</p><pre>${esc(session.folder)}</pre><button class="link" data-action="home">← Back to Studio</button></section>
    <section class="panel"><h2>Make it yours</h2><p>Open the Studio folder in your agent. Try this prompt to go beyond scenery and music.</p>
    ${copyBox(promptFor(session.id))}<div class="space"><button class="link" data-action="agents">Set up an agent ${arrow}</button></div></section></div>`);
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
    if(action==='agents')await agents();
    if(action==='choose'){selected=b.dataset.id;agentPage();}
    if(action==='configure'){
      const id=selected;
      await task(b,'Verifying tools…',async()=>{
        const saved=await api('configure',{id});
        agentList.agents.find(a=>a.id===id).state=saved.state;
        if(selected===id&&$('settings'))agentPage(saved);
      });
    }
    if(action==='copy'){
      $('copyText').select();await navigator.clipboard.writeText($('copyText').value);b.textContent='Copied';
    }
    if(action==='design')design();
    if(action==='preview')preview();
    if(action==='publish')await task(b,'Publishing…',publish);
    if(action==='full')await $('player').requestFullscreen();
  }catch(err){notice(err.message);}
});
home().catch(e=>{view.textContent=e.message;});

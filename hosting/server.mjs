// LAN library with optional sketch inference. All routes are built at startup from the published catalog.
import http from 'node:http';
import https from 'node:https';
import { BlockList } from 'node:net';
import { X509Certificate } from 'node:crypto';
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const home = dirname(fileURLToPath(import.meta.url));
const read = name => readFileSync(join(home, name));
const config = JSON.parse(read('catalog.json'));
const {ip, network, prefix, games} = config;
const {httpsPort=8443,httpPort=8090}=config;
if(httpsPort===httpPort||![httpsPort,httpPort].every(p=>Number.isInteger(p)&&p>0&&p<=65535))throw Error('Invalid shelf ports');
const vision=existsSync(join(home,'private/vision.json')) ?
  (await import('./vision.mjs')).visionRoute(JSON.parse(read('private/vision.json')),'https://'+ip+':'+httpsPort) : null;
const allowed = new BlockList();
allowed.addSubnet(network, prefix);
const tls = {key:read('private/key.pem'),cert:read('private/cert.pem'),minVersion:'TLSv1.2'};
const cert = new X509Certificate(tls.cert);
if (!cert.checkIP(ip)) throw Error('Certificate does not match address');
const routes = new Map();
const add = (url,type,data) => routes.set(url,{type,data});
add('/studio.cer','application/pkix-cert',cert.raw);
const issuer=existsSync(join(home,'private/ca.pem'))?new X509Certificate(read('private/ca.pem')):cert;
if(issuer!==cert&&(!issuer.ca||!cert.checkIssued(issuer)||!cert.verify(issuer.publicKey)))throw Error('Check LAN issuing CA');
if(issuer!==cert)add('/ca.cer','application/pkix-cert',issuer.raw);
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const types = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',
  txt:'text/plain; charset=utf-8',png:'image/png',zip:'application/zip'};
for (const game of games) {
  if (!/^[a-z0-9-]+$/.test(game.id)) throw Error('Bad game id');
  const base = '/games/'+game.id+'/';
  for (const name of game.files) {
    if (!/^[A-Za-z0-9_-]+\.(html|js|txt|png|zip)$/.test(name)) throw Error('Bad asset');
    add(base+name,types[name.split('.').pop()],read('games/'+game.id+'/'+name));
  }
  if (!routes.has(base+'index.html')) throw Error('Missing game');
  routes.set(base,routes.get(base+'index.html'));
}
if (config.comparison === true) add('/compare.html',types.html,read('compare.html'));
const template = read('library.html').toString();
function library(playable) {
  const items = games.map(g => {
    const path = '/games/'+g.id+'/';
    const href = (playable ? '' : 'https://'+ip+':'+httpsPort) + path;
    const portable = routes.has(path+'portable.html') ?
      '<a class="play" download="'+g.id+'.html" href="'+path+'portable.html">Download &amp; play</a>' : '';
    return '<article><img alt="" src="'+path+'cover.png"><section><small>'+escape(g.stage)+'</small>'+
      '<h2>'+escape(g.name)+'</h2><p>'+escape(g.description)+'</p><p>'+escape(g.controls)+'</p>'+
      '<nav>'+(playable?'':portable)+'<a class="'+(playable?'play':'')+'" href="'+href+'">'+(playable?'Play':'Play via HTTPS')+' &#8599;</a>'+
      '<a download="'+g.id+'.zip" href="'+path+'offline.zip">Download ZIP</a></nav></section></article>';
  }).join('');
  return Buffer.from(template.replace('<!--games-->',(config.comparison === true ?
    '<p><a href="/compare.html">Compare the two views</a></p>' : '')+items).replace('<!--connection-->',playable ?
    'Open a game in a browser with WebGPU or WebGL 2. Press Alt + Left to return.' :
    'Open the downloaded HTML file in Chrome or Edge to play offline. Direct browser play requires a trusted HTTPS connection.').replace('<!--fingerprint-->',issuer.fingerprint256)
    .replace('<!--certificate-->',issuer===cert?'Server certificate':'Issuing CA certificate')
    .replace('href="/studio.cer"',issuer===cert?'href="/studio.cer"':'href="/ca.cer"')
    .replace('<!--play-url-->','https://'+ip+':'+httpsPort+'/'));
}
const pages = [library(false),library(true)];
// A separately published preview is never served over plain HTTP.
// Only files from the current manifest may be fetched. No directory listing.
function previewFile(path){
  const state=read('preview/state.txt');
  if(path==='/preview/state.txt')return {type:types.txt,data:state};
  if(path==='/preview/')return {type:types.html,data:read('preview/remote.html')};
  if(path==='/preview/remote.js')return {type:types.js,data:read('preview/remote.js')};
  const match=/^\/preview\/([a-f0-9]{16})\/(index\.html|engine\.js|scene\.js|zone-[a-z][a-z0-9-]{0,47}\.js|offline\.zip|THREE-LICENSE\.txt)$/.exec(path);
  if(!match)return;
  const record=JSON.parse(state)[0].history.find(b=>b.id===match[1]);
  if(!record||match[2].startsWith('zone-')&&!Object.hasOwn(record.manifest??{},match[2]))return;
  let data=read('preview/'+match[1]+'/'+match[2]);
  if(match[1]===vision?.preview&&match[2]==='index.html'){
    data=Buffer.from(data.toString().replace("default-src 'none';","default-src 'none'; connect-src 'self';")
      .replace('<title>', '<meta name="studio-vision" content="'+vision.path+'"><title>'));
  }
  return {type:types[match[2].split('.').pop()],data};
}

function serve(req,res) {
  const client = req.socket.remoteAddress;
  const secure = !!req.socket.encrypted;
  const local = (client === ip && /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host));
  const fail = code => {res.writeHead(code); res.end();};
  if (!allowed.check(client) || (!local && req.headers.host !== ip+':'+(secure?httpsPort:httpPort))) return fail(403);
  if(secure&&vision&&req.method==='POST'&&req.url===vision.path){
    try{
      if(!JSON.parse(read('preview/state.txt'))[0].history.some(b=>b.id===vision.preview))return fail(404);
    }catch{return fail(404);}
    return vision.submit(req,res);
  }
  if (!['GET','HEAD'].includes(req.method)) return fail(405);
  const path = req.url.split('?')[0];
  if(path.startsWith('/preview/')){
    if(!secure)return fail(403);
    try{
      const file=previewFile(path);
      if(!file)return fail(404);
      const player=path.endsWith('/index.html');
      res.writeHead(200,{'Content-Type':file.type,'Content-Length':file.data.length,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'X-Frame-Options':player?'SAMEORIGIN':'DENY','Referrer-Policy':'no-referrer',
        'Cross-Origin-Resource-Policy':'same-origin',
        'Content-Security-Policy':player?"frame-ancestors 'self'":"frame-ancestors 'none'"});
      return res.end(req.method==='HEAD'?undefined:file.data);
    }catch{return fail(404);}
  }

  const item = path === '/' ? {type:types.html,data:pages[Number(secure || local)]} : routes.get(path);
  if (!item) return fail(404);
  if (!secure && !local && path.startsWith('/games/') && !/\/(cover\.png|offline\.zip|portable\.html)$/.test(path)) {
    res.writeHead(302,{Location:'https://'+ip+':'+httpsPort+path});
    return res.end();
  }
  if (path.endsWith('/portable.html')) res.setHeader('Content-Disposition','attachment; filename="'+path.split('/')[2]+'.html"');
  res.writeHead(200,{'Content-Type':item.type,'Content-Length':item.data.length,
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
    'Content-Security-Policy':path==='/' ? "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'" : "frame-ancestors 'none'"});
  res.end(req.method==='HEAD'?undefined:item.data);
}
for (const [port,server] of [[httpsPort,https.createServer(tls,serve)],[httpPort,http.createServer(serve)]]) {
  server.maxConnections = 48;
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.on('error', e => {
    appendFileSync(join(home,'status.log'), new Date().toISOString()+' '+port+' '+e.code+'\n');
    process.exit(1);
  });
  server.listen(port,ip);
}

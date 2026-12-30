import {X509Certificate,createPrivateKey} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {isIP} from 'node:net';
import QRCode from 'qrcode-generator';

export function certificate(config,now=Date.now()){
  const host=config.hostname??config.address;
  if(typeof host!=='string'||!host)throw Error('Expected a hostname or IP address');
  const cert=new X509Certificate(readFileSync(config.certificate));
  if(!(isIP(host)?cert.checkIP(host):cert.checkHost(host,{subject:'never'})))
    throw Error('Certificate does not cover '+host);
  if(!cert.checkPrivateKey(createPrivateKey({key:readFileSync(config.key),passphrase:''})))
    throw Error('Wrong key for this certificate');
  if(now<Date.parse(cert.validFrom)||now>=Date.parse(cert.validTo))throw Error('Certificate is outside its validity period');
  const days=Math.floor((Date.parse(cert.validTo)-now)/86400000);
  return {host,days,renewSoon:days<30,fingerprint:cert.fingerprint256,trust:'Verify trust on each device.'};
}

export function pair(store,configFile,destination){
  if(!destination)throw Error('Expected pair STORE HTTPS_CONFIG NEW_FILE.html');
  const config=JSON.parse(readFileSync(configFile,'utf8'));
  const info=certificate(config);
  const marker=join(store,'.host.json');
  const url=new URL(JSON.parse(readFileSync(marker,'utf8')).url);
  if(Date.now()-statSync(marker).mtimeMs>5000||url.protocol!=='https:'||url.hostname!==info.host||
      url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw Error('Start the matching private HTTPS host before pairing');
  const link=new URL('/check',url).href;
  const qr=QRCode(0,'M');
  qr.addData(link);qr.make();
  const html='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'+
    '<title>Connect a device</title><style>body{background:#10222a;color:#fff4df;font:18px system-ui;max-width:550px;padding:5vw;margin:auto;overflow-wrap:anywhere}svg{width:min(85vw,340px);height:auto}a{color:#ffdc9a}code{font-size:15px}</style>'+
    '<h1>Connect a device</h1><p>On the same private network, scan this code to check the browser and open your library.</p>'+
    qr.createSvgTag(8,32)+'<p><a href="'+link+'">'+link+'</a></p>'+
    '<p>Server certificate SHA-256</p><code>'+info.fingerprint+'</code>'+
    '<p>Do not bypass trust warnings. Check Wi-Fi, local DNS and certificate trust if the page does not open.</p>';
  writeFileSync(destination,html,{flag:'wx'});
  return {link,...info,file:resolve(destination)};
}

// Optional offline issuance. No system trust changes or DNS requests.
export function issue(folder,host){
  if(!folder||!host||!(isIP(host)===4||/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/.test(host))||host.length>253)
    throw Error('Expected private-ca NEW_PRIVATE_DIR HOSTNAME_OR_IPV4');
  const git=process.platform==='win32'?join(process.env.ProgramFiles,'Git/usr/bin/openssl.exe'):null;
  const exe=git&&existsSync(git)?git:'openssl';
  const run=(...args)=>execFileSync(exe,args,{cwd:folder,stdio:'pipe',windowsHide:true});
  mkdirSync(folder,{mode:0o700});
  const mask=process.umask(0o077);
  try{
    run('req','-x509','-newkey','rsa:3072','-nodes','-sha256','-days','730',
      '-subj','/CN=Studio private library '+Date.now(),'-addext','basicConstraints=critical,CA:TRUE,pathlen:0',
      '-addext','keyUsage=critical,keyCertSign,cRLSign','-keyout','ca.key','-out','ca.crt');
    run('req','-new','-newkey','rsa:2048','-nodes','-subj','/CN=Studio library','-keyout','server.key','-out','request.csr');
    writeFileSync(join(folder,'extensions.cnf'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName='+
      (isIP(host)?'IP:':'DNS:')+host+'\n');
    run('x509','-req','-sha256','-days','180','-in','request.csr','-CA','ca.crt','-CAkey','ca.key',
      '-CAcreateserial','-extfile','extensions.cnf','-out','server.crt');
    run('verify','-CAfile','ca.crt','server.crt');
    const ca=new X509Certificate(readFileSync(join(folder,'ca.crt')));
    return {ca:resolve(folder,'ca.crt'),caFingerprint:ca.fingerprint256,
      ...certificate({hostname:host,certificate:join(folder,'server.crt'),key:join(folder,'server.key')})};
  }finally{process.umask(mask);}
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer,get} from 'node:https';
import {certificate,pair,issue} from './pair.mjs';

test('offline pairing verifies identity, expiration and host scheme, never embeds key material',t=>{
  const exe=process.platform==='win32'?join(process.env.ProgramFiles,'Git/usr/bin/openssl.exe'):'openssl';
  if(process.platform==='win32'&&!existsSync(exe))return t.skip('Test fixture requires OpenSSL');
  const dir=mkdtempSync(join(tmpdir(),'pair-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const key=join(dir,'key.pem'),cert=join(dir,'cert.pem'),config=join(dir,'host.json'),out=join(dir,'pair.html');
  execFileSync(exe,['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN=studio.test',
    '-addext','subjectAltName=DNS:studio.test','-keyout',key,'-out',cert],{stdio:'pipe'});
  const data={hostname:'studio.test',key,certificate:cert};
  writeFileSync(config,JSON.stringify(data));
  assert(certificate(data).renewSoon);
  assert.throws(()=>certificate({...data,hostname:'other.test'}),/cover/);
  assert.throws(()=>certificate(data,Date.now()+86400000*4),/validity/);
  const host=url=>writeFileSync(join(dir,'.host.json'),JSON.stringify({url}));
  host('http://studio.test/');
  assert.throws(()=>pair(dir,config,out),/HTTPS/);
  host('https://studio.test:8443/');
  assert.equal(pair(dir,config,out).link,'https://studio.test:8443/check');
  const html=readFileSync(out,'utf8');
  assert.match(html,/<svg/);
  assert(!html.includes('PRIVATE KEY')&&!html.includes(dir));
});

test('private CA trust stays scoped to one loopback test client',async t=>{
  if(process.platform==='win32'&&!existsSync(join(process.env.ProgramFiles,'Git/usr/bin/openssl.exe')))return t.skip('OpenSSL unavailable');
  const base=mkdtempSync(join(tmpdir(),'tls-')),dir=join(base,'private');
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const result=issue(dir,'127.0.0.1');
  assert.notEqual(result.caFingerprint,result.fingerprint);
  const server=createServer({key:readFileSync(join(dir,'server.key')),cert:readFileSync(join(dir,'server.crt'))},
    (_,res)=>res.end('ok'));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const request=ca=>new Promise((resolve,reject)=>{
    get({host:'127.0.0.1',port:server.address().port,ca,agent:false},res=>{
      res.resume();resolve(res.statusCode);
    }).on('error',reject);
  });
  await assert.rejects(request(undefined));
  assert.equal(await request(readFileSync(result.ca)),200);
});

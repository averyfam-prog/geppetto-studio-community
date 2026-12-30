"""A standalone, read-only server for a trusted Studio package store."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from html import escape
import json
import ipaddress
import ssl
import shutil
import os
import re
import secrets
import subprocess
import sys
import threading
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import package_game as package

TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
         '.txt':'text/plain; charset=utf-8','.png':'image/png'}
HOME = """<!doctype html><html lang=en><meta charset=utf-8>
<meta name=viewport content="width=device-width, initial-scale=1">
<title>Studio library</title><style>
body{margin:clamp(16px,4vw,62px);background:linear-gradient(135deg,#10222a,#132f32);min-height:100vh;color:#f7f0dd;font:16px system-ui}
h1{font:clamp(36px,5vw,68px) Georgia;margin:.3em 0}
small{color:#a6caca;letter-spacing:.08em}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:20px;margin-top:28px}
article{background:#1a343b;border-radius:16px;padding:14px;box-shadow:0 12px 38px #00151b55}
article:only-child{grid-column:1/-1;display:grid;align-items:center;grid-template-columns:1.5fr 1fr;gap:3vw}
@media(max-width:740px){article:only-child{display:block}}
section{padding:8px}p{line-height:1.5;color:#d0e2de}a:hover,a:focus{background:#fff1cf}
img{width:100%;border-radius:10px}h2{font:32px Georgia;margin:16px 0}
a{display:inline-block;padding:10px 24px;background:#ffd68d;color:#132126;border-radius:24px;text-decoration:none;font-weight:bold}
</style><small>GEPPETTO STUDIO</small><h1>Game library</h1><main>"""


DEVICE = """<!doctype html><html lang=en><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Check this device</title><style>
body{margin:10vh auto;padding:20px;max-width:540px;font:18px/1.6 system-ui;background:#10222a;color:#f7f0dd}
h1{font:40px Georgia}li{border-bottom:1px solid #345;padding:12px 0}a{color:#ffdc9a}
</style><h1>Check this device</h1><ol><li>Library reached</li>
<li id=origin>Checking connection</li><li id=gpu>Checking graphics</li></ol>
<p><a href="/">Open library</a></p><script src="/device.js"></script></html>"""
DEVICE_JS = """(async()=>{
const origin=document.getElementById('origin'),gpu=document.getElementById('gpu');
origin.textContent=location.host+' / '+(isSecureContext?(location.protocol==='https:'?'HTTPS':'Local preview'):'Secure connection required');
try{
 if(!isSecureContext){gpu.textContent='Use the HTTPS library address.';return;}
 let adapter;
 try{adapter=await navigator.gpu?.requestAdapter();}catch{}
 if(adapter){gpu.textContent='WebGPU adapter available';return;}
 const gl=document.createElement('canvas').getContext('webgl2');
 gpu.textContent=gl?'WebGL 2 available for compatible games':'Check hardware acceleration and WebGPU or WebGL 2 support.';
 gl?.getExtension('WEBGL_lose_context')?.loseContext();
}catch{gpu.textContent='Graphics check failed. Try a current browser.';}
})();"""


def snapshot(root, key, revision):
    package.check(package.ID.fullmatch(key) and package.DIGEST.fullmatch(revision),'Bad revision')
    folder=package.directory(package.directory(root/key)/revision)
    raw=package.regular(folder/'manifest.json')
    package.check(package.sha(raw)==revision,'Changed manifest')
    manifest=json.loads(raw)
    package.check(manifest['gameId']==key and manifest['mode']!='recipe','Wrong game')
    files={}
    total=0
    for name in manifest['files']:
        package.check(name in package.PLAYER|package.SOURCE|{'LICENSE','cover.png'} or package.ZONE.fullmatch(name),'Unexpected path')
        package.directory((folder/name).parent)
        data=package.regular(folder/name)
        total+=len(data)
        package.check(total<=package.LIMIT,'Large revision')
        files[name]=data
    package.validate(manifest,files)
    return manifest,files


class Shelf:
    def __init__(self,root):
        self.root=package.directory(root)
        self.current={}
        self.revisions={}
        self.errors={}
        self.lock=threading.Lock()
        self.refresh()

    def refresh(self,force=False):
        with self.lock:
            active={}
            errors={}
            for path in sorted(self.root.iterdir()):
                key=path.name
                if not package.ID.fullmatch(key) or not path.is_dir():
                    continue
                previous=None
                try:
                    pointer=package.directory(path)/'active.json'
                    if not pointer.exists():
                        continue
                    state=json.loads(package.regular(pointer))
                    previous=state.get('previous')
                    rev=state['current']
                    if force or (key,rev) not in self.revisions:
                        self.revisions[key,rev]=snapshot(self.root,key,rev)
                    active[key]=rev
                except Exception as exc:
                    errors[key]=str(exc)
                    if isinstance(previous,str):
                        try:
                            self.revisions[key,previous]=snapshot(self.root,key,previous)
                            active[key]=previous
                            continue
                        except Exception as prior:
                            errors[key]+=' / '+str(prior)
                    if key in self.current:
                        active[key]=self.current[key]
            self.revisions={pair:value for pair,value in self.revisions.items() if active.get(pair[0])==pair[1]}
            self.current=active
            self.errors=errors

    def route(self,path):
        if path=='/check':
            return 200,TYPES['.html'],DEVICE.encode()
        if path=='/device.js':
            return 200,TYPES['.js'],DEVICE_JS.encode()
        parts=path.split('/')
        if path=='/' or len(parts)==4 and parts[1]=='play':
            self.refresh()
        with self.lock:
            current,revisions,errors=self.current,self.revisions,self.errors
        if path=='/':
            cards=[]
            for key in errors:
                status='Serving last verified copy' if key in current else 'No verified copy available'
                cards.append(f'<p role="alert">{escape(key)} failed verification. {status}.</p>')
            for key,rev in current.items():
                meta,_=revisions[key,rev]
                cards.append(f'<article><img alt="" src="/v/{key}/{rev}/cover.png">'
                    f'<section><h2>{escape(meta["title"])}</h2><small>{escape(meta["toolkit"])} &middot; {rev[:10]}</small>'
                    f'<p>{escape(meta["controls"])}</p><a href="/play/{key}/">Play</a></section></article>')
            return 200,'text/html; charset=utf-8',(HOME+(''.join(cards) or '<p>No games installed.</p>')+'</main></html>').encode()
        if len(parts)==4 and parts[1]=='play' and parts[3]=='' and parts[2] in current:
            key=parts[2]
            return 302,'Location',f'/v/{key}/{current[key]}/game/index.html'
        if len(parts) in (5,6) and parts[1]=='v':
            key,rev=parts[2:4]
            file='/'.join(parts[4:])
            if package.ID.fullmatch(key) and package.DIGEST.fullmatch(rev) and (file=='cover.png' or file in package.PLAYER or package.ZONE.fullmatch(file)):
                if (key,rev) not in revisions:
                    # An older immutable bookmark after a host restart.
                    try:
                        _,files=snapshot(self.root,key,rev)
                    except Exception:
                        return 404,'text/plain',b''
                else:
                    _,files=revisions[key,rev]
                if file in files:
                    return 200,TYPES[Path(file).suffix],files[file]
        return 404,'text/plain',b''


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if self.headers.get('Host')!=self.server.authority:
            self.send_error(403)
            return
        path,_,query=self.path.partition('?')
        code,kind,body=self.server.shelf.route(path)
        self.send_response(code)
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        if code==302:
            self.send_header(kind,body+('?' + query if query else ''))
            body=b''
        else:
            self.send_header('Content-Type',kind)
        if path=='/check':
            self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
        elif path=='/':
            self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'")
        else:
            self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; worker-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        if self.command!='HEAD':
            self.wfile.write(body)


def status(root):
    state=root/'.host.json'
    if not state.exists():
        return {'running':False}
    value=json.loads(package.regular(state))
    return dict(value,running=time.time()-state.stat().st_mtime<5)


def network_settings(path):
    config=json.loads(package.regular(Path(path)))
    address=ipaddress.IPv4Address(config['address'])
    clients=ipaddress.IPv4Network(config['clients'])
    allowed=('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')
    package.check(any(clients.subnet_of(ipaddress.IPv4Network(net)) for net in allowed)
                  and clients.prefixlen>=24 and address in clients,'Expected private /24 or narrower including host')
    name=config.get('hostname',str(address))
    package.check(name==str(address) or (len(name)<=253 and
                  re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}',name)),
                  'Invalid host name')
    for field in ('certificate','key'):
        package.check(Path(config[field]).is_absolute(),'Use absolute certificate and key paths')
    tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version=ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(config['certificate'],config['key'],password='')
    return str(address),name,clients,tls


class Server(ThreadingHTTPServer):
    def verify_request(self,request,client):
        return ipaddress.ip_address(client[0]) in self.clients

    def get_request(self):
        conn,client=super().get_request()
        conn.settimeout(5)
        if self.tls:
            if not self.verify_request(conn,client):
                conn.close()
                raise OSError('Outside private range')
            conn=self.tls.wrap_socket(conn,server_side=True,do_handshake_on_connect=False)
        return conn,client


def setup(folder):
    root=Path(folder)
    root.mkdir()
    (root/'store').mkdir()
    for name in ['package_game.py','game_host.py']:
        shutil.copyfile(Path(__file__).with_name(name),root/name)
    runtime=Path(sys.executable).parent
    if (runtime.parent/'target.json').is_file() or (runtime.parent.parent/'target.json').is_file():
        original=runtime if os.name=='nt' else runtime.parent
        shutil.copytree(original,root/'python')
        shutil.copytree(original.parent/'notices',root/'notices')
    shutil.copyfile(Path(__file__).resolve().parents[1]/'LICENSE',root/'LICENSE')
    if os.name=='nt':
        launcher=r'"%~dp0python\python.exe"' if (root/'python').exists() else 'python'
        (root/'Install game.cmd').write_text(
            '@echo off\nsetlocal DisableDelayedExpansion\nif "%~1"=="" exit /b 1\n'
            'if /I not "%~x1"==".gppgame" exit /b 1\n'
            +launcher+' -I -B "%~dp0package_game.py" install "%~f1" "%~dp0store"\npause\n')
    return {'folder':str(root.resolve()),'bundledPython':(root/'python').exists()}


def serve(root,port,config=None):
    address,name,clients,tls=network_settings(config) if config else (
        '127.0.0.1','127.0.0.1',ipaddress.ip_network('127.0.0.1/32'),None)
    lock=root/'.host.json'
    shelf=Shelf(root)
    with Server((address,port),Handler) as server:
        server.authority=name+':'+str(server.server_port) if not (tls and server.server_port==443) else name
        server.clients,server.tls=clients,tls
        server.shelf=shelf
        server.timeout=.4
        nonce=secrets.token_hex(16)
        stop=root/('.stop-'+nonce)
        record=dict(pid=os.getpid(),url=('https://' if tls else 'http://')+server.authority+'/',instance=nonce)
        with lock.open('x') as f:
            json.dump(record,f)
        try:
            print(json.dumps(record),flush=True)
            while not stop.exists():
                server.handle_request()
                if time.time()-lock.stat().st_mtime>1:
                    os.utime(lock,None)
        finally:
            lock.unlink(missing_ok=True)
            stop.unlink(missing_ok=True)


def run(action,folder,port='8095',config=None):
    if action=='setup':
        return setup(folder)
    if config is not None and action not in ('serve-lan','start-lan'):
        raise ValueError('Use serve-lan or start-lan for HTTPS')
    if action in ('serve-lan','start-lan'):
        package.check(config,'Explicit private HTTPS configuration required')
        config=str(Path(config).resolve())
    root=package.directory(Path(folder).resolve())
    if action in ('serve','serve-lan'):
        return serve(root,int(port),config)
    if action=='diagnose':
        shelf=Shelf(root)
        return dict(status(root),active=shelf.current,errors=shelf.errors)
    if action=='status':
        return status(root)
    if action=='stop':
        state=status(root)
        if state['running']:
            nonce=state['instance']
            package.check(re.fullmatch('[0-9a-f]{32}',nonce),'Bad host state')
            (root/('.stop-'+nonce)).touch(exist_ok=False)
            for _ in range(50):
                if not (root/'.host.json').exists():
                    break
                time.sleep(.1)
        return status(root)
    if action=='repair':
        state=status(root)
        package.check(not state.get('running'),'Stop the host before clearing a stale marker')
        (root/'.host.json').unlink(missing_ok=True)
        return run('diagnose',folder)
    if action in ('start','start-lan'):
        package.check(not (root/'.host.json').exists(),'Check host status before restarting')
        opts={'creationflags':subprocess.CREATE_NO_WINDOW} if os.name=='nt' else {'start_new_session':True}
        child=subprocess.Popen([sys.executable,'-I','-B',str(Path(__file__).resolve()),
            'serve-lan' if config else 'serve',str(root),port,*([config] if config else [])],
            stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**opts)
        for _ in range(100):
            time.sleep(.1)
            if child.poll() is not None:
                raise ValueError('Host failed. Run host serve in the foreground to diagnose.')
            if (root/'.host.json').exists():
                return status(root)
        raise ValueError('Host did not start in 10 seconds')
    raise ValueError('Choose serve, start, stop, status or diagnose')


if __name__=='__main__':
    try:
        result=run(*sys.argv[1:])
        if result is not None:
            print(json.dumps(result))
    except Exception as e:
        sys.exit('Host error: '+str(e))

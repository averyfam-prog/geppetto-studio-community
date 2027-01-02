"""Exercise a packaged Studio reader with only a synthetic loopback provider."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time

root = Path(sys.argv[1]).resolve()
home = Path(tempfile.mkdtemp())
script = root/'portable/brain.py'
python = root/'runtime/python'/('python.exe' if os.name=='nt' else 'bin/python3.14')
if not python.is_file():
    python = sys.executable
calls = []

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        calls.append((self.path,request,self.headers.get('Authorization')))
        if self.path=='/stall':
            time.sleep(12)
            return
        if self.path=='/redirect':
            self.send_response(307)
            self.send_header('Location','/forbidden')
            self.end_headers()
            return
        values = request['input']
        data = [dict(index=i,embedding=[1,0] if text in ('quokkaexample','## Flight') else [0,1])
                for i,text in reversed(list(enumerate(values)))]
        if self.path=='/broken':
            data[0]['index']=data[1]['index']
        body = json.dumps(dict(data=data)).encode()
        self.send_response(200)
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

env = {k:v for k,v in os.environ.items() if not k.startswith('ABRAIN_')}
env.update(HOME=str(home),USERPROFILE=str(home),ABRAIN_EMBEDDINGS_KEY='synthetic-token')
def run(action,term=''):
    result = subprocess.run([python,'-I','-B',script,action,term],env=env,capture_output=True,
                            timeout=16,check=True)
    assert b'synthetic-token' not in result.stdout+result.stderr
    return json.loads(result.stdout)

server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'
try:
    env.update(ABRAIN_EMBEDDINGS_URL=url+'/ignore',ABRAIN_EMBEDDINGS_MODEL='demo')
    assert run('status')['mode']=='local'
    assert run('explain','airplane')['engine']=='local'
    cfg=home/'.geppetto-studio/embeddings.json'
    cfg.parent.mkdir()
    cfg.write_text(json.dumps(dict(mode='external',model='demo',url=url+'/v1/embeddings')))
    assert run('status')['mode']=='external'
    record=run('read','controls-2')
    assert run('explain','controls-2')['hits'][0]['citation']['digest']==record['digest']
    assert not calls
    response=run('explain','quokkaexample')
    assert response['engine']=='external' and not response['degraded'],response
    assert response['hits'][0]['citation']['digest']==record['digest']
    assert calls and all(p=='/v1/embeddings' and r['model']=='demo' and
                         0<len(r['input'])<=64 and h=='Bearer synthetic-token' for p,r,h in calls)
    print('External batches',len(calls),'inputs',sum(len(r['input']) for _,r,_ in calls))
    calls.clear()
    env['ABRAIN_EMBEDDINGS']='external'
    for path in ['/broken','/redirect','/stall']:
        env['ABRAIN_EMBEDDINGS_URL']=url+path
        response=run('explain','aviation')
        assert response['engine']=='local' and response['degraded']
        assert response['hits'][0]['citation']['record_id']=='controls-2'
    assert [p for p,_,_ in calls]==['/broken','/redirect','/stall']
    env['ABRAIN_EMBEDDINGS']='lexical'
    assert not run('explain','aviation')['hits']
    assert len(calls)==3
    assert run('explain','aircraft')['hits'][0]['citation']['digest']==record['digest']
    env['ABRAIN_EMBEDDINGS']='local'
    # Exercise missing weights in a disposable reader without altering the tested kit.
    import shutil
    clone=home/'isolated'
    (clone/'portable').mkdir(parents=True)
    shutil.copyfile(script,clone/'portable/brain.py')
    script=clone/'portable/brain.py'
    shutil.copy(root/'abrain-0.6.1-py3-none-any.whl',clone)
    (clone/'assets').mkdir()
    for guide in (root/'assets').glob('*.md'):
        shutil.copy(guide,clone/'assets')
    for path in ['specialists','assets/catalog','assets/recipes.json','assets/api.json','assets/contracts.json','STUDIO_VERSION','START-HERE.md','RELEASE-NOTES.md','skills/geppetto-studio/SKILL.md','portable/INSPECTION.md','portable/CAMPAIGNS.md']:
        (clone/path).parent.mkdir(parents=True,exist_ok=True)
        if (root/path).is_dir():
            shutil.copytree(root/path,clone/path)
        else:
            shutil.copyfile(root/path,clone/path)
    degraded=run('explain','aircraft')
    assert degraded['degraded'] and degraded['engine']=='lexical'
    assert degraded['hits'][0]['citation']['digest']==record['digest']
    print('PASS local, explicit external, reordered batches, citations, auth, fallback, redirect, lexical')
finally:
    server.shutdown()
    server.server_close()

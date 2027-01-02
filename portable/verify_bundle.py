"""Smoke test a native desktop archive in an isolated, movable folder."""
from pathlib import Path
import json
import base64
import struct
import os
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

windows = os.name == 'nt'
workspace = Path(tempfile.mkdtemp(prefix='Studio test '))
root = workspace/'Unpacked kit'
with zipfile.ZipFile(sys.argv[1]) as archive:
    for info in archive.infolist():
        path = Path(archive.extract(info, root))
        if not windows and (info.external_attr >> 16) & 0o111:
            path.chmod(0o755)
root = root.rename(workspace/'Moved kit').resolve()  # macOS /var aliases /private/var
print(root,flush=True)
env = dict(os.environ, PATH=os.environ['SystemRoot']+'\\System32' if windows else '/nonexistent',
           GEPPETTO_PYTHON='invalid-python', NODE_PATH='', PYTHONPATH='', PYTHONHOME='invalid-home',
           ESBUILD_BINARY_PATH='invalid-esbuild', ABRAIN_EMBEDDINGS='local')
launcher = str(root/('studio.cmd' if windows else 'studio'))
def run(*args):
    text = subprocess.check_output([launcher,*args],cwd=root,env=env,timeout=100,text=True,encoding='utf8')
    print(args,text[:140],flush=True)
    return text

report = json.loads(run('doctor'))
assert report['ready'] and report['bundled'],report
assert Path(report['python']).resolve(strict=True).is_relative_to(root), (report['python'],root)
assert report['localEmbeddings'] and report['preindexed']
roles=json.loads(run('specialists'))
assert len(roles)==9 and 'replayCheck.verified' in run('specialist','qa')
assert json.loads(run('team-setup','full'))['mode']=='solo'
assert json.loads(run('team-setup','small','--delegation=available'))['mode']=='small'
default_plan=json.loads(run('team-setup','--delegation=available'))
assert default_plan['team']=='automatic' and default_plan['mode']=='solo'
assert json.loads(run('team-setup','--delegation=available','--signals=regression'))['assignments'][1]['owner']=='qa'
for guide in ('START-HERE.md','skills/geppetto-studio/SKILL.md','specialists/README.md'):
    assert 'Automatic' in (root/guide).read_text('utf8')
assert json.loads(run('team-setup','automatic','--delegation=available','--signals=visual'))['mode']=='targeted'
info=json.loads(run('brain','status'))['index']
assert info['state']=='preindexed' and info['records']>100 and info['passages']>=info['records']
for query,expected in [('Studio.equipment','api-2'),('pressure plate','recipes-0'),('tower defense','recipes-5')]:
    answer=json.loads(run('brain','explain',query))
    assert answer['engine']=='local' and answer['index']=='preindexed',answer
    assert answer['hits'][0]['citation']['record_id']==expected,answer
for doc in ['assets/TESTING.md','assets/JOURNEY.md','portable/CAMPAIGNS.md']:
    assert (root/doc).is_file(),doc
run('init','Chapters','campaign')
def check_export(name):
    if '--browser' in sys.argv:
        assert '"ready":true' in run('test',name)
        run('export',name,name+'.zip')
    else:
        # Check ZIP construction without claiming a browser receipt.
        runtime=root/'runtime'/('node.exe' if windows else 'node')
        subprocess.run([runtime,'--input-type=module','-e',
            "import {build,archive} from './portable/project.mjs'; const dir=process.argv[1]; archive(build(dir).directory,dir+'.zip')",
            name],cwd=root,env=env,check=True)

check_export('Chapters')
assert json.loads(run('package','verify','Chapters.zip'))['payloadSHA256']
with zipfile.ZipFile(root/'Chapters.zip') as z:
    assert {f'zone-{zone}.js' for zone in ('forest','flight','river')}<=set(z.namelist())
    assert {n for n in z.namelist() if n.endswith(('.json','.png'))}=={'game-info.json'}
run('init','Journey','journey')
assert json.loads(run('journey','check','Journey'))['zones']==['study']
if '--browser' in sys.argv:
    assert json.loads(run('journey','test','Journey'))['results'][0]['goals']==1
run('init','Island','adventure')
run('init','Sandbox','playground')
# The bundled source may intentionally retain an earlier game pin.
# Calculate freshness independently for the copy, including its active pin.
import hashlib
island = root/'Island'
manifest = json.loads((island/'studio.json').read_text('utf8'))
assert manifest['version'] == (root/'STUDIO_VERSION').read_text().strip()
source = (island/'entry.js').read_text('utf-8-sig')
canonical = json.dumps(manifest, separators=(',', ':'), ensure_ascii=False)
revision = hashlib.sha256((canonical + chr(0) + source).encode()).hexdigest()[:16]
notes = json.loads((island/'focus.json').read_text('utf8'))
summary = run('focus','Island','--lines=246-267')
assert 'revision ' + revision in summary
assert ('unverified for this revision' in summary) == (notes['revision'] != revision)
assert json.loads(run('validate','Island'))['valid']
assert json.loads(run('recipe','salvage'))['id']=='salvage'
assert json.loads(run('api','Studio.combustion'))['id']=='combustion'
for name in ['Island','Sandbox']:
    run('build',name)
if '--browser' in sys.argv:
    assert len(json.loads(run('playtest','Island'))['runs'])==2
for query in ('airplane','aviation'):
    result = json.loads(run('brain','explain',query))
    assert result['engine']=='local' and result['hits'][0]['citation']['record_id']=='controls-2'
assert 'abrain' in run('abrain','--help').lower()
hit = json.loads(run('brain','search','village'))[0]['citation']
assert json.loads(run('brain','read',hit['record_id']))['digest'] == hit['digest']
assert 'VILLAGE' in run('assets','context','village')
run('init','First Game','wrenlow')
config = json.loads(run('connect','First Game'))['mcpServers']['geppetto']
node = config['command']
assert Path(node).is_relative_to(root) and config['args'][-1] == str(root/'First Game')
with subprocess.Popen([node,*config['args']],env=env,cwd=workspace,stdin=subprocess.PIPE,
                      stdout=subprocess.PIPE,text=True,encoding='utf8') as server:
    def rpc(method, params, key=None):
        msg = dict(jsonrpc='2.0',method=method,params=params)
        if key: msg['id']=key
        print(json.dumps(msg), file=server.stdin, flush=True)
        if key:
            reply = json.loads(server.stdout.readline())
            assert reply.get('id')==key and 'error' not in reply,reply
            return reply['result']
    rpc('initialize',dict(protocolVersion='2025-06-18',capabilities={},clientInfo=dict(name='test',version='1')),1)
    rpc('notifications/initialized',{})
    names={t['name'] for t in rpc('tools/list',{},2)['tools']}
    assert {'studio_recipe','studio_api','studio_contract','studio_info','studio_start','studio_validate','studio_focus','studio_plan','studio_review','studio_build'}<=names
    assert {'studio_specialists','studio_specialist','studio_team_setup'}<=names
    assert {'studio_testing','studio_journey_check','studio_resume','studio_progress'}<=names
    assert not names.intersection({'studio_checkpoint','studio_create_roadmap','studio_complete_stage','studio_verify_stage'})
    assert not names.intersection({'studio_save_plan','studio_playtest','studio_inspect','studio_scenario','studio_journey_test'})
    info=rpc('tools/call',dict(name='studio_info',arguments={}),30)
    assert 'release-0' in json.loads(info['content'][0]['text'])['interface']['releaseNotes']
    for key,topic,needle in [(31,'release notes','self-contained'),(33,'remote play','certificate CONFIG'),
                             (35,'upgrade game','export-tested'),(37,'system requirements','WebGL 2'),
                             (39,'game zip','export-tested'),(41,'portable saves','Import into slot')]:
        search=rpc('tools/call',dict(name='abrain_search',arguments={'query':topic,'count':1}),key)
        rid=search['structuredContent']['hits'][0]['citation']['record_id']
        assert rid.startswith('release-'),rid
        read=rpc('tools/call',dict(name='abrain_read',arguments={'id':rid}),key+1)
        record=json.loads(read['content'][0]['text'])
        assert record['source']=='RELEASE-NOTES.md' and needle in record['text']
        print('Agent release notes',topic,rid,flush=True)
    # Cross-check the raw MCP protocol against file-only and launcher workflows.
    for key,name,args in [(20,'studio_specialist',{'id':'qa'}),(21,'studio_team_setup',{'team':'full'})]:
        result=rpc('tools/call',dict(name=name,arguments=args),key)
        assert not result.get('isError'),result
        text=result['content'][0]['text']
        if key==20:
            assert text==(root/'specialists/qa.md').read_text('utf8').strip()
        else:
            plan=json.loads(text)
            assert plan==json.loads(run('team-setup','full'))
            assert plan['assignments']==[{'owner':'self','roles':[role['id'] for role in roles]}]
    for key,name,args in [(3,'abrain_search',{'query':'airplane'}),(4,'studio_build',{})]:
        result=rpc('tools/call',dict(name=name,arguments=args),key)
        assert not result.get('isError'),result
        if key==3:
            assert result['structuredContent']['engine']=='local'
            assert 'controls-2' in result['content'][0]['text']
        print(name,result['content'][0]['text'][:85],flush=True)
    if '--browser' in sys.argv:
        assert 'studio_inspect' not in [t['name'] for t in rpc('tools/list',{},5)['tools']]
    server.stdin.close()
    server.wait(timeout=12)
if '--browser' in sys.argv:
    run('init','Paired inputs','world')
    pair=root/'Paired inputs'
    (pair/'entry.js').write_text("""Studio.start(({scene,camera})=>{
      const T=Studio.THREE;
      const item=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
      item.name='item';item.userData.studioFocus=true;
      const end=item.clone();end.name='end';end.position.x=2;
      camera.position.set(0,0,8);camera.lookAt(0,0,0);scene.add(item,end);
      let distance=0;
      window.statusGame=()=>({distance});
      return (dt,keys)=>{if(keys.has('ArrowRight'))distance++};
    });""",encoding='utf8')
    (pair/'inspection.json').write_text(json.dumps(dict(links=[dict(**{'from':'item'},to='end',forward='-x',maxGap=.1)])))
    spatial=json.loads(run('inspect','Paired inputs','--ticks','5'))
    assert {'separatedParts','wrongFacing'}<={x['code'] for x in spatial['issues']},spatial
    assert any(x['code']=='simple-subject' for x in spatial['quality']['warnings']),spatial
    assert spatial['quality']['composition']['totalTiles']==24
    rules=[dict(key='ArrowRight',effect='increase',field='state.distance',ticks=5)]
    task=dict(name='Movement',objective='Move',acceptance=['Move right'],behaviors=rules)
    (pair/'plan.json').write_text(json.dumps(dict(goal='Move',vision='Move right',stages=[task])))
    run('stage','create','Paired inputs','Paired inputs/plan.json')
    check=json.loads(run('stage','acceptance','Paired inputs'))
    assert check['ok'] and check['results'][0]['idle']==0 and check['results'][0]['active']==5,check
    config=json.loads(run('connect','First Game','--stages','--inspect'))['mcpServers']['geppetto']
    assert set(config['args'][-2:])=={'--inspect','--stages'}
    with subprocess.Popen([node,*config['args']],env=env,cwd=workspace,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True,encoding='utf8') as server:
        rpc('initialize',dict(protocolVersion='2025-06-18',capabilities={},clientInfo=dict(name='check',version='1')),1)
        rpc('notifications/initialized',{})
        tools=rpc('tools/list',{},2)['tools']
        assert any(t['name']=='studio_inspect' and not t['annotations']['readOnlyHint'] for t in tools)
        assert {'studio_create_roadmap','studio_checkpoint','studio_verify_stage','studio_complete_stage','studio_split_stage'}<={t['name'] for t in tools}
        task=dict(name='Doors',objective='Verify village doors',acceptance=['Seven doors'])
        planned=rpc('tools/call',dict(name='studio_create_roadmap',arguments=dict(goal='Village',vision='Check all doors.',stages=[task])),31)
        packet=json.loads(planned['content'][0]['text'])
        assert packet['task']==task
        source=root/'First Game'/'entry.js'
        source.write_bytes(source.read_bytes()+b'\n// regression test\n')
        assert {'studio_scenario','studio_journey_test'}<={t['name'] for t in tools}
        sample={'seed':42,'steps':[{'ticks':1,'inspect':True,'expect':[{'field':'scene.coverage.doors','op':'eq','value':7}]}]}
        response=rpc('tools/call',dict(name='studio_scenario',arguments={'scenario':sample,'image':True}),4)
        assert not response.get('isError'),response
        first=json.loads(response['content'][0]['text'])
        assert first['ok'],first
        picture=response['content'][1]
        assert picture['type']=='image' and picture['mimeType']=='image/png'
        png=base64.b64decode(picture['data'],validate=True)
        assert png==Path(first['images'][-1]).read_bytes()
        assert struct.unpack('>II',png[16:24])==(1536,864)
        assert first['frame']['width']==1536 and first['frame']['height']==864
        assert not first['frame']['upscaled'],first['frame']
        locked=rpc('tools/call',dict(name='studio_require_test',arguments=dict(digest=packet['digest'],runId=first['runId'])),33)
        packet=json.loads(locked['content'][0]['text'])
        assert packet['task']['required']==first['runId']
        response=rpc('tools/call',dict(name='studio_complete_stage',arguments=dict(digest=packet['digest'],runId=first['runId'],review='Checked seven doors')),32)
        assert json.loads(response['content'][0]['text'])['status']=='complete',response
        assert json.loads(run('stage','verify','First Game','1'))['ok']
        run('stage','restore','First Game','1','Restored Game')
        assert (root/'Restored Game'/'entry.js').read_text(encoding='utf8')==source.read_text(encoding='utf-8-sig')
        repeat=json.loads(run('scenario','First Game',first['runId']))
        assert repeat['ok'] and not repeat['replayCheck']['verified'],repeat
        assert repeat['last']['pixels']['reference']==first['runId']
        result=rpc('tools/call',dict(name='studio_inspect',arguments={'ticks':30,'seed':99}),3)
        assert not result.get('isError'),result
        report=json.loads(result['content'][0]['text'])
        assert report==json.loads(run('inspect','First Game','--ticks','30','--seed','99'))
        assert report['seed']==99 and report['ticks']==30 and report['coverage']['doors']==7
        server.stdin.close()
        server.wait(timeout=12)
check_export('First Game')
meta=json.loads(run('package','verify','First Game.zip'))
assert meta['gameId']==json.loads((root/'First Game/studio.json').read_text('utf8'))['gameId']
installed=json.loads(run('package','install','First Game.zip','Store'))
assert (Path(installed['folder'])/'game/index.html').is_file()
with zipfile.ZipFile(root/'First Game.zip') as z:
    assert z.testzip() is None and set(z.namelist())=={'index.html','scene.js','engine.js','THREE-LICENSE.txt','game-info.json'}
    html = z.read('index.html').replace(b'\r\n',b'\n')
    for notice in [root/'LICENSE',root/'player/THREE-LICENSE.txt']:
        assert notice.read_bytes().replace(b'\r\n',b'\n').strip() in html
if '--browser' in sys.argv:
    run('library','add','library','First Game','demo')
with subprocess.Popen([node,'portable/studio.mjs','library','serve','library','0'],cwd=root,env=env,
                      stdout=subprocess.PIPE,text=True) as server:
    try:
        url=json.loads(server.stdout.readline())['url']
        http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        paths=['','games/wrenlow/','games/wrenlow/offline.zip']
        if '--browser' in sys.argv:
            paths.extend(['games/demo/','games/demo/offline.zip'])
        for path in paths:
            assert http.open(url+path,timeout=5).status==200
    finally:
        server.terminate()
print('PASS')

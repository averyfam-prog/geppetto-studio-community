"""Verify the complete shipping corpus in a moved kit using its own Python."""
from pathlib import Path
import sys
import tempfile
import json
import hashlib
import time

root = Path(sys.argv[1]).resolve()
sys.path.insert(0,str(root/'portable'))
import brain
from abrain.potion import Potion

records=list(brain.sections())
meta=brain.query('status')['index']
assert meta['records']==len(records)==len(set(r.id for r in records))
assert meta['state']=='preindexed'
notes=(root/'RELEASE-NOTES.md').read_text('utf8')
assert notes.startswith('# Geppetto Studio '+(root/'STUDIO_VERSION').read_text().strip()+'\n')
sections=[r for r in records if r.source=='RELEASE-NOTES.md']
assert sections[0].id=='release-0' and 'self-contained' in sections[0].text
assert notes==sections[0].text.split('release-1  ',1)[0]+''.join(r.text for r in sections[1:])
for topic,index in brain.RELEASE_TOPICS.items():
    record=brain.query('probe',topic)['hits'][0]
    assert record['citation']['record_id']==f'release-{index}', topic
    assert brain.query('read',f'release-{index}')['text']==sections[index].text
for i,needle in [(1,'WebGL 2'),(2,'certificate CONFIG'),(6,'install-agent'),(7,'--rollback'),(9,'export-tested'),(10,'Import into slot')]:
    assert needle in sections[i].text and f'release-{i}  ' in sections[0].text
calls=[]
original=brain.local
def measured(texts):
    calls.append(texts)
    return original(texts)
brain.local=measured
start=time.monotonic()
result=brain.query('probe','knock down a house')
assert result['index']=='preindexed' and result['engine']=='local'
assert calls==[['knock down a house']],calls[:1]
assert result['hits'][0]['citation']['record_id']=='recipes-2'
print('First search encodes one query', round(time.monotonic()-start,3),'seconds',meta)
roles=json.loads((root/'specialists/catalog.json').read_text('utf8'))
assert {r.source for r in records if r.id.startswith('specialist-')}=={f'specialists/{role}.md' for role in roles}
for query,expected in [('independent QA','specialist-'+str(roles.index('qa'))),('multi-agent team planning','teams-0')]:
    assert brain.query('probe',query)['hits'][0]['citation']['record_id']==expected,query
for i,(path,contract) in enumerate(json.loads((root/'assets/contracts.json').read_text('utf8'))['contracts'].items()):
    record=brain.query('probe',path)['hits'][0]
    assert record['citation']['record_id']==f'contract-{i}',path
    text=brain.query('read',f'contract-{i}')['text']
    assert (root/'STUDIO_VERSION').read_text().strip() in text
    assert json.loads(text.splitlines()[2])==contract
# Re-encode in a separate verification pass and compare every vector.
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    rebuilt=brain.build_index(brain.MODEL,folder)
    assert rebuilt['sha256']==hashlib.sha256((brain.INDEX/'library.bin').read_bytes()).hexdigest()
    assert rebuilt['revision']==meta['revision']
    assert rebuilt['passages']==meta['passages']
    manifest=folder/'library.json'
    manifest.write_text(json.dumps({**rebuilt,'revision':'outdated'}))
    brain.INDEX=folder
    assert brain.query('status')['index']['state']=='live'
    manifest.write_text(json.dumps(rebuilt))
    (folder/'library.bin').write_bytes(b'bad')
    assert brain.query('status')['index']['state']=='live'
    response=brain.query('probe','airplane')
    assert response['engine']=='local' and response['index']=='live'
    assert response['hits'][0]['citation']['record_id']=='controls-2'
print('PASS rebuilt all vectors, rejected stale revision and corrupt data')

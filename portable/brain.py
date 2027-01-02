"""Studio's fixed, read-only ABrain collection. No project or home directory scan."""
import hashlib, math, struct
import json
import re
import sys
import os
import subprocess
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
wheel = ROOT / "abrain-0.6.1-py3-none-any.whl"
if wheel.is_file():
    sys.path.insert(0, str(wheel))
try:
    from abrain import Record, Snapshot
except ModuleNotFoundError:
    sys.exit("Install the supplied ABrain wheel or place it at the toolkit root.")

# Keep these topic IDs stable for agents that read a specific section offline.
RELEASE_TOPICS = {
    'release notes': 0, 'system requirements': 1, 'remote play': 2,
    'upgrade studio': 6, 'upgrade game': 7, 'upgrade your game': 7,
    'game zip': 9, 'export zip': 9, 'zip export': 9,
    'portable saves': 10, 'gppsave': 10, '.gppsave': 10,
}

def sections():
    source = 'RELEASE-NOTES.md'
    notes = (ROOT/source).read_text('utf8')
    sections_by_id = re.split(r'(?m)(?=^## )', notes)
    directory = '\n'.join(f'release-{i}  {body.splitlines()[0][3:]}'
                          for i, body in enumerate(sections_by_id) if i)
    for i, body in enumerate(sections_by_id):
        yield Record(f'release-{i}', source, body if i else body + directory)

    # Keep legacy heading IDs for citations. Split long sections on paragraph
    # boundaries, preserving complete fenced examples and verbatim text.
    for name in ("VILLAGE", "ENVIRONMENT", "WORLDS", "WATER", "DRIVE", "AUDIO",
                 "CONTROLS", "CHARACTERS", "DESIGN", "JOURNEY", "TESTING", "CAMPAIGNS"):
        source = f"portable/{name}.md" if name=="CAMPAIGNS" else f"assets/{name}.md"
        text = (ROOT / source).read_text(encoding="utf-8")
        for index, body in enumerate(re.split(r"(?m)(?=^#{1,4} )", text)):
            if not body.strip():
                continue
            blocks, buf, fence = [], "", None
            for line in body.splitlines(keepends=True):
                if not fence and line.startswith(("```", "~~~")):
                    fence = line[:3]
                elif fence and line.startswith(fence):
                    fence = None
                buf += line
                if not fence and not line.strip():
                    blocks.append(buf)
                    buf = ""
            blocks.append(buf)
            part, chunk = 0, ""
            for block in blocks:
                if chunk and len(chunk)+len(block)>1600:
                    yield Record(f"{name.lower()}-{index+part*1000}",source,chunk)
                    part += 1
                    chunk = ""
                chunk += block
            if chunk.strip():
                yield Record(f"{name.lower()}-{index+part*1000}",source,chunk)
    # Index the same pinned declarations used by the CLI and MCP.
    source = 'assets/contracts.json'
    version = (ROOT/'STUDIO_VERSION').read_text('utf8').strip()
    data = json.loads((ROOT/source).read_text('utf8'))
    for i,(path,contract) in enumerate(data['contracts'].items()):
        text = f'path: {path}\nversion: {version}\n'+json.dumps(contract,ensure_ascii=False)
        yield Record(f'contract-{i}',source,text)
    for kind in ('recipes','api'):
        source = 'assets/'+kind+'.json'
        for i,item in enumerate(json.loads((ROOT/source).read_text('utf8'))):
            yield Record(f"{kind}-{i}",source,'\n'.join(f"{k}: {v}" for k,v in item.items() if k!='tests'))
    for i,file in enumerate(sorted((ROOT/'assets/catalog').glob('*.json'))):
        item = json.loads(file.read_text('utf-8-sig'))
        yield Record(f'asset-{i}', 'assets/catalog/'+file.name,
                     item['id']+' '+item['description']+'\n'+str(item.get('tags',''))+'\n'+
                     json.dumps(item['params'],ensure_ascii=False))
    for i,source in enumerate(['skills/geppetto-studio/SKILL.md','portable/INSPECTION.md','START-HERE.md']):
        for j,section in enumerate(re.split(r'\n\n+', (ROOT/source).read_text('utf8'))):
            if section.strip():
                yield Record(f'author-{i*1000+j}',source,section)

    roles = json.loads((ROOT/'specialists/catalog.json').read_text('utf8'))
    for i,role in enumerate(roles):
        if not re.fullmatch('[a-z]+(?:-[a-z]+)*',role):
            raise ValueError('Invalid specialist ID')
        source = f'specialists/{role}.md'
        yield Record(f'specialist-{i}',source,(ROOT/source).read_text('utf8'))
    source = 'specialists/README.md'
    for i,section in enumerate(re.split(r'(?m)(?=^## )',(ROOT/source).read_text('utf8'))):
        yield Record(f'teams-{i}',source,section)

def settings():
    # Only a trusted host can opt in. Never load endpoint settings from a game or download.
    path = Path.home()/'.geppetto-studio'/'embeddings.json'
    if 'ABRAIN_EMBEDDINGS' in os.environ:
        cfg = dict(mode=os.environ['ABRAIN_EMBEDDINGS'],
                   url=os.getenv('ABRAIN_EMBEDDINGS_URL'), model=os.getenv('ABRAIN_EMBEDDINGS_MODEL'))
    elif path.is_file():
        try:
            cfg = json.loads(path.read_text('utf-8-sig'))
        except (ValueError, OSError):
            return {'mode': 'invalid'}
    else:
        cfg = {'mode': 'local'}
    if not isinstance(cfg, dict) or cfg.get('mode') not in ('local','external','lexical'):
        return {'mode': 'invalid'}
    return cfg


def external(cfg, texts):
    data = json.dumps([{'url':cfg['url'], 'model':cfg['model']},texts]).encode()
    return json.loads(subprocess.check_output(
        [sys.executable,'-I','-B',str(ROOT/'portable/external.py')],input=data,
        stderr=subprocess.DEVNULL,timeout=9))


def revision(records):
    return hashlib.sha256(json.dumps([asdict(r) for r in records]).encode()).hexdigest()


def index_meta(records, model):
    from abrain.hybrid import _chunks
    # Match the ABrain wheel's exact embedding order, including duplicates.
    parts = [s for r in sorted(records, key=lambda r:r.id) for _,s in _chunks(r.text)]
    if not all(any(True for _ in _chunks(r.text)) for r in records):
        raise ValueError('Unindexed record')
    manifest = json.loads((model/'model.json').read_text('utf8'))
    return parts, dict(schema=1, records=len(records), passages=len(parts),
                       revision=revision(records), model=manifest['sha256'],
                       order=hashlib.sha256(json.dumps(parts).encode()).hexdigest())


def build_index(model, dest):
    from abrain.potion import Potion
    records = list(sections())
    parts,meta = index_meta(records,model)
    embed = Potion(model)
    data = bytearray()
    for start in range(0,len(parts),64):
        vectors = embed(parts[start:start+64])
        for v in vectors:
            if len(v)!=meta.setdefault('width',len(v)) or not any(v) or not all(map(math.isfinite,v)):
                raise ValueError('Invalid model output')
            data.extend(struct.pack('<%sd'%len(v),*v))
    meta['sha256']=hashlib.sha256(data).hexdigest()
    dest.mkdir(parents=True,exist_ok=True)
    (dest/'library.bin').write_bytes(data)
    (dest/'library.json').write_text(json.dumps(meta,indent=2),'utf8')
    return meta


def cached(records,model,folder):
    parts,expected=index_meta(records,model)
    meta=json.loads((folder/'library.json').read_text('utf8'))
    data=(folder/'library.bin').read_bytes()
    if (any(meta[k]!=v for k,v in expected.items()) or
        not 0<meta['width']<=8192 or len(data)!=8*meta['width']*len(parts) or
        hashlib.sha256(data).hexdigest()!=meta['sha256']):
        raise ValueError('Stale or corrupt library')
    def encode(texts):
        if texts[1:]!=parts:
            raise ValueError('Passage order changed')
        return local([texts[0]])+list(struct.iter_unpack('<%sd'%meta['width'],data))
    return encode,meta


MODEL=ROOT/'models/potion-base-8M'
INDEX=ROOT/'models/index'


def local(texts):
    from abrain.potion import Potion
    return Potion(ROOT/'models/potion-base-8M')(texts)


def retrieve(records, digest, term, mode, cfg):
    from abrain.hybrid import HybridSnapshot
    providers = {'external':lambda texts: external(cfg,texts),'local':local,'lexical':None}
    chain = {'external':['external','local','lexical'],'local':['local','lexical'],
             'lexical':['lexical'],'invalid':['lexical']}[mode]
    state='unused'
    for provider in chain:
        if provider=='local':
            try:
                providers['local'],_ = cached(records,MODEL,INDEX)
                state='preindexed'
            except (OSError,ValueError,KeyError,TypeError):
                state='live'
        with HybridSnapshot('studio-guides', digest, records, embed=providers[provider]) as snapshot:
            hits = [asdict(hit) for hit in snapshot.search(term, limit=5)]
            if snapshot.retrieval != 'lexical-fallback':
                engine=provider if snapshot.retrieval=='hybrid' else 'lexical'
                # Prefer a documented binding over incidental shortcut examples.
                binding = term.strip().lower()
                is_code = re.fullmatch(r'(?:key[a-z]|digit[0-9]|arrow(?:up|down|left|right)|space|enter|shift(?:left|right))', binding)
                # Prefer exact card IDs over fuzzy neighbours.
                key=term.lower().removeprefix('studio.').removesuffix('()')
                topic = RELEASE_TOPICS.get(binding)
                release_id = f'release-{topic}' if topic is not None else None
                for r in records:
                    if (r.id == release_id
                            or r.id.startswith('contract-') and r.text.splitlines()[0]=='path: '+term.strip()
                            or (r.id.startswith(('api-','recipes-')) and r.text.splitlines()[0]=='id: '+key)
                            or r.id.startswith('asset-') and r.text.split(' ')[0]==key
                            or is_code and r.id.startswith('controls-') and any(
                                line.startswith('|') and line.lower().rstrip().endswith('| '+binding+' |')
                                for line in r.text.splitlines())):
                        direct=asdict(snapshot.search(r.id,limit=1)[0])
                        hits=([direct]+[h for h in hits if h['citation']['record_id']!=r.id])[:5]
                        break
                return dict(requested=mode, index=state if provider=='local' else 'unused', engine=engine,
                            degraded=provider!=mode, hits=hits)


def query(action, term=''):
    if action=='status':
        cfg=settings()
        try:
            _,meta=cached(list(sections()),MODEL,INDEX)
            info=dict(state='preindexed',records=meta['records'],passages=meta['passages'],revision=meta['revision'])
        except (OSError,ValueError,KeyError,TypeError):
            info=dict(state='live')
        return dict(index=info,mode=cfg['mode'],local_model='potion-base-8M',
                    configured=bool(cfg.get('url') and cfg.get('model')) if cfg['mode']=='external'
                    else cfg['mode']!='invalid')
    records = list(sections())
    digest = revision(records)
    if action in ('search','explain','probe'):
        cfg = {'mode':'local'} if action=='probe' else settings()
        report = retrieve(records, digest, term, cfg['mode'], cfg)
        return report['hits'] if action=='search' else report
    with Snapshot("studio-guides", digest, records) as snapshot:
        if action == "read":
            record = snapshot.read(term)
            return dict(asdict(record), revision=digest,
                        digest=hashlib.sha256(record.text.encode()).hexdigest())
        raise ValueError("Choose search or read")

if __name__ == "__main__":
    if sys.argv[1:2] == ["--host"]:
        from abrain.cli import main
        del sys.argv[1]
        sys.exit(main())
    try:
        print(json.dumps(query(*sys.argv[1:])))
    except Exception as error:
        sys.exit(str(error))

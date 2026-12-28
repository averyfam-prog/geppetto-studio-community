"""Studio's fixed, read-only ABrain collection. No project or home directory scan."""
import hashlib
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

def sections():
    for name in ("VILLAGE", "ENVIRONMENT", "WORLDS", "WATER", "DRIVE", "AUDIO", "CONTROLS"):
        source = f"assets/{name}.md"
        text = (ROOT / source).read_text(encoding="utf-8")
        for index, body in enumerate(re.split(r"(?m)(?=^#{1,4} )", text)):
            if body.strip():
                yield Record(f"{name.lower()}-{index}", source, body)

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


def local(texts):
    from abrain.potion import Potion
    return Potion(ROOT/'models/potion-base-8M')(texts)


def retrieve(records, digest, term, mode, cfg):
    from abrain.hybrid import HybridSnapshot
    providers = {'external':lambda texts: external(cfg,texts),'local':local,'lexical':None}
    chain = {'external':['external','local','lexical'],'local':['local','lexical'],
             'lexical':['lexical'],'invalid':['lexical']}[mode]
    for provider in chain:
        with HybridSnapshot('studio-guides', digest, records, embed=providers[provider]) as snapshot:
            hits = [asdict(hit) for hit in snapshot.search(term, limit=5)]
            if snapshot.retrieval != 'lexical-fallback':
                return dict(requested=mode, engine=provider if snapshot.retrieval=='hybrid' else 'lexical',
                            degraded=provider!=mode, hits=hits)


def query(action, term=''):
    if action=='status':
        cfg=settings()
        return dict(mode=cfg['mode'],local_model='potion-base-8M',
                    configured=bool(cfg.get('url') and cfg.get('model')) if cfg['mode']=='external'
                    else cfg['mode']!='invalid')
    records = list(sections())
    digest = hashlib.sha256(json.dumps([asdict(r) for r in records]).encode()).hexdigest()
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

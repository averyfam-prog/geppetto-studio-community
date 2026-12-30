"""Offline Studio packages. No project execution, archive paths are never extracted directly."""
from pathlib import Path
import hashlib
import json
import os
import re
import shutil
import stat
import sys
import tempfile
import zipfile

LIMIT = 64 * 1024 * 1024
PLAYER = {"game/index.html", "game/engine.js", "game/scene.js", "game/THREE-LICENSE.txt"}
SOURCE = {"source/game.json", "source/studio.json"}
ZONE = re.compile(r"game/zone-[a-z][a-z0-9-]{0,47}\.js")
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,62}")
DIGEST = re.compile(r"[0-9a-f]{64}")


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, separators=(',', ':'), sort_keys=True).encode()


def regular(path):
    check(not path.is_symlink() and path.is_file() and path.stat().st_size <= LIMIT,
          f"Expected bounded regular file {path.name}")
    return path.read_bytes()


def payload(files):
    digest = hashlib.sha256()
    for key in sorted(files):
        if key.startswith('game/'):
            digest.update(encode([key[5:], len(files[key])]) + b'\n')
            digest.update(files[key])
    return digest.hexdigest()


def validate(manifest, files):
    check(manifest['packageVersion'] == 1, 'Unsupported package version')
    mode = manifest['mode']
    check(mode in ('playable', 'editable', 'recipe'), 'Unknown package mode')
    check(ID.fullmatch(manifest['gameId']) and manifest['gameId'].split('-')[0] not in
          ('con','aux','nul','prn') and not re.fullmatch(r'(com|lpt)\d',manifest['gameId']), 'Invalid game ID')
    check(re.fullmatch(r'\d+\.\d+\.\d+',manifest['gameVersion']), 'Invalid game version')
    check(type(manifest['saveSchemaVersion']) is int and manifest['saveSchemaVersion'] > 0, 'Invalid save version')
    check(isinstance(manifest['title'],str) and 0 < len(manifest['title']) <= 128 and
          isinstance(manifest['controls'],str) and len(manifest['controls']) <= 2048, 'Invalid labels')
    check(DIGEST.fullmatch(manifest['payloadSHA256']), 'Invalid build digest')
    expected = {'cover.png','LICENSE'}
    if mode != 'recipe':
        expected |= PLAYER | {key for key in files if ZONE.fullmatch(key)}
        check(payload(files) == manifest['payloadSHA256'], 'Player digest mismatch')
    if mode != 'playable':
        expected |= SOURCE
    check(set(files) == expected, 'Missing or unexpected package files')
    check({k:sha(v) for k,v in files.items()} == manifest['files'], 'File checksum mismatch')
    check(files['cover.png'].startswith(b'\x89PNG\r\n\x1a\n'), 'Expected PNG cover')
    if mode != 'playable':
        check(all(len(files[path])<=65536 for path in SOURCE),'Expanded project exceeds 64 KiB per file')
        studio=json.loads(files['source/studio.json'])
        game=json.loads(files['source/game.json'])
        check(studio['gameId']==manifest['gameId'] and studio['version']==manifest['toolkit']
              and game['template']==studio['template'] and studio['source']=='game.json'
              and studio.get('gameVersion','1.0.0')==manifest['gameVersion']
              and studio.get('saveSchemaVersion',1)==manifest['saveSchemaVersion']
              and game['schemaVersion']==1, 'Inconsistent recipe')
    return manifest


def create(directory, destination, mode='playable'):
    game = Path(directory)
    run = game.parent
    raw = regular(run/'build.json')
    report = json.loads(raw)
    receipt = json.loads(regular(run/'tested.json'))
    check(receipt['reportSHA256']==sha(raw),'Changed build report')
    files = {'game/'+p.name:regular(p) for p in game.iterdir()}
    digest = payload(files)
    check(receipt['ready'] is True and receipt['payloadSHA256']==digest==report['payloadSHA256'],
          'Test this build first or restore its tested bytes')
    if mode == 'recipe':
        files.clear()
    if mode != 'playable':
        check('recipeSHA256' in report,'Editable and recipe modes require game.json')
        raw_recipe=regular(run/'recipe.json')
        check(sha(raw_recipe)==report['recipeSHA256'],'Changed source snapshot')
        recipe=json.loads(raw_recipe)
        for key in ('game','studio'):
            files['source/'+key+'.json']=json.dumps(recipe[key],ensure_ascii=False,separators=(',',':')).encode('utf-8')
    files['cover.png']=regular(run/'test.png')
    check(sha(files['cover.png'])==receipt['coverSHA256'],'Changed cover')
    files['LICENSE']=regular(Path(__file__).resolve().parents[1]/'LICENSE')
    check(report['metadata'].get('gameId'),'Set a stable gameId in studio.json and retest')
    manifest={**report['metadata'],'mode':mode,'packageVersion':1,'payloadSHA256':digest,
              'requires':['Studio at the recorded pin'] if mode=='recipe' else ['WebGPU or WebGL 2 browser' if 'webgl2' in report.get('graphics',[]) else 'WebGPU browser'],
              'files':{k:sha(v) for k,v in files.items()}}
    validate(manifest,files)
    check(len(files)<128 and sum(map(len,files.values()))<LIMIT-131072,'Package too large')
    with zipfile.ZipFile(destination,'x',compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('manifest.json', encode(manifest))
        for key,data in files.items():
            archive.writestr(key,data)
    return load(destination)[0]


def load(source):
    path=Path(source)
    check(path.stat().st_size<=LIMIT,'Archive too large')
    files={}
    with zipfile.ZipFile(path) as archive:
        entries=archive.infolist()
        check(len(entries)<=128 and sum(e.file_size for e in entries)<=LIMIT,'Archive limits exceeded')
        for entry in entries:
            key=entry.filename
            check(key==entry.orig_filename and key not in files and
                  (key in PLAYER|SOURCE|{'manifest.json','cover.png','LICENSE'} or ZONE.fullmatch(key)),
                  'Unexpected or duplicate archive member')
            check(stat.S_IFMT(entry.external_attr>>16) in (0,stat.S_IFREG) and
                  entry.compress_type in (0,8) and not entry.flag_bits&1,'Unsupported archive member')
            check(key!='manifest.json' or entry.file_size<=65536,'Oversize manifest')
            files[key]=archive.read(entry)
    manifest=json.loads(files.pop('manifest.json'))
    return validate(manifest,files),files


def directory(path):
    check(not path.is_symlink() and not getattr(path,'is_junction',lambda:False)()
          and path.is_dir(), 'Expected a regular directory')
    return path


def verify_installed(folder):
    manifest=json.loads(regular(directory(folder)/'manifest.json'))
    check(sha(encode(manifest))==folder.name,'Revision mismatch')
    files={}
    for key in manifest['files']:
        check(key in PLAYER|SOURCE|{'LICENSE','cover.png'} or ZONE.fullmatch(key),'Unexpected installed path')
        directory((folder/key).parent)
        files[key]=regular(folder/key)
    return validate(manifest,files)


def activate(base,revision,previous):
    check(DIGEST.fullmatch(revision),'Invalid revision')
    manifest=verify_installed(base/revision)
    state={'current':revision,'previous':previous}
    with tempfile.NamedTemporaryFile(dir=base,delete=False) as f:
        f.write(encode(state))
    os.replace(f.name,base/'active.json')
    return dict(state,gameId=manifest['gameId'],folder=str((base/revision).resolve()))


def install(source,store):
    manifest,files=load(source)
    check(manifest['mode']!='recipe','Use package unpack for an editable recipe')
    root=Path(store)
    root.mkdir(parents=True,exist_ok=True)
    base=directory(root)/manifest['gameId']
    base.mkdir(exist_ok=True)
    directory(base)
    revision=sha(encode(manifest))
    target=base/revision
    if not target.exists():
        stage=Path(tempfile.mkdtemp(dir=base))
        try:
            for key,data in {**files,'manifest.json':encode(manifest)}.items():
                (stage/key).parent.mkdir(exist_ok=True)
                (stage/key).write_bytes(data)
            stage.rename(target)
        except Exception:
            shutil.rmtree(stage)
            raise
    pointer=base/'active.json'
    state=json.loads(regular(pointer)) if pointer.exists() else {}
    previous=state.get('current')
    return activate(base,revision,state.get('previous') if previous==revision else previous)


def rollback(store,game_id):
    check(ID.fullmatch(game_id),'Invalid game ID')
    base=directory(directory(Path(store))/game_id)
    state=json.loads(regular(base/'active.json'))
    check(state.get('previous'),'No previous revision')
    return activate(base,state['previous'],state['current'])


def unpack(source,destination):
    manifest,files=load(source)
    check(manifest['mode']!='playable','This package has no editable source')
    dest=Path(destination)
    dest.mkdir()
    for key in SOURCE:
        (dest/key[7:]).write_bytes(files[key])
    return manifest


def migrate(store,destination):
    # Copy only validated package members. Exclude host controls, logs and secrets.
    source=directory(Path(store))
    dest=Path(destination)
    check(not dest.exists() and not dest.is_symlink() and
          not dest.resolve().is_relative_to(source.resolve()), 'Use a fresh destination outside the store')
    check(not (source/'.host.json').exists(),'Stop the source host before migration')
    stage=Path(tempfile.mkdtemp(dir=dest.parent))
    games={}
    try:
        for game in source.iterdir():
            if not ID.fullmatch(game.name) or not game.is_dir():
                continue
            directory(game)
            pointer=json.loads(regular(game/'active.json'))
            latest=pointer['current']
            prior=pointer.get('previous')
            check(DIGEST.fullmatch(latest) and (prior is None or DIGEST.fullmatch(prior)), 'Bad active revision')
            out=stage/game.name
            out.mkdir()
            for folder in game.iterdir():
                if not DIGEST.fullmatch(folder.name):
                    continue
                manifest=verify_installed(folder)
                check(manifest['gameId']==game.name,'Wrong game ID')
                target=out/folder.name
                target.mkdir()
                for name in manifest['files']:
                    (target/name).parent.mkdir(exist_ok=True)
                    (target/name).write_bytes(regular(folder/name))
                (target/'manifest.json').write_bytes(encode(manifest))
                verify_installed(target)
            if prior:
                verify_installed(out/prior)
            activate(out,latest,prior)
            games[game.name]=latest
        check(games,'No installed games')
        stage.rename(dest)
    except Exception:
        shutil.rmtree(stage)
        raise
    return {'games':games,'destination':str(dest.resolve())}


if __name__=='__main__':
    try:
        action,*args=sys.argv[1:]
        functions={'migrate':migrate,'create':create,'install':install,'rollback':rollback,'unpack':unpack,
                   'inspect':lambda path:load(path)[0], 'verify':lambda path:load(path)[0]}
        check(action in functions,'Choose create, inspect, verify, install, rollback or unpack')
        print(json.dumps(functions[action](*args)))
    except Exception as error:
        sys.exit('Package error: '+str(error))

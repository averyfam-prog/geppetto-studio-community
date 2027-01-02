"""Import ordinary Studio player ZIPs into a local library. No project execution, archive paths are never extracted directly."""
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
ZONE = re.compile(r"game/zone-[a-z][a-z0-9-]{0,47}\.js")
SAVE = re.compile(r"saves/[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}\.gppsave")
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


def allowed(key):
    return key in PLAYER or ZONE.fullmatch(key) or SAVE.fullmatch(key)


def validate(manifest, files):
    check(isinstance(manifest.get('gameId'),str),'Set gameId in studio.json and export again')
    check(isinstance(manifest.get('toolkit'),str) and len(manifest['toolkit'])<=80,'Invalid toolkit')
    check(ID.fullmatch(manifest['gameId']) and manifest['gameId'].split('-')[0] not in
          ('con','aux','nul','prn') and not re.fullmatch(r'(com|lpt)\d',manifest['gameId']), 'Invalid game ID')
    check(re.fullmatch(r'\d+\.\d+\.\d+',manifest['gameVersion']), 'Invalid game version')
    check(type(manifest['saveSchemaVersion']) is int and manifest['saveSchemaVersion'] > 0, 'Invalid save version')
    check(isinstance(manifest['title'],str) and 0 < len(manifest['title']) <= 128 and
          isinstance(manifest['controls'],str) and len(manifest['controls']) <= 2048, 'Invalid labels')
    check(DIGEST.fullmatch(manifest['payloadSHA256']), 'Invalid build digest')
    check(PLAYER<=files.keys() and all(map(allowed,files)),'Missing or unexpected player files')
    for key,data in files.items():
        if SAVE.fullmatch(key):
            check(len(data)<=65536,'Save exceeds 64 KiB')
            check(not re.fullmatch(r'saves/(con|aux|nul|prn|com\d|lpt\d)\.gppsave',key,re.I),'Reserved save name')
            saved=json.loads(data.decode('utf8'))
            check(isinstance(saved,dict) and saved.get('format')=='gppsave-1' and
                  saved.get('gameId')==manifest['gameId'] and 'state' in saved and
                  type(saved.get('schema')) is int and saved['schema']==manifest['saveSchemaVersion'],
                  'Save belongs to another game or schema')
    check(payload(files)==manifest['payloadSHA256'],'Player digest mismatch')
    check({k:sha(v) for k,v in files.items()} == manifest['files'], 'File checksum mismatch')
    return manifest


def load(source):
    path=Path(source)
    check(path.suffix.lower()=='.zip','Choose a Studio game ZIP')
    check(path.stat().st_size<=LIMIT,'Archive too large')
    files={}
    with zipfile.ZipFile(path) as archive:
        entries=archive.infolist()
        check(len(entries)<=128 and sum(e.file_size for e in entries)<=LIMIT,'Archive limits exceeded')
        seen=set()
        meta=None
        for entry in entries:
            name=entry.filename
            check(name==entry.orig_filename and name.lower() not in seen,'Duplicate or invalid ZIP path')
            seen.add(name.lower())
            kind=stat.S_IFMT(entry.external_attr>>16)
            if name=='saves/':
                check(entry.file_size==0 and kind in (0,stat.S_IFDIR),'Invalid saves directory')
                continue
            check(kind in (0,stat.S_IFREG) and entry.compress_type in (0,8) and
                  not entry.flag_bits&1,'Unsupported archive member')
            if name=='game-info.json':
                check(entry.file_size<=65536,'Oversize game information')
                meta=json.loads(archive.read(entry).decode('utf8'))
                continue
            # The host keeps player files under game/ for stable URLs. Sample
            # saves are downloads and never become part of the executable game.
            key=name if SAVE.fullmatch(name) else 'game/'+name
            check(allowed(key),'Unexpected ZIP member')
            if SAVE.fullmatch(key):
                check(entry.file_size<=65536,'Save exceeds 64 KiB')
            files[key]=archive.read(entry)
        check(isinstance(meta,dict),'Keep game-info.json at the ZIP root')
    manifest={name:meta.get(name) for name in ('gameId','gameVersion','saveSchemaVersion',
              'title','controls','toolkit','payloadSHA256')}
    manifest['files']={key:sha(data) for key,data in files.items()}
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
        check(allowed(key),'Unexpected installed path')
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
        functions={'migrate':migrate,'install':install,'rollback':rollback,
                   'inspect':lambda path:load(path)[0], 'verify':lambda path:load(path)[0]}
        check(action in functions,'Choose inspect, verify, install, rollback or migrate')
        print(json.dumps(functions[action](*args)))
    except Exception as error:
        sys.exit('Package error: '+str(error))

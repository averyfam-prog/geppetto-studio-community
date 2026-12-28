"""Assemble offline desktop packages. Input is the allowlisted distribute.py ZIP."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import sys
import tarfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from fetch import verify, targets, assets, here

def put(z, path, data, executable=False):
    if path.startswith('/') or '..' in PurePosixPath(path).parts or '\\' in path or path in z.NameToInfo:
        raise ValueError(path)
    info = ZipInfo(path)
    info.create_system = 3
    info.external_attr = (0o100755 if executable else 0o100644) << 16
    z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=4)

def native(z, cache, target):
    windows = target.startswith('win32')
    for kind, (_, digest) in assets(target):
        path = cache / (target+'-'+kind)
        verify(path, digest)
        if kind == 'node':
            if windows:
                with ZipFile(path) as node:
                    prefix = node.namelist()[0].split('/')[0]+'/'
                    put(z,'runtime/node.exe',node.read(prefix+'node.exe'),True)
                    put(z,'runtime/NODE-LICENSE.txt',node.read(prefix+'LICENSE'))
            else:
                with tarfile.open(path) as node:
                    for member in node:
                        name = member.name.partition('/')[2]
                        if name in ('bin/node','LICENSE'):
                            put(z,'runtime/'+('node' if name=='bin/node' else 'NODE-LICENSE.txt'),
                                node.extractfile(member).read(),name=='bin/node')
            continue
        with tarfile.open(path) as tar:
            for member in tar:
                if not member.isfile():
                    continue
                name = member.name
                if kind == 'esbuild':
                    sub = name.removeprefix('package/')
                    put(z,'node_modules/@esbuild/'+target+'/'+sub,tar.extractfile(member).read(),
                        sub in ('bin/esbuild','esbuild.exe'))
                elif (name.startswith('python/') and '/site-packages/' not in name
                      and '/__pycache__/' not in name and not name.startswith(('python/share/','python/include/'))
                      and (not name.startswith('python/bin/') or name=='python/bin/python3.14')):
                    put(z,'runtime/'+name,tar.extractfile(member).read(),bool(member.mode & 0o111))
    notices = here/'notices'
    metadata = json.loads((notices/'python.json').read_text())[target]
    if not metadata['licenses'] or metadata['python'] not in dict(assets(target))['python'][0]:
        raise ValueError('Refresh Python runtime notices')
    for name,digest in metadata['licenses'].items():
        verify(notices/name, digest)
        put(z,'runtime/notices/'+name,(notices/name).read_bytes())
    put(z,'runtime/notices/python.json',json.dumps(metadata,indent=2).encode())
    put(z,'runtime/target.json',json.dumps(dict(target=target,archives=dict(assets(target))),indent=2))
    if windows:
        put(z,'studio.cmd',(here/'studio.cmd').read_text().replace('\n','\r\n').encode())
    else:
        put(z,'studio',(here/'studio').read_text().encode(),True)
    for name in ['runtime/node.exe' if windows else 'runtime/node','runtime/NODE-LICENSE.txt',
                 'runtime/python/'+('python.exe' if windows else 'bin/python3.14'),
                 'node_modules/@esbuild/'+target+('/esbuild.exe' if windows else '/bin/esbuild')]:
        if z.getinfo(name).file_size < 1000:
            raise ValueError(name)

def assemble(folder, requested):
    common = folder/'shared.zip'
    # Prepare common/ using npm ci --ignore-scripts --omit=optional against this release lock.
    modules = folder/'common/node_modules'
    if (folder/'common/package-lock.json').read_bytes() != (here.parent/'package-lock.json').read_bytes():
        raise ValueError('Refresh common dependencies')
    shutil.copyfile(folder/'base.zip',common)
    with ZipFile(common,'a') as z:
        for p in sorted(modules.rglob('*')):
            sub = p.relative_to(modules).as_posix()
            if p.is_file() and not p.is_symlink() and not sub.startswith(('.bin/','.package-lock','@esbuild/')):
                put(z,'node_modules/'+sub,p.read_bytes())
        version = z.read('STUDIO_VERSION').decode().strip()
    def build(target):
        label = target.replace('win32','Windows').replace('darwin','macOS').replace('linux','Linux')
        dest = folder/f'Geppetto-Studio-{version}-{label}.zip'
        shutil.copyfile(common,dest)
        with ZipFile(dest,'a') as z:
            native(z,folder/'cache',target)
        with ZipFile(dest) as z:
            bad=z.testzip()
            if bad: raise ValueError(bad)
        with dest.open('rb') as f:
            print(hashlib.file_digest(f,'sha256').hexdigest(),dest.name,flush=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(build,requested or targets))

if __name__=='__main__':
    assemble(Path(sys.argv[1]),sys.argv[2:])

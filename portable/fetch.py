"""Fetch pinned runtime archives and the native esbuild package for each target."""
import base64
import concurrent.futures
import hashlib
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
targets = json.loads((here / 'runtimes.json').read_text())
packages = json.loads((here.parent / 'package-lock.json').read_text())['packages']

def assets(target):
    package = packages['node_modules/@esbuild/' + target]
    yield from targets[target].items()
    yield 'esbuild', (package['resolved'], base64.b64decode(package['integrity'].split('-')[1]).hex())

def verify(path, digest):
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256' if len(digest) == 64 else 'sha512').hexdigest() != digest:
            raise ValueError(f'Invalid digest for {path}')

def fetch(job):
    path, (url, digest) = job
    if not path.exists():
        tmp = path.with_suffix('.part')
        subprocess.run(['curl', '-fsSL', '--proto', '=https', '--retry', '2', '-o', tmp, url], check=True)
        verify(tmp, digest)
        tmp.rename(path)
    verify(path, digest)
    print(path.name, 'verified', flush=True)

if __name__ == '__main__':
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    model = json.loads((here/'model.json').read_text())
    model_dir = folder/'potion-base-8M'
    model_dir.mkdir(exist_ok=True)
    for name, digest in model['sha256'].items():
        url = model['notice'] if name=='LICENSE' else model['source']+name
        fetch((model_dir/name,(url,digest)))
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, [(folder / (target+'-'+kind), item)
                              for target in sys.argv[2:] or targets for kind,item in assets(target)]))

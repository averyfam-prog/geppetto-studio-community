"""Isolated, time-limited OpenAI-compatible batch transport. No redirects or proxies."""
import http.client
import json
import os
import sys
from urllib.parse import urlsplit


def request(config, texts):
    url = urlsplit(config['url'])
    if (not url.hostname or url.username is not None or url.query or url.fragment
            or not isinstance(config['model'], str) or not config['model'].strip()):
        raise ValueError('Invalid embedding endpoint or model')
    if url.scheme == 'https':
        transport = http.client.HTTPSConnection
    elif url.scheme == 'http' and url.hostname in ('localhost', '127.0.0.1', '::1'):
        transport = http.client.HTTPConnection
    else:
        raise ValueError('Use HTTPS or loopback HTTP')
    headers = {'Content-Type': 'application/json'}
    if key := os.environ.get('ABRAIN_EMBEDDINGS_KEY'):
        headers['Authorization'] = 'Bearer '+key
    conn = transport(url.hostname, url.port, timeout=4)
    output = []
    try:
        for start in range(0, len(texts), 64):
            batch = texts[start:start+64]
            body = json.dumps({'model': config['model'], 'input': batch})
            conn.request('POST', url.path or '/', body, headers)
            response = conn.getresponse()
            if response.status != 200:
                raise ValueError('Request rejected')
            data = response.read(16_777_217)
            if len(data)>16_777_216:
                raise ValueError('Excessive response')
            rows = sorted(json.loads(data)['data'],key=lambda row: row['index'])
            if [row['index'] for row in rows] != list(range(len(batch))):
                raise ValueError('Incomplete batch')
            for row in rows:
                vector = row['embedding']
                if not isinstance(vector,list) or not 1<=len(vector)<=8192:
                    raise ValueError('Invalid embedding')
                output.append(vector)
    finally:
        conn.close()
    return output


if __name__ == '__main__':
    config, texts = json.load(sys.stdin)
    json.dump(request(config, texts), sys.stdout, allow_nan=False)

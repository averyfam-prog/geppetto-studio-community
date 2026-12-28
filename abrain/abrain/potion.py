"""Dependency-free inference for the pinned English Potion Base 8M static table."""
import hashlib
import json
from pathlib import Path
import struct
import unicodedata

WEIGHTS = 'f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2'
TOKENIZER = 'e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50'


def _checked(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError('model integrity check failed')
    return data


class Potion:
    """English WordPiece with mean pooling. HybridSnapshot normalizes for cosine."""
    def __init__(self, folder):
        folder = Path(folder)
        data = _checked(folder/'model.safetensors', WEIGHTS)
        self.table = memoryview(data)[8+int.from_bytes(data[:8],'little'):]
        self.vocab = json.loads(_checked(folder/'tokenizer.json', TOKENIZER))['model']['vocab']
        self.row = struct.Struct('<256f')

    def _pieces(self, word):
        ids = []
        start = 0
        while start < len(word):
            for end in range(len(word),start,-1):
                token = ('##' if start else '') + word[start:end]
                if token in self.vocab:
                    ids.append(self.vocab[token])
                    start = end
                    break
            else:
                return []
        return ids

    def _ids(self,text):
        word = ''
        for char in unicodedata.normalize('NFD',text.lower())+' ':
            if unicodedata.category(char)=='Mn':
                continue
            if char.isalnum():
                word += char
                continue
            if word and len(word)<=100:
                yield from self._pieces(word)
            word = ''
            if char in self.vocab:
                yield self.vocab[char]

    def __call__(self,texts):
        rows = {}
        output = []
        for text in texts:
            tokens = []
            for i in self._ids(text):
                if i not in rows:
                    rows[i] = self.row.unpack_from(self.table,i*self.row.size)
                tokens.append(rows[i])
            # Empty or unsupported text has no semantic direction.
            if not tokens:
                raise ValueError('no tokens')
            output.append([sum(column)/len(tokens) for column in zip(*tokens)])
        return output

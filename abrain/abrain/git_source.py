"""Trusted host adapter for approved Markdown at a pinned local commit."""
import os
from pathlib import Path
import re
import subprocess
import unicodedata

from .core import Record, Snapshot, SnapshotError, _valid_revision

MAX_BYTES = 16 * 1024 * 1024


class GitSourceError(SnapshotError):
    """A complete authorized snapshot could not be loaded."""


_DEVICE = re.compile(r'con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³]')
_FORBIDDEN = re.compile(r'[\x00-\x1f\ud800-\udfff<>:"\\|?*]')


def _manifest(entries) -> tuple[tuple[str, str], ...]:
    if not isinstance(entries, (list, tuple)) or not entries:
        raise GitSourceError('expected a nonempty manifest')
    result = {}
    prefixes = {}
    for pair in entries:
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            raise GitSourceError('invalid manifest entry')
        key, path = pair
        if (type(key) is not str or not key.strip() or key in result
                or re.search(r'[\x00\ud800-\udfff]', key)):
            raise GitSourceError('invalid or duplicate manifest ID')
        if (type(path) is not str or not path.lower().endswith('.md')
                or _FORBIDDEN.search(path)):
            raise GitSourceError('invalid manifest path')
        # Track spelling and file/directory role at every depth, not just leaves.
        parts = path.split('/')
        prefix = ''
        for i, part in enumerate(parts):
            # Order combining marks before casefold turns U+0345 into a base letter.
            decomposed = unicodedata.normalize('NFD', part)
            folded = unicodedata.normalize('NFD', decomposed.casefold())
            if (not part or part.endswith((' ', '.')) or folded == '.git'
                    or _DEVICE.fullmatch(folded.partition('.')[0].rstrip(' '))):
                raise GitSourceError('nonportable manifest path')
            prefix += '/' + folded
            leaf = i == len(parts) - 1
            if prefix in prefixes and (leaf or prefixes[prefix] != (part, False)):
                raise GitSourceError('manifest path collision')
            prefixes[prefix] = part, leaf
        result[key] = path
    return tuple(result.items())


def _git(root: Path, *args: str) -> bytes:
    # Never inherit a different repository, pathspec policy or configuration.
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith('GIT_')}
    env.update(GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull,
               GIT_ALLOW_PROTOCOL='', GIT_TERMINAL_PROMPT='0')
    command = ['git', '--no-replace-objects', '--no-lazy-fetch', '--no-optional-locks',
               '--literal-pathspecs', '--git-dir=.git', *args]
    try:
        return subprocess.run(command, cwd=root, env=env, check=True,
                              stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.DEVNULL, timeout=15).stdout
    except (OSError, subprocess.SubprocessError) as exc:
        raise GitSourceError('local Git read failed') from exc


def _record(root: Path, commit: str, key: str, path: str, remaining: int) -> tuple[Record, int]:
    row = _git(root, 'ls-tree', '-lz', '--full-tree', commit, '--', path)
    header, _, name = row.partition(b'\t')
    if name != path.encode() + b'\0':
        raise GitSourceError('expected one exact approved path')
    fields = header.split()
    if (len(fields) != 4 or fields[0] not in (b'100644', b'100755')
            or fields[1] != b'blob' or not fields[3].isdigit()):
        raise GitSourceError('not a regular file')
    size = int(fields[3])
    if size > remaining:
        raise GitSourceError('snapshot exceeds source byte budget')
    data = _git(root, 'cat-file', 'blob', fields[2].decode('ascii'))
    if len(data) != size:
        raise GitSourceError('incomplete blob read')
    try:
        text = data.decode('utf-8')
    except UnicodeDecodeError:
        raise GitSourceError('expected UTF-8 Markdown') from None
    if not text.strip() or '\0' in text:
        raise GitSourceError('empty or binary Markdown')
    return Record(key, path, text), size


def _read_records(root: Path, commit: str,
                  entries: tuple[tuple[str, str], ...]) -> tuple[Record, ...]:
    """Read every approved regular-file blob at one full commit, in order."""
    algorithm = _git(root, 'rev-parse', '--show-object-format').strip()
    expected_length = {b'sha1': 40, b'sha256': 64}.get(algorithm)
    if len(commit) != expected_length:
        raise GitSourceError('pin is not a full commit in this repository')
    # Git itself just answered, so a rejected object means the pin is not
    # a commit here: a missing pin, never a generic engine failure. A
    # timeout or OS error means Git never answered, so the failure must
    # stay visible as an engine failure (principle 5: a failed lookup is
    # not missing evidence).
    try:
        object_type = _git(root, 'cat-file', '-t', commit)
    except GitSourceError as exc:
        if not isinstance(exc.__cause__, subprocess.CalledProcessError):
            raise
        object_type = None
    if object_type != b'commit\n':
        raise GitSourceError('pin is not a full commit in this repository')
    remaining = MAX_BYTES
    records = []
    for key, path in entries:
        record, size = _record(root, commit, key, path, remaining)
        records.append(record)
        remaining -= size
    return tuple(records)


def load_snapshot(repository: str | Path, collection: str, commit: str,
                  entries: list[tuple[str, str]] | tuple[tuple[str, str], ...]) -> Snapshot:
    """Load a trusted host's list of (stable ID, relative Markdown path) pairs."""
    entries = _manifest(entries)
    root = Path(repository)
    if type(commit) is not str or not _valid_revision(commit):
        raise GitSourceError('expected a full lowercase commit ID')
    return Snapshot(collection, commit, _read_records(root, commit, entries))

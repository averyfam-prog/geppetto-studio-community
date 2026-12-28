"""Persistent, validated generations for trusted hosts (stage 02b).

A trusted host refreshes an immutable generation of approved records into
a private cache directory outside the source repository, then reopens it
in later processes without source access. Every store call takes a fresh
:class:`Authority` from the host: the cache never grants or infers
permission, and a generation is served only when the presented authority
matches its binding exactly (collection, repository, commit, manifest and
policy identity). Derived SQLite/FTS state is rebuilt in memory on every
open; nothing is pickled and no stored file is ever executed.

Trust model: SHA-256 digests detect corruption and accidental tampering,
but they are not cryptographic authentication of untrusted storage; the
store enforces 0700 on its cache directories, and the host must keep them
private. Superseded generations remain on disk until the host prunes them
and can never be served to a different authority. The source repository
stays authoritative and untouched: every generation is rebuildable from it.
"""
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import time
from dataclasses import dataclass

from .core import (DEFAULT_SEARCH_LIMIT, EXCERPT_CHARS, Record, Snapshot,
                   SnapshotError, _valid_revision)
from .git_source import GitSourceError, _manifest, _read_records

FORMAT = 1


class GenerationError(SnapshotError):
    """A persistent generation could not be published, found or verified."""


class AuthorityError(GenerationError, ValueError):
    """The presented authority is malformed, blank or an empty grant."""


class NoGenerationError(GenerationError):
    """No published generation matches the presented authority."""


class CorruptGenerationError(GenerationError):
    """A matching generation exists but failed verification."""


@dataclass(frozen=True)
class Authority:
    """One trusted host's current read grant.

    ``collection`` names the scope, ``repository`` the registered source
    checkout, ``commit`` the full pinned commit ID, ``manifest`` the
    approved ``(stable ID, relative Markdown path)`` pairs and ``policy``
    the host's policy-configuration identity. The host supplies a fresh
    authority on every call; stored state never extends it.
    """

    collection: str
    repository: str | Path
    commit: str
    manifest: tuple
    policy: str


@dataclass(frozen=True)
class GenerationInfo:
    """Public metadata for one published generation."""

    generation_id: str
    collection: str
    revision: str
    record_count: int
    published_at: float


class Generation:
    """An opened generation: cached metadata plus a freshly built Snapshot.

    Delegates ``status``, ``read``, ``citation``, ``search`` and
    ``context`` to the in-memory snapshot. Close with :meth:`close` or a
    ``with`` block; later use fails closed like any snapshot.
    """

    def __init__(self, info: GenerationInfo, snapshot: Snapshot):
        self._info = info
        self._snapshot = snapshot

    @property
    def info(self) -> GenerationInfo:
        return self._info

    @property
    def snapshot(self) -> Snapshot:
        return self._snapshot

    def status(self):
        return self._snapshot.status()

    def read(self, record_id: str) -> Record:
        return self._snapshot.read(record_id)

    def citation(self, record_id: str):
        return self._snapshot.citation(record_id)

    def search(self, query: str, limit: int = DEFAULT_SEARCH_LIMIT, *,
               excerpt_chars: int = EXCERPT_CHARS, budget=None):
        return self._snapshot.search(query, limit, excerpt_chars=excerpt_chars, budget=budget)

    def context(self, **kwargs):
        return self._snapshot.context(**kwargs)

    def close(self) -> None:
        self._snapshot.close()

    def __enter__(self) -> "Generation":
        return self

    def __exit__(self, *exc_info) -> None:
        self.close()


def _canonical(authority: Authority) -> dict:
    """Validate one presented authority and normalize it to a binding dict.

    Called at every store boundary: the same checks run on refresh and on
    every open, so a stale or altered grant can never ride on cached state.
    """
    if not isinstance(authority, Authority):
        raise AuthorityError(f"expected an Authority, got {type(authority)!r}")
    collection = authority.collection
    if not isinstance(collection, str) or not collection.strip():
        raise AuthorityError("collection must be a non-blank string")
    policy = authority.policy
    if not isinstance(policy, str) or not policy.strip():
        raise AuthorityError("policy must be a non-blank string")
    commit = authority.commit
    if (type(commit) is not str or not _valid_revision(commit)
            or len(commit) not in (40, 64)):
        raise AuthorityError("expected a full lowercase commit ID")
    repository = authority.repository
    if isinstance(repository, Path):
        repository = str(repository)
    if not isinstance(repository, str) or not repository.strip():
        raise AuthorityError("repository must be a non-blank path")
    try:
        entries = _manifest(authority.manifest)
    except GitSourceError as exc:
        raise AuthorityError(str(exc)) from exc
    return {
        "format": FORMAT,
        "collection": collection,
        "repository": os.path.realpath(repository),
        "commit": commit,
        "policy": policy,
        "manifest": [list(pair) for pair in sorted(entries)],
    }


def _digest(payload: dict) -> str:
    text = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _generation_id(canonical: dict) -> str:
    return _digest(canonical)


def _checksum(binding: dict) -> str:
    return _digest({k: v for k, v in binding.items() if k != "checksum"})


def _write_synced(path: Path, data: bytes) -> None:
    """Flush on the writable handle; Windows cannot sync a read-only file."""
    with path.open('xb') as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())


def _sync_directory(path: Path) -> None:
    """Directory durability is best effort, separate from required file syncs."""
    if os.name == 'nt':
        return  # The Windows CRT does not support directory descriptors.
    try:
        descriptor = os.open(path, os.O_RDONLY)
    except OSError:
        return
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def _write_generation(directory: Path, binding: dict, records,
                      record_entries) -> None:
    """Write one complete generation payload into ``directory``.

    Module-level so tests can inject a crash at the real write boundary.
    """
    record_dir = directory / "records"
    record_dir.mkdir(parents=True)
    for record, entry in zip(records, record_entries, strict=True):
        _write_synced(directory / entry["file"], record.text.encode("utf-8"))
    _sync_directory(record_dir)
    # Binary I/O everywhere: text mode would translate CRLF and break
    # byte-exact digests of the original source.
    _write_synced(directory / "binding.json",
                  json.dumps(binding, sort_keys=True, indent=1).encode("utf-8"))
    _sync_directory(directory)


class GenerationStore:
    """Publishes and reopens immutable generations in a private cache.

    The cache lives entirely under ``cache_dir`` and holds data-only
    generation directories; no SQLite file is persisted and no stored
    content is executed. The store enforces 0700 on the cache root and
    generations directory at construction; generation subdirectories are
    protected by those ancestors. The store never reads the source outside
    :meth:`refresh`.
    """

    def __init__(self, cache_dir: str | Path):
        root = Path(cache_dir)
        root.mkdir(parents=True, mode=0o700, exist_ok=True)
        os.chmod(root, 0o700)
        self._generations = root / "generations"
        self._generations.mkdir(mode=0o700, exist_ok=True)
        os.chmod(self._generations, 0o700)

    def refresh(self, authority: Authority) -> GenerationInfo:
        """Publish one generation for this exact authority.

        A valid published generation is immutable and reused without
        touching the source; a corrupt one is replaced by a fresh verified
        build. A failed build never publishes and never claims freshness.
        """
        canonical = _canonical(authority)
        generation_id = _generation_id(canonical)
        directory = self._generations / generation_id
        if directory.is_dir():
            try:
                binding = self._read_binding(directory)
                verified = self._verify(directory, canonical, binding)
            except CorruptGenerationError:
                # A corrupt publication is never served; replace it below.
                shutil.rmtree(directory)
            else:
                return GenerationInfo(generation_id, binding["collection"],
                                      binding["commit"], len(verified),
                                      binding["published_at"])
        entries = tuple((pair[0], pair[1]) for pair in canonical["manifest"])
        records = _read_records(Path(canonical["repository"]),
                                canonical["commit"], entries)
        record_entries = []
        for index, record in enumerate(records):
            record_entries.append({
                "id": record.id,
                "path": record.source,
                "digest": hashlib.sha256(
                    record.text.encode("utf-8")).hexdigest(),
                "file": f"records/{index:04d}",
            })
        binding = dict(canonical)
        binding["records"] = record_entries
        binding["published_at"] = time.time()
        binding["checksum"] = _checksum(binding)
        # Build completely off to the side, then publish with one atomic
        # rename: readers never observe a partial generation, and a crash
        # leaves only inert leftovers that no authority can select.
        staged = self._generations / (
            f"{generation_id}.build-{os.getpid()}-{secrets.token_hex(4)}")
        try:
            _write_generation(staged, binding, records, record_entries)

            try:
                os.rename(staged, directory)
            except OSError:
                # A concurrent publisher may have won the race; accept a
                # valid existing generation or replace a corrupt one.
                if not directory.is_dir():
                    raise
                try:
                    existing = self._read_binding(directory)
                    self._verify(directory, canonical, existing)
                except CorruptGenerationError:
                    shutil.rmtree(directory)
                    os.rename(staged, directory)
                else:
                    # The concurrent publisher's generation is valid and
                    # identical by content address; discard our staged copy.
                    shutil.rmtree(staged, ignore_errors=True)
            _sync_directory(self._generations)
        except BaseException:
            shutil.rmtree(staged, ignore_errors=True)
            raise
        return GenerationInfo(generation_id, canonical["collection"],
                              canonical["commit"], len(records),
                              binding["published_at"])

    @staticmethod
    def _read_binding(directory: Path) -> dict:
        """Load one generation binding; any read failure is corruption."""
        try:
            binding = json.loads(
                (directory / "binding.json").read_bytes().decode("utf-8"))
            if not isinstance(binding, dict):
                raise ValueError("binding must be a JSON object")
        except (OSError, UnicodeError, ValueError) as exc:
            raise CorruptGenerationError(
                "generation binding is unreadable or malformed") from exc
        return binding

    @staticmethod
    def _verify(directory: Path, canonical: dict, binding: dict) -> list:
        """Verify a binding against the authority and its record bytes.

        Returns the verified records in manifest order. Any defect raises
        :class:`CorruptGenerationError`; a generation is never partially
        served. Digests detect corruption and tampering, not an attacker
        with write access to the cache (see the module trust model).
        """
        try:
            if binding.get("checksum") != _checksum(binding):
                raise CorruptGenerationError("generation checksum mismatch")
            for field, value in canonical.items():
                if binding.get(field) != value:
                    raise CorruptGenerationError(
                        f"generation binding does not match the authority: {field}")
            entries = binding["records"]
            if (not isinstance(entries, list)
                    or len(entries) != len(canonical["manifest"])):
                raise CorruptGenerationError("generation record list is inconsistent")
            if [[entry["id"], entry["path"]] for entry in entries] \
                    != canonical["manifest"]:
                raise CorruptGenerationError(
                    "generation records do not match the manifest")
            root = directory.resolve()
            records = []
            for entry in entries:
                name = entry["file"]
                if (not isinstance(name, str) or not name
                        or Path(name).is_absolute() or ".." in Path(name).parts):
                    raise CorruptGenerationError("record file escapes the generation")
                path = (directory / name).resolve()
                if not path.is_relative_to(root):
                    raise CorruptGenerationError("record file escapes the generation")
                data = path.read_bytes()
                if hashlib.sha256(data).hexdigest() != entry["digest"]:
                    raise CorruptGenerationError("record digest mismatch")
                try:
                    text = data.decode("utf-8")
                except UnicodeDecodeError:
                    raise CorruptGenerationError("record is not valid UTF-8") from None
                records.append(Record(entry["id"], entry["path"], text))
            return records
        except (OSError, KeyError, TypeError, UnicodeError, ValueError) as exc:
            raise CorruptGenerationError(
                "generation files are unreadable or malformed") from exc

    def status(self, authority: Authority):
        """Report the generation matching this exact authority, if any.

        Returns ``None`` when nothing valid is published for it — a stale
        or changed grant never reports current — and raises
        :class:`CorruptGenerationError` when a matching generation exists
        but fails verification, so the host can tell repair from rebuild.
        """
        canonical = _canonical(authority)
        generation_id = _generation_id(canonical)
        directory = self._generations / generation_id
        if not directory.is_dir():
            return None
        binding = self._read_binding(directory)
        records = self._verify(directory, canonical, binding)
        return GenerationInfo(generation_id, binding["collection"],
                              binding["commit"], len(records),
                              binding["published_at"])

    def open(self, authority: Authority) -> Generation:
        """Reopen the cached generation matching this exact authority."""
        canonical = _canonical(authority)
        generation_id = _generation_id(canonical)
        directory = self._generations / generation_id
        if not directory.is_dir():
            # Fail closed: cache state never grants access, and a missing
            # match is a rebuild request, never a silent fallback.
            raise NoGenerationError(
                "no published generation matches the current authority; "
                "rebuild required")
        binding = self._read_binding(directory)
        records = self._verify(directory, canonical, binding)
        info = GenerationInfo(generation_id, binding["collection"],
                              binding["commit"], len(records),
                              binding["published_at"])
        return Generation(info, Snapshot(binding["collection"],
                                         binding["commit"], records))
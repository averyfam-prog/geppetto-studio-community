"""abrain core: in-memory, read-only snapshot reader (stage 01).

A trusted host hands one approved collection (``Record`` objects plus a
collection name and revision) to :class:`Snapshot`. Workers may inspect
metadata (:meth:`Snapshot.status`), fetch exact records
(:meth:`Snapshot.read`), run bounded literal keyword search
(:meth:`Snapshot.search`) and build a context packet
(:meth:`Snapshot.context`). A snapshot is pure memory: it never opens
paths or touches the filesystem or network.

Limits: queries are tokenized on non-word characters (at most
``MAX_QUERY_TOKENS`` tokens), each token quoted as an FTS5 string
literal; ``limit`` must be an int in ``1..MAX_SEARCH_LIMIT``; contexts
accept at most ``MAX_REQUIRED_IDS`` required IDs; excerpts default
to ``EXCERPT_CHARS`` characters and may be sized by the host. All values reach SQL as bound
parameters; nothing is interpolated.
"""

from collections.abc import Callable
import hashlib
import json
import re
import secrets
import sqlite3
from dataclasses import asdict, dataclass

DEFAULT_SEARCH_LIMIT = 5
MAX_SEARCH_LIMIT = 50
MAX_QUERY_TOKENS = 8
MAX_REQUIRED_IDS = 50
EXCERPT_CHARS = 240

Revision = int | str


def _valid_revision(value: object) -> bool:
    if type(value) is int:
        return value >= 1
    return (type(value) is str and len(value) in (40, 64)
            and re.fullmatch(r"[0-9a-f]+", value) is not None)


_WORD_RE = re.compile(r"\w+", re.UNICODE)
_SCHEMA = (
    "CREATE TABLE records(rowid INTEGER PRIMARY KEY,"
    " id TEXT NOT NULL UNIQUE, source TEXT NOT NULL,"
    " digest TEXT NOT NULL, text TEXT NOT NULL);"
    "CREATE VIRTUAL TABLE fts USING fts5(text, content='records',"
    " content_rowid='rowid', tokenize='unicode61');")


class SnapshotError(Exception):
    """Base class for all abrain failures."""

class InvalidQueryError(SnapshotError, ValueError):
    """A query, limit, record ID, revision or required-IDs argument is
    malformed or of the wrong type."""

class InvalidRecordError(SnapshotError, ValueError):
    """A record or constructor argument failed validation."""

class DuplicateRecordError(InvalidRecordError):
    """Two records in one snapshot share the same ID."""

class SnapshotClosedError(SnapshotError):
    """The snapshot was used after :meth:`Snapshot.close`."""

class MissingRecordError(SnapshotError):
    """An exact-read or required ID is absent from the snapshot."""

class WrongRevisionError(SnapshotError):
    """The caller's expected revision does not match the snapshot's."""


@dataclass(frozen=True)
class Record:
    """One approved document: stable ``id``, logical ``source``, ``text``."""
    id: str
    source: str
    text: str


@dataclass(frozen=True)
class Citation:
    """Stable citation: record identity plus SHA-256 of its UTF-8 text."""
    record_id: str
    source: str
    collection: str
    revision: Revision
    digest: str


@dataclass(frozen=True)
class SearchHit:
    """One search result: stable citation plus a bounded excerpt.

    Hits never carry the full record body; callers that need it must
    fetch it explicitly with :meth:`Snapshot.read`.
    """
    citation: Citation
    excerpt: str

    @property
    def excerpt_omitted(self) -> bool:
        """A cited match whose text could not fit the excerpt budget."""
        return self.excerpt == ''


@dataclass(frozen=True)
class Status:
    """Snapshot metadata: collection, revision and record count."""
    collection: str
    revision: Revision
    record_count: int


@dataclass(frozen=True)
class CitedRecord:
    """A required record paired with its stable citation."""
    record: Record
    citation: Citation


@dataclass(frozen=True)
class ContextPacket:
    """Immutable context: mandatory records plus optional search hits."""
    collection: str
    revision: Revision
    required: tuple[CitedRecord, ...]
    optional: tuple[SearchHit, ...]


@dataclass(frozen=True)
class ContextBudget:
    """Trusted application settings for optional evidence, not permissions."""
    optional_bytes: int | None = None
    excerpt_chars: int = EXCERPT_CHARS
    max_hits: int = DEFAULT_SEARCH_LIMIT
    excerpt_tokens: int | None = None
    optional_tokens: int | None = None
    count_tokens: Callable[[str], int] | None = None

    def __post_init__(self):
        if type(self.max_hits) is not int or not 1 <= self.max_hits <= MAX_SEARCH_LIMIT:
            raise InvalidQueryError(f"max_hits must be an int in 1..{MAX_SEARCH_LIMIT}")
        if type(self.excerpt_chars) is not int or self.excerpt_chars < 1:
            raise InvalidQueryError("excerpt_chars must be a positive integer")
        if self.optional_bytes is not None and (
                type(self.optional_bytes) is not int or self.optional_bytes < 0):
            raise InvalidQueryError("optional_bytes must be a nonnegative integer")
        if self.count_tokens is not None and not callable(self.count_tokens):
            raise InvalidQueryError("count_tokens must be callable")
        for cap in (self.excerpt_tokens, self.optional_tokens):
            if cap is not None and (type(cap) is not int or cap < 0 or self.count_tokens is None):
                raise InvalidQueryError("token limits need nonnegative integers and a counter")

    def _count(self, payload: str) -> int:
        if self.count_tokens is None:
            raise InvalidQueryError("no token counter")
        try:
            count = self.count_tokens(payload)
        except Exception as exc:
            raise SnapshotError("token measurement failed") from exc
        if type(count) is not int or count < 0:
            raise SnapshotError("invalid token measurement")
        return count


@dataclass(frozen=True)
class ContextUsage:
    required_bytes: int
    optional_bytes: int
    omitted: int
    optional_tokens: int | None


@dataclass(frozen=True)
class BudgetedPacket(ContextPacket):
    usage: ContextUsage


def _measure(items, budget):
    if budget.count_tokens is None:
        return _array_size(items), None
    if not items:
        return 0, 0
    wire = json.dumps([asdict(x) for x in items], ensure_ascii=False, separators=(',', ':'))
    tokens = budget._count(wire)
    return len(wire.encode('utf-8')), tokens


def _array_size(items):
    # Compact UTF-8 JSON including citations, brackets and separators. Empty
    # sections cost zero; the host owns the surrounding envelope.
    if not items:
        return 0
    return 1 + sum(1 + len(json.dumps(asdict(item), ensure_ascii=False,
                                      separators=(',', ':')).encode('utf-8'))
                   for item in items)


_BREAK = re.compile(r'(?m)^[ \t]{0,3}#{1,6}[ \t]+|^[ \t]*\r?\n')


def _passage(text, start, end, width):
    """Keep an exact slice; prefer nearby ATX headings and blank lines."""
    if not end:
        return text[:width]
    if len(text) <= width:
        return text
    left = max(0, min(len(text) - width, start - max(0, width - (end - start)) // 2))
    right = left + width
    for mark in _BREAK.finditer(text, left, right):
        if mark.end() <= start:
            left = mark.end() if mark.group().endswith('\n') else mark.start()
        elif mark.start() >= end:
            right = mark.start()
            break
    return text[left:right]


class Snapshot:
    """Read-only view over one immutable, in-memory collection snapshot.

    Build with a collection name, its revision and an iterable of
    :class:`Record` objects; records are copied into a private in-memory
    SQLite database with an FTS5 index, so later mutation of caller data
    cannot change the snapshot. Close with :meth:`close` or a ``with``
    block; later use then fails closed.
    """

    def __init__(self, collection: str, revision: Revision, records):
        if not isinstance(collection, str) or not collection.strip():
            raise InvalidRecordError("collection must be a non-blank string")
        if not _valid_revision(revision):
            raise InvalidRecordError("expected a positive integer or full lowercase object ID")
        self._collection, self._revision = collection, revision
        self._closed = False
        self._db = sqlite3.connect(":memory:")
        try:
            self._db.execute("PRAGMA temp_store=MEMORY")
            # SQLITE_TEMP_STORE=0 forces files even if the pragma reads back 2.
            options = {opt for (opt,) in self._db.execute("PRAGMA compile_options")}
            temp_store = self._db.execute("PRAGMA temp_store").fetchone()
            if temp_store != (2,) or options.isdisjoint(
                    {"TEMP_STORE=1", "TEMP_STORE=2", "TEMP_STORE=3"}):
                raise SnapshotError("SQLite cannot guarantee in-memory temp storage")
            self._db.executescript(_SCHEMA)
            seen = set()
            for record in records:
                self._validate(record)
                if record.id in seen:
                    raise DuplicateRecordError(
                        f"duplicate record id {record.id!r}")
                seen.add(record.id)
                self._insert(record)
        except BaseException:
            self._db.close()
            raise

    @staticmethod
    def _validate(record) -> None:
        if not isinstance(record, Record):
            raise InvalidRecordError(
                f"expected a Record, got {type(record)!r}")
        for field in ("id", "source", "text"):
            value = getattr(record, field)
            if not isinstance(value, str) or not value.strip():
                raise InvalidRecordError(
                    f"Record.{field} must be a non-blank string")
        # FTS5 highlight can truncate at a NUL and shift passage offsets.
        # Reject binary text like the Git reader; never rewrite cited bytes.
        if '\x00' in record.text:
            raise InvalidRecordError('Record.text must not contain NUL')

    def _insert(self, record: Record) -> None:
        digest = hashlib.sha256(record.text.encode("utf-8")).hexdigest()
        cur = self._db.execute(
            "INSERT INTO records(id, source, digest, text)"
            " VALUES (?, ?, ?, ?)",
            (record.id, record.source, digest, record.text))
        self._db.execute(
            "INSERT INTO fts(rowid, text) VALUES (?, ?)",
            (cur.lastrowid, record.text))

    def close(self) -> None:
        """Release the database. Idempotent; later use fails closed."""
        if not self._closed:
            self._closed = True
            self._db.close()

    def __enter__(self) -> "Snapshot":
        return self

    def __exit__(self, *exc_info) -> None:
        self.close()

    def _check_open(self) -> None:
        if self._closed:
            raise SnapshotClosedError("snapshot is closed")

    def _row(self, record_id):
        """Return ``(Record, digest)`` for a string ID, ``None`` on miss.

        Non-string IDs are rejected outright: they must never be coerced
        (e.g. by SQLite affinity) onto text IDs.
        """
        self._check_open()
        if not isinstance(record_id, str):
            raise InvalidQueryError(
                f"record id must be a string, got {type(record_id)!r}")
        row = self._db.execute(
            "SELECT id, source, digest, text FROM records WHERE id = ?",
            (record_id,)).fetchone()
        return None if row is None else (Record(row[0], row[1], row[3]),
                                         row[2])

    def _citation(self, record: Record, digest: str) -> Citation:
        return Citation(record.id, record.source, self._collection,
                        self._revision, digest)

    def _hit(self, record: Record, digest: str, expression: str,
             width: int, budget: ContextBudget | None) -> SearchHit:
        text = record.text
        excerpt = text[:width]
        start = end = 0
        token_cap = budget.excerpt_tokens if budget else None
        if expression and (len(text) > width or token_cap is not None):
            # Locate a real FTS span with SQLite's own tokenizer, including
            # accent folding. Never emit markup or normalize the source slice.
            marker = '\x01\x02'
            while marker in text:
                marker = '\x01' + secrets.token_hex(8) + '\x02'
            row = self._db.execute(
                "SELECT highlight(fts,0,?,?) FROM fts WHERE fts MATCH ?"
                " AND rowid=(SELECT rowid FROM records WHERE id=?)",
                (marker, marker, expression, record.id)).fetchone()
            if row:  # An ID-only match need not occur in the body.
                before, match, _ = row[0].split(marker, 2)
                start, end = len(before), len(before) + len(match)
                excerpt = _passage(text, start, end, width)
        if token_cap is not None and budget is not None and budget.count_tokens is not None:
            # Keep the matched span while narrowing the surrounding window.
            # The counter need not be monotonic. Recheck every proposed slice.
            minimum = max(1, end - start)
            while budget._count(excerpt) > token_cap:
                if len(excerpt) <= minimum:
                    excerpt = ''  # omit rather than return a broken match
                    break
                width = max(minimum, len(excerpt) // 2)
                excerpt = _passage(text, start, end, width)
        return SearchHit(self._citation(record, digest), excerpt)

    def status(self) -> Status:
        """Return snapshot metadata."""
        self._check_open()
        (count,) = self._db.execute(
            "SELECT COUNT(*) FROM records").fetchone()
        return Status(self._collection, self._revision, count)

    def read(self, record_id: str) -> Record:
        """Return the exact record; a miss raises :class:`MissingRecordError`."""
        row = self._row(record_id)
        if row is None:
            raise MissingRecordError(f"no record with id {record_id!r}")
        return row[0]

    def citation(self, record_id: str) -> Citation:
        """Return the stable citation for ``record_id``."""
        row = self._row(record_id)
        if row is None:
            raise MissingRecordError(f"no record with id {record_id!r}")
        return self._citation(*row)

    def search(self, query: str, limit: int = DEFAULT_SEARCH_LIMIT, *,
               excerpt_chars: int = EXCERPT_CHARS, budget: ContextBudget | None = None):
        """Bounded literal keyword search; at most ``limit`` hits.

        The query is split on non-word characters; each token becomes a
        quoted FTS5 string literal (punctuation and FTS operators are
        data, never syntax), joined with OR, ranked by bm25 with record
        ID as deterministic tie-breaker. An exact ID match ranks first
        and is resolved before tokenization, so even punctuation-only
        IDs resolve; the keyword pass queries the full ``limit`` and
        deduplicates against the exact hit, so a duplicate top FTS row
        can never underfill the result.
        """
        self._check_open()
        if isinstance(limit, bool) or not isinstance(limit, int) \
                or not 1 <= limit <= MAX_SEARCH_LIMIT:
            raise InvalidQueryError(
                f"limit must be an int in 1..{MAX_SEARCH_LIMIT}")
        if type(excerpt_chars) is not int or excerpt_chars < 1:
            raise InvalidQueryError("excerpt_chars must be a positive integer")
        if budget is not None:
            if not isinstance(budget, ContextBudget):
                raise InvalidQueryError("expected a ContextBudget")
            limit = min(limit, budget.max_hits)
            excerpt_chars = budget.excerpt_chars
        # Keep citation-only hits distinct from a genuinely empty result.
        return self._search(query, limit, exclude=set(), width=excerpt_chars, budget=budget)

    def _search(self, query: str, limit: int, exclude: set[str],
                width: int, budget: ContextBudget | None = None) -> list[SearchHit]:
        """Keep mandatory IDs out of the optional result budget."""
        if not isinstance(query, str):
            raise InvalidQueryError("query must be a string")
        exact = self._row(query)
        tokens = _WORD_RE.findall(query)[:MAX_QUERY_TOKENS]
        if not tokens and exact is None:
            raise InvalidQueryError("query has no searchable tokens")
        hits = []
        expression = " OR ".join(f'"{t}"' for t in tokens)
        try:
            if exact is not None and exact[0].id not in exclude:
                hits.append(self._hit(*exact, expression, width, budget))
            if tokens and len(hits) < limit:
                rows = self._db.execute(
                    "SELECT r.id, r.source, r.digest, r.text FROM fts"
                    " JOIN records r ON r.rowid = fts.rowid"
                    " WHERE fts MATCH ? ORDER BY bm25(fts), r.id LIMIT ?",
                    (expression, limit + len(exclude)))
                seen = exclude | {hit.citation.record_id for hit in hits}
                for row in rows:
                    if row[0] not in seen:
                        hits.append(self._hit(Record(row[0], row[1], row[3]),
                                              row[2], expression, width, budget))
                        if len(hits) == limit:
                            break
        except sqlite3.Error as exc:
            raise SnapshotError("search engine failure") from exc
        return hits

    def context(self, *, expected_revision: Revision, required_ids,
                query: str = "", budget: ContextBudget | None = None,
                supplied: tuple[CitedRecord, ...] | list[CitedRecord] = ()
                ) -> ContextPacket:
        """Build an immutable context packet, failing closed.

        ``expected_revision`` must be a positive integer or full lowercase
        object ID. A valid but different revision raises WrongRevisionError
        before anything is read. Invalid inputs raise InvalidQueryError.
        Every ID in ``required_ids`` (a list/tuple of at most
        ``MAX_REQUIRED_IDS`` strings) must exist or
        :class:`MissingRecordError` is raised and the whole request
        fails. ``query`` must be a string; it contributes optional
        hits that can never displace or shrink the required section.

        A trusted host may pass whole cited records already present in
        the current context. Only identical current records are excluded
        from optional ranking. Never carry supplied records across a
        context reset. This method retains no history.
        """
        self._check_open()
        if not _valid_revision(expected_revision):
            raise InvalidQueryError("expected a positive integer or full lowercase object ID")
        if expected_revision != self._revision:
            raise WrongRevisionError(
                f"expected revision {self._revision},"
                f" got {expected_revision!r}")
        if isinstance(required_ids, (str, bytes)) \
                or not isinstance(required_ids, (list, tuple)):
            raise InvalidQueryError("required_ids must be a list or tuple")
        if len(required_ids) > MAX_REQUIRED_IDS:
            raise InvalidQueryError(
                f"at most {MAX_REQUIRED_IDS} required IDs")
        if not isinstance(query, str):
            raise InvalidQueryError(
                f"query must be a string, got {type(query)!r}")
        required, seen = [], set()
        for record_id in required_ids:
            row = self._row(record_id)
            if row is None:
                raise MissingRecordError(
                    f"required record {record_id!r} not in snapshot")
            seen.add(record_id)
            required.append(CitedRecord(row[0], self._citation(*row)))
        if budget is not None and not isinstance(budget, ContextBudget):
            raise InvalidQueryError("expected a ContextBudget")
        if not isinstance(supplied, (list, tuple)) or len(supplied) > MAX_REQUIRED_IDS:
            raise InvalidQueryError(
                f"supplied must be a list or tuple of at most {MAX_REQUIRED_IDS} cited records")
        for item in supplied:
            if (not isinstance(item, CitedRecord) or not isinstance(item.record, Record)
                    or not isinstance(item.citation, Citation)):
                raise InvalidQueryError("expected whole cited records")
            row = self._row(item.record.id)
            if row and item.record == row[0] and item.citation == self._citation(*row):
                seen.add(item.record.id)
        optional = ()
        if query.strip():
            settings = budget if budget is not None else ContextBudget()
            optional = tuple(self._search(query, settings.max_hits, exclude=seen,
                                          width=settings.excerpt_chars, budget=budget))
        if budget is not None:
            total = len(optional)
            optional = tuple(hit for hit in optional if hit.excerpt)
            size, tokens = _measure(optional, budget)
            while optional and (
                (budget.optional_bytes is not None and size > budget.optional_bytes)
                or (budget.optional_tokens is not None and tokens is not None
                    and tokens > budget.optional_tokens)
            ):
                optional = optional[:-1]
                size, tokens = _measure(optional, budget)
            usage = ContextUsage(_array_size(required), size, total - len(optional), tokens)
            return BudgetedPacket(self._collection, self._revision,
                                  tuple(required), optional, usage)
        return ContextPacket(self._collection, self._revision,
                             tuple(required), optional)
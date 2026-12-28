"""Optional Hermes adapter: four read-only knowledge tools bound to one grant.

The adapter never selects roots, broadens the manifest or overrides the
revision: every tool call re-resolves the host grant (collection,
repository, pinned commit, manifest, policy, cache directory) and reopens
the validated generation through :mod:`abrain.generations`. Hermes is an
optional integration: nothing in :mod:`abrain` imports Hermes, and this
module imports no Hermes package either. :func:`register` accepts any
registry exposing the Hermes ``tools.registry`` contract
(``register(name=..., toolset=..., schema=..., handler=...)`` with
handlers returning JSON strings).

Every handler returns one JSON object. Success carries ``"ok": true``
plus the payload; failure carries ``"ok": false`` plus a stable ``kind``
so a caller can tell a genuine miss from a host-side failure:

- ``miss``: the record or query is absent from a valid generation.
- ``stale``: no published generation matches the current grant; the host
  must rebuild.
- ``corrupt``: a matching generation exists but failed verification.
- ``invalid_request``: the call's arguments are malformed.
- ``grant_error``: the host grant is missing, malformed or unusable.
- ``host_error``: an I/O or engine failure outside the grant's control.

Detailed diagnostics stay in host-side logs; model-facing messages never
include host filesystem paths.
"""
import contextlib
import copy
import functools
import json
import logging
from dataclasses import asdict

from .cli import GrantError, _load_grant
from .core import (DEFAULT_SEARCH_LIMIT, ContextBudget, InvalidQueryError,
                   MissingRecordError, SnapshotError)
from .generations import (AuthorityError, CorruptGenerationError,
                          GenerationStore, NoGenerationError)

TOOLSET = "abrain"

logger = logging.getLogger("abrain.hermes_tools")

_STATUS_BUDGET_CHARS = 4_096
_READ_BUDGET_CHARS = 65_536
_SEARCH_BUDGET_CHARS = 32_768
_CONTEXT_BUDGET_CHARS = 131_072

_STATUS_SCHEMA = {
    "name": "knowledge_status",
    "description": (
        "Report whether a validated generation is current for the "
        "host-granted collection. Read-only; takes no arguments."),
    "parameters": {
        "type": "object",
        "properties": {},
        "required": [],
        "additionalProperties": False,
    },
}

_READ_SCHEMA = {
    "name": "knowledge_read",
    "description": (
        "Return one exact approved record by its stable ID, with a stable "
        "citation (collection, revision, source and SHA-256 digest) the "
        "caller can check. Read-only."),
    "parameters": {
        "type": "object",
        "properties": {
            "record_id": {
                "type": "string",
                "description": "The record's stable ID within the collection.",
            },
        },
        "required": ["record_id"],
        "additionalProperties": False,
    },
}

_SEARCH_SCHEMA = {
    "name": "knowledge_search",
    "description": (
        "Bounded literal keyword search over the granted collection. "
        "Returns cited hits with bounded excerpts; hits never carry full "
        "record bodies. A query with no matches is an empty hit list, not "
        "a failure. Read-only."),
    "parameters": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "Keywords to search for.",
            },
            "limit": {
                "type": "integer",
                "minimum": 1,
                "maximum": 50,
                "description": "Maximum number of hits (default 5).",
            },
        },
        "required": ["query"],
        "additionalProperties": False,
    },
}

_CONTEXT_SCHEMA = {
    "name": "knowledge_context",
    "description": (
        "Build an immutable context packet: every required record in full "
        "with its stable citation, plus optional keyword hits. The whole "
        "request fails if any required record is absent, so a packet is "
        "never partial. The expected revision is the host grant's pinned "
        "commit and cannot be supplied by the caller. Read-only."),
    "parameters": {
        "type": "object",
        "properties": {
            "required_ids": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": 1,
                "maxItems": 50,
                "description": (
                    "Stable IDs that must all be present in the packet."),
            },
            "query": {
                "type": "string",
                "description": "Optional keyword query for extra hits.",
            },
        },
        "required": ["required_ids"],
        "additionalProperties": False,
    },
}


class _ToolFailure(Exception):
    """Internal signal: a tool call already has its failure envelope.

    Carries the envelope out of the ``_generation`` context manager so the
    calling tool can return it verbatim instead of raising through Hermes.
    """

    def __init__(self, envelope):
        super().__init__(envelope.get("error", "tool failure"))
        self.envelope = envelope


def _fail_closed(method):
    """Guarantee the tools' public contract: they answer with an envelope.

    Specific failures are already mapped inside each method; this wrapper
    is the last resort so no unexpected exception can raise through the
    host, and no internal detail reaches the model. Details go to the
    host-side log only.
    """

    @functools.wraps(method)
    def wrapper(self, *args, **kwargs):
        try:
            return method(self, *args, **kwargs)
        except Exception:
            logger.warning("abrain adapter: unexpected failure in %s",
                           method.__name__, exc_info=True)
            return {"ok": False, "kind": "host_error", "error":
                    "an unexpected internal failure occurred; no evidence "
                    "was returned"}

    return wrapper


class KnowledgeTools:
    """The four read-only knowledge tools bound to one host grant.

    Build with an explicit ``(authority, cache_dir)`` pair or with
    :meth:`from_grant_path`; the grant-path form re-reads and revalidates
    the grant file on every tool call, so a narrowed or revoked grant
    takes effect immediately and cached state can never extend it.
    """

    def __init__(self, authority=None, cache_dir=None, *, grant_path=None, budget=None):
        if budget is not None and not isinstance(budget, ContextBudget):
            raise ValueError("expected a ContextBudget")
        self._budget = budget
        self.search_limit = budget.max_hits if budget else DEFAULT_SEARCH_LIMIT
        if (authority is None) != (cache_dir is None):
            raise ValueError(
                "authority and cache_dir must be provided together")
        if (authority is not None) == (grant_path is not None):
            raise ValueError(
                "provide either authority+cache_dir or grant_path, not both "
                "or neither")
        self._authority = authority
        self._cache_dir = cache_dir
        self._grant_path = grant_path

    @classmethod
    def from_grant_path(cls, grant_path, *, budget=None):
        return cls(grant_path=grant_path, budget=budget)

    def _current(self):
        """Resolve the current grant: re-read per call in grant-path mode.

        The cache and any earlier call never supply authority: a revoked
        or narrowed grant is re-validated at every tool-call boundary.
        """
        if self._grant_path is not None:
            return _load_grant(self._grant_path)
        return self._authority, self._cache_dir

    def _resolve(self):
        """Return ``(authority, cache_dir)`` or an error envelope.

        A missing, malformed or unusable grant is a host-side failure the
        caller must see as ``grant_error``/``host_error``, never as a miss.
        """
        try:
            return self._current()
        except GrantError as exc:
            logger.warning("abrain adapter: grant unusable: %s", exc)
            return None, {"ok": False, "kind": "grant_error", "error":
                          "the host grant is missing or invalid; ask the "
                          "host to repair it"}

    @contextlib.contextmanager
    def _generation(self):
        """Yield ``(generation, authority)``, or raise :class:`_ToolFailure`.

        Opening re-resolves the grant and re-verifies the generation on
        every call, so stale, corrupt or revoked state can never be served.
        The authority is yielded alongside so callers that pin an expected
        revision (``context``) read it from the same resolved grant, never
        from cached state or caller input.

        Only open-time failures are mapped here. Exceptions raised by the
        caller's operation inside the ``with`` body (a miss, an invalid
        query) propagate untouched: converting them would blur the
        miss-versus-engine distinction the envelopes exist to preserve.
        """
        authority, cache_dir = self._resolve()
        if authority is None:
            raise _ToolFailure(cache_dir)
        try:
            generation = GenerationStore(cache_dir).open(authority)
        except NoGenerationError as exc:
            logger.warning("abrain adapter: no generation: %s", exc)
            raise _ToolFailure({"ok": False, "kind": "stale", "error":
                                "no published generation matches the "
                                "current grant; the host must rebuild"}) \
                from exc
        except CorruptGenerationError as exc:
            logger.warning("abrain adapter: corrupt generation: %s", exc)
            raise _ToolFailure({"ok": False, "kind": "corrupt", "error":
                                "the cached generation failed verification; "
                                "the host must rebuild"}) from exc
        except AuthorityError as exc:
            # The grant file parsed but names something the store cannot
            # honor (for example a non-Markdown manifest path): a grant
            # problem for the host to fix, never corruption or a miss.
            logger.warning("abrain adapter: unusable authority: %s", exc)
            raise _ToolFailure({"ok": False, "kind": "grant_error", "error":
                                "the host grant is unusable; ask the host "
                                "to repair it"}) from exc
        except (OSError, SnapshotError) as exc:
            logger.warning("abrain adapter: engine failure: %s", exc)
            raise _ToolFailure({"ok": False, "kind": "host_error", "error":
                                "the knowledge engine failed; this is not "
                                "an absence of evidence"}) from exc
        with generation:
            yield generation, authority

    @_fail_closed
    def status(self):
        """Report the published generation for the current grant, if any."""
        authority, cache_dir = self._resolve()
        if authority is None:
            return cache_dir
        try:
            info = GenerationStore(cache_dir).status(authority)
        except AuthorityError as exc:
            logger.warning("abrain adapter: unusable authority: %s", exc)
            return {"ok": False, "kind": "grant_error", "error":
                    "the host grant is unusable; ask the host to repair it"}
        except CorruptGenerationError as exc:
            logger.warning("abrain adapter: status failed: %s", exc)
            return {"ok": False, "kind": "corrupt", "error":
                    "the cached generation failed verification; "
                    "the host must rebuild"}
        except OSError as exc:
            logger.warning("abrain adapter: cache unusable: %s", exc)
            return {"ok": False, "kind": "host_error", "error":
                    "the private cache directory is unusable; ask the "
                    "host to repair it"}
        if info is None:
            return {"ok": False, "kind": "stale", "error":
                    "no published generation matches the current grant; "
                    "the host must rebuild"}
        return {"ok": True, "status": asdict(info)}

    @_fail_closed
    def read(self, record_id):
        """Return one exact record plus its stable citation, or a miss."""
        if not isinstance(record_id, str) or not record_id:
            return {"ok": False, "kind": "invalid_request", "error":
                    "record_id is required and must be a non-empty string"}
        try:
            with self._generation() as (generation, _authority):
                record = generation.read(record_id)
                citation = generation.citation(record_id)
        except _ToolFailure as failure:
            return failure.envelope
        except MissingRecordError:
            return {"ok": False, "kind": "miss", "error":
                    f"no record with id {record_id!r} in this collection"}
        except InvalidQueryError as exc:
            logger.warning("abrain adapter: invalid read: %s", exc)
            return {"ok": False, "kind": "invalid_request", "error":
                    "record_id is not usable for this collection"}
        return {"ok": True, "record": asdict(record),
                "citation": asdict(citation)}

    @_fail_closed
    def search(self, query, limit=...):
        """Bounded keyword search; a no-match query is an empty hit list."""
        if not isinstance(query, str):
            return {"ok": False, "kind": "invalid_request", "error":
                    "query is required and must be a string"}
        try:
            with self._generation() as (generation, _authority):
                if limit is ...:
                    limit = self.search_limit
                hits = generation.search(query, limit, budget=self._budget)
        except _ToolFailure as failure:
            return failure.envelope
        except InvalidQueryError as exc:
            logger.warning("abrain adapter: invalid search: %s", exc)
            return {"ok": False, "kind": "invalid_request", "error":
                    "query or limit is malformed or out of range"}
        results = []
        for hit in hits:
            item = asdict(hit)
            if hit.excerpt_omitted:
                item['excerpt_omitted'] = True
            results.append(item)
        return {"ok": True, "hits": results}

    @_fail_closed
    def context(self, required_ids, query=""):
        """Build an immutable packet: required records plus optional hits.

        The expected revision is the grant's pinned commit; there is no
        caller-supplied revision to override it. A missing required record
        fails the whole request (principle 3).
        """
        if (not isinstance(required_ids, (list, tuple))
                or not required_ids
                or any(not isinstance(item, str) or not item
                       for item in required_ids)):
            return {"ok": False, "kind": "invalid_request", "error":
                    "required_ids must be a non-empty list of record IDs"}
        if not isinstance(query, str):
            return {"ok": False, "kind": "invalid_request", "error":
                    "query must be a string"}
        try:
            with self._generation() as (generation, authority):
                packet = generation.context(
                    expected_revision=authority.commit,
                    required_ids=list(required_ids), query=query, budget=self._budget)
        except _ToolFailure as failure:
            return failure.envelope
        except MissingRecordError:
            return {"ok": False, "kind": "miss", "error":
                    "a required record is absent; the whole request failed"}
        except InvalidQueryError as exc:
            logger.warning("abrain adapter: invalid context: %s", exc)
            return {"ok": False, "kind": "invalid_request", "error":
                    "required_ids or query is malformed or out of range"}
        except SnapshotError as exc:
            # WrongRevisionError and engine failures land here: unreachable
            # from a valid grant, and never a caller mistake or a miss.
            logger.warning("abrain adapter: context engine failure: %s", exc)
            return {"ok": False, "kind": "host_error", "error":
                    "the search engine failed; this is not an absence of "
                    "evidence"}
        return {"ok": True, **asdict(packet)}


def register(registry, tools):
    """Register the adapter's tools with a Hermes-compatible registry."""
    schema = copy.deepcopy(_SEARCH_SCHEMA)
    search_chars = _SEARCH_BUDGET_CHARS
    context_chars = _CONTEXT_BUDGET_CHARS
    if tools._budget is not None:
        settings = tools._budget
        schema['parameters']['properties']['limit'].update(
            maximum=settings.max_hits, description=f"Maximum hits (default {settings.max_hits}).")
        # Registry accounting hints, not hard wire limits. Host wrappers,
        # escaping and required records need independent headroom.
        extra = settings.max_hits * settings.excerpt_chars
        search_chars += extra
        context_chars += extra
    registry.register(
        name="knowledge_status",
        toolset=TOOLSET,
        schema=_STATUS_SCHEMA,
        handler=lambda args: json.dumps(tools.status(), ensure_ascii=False),
        max_result_size_chars=_STATUS_BUDGET_CHARS,
    )
    registry.register(
        name="knowledge_read",
        toolset=TOOLSET,
        schema=_READ_SCHEMA,
        handler=lambda args: json.dumps(
            tools.read(args.get("record_id")), ensure_ascii=False),
        max_result_size_chars=_READ_BUDGET_CHARS,
    )
    registry.register(
        name="knowledge_search",
        toolset=TOOLSET,
        schema=schema,
        handler=lambda args: json.dumps(
            tools.search(args.get("query"),
                         args.get("limit", tools.search_limit)),
            ensure_ascii=False),
        max_result_size_chars=search_chars,
    )
    registry.register(
        name="knowledge_context",
        toolset=TOOLSET,
        schema=_CONTEXT_SCHEMA,
        handler=lambda args: json.dumps(
            tools.context(args.get("required_ids"),
                          args.get("query", "")),
            ensure_ascii=False, separators=(',', ':')),
        max_result_size_chars=context_chars,
    )
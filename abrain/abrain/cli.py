"""abrain host CLI: one explicit pinned grant, no model involvement.

A trusted host writes a JSON grant file pinning collection, repository,
commit, manifest, policy identity and private cache directory, then drives
the CLI. Worker or model input never reaches root selection, the manifest
or the revision: those come only from the grant file. Output is one JSON
object on stdout; diagnostics go to stderr with stable exit codes.
"""
import argparse
from dataclasses import asdict
import json
from pathlib import Path
import sys

from .core import (DEFAULT_SEARCH_LIMIT, EXCERPT_CHARS, ContextBudget, InvalidQueryError,
                   MissingRecordError)
from .generations import (Authority, AuthorityError, CorruptGenerationError,
                          GenerationStore, NoGenerationError)
from .git_source import GitSourceError

EXIT_OK = 0
EXIT_GRANT = 10
EXIT_NO_GENERATION = 11
EXIT_MISSING_RECORD = 12
EXIT_INVALID_QUERY = 13
EXIT_SOURCE = 14
EXIT_CORRUPT = 15
EXIT_HOST_IO = 16

_GRANT_FIELDS = ("collection", "repository", "commit", "manifest",
                 "policy", "cache_dir")


class GrantError(Exception):
    """The grant file is missing, malformed or not an explicit grant."""


def _load_grant(path):
    """Parse one grant file into ``(Authority, cache_dir)``.

    Fails closed: unknown or missing fields, wrong types and blank values
    are configuration errors, never defaults to guess at.
    """
    try:
        text = Path(path).read_text(encoding="utf-8")
    except OSError as exc:
        raise GrantError(f"cannot read grant file {path!r}: {exc}") from exc
    except UnicodeError as exc:
        raise GrantError(f"grant file {path!r} is not valid UTF-8") from exc
    try:
        grant = json.loads(text)
    except ValueError as exc:
        raise GrantError(f"grant file {path!r} is not valid JSON") from exc
    if not isinstance(grant, dict):
        raise GrantError("grant file must contain a JSON object")
    missing = [field for field in _GRANT_FIELDS if field not in grant]
    unknown = sorted(set(grant) - set(_GRANT_FIELDS))
    if missing or unknown:
        problems = []
        if missing:
            problems.append(f"missing fields: {', '.join(missing)}")
        if unknown:
            problems.append(f"unknown fields: {', '.join(unknown)}")
        raise GrantError("grant file has " + "; ".join(problems))
    for field in ("collection", "repository", "commit", "policy", "cache_dir"):
        value = grant[field]
        if not isinstance(value, str) or not value.strip():
            raise GrantError(f"grant field {field!r} must be a non-blank string")
    manifest = grant["manifest"]
    if not isinstance(manifest, list) or not manifest:
        raise GrantError("grant field 'manifest' must be a nonempty list")
    for pair in manifest:
        if (not isinstance(pair, list) or len(pair) != 2
                or not all(isinstance(part, str) and part.strip()
                           for part in pair)):
            raise GrantError("every manifest entry must be an [id, path] pair")
    authority = Authority(
        collection=grant["collection"],
        repository=grant["repository"],
        commit=grant["commit"],
        manifest=tuple(tuple(pair) for pair in manifest),
        policy=grant["policy"],
    )
    return authority, grant["cache_dir"]


def build_parser():
    parser = argparse.ArgumentParser(
        prog="abrain",
        description="Read-only access to one explicitly granted collection.")
    parser.add_argument("--grant", required=True,
                        help="path to the pinned JSON grant file")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("refresh", aliases=["build"],
                        help="build or reuse the granted generation")
    commands.add_parser("init",
                        help="create the private cache directory for this grant")
    commands.add_parser("status",
                        help="report what is current for this grant")
    read = commands.add_parser("read", help="print one exact record")
    read.add_argument("record_id")
    search = commands.add_parser("search", help="bounded keyword search")
    search.add_argument("query")
    search.add_argument("--limit", type=int, default=DEFAULT_SEARCH_LIMIT)
    search.add_argument("--excerpt-chars", type=int, default=EXCERPT_CHARS)
    context = commands.add_parser(
        "context",
        help="immutable context packet: required records plus optional hits")
    context.add_argument("--required", action="append", required=True,
                         metavar="ID",
                         help="stable ID that must be present (repeatable)")
    context.add_argument("--query", default="",
                         help="optional keyword query for extra hits")
    context.add_argument("--excerpt-chars", type=int, help="characters per optional hit")
    context.add_argument("--limit", type=int, help="maximum ranked candidates")
    context.add_argument("--optional-bytes", type=int, help="compact JSON payload ceiling")
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    try:
        authority, cache_dir = _load_grant(args.grant)
    except GrantError as exc:
        print(f"abrain: grant error: {exc}", file=sys.stderr)
        return EXIT_GRANT
    try:
        return _dispatch(args, authority, cache_dir)
    except AuthorityError as exc:
        # A malformed grant never reaches the store's build path.
        print(f"abrain: grant error: {exc}", file=sys.stderr)
        return EXIT_GRANT
    except OSError as exc:
        # Unusable host storage (cache directory, filesystem) is a host
        # I/O failure, never a miss, a corruption verdict or a traceback.
        print(f"abrain: host I/O failure: {exc}", file=sys.stderr)
        return EXIT_HOST_IO


def _no_generation(exc) -> int:
    print(f"abrain: {exc}; rebuild required (run: refresh)", file=sys.stderr)
    return EXIT_NO_GENERATION


def _corrupt(exc) -> int:
    print(f"abrain: {exc}; rebuild required (run: refresh)", file=sys.stderr)
    return EXIT_CORRUPT


def _dispatch(args, authority, cache_dir) -> int:
    # argparse reports the alias used; normalize before dispatch.
    command = {"build": "refresh"}.get(args.command, args.command)
    if args.command == "init":
        GenerationStore(cache_dir)
        print(json.dumps({"cache_dir": cache_dir, "initialized": True}))
        return EXIT_OK
    if command == "refresh":
        try:
            info = GenerationStore(cache_dir).refresh(authority)
        except GitSourceError as exc:
            print(f"abrain: source error: {exc}", file=sys.stderr)
            return EXIT_SOURCE
        print(json.dumps(asdict(info)))
        return EXIT_OK
    if args.command == "status":
        try:
            info = GenerationStore(cache_dir).status(authority)
        except CorruptGenerationError as exc:
            return _corrupt(exc)
        if info is None:
            print("abrain: no published generation matches this grant; "
                  "rebuild required (run: refresh)", file=sys.stderr)
            return EXIT_NO_GENERATION
        print(json.dumps(asdict(info)))
        return EXIT_OK
    if args.command == "read":
        try:
            with GenerationStore(cache_dir).open(authority) as generation:
                record = generation.read(args.record_id)
                citation = generation.citation(args.record_id)
        except NoGenerationError as exc:
            return _no_generation(exc)
        except CorruptGenerationError as exc:
            return _corrupt(exc)
        except MissingRecordError as exc:
            print(f"abrain: {exc}", file=sys.stderr)
            return EXIT_MISSING_RECORD
        print(json.dumps({"record": asdict(record), "citation": asdict(citation)}))
        return EXIT_OK
    if args.command == "search":
        try:
            with GenerationStore(cache_dir).open(authority) as generation:
                hits = generation.search(args.query, args.limit,
                                         excerpt_chars=args.excerpt_chars)
        except NoGenerationError as exc:
            return _no_generation(exc)
        except CorruptGenerationError as exc:
            return _corrupt(exc)
        except InvalidQueryError as exc:
            print(f"abrain: {exc}", file=sys.stderr)
            return EXIT_INVALID_QUERY
        print(json.dumps({"hits": [asdict(hit) for hit in hits]}))
        return EXIT_OK
    if args.command == "context":
        # Principle 3: the expected revision is the grant's pinned commit;
        # no caller-supplied revision argument exists to override it.
        try:
            with GenerationStore(cache_dir).open(authority) as generation:
                settings = dict(max_hits=args.limit, excerpt_chars=args.excerpt_chars,
                                optional_bytes=args.optional_bytes)
                supplied = {k: v for k, v in settings.items() if v is not None}
                budget = ContextBudget(**supplied) if supplied else None
                packet = generation.context(
                    expected_revision=authority.commit,
                    required_ids=args.required, query=args.query, budget=budget)
        except NoGenerationError as exc:
            return _no_generation(exc)
        except CorruptGenerationError as exc:
            return _corrupt(exc)
        except MissingRecordError as exc:
            print(f"abrain: {exc}", file=sys.stderr)
            return EXIT_MISSING_RECORD
        except InvalidQueryError as exc:
            print(f"abrain: {exc}", file=sys.stderr)
            return EXIT_INVALID_QUERY
        print(json.dumps(asdict(packet)))
        return EXIT_OK
    raise AssertionError(f"unhandled command {args.command!r}")


if __name__ == "__main__":
    raise SystemExit(main())

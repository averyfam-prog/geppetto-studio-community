"""Optional, snapshot-scoped semantic retrieval with an injected batch encoder."""
import math
import re

from .core import Snapshot, MAX_SEARCH_LIMIT, SearchHit


def _chunks(text):
    # Keep offsets into the verbatim record for semantic excerpts.
    for match in re.finditer(r'[^\n]+', text):
        line = match.group()
        for start in range(0, len(line), 350):
            part = line[start:start+350]
            if any(c.isalpha() for c in part):
                yield match.start()+start, part


def _unit(values):
    if not 1 <= len(values) <= 8192 or any(type(x) not in (float,int) for x in values):
        raise ValueError('invalid embedding')
    norm = math.hypot(*values)
    if not math.isfinite(norm) or not norm:
        raise ValueError('invalid norm')
    return [x/norm for x in values]


class HybridSnapshot(Snapshot):
    """Opt-in retrieval for small collections. The trusted host supplies embed(texts).

    The encoder sees the query and eligible record passages. Pass only a trusted,
    authorized encoder. It supplies numbers, never record IDs, citations or text.
    Ordinary Snapshot stays lexical. Check retrieval after each search.
    """
    def __init__(self, collection, revision, records, *, embed, minimum=0.36):
        super().__init__(collection, revision, records)
        self.embed = embed
        self.minimum = minimum
        self.retrieval = 'unused'

    def _search(self, query, limit, exclude, width, budget=None):
        self.retrieval = 'lexical'
        keywords = super()._search(query, min(MAX_SEARCH_LIMIT, max(limit, 12)),
                                   exclude, width, budget)
        by_id = {h.citation.record_id: h for h in keywords}
        if not self.embed or query in by_id:
            return keywords[:limit]
        parts = [(rid, pos, text) for rid, body in
                 self._db.execute('SELECT id,text FROM records ORDER BY id')
                 if rid not in exclude for pos,text in _chunks(body)]
        if not parts:
            return keywords[:limit]
        try:
            vectors = self.embed([query]+[part[2] for part in parts])
            if len(vectors) != len(parts)+1:
                raise ValueError('missing embedding')
            q = _unit(vectors[0])
            best = {}
            for (rid, pos, _), raw in zip(parts, vectors[1:]):
                vector = _unit(raw)
                if len(vector) != len(q):
                    raise ValueError('dimension mismatch')
                score = math.fsum(a*b for a,b in zip(q, vector))
                if score >= self.minimum and (rid not in best or score > best[rid][0]):
                    best[rid] = score,pos
        except Exception:
            # Only the optional provider can degrade. Never mask a snapshot error.
            self.retrieval = 'lexical-fallback'
            return keywords[:limit]
        self.retrieval = 'hybrid'
        semantic = sorted(best, key=lambda rid: (-best[rid][0], rid))[:max(limit,12)]
        # Weighted reciprocal rank fusion. Exact identities have unconditional priority.
        scores = {rid: 1.0/(4+i) for i,rid in enumerate(by_id)}
        for i,rid in enumerate(semantic):
            scores[rid] = scores.get(rid,0) + 0.9/(4+i)
        # Preserve the strongest literal match for camelCase API lookups.
        pinned = next(iter(by_id), None) if re.fullmatch(r'[a-z]\w*[A-Z]\w*',query) else None
        result = []
        for rid in sorted(scores, key=lambda r: (r != pinned, -scores[r], r))[:limit]:
            if rid in by_id:
                result.append(by_id[rid])
                continue
            start = best[rid][1]
            excerpt = self.read(rid).text[start:start+width]
            if budget and budget.excerpt_tokens is not None and budget.count_tokens is not None:
                while excerpt and budget._count(excerpt) > budget.excerpt_tokens:
                    excerpt = excerpt[:len(excerpt)//2]
            result.append(SearchHit(self.citation(rid), excerpt))
        return result

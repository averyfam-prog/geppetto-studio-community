import test from 'node:test';
import assert from 'node:assert/strict';
import {extract,score,spans,fixtures} from './verify_api_baseline.mjs';
import {worldWarnings} from '../assets/entry-check.js';

test('a wrapped response keeps CRLF coordinates and each call has its own span',()=>{
  const [,text,expected]=fixtures.find(([name])=>name==='fenced');
  const entry=extract(text);
  assert.equal(text.slice(entry.offset,entry.offset+entry.code.length),entry.code);
  assert.deepEqual(spans(text,expected).map(w=>[w.line,w.column]),[[3,3],[4,3],[5,3]]);
  const [r]=score(worldWarnings,[['wrapped',text,expected]]);
  assert.equal(r.extracted.lines,3);
  assert.equal(r.extracted.extra,0);
});

test('ambiguous and incomplete responses never reach the checker',()=>{
  const rows=fixtures.filter(r=>r[3]);
  assert.equal(rows.length,2);
  for(const r of score(()=>assert.fail('checked ambiguous code'),rows)){
    assert(r.rejected && r.correct);
    assert.match(r.reason,/one coherent/);
  }
  for(const text of ['```js\nfoo()', '```python\npass\n```','a()\n```js\nb()\n```'])
    assert(extract(text).reject);
});

test('one warning cannot earn credit for repeated calls or a wrong line',()=>{
  const [r]=score(()=>['Line 1 owns its loop'],fixtures.filter(r=>r[0]==='nested'));
  assert.equal(r.raw.hits,1);
  assert.equal(r.raw.lines,0);
  assert.equal(r.wanted.length,2);
});

test('custom project code is data and extra warnings count against the benchmark',()=>{
  const rows=fixtures.filter(r=>!r[2] && !['shadowed','independent loops'].includes(r[0]));
  rows.push(['inert',"throw Error('do not execute')"]);
  for(const r of score(worldWarnings,rows))assert.equal(r.raw.extra,0,r.id);
  assert.equal(score(()=>['Line 1 unwanted'],[rows[0]])[0].raw.extra,1);
});

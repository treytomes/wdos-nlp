/** Test corruption in memory, never in the checked-out handoff. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {test} from 'node:test';
import {PROJECT} from './files.mjs';
import {verifySnapshot,maintenanceEntries} from './snapshot-checks.mjs';
const read=path=>readFileSync(resolve(PROJECT,path));
const source='docs/eliza/source-snapshot.json',record='docs/eliza/maintenance-38.json';
const original=JSON.parse(read(source)),ledger=JSON.parse(read(record));
test('every source is verified exactly once',()=>{
  const seen=[];
  verifySnapshot(path=>{seen.push(path);return read(path);});
  assert.deepEqual(seen.sort(),[source,record,...original.files.map(f=>f.path)].sort());
  assert.equal(original.files.length,436);
});
for(const path of [source,record,'nlp/eliza/core/eliza.lisp',...ledger.changes.map(c=>c.path)]) {
  test(`same-length change rejected: ${path}`,()=>{
    assert.throws(()=>verifySnapshot(p=>{const b=read(p);if(p===path)b[0]^=1;return b;}),/digest/);
  });
}
for(const [name,change] of Object.entries({
  predecessor:l=>l.changes[0].previousSha256='0'.repeat(64),
  duplicate:l=>l.changes[1]=l.changes[0],missing:l=>l.changes.pop(),
  unexpected:l=>l.changes[0].path='nlp/eliza/core/eliza.lisp',
  size:l=>l.changes[0].bytes=-1,malformed:l=>l.changes[0].sha256='bad',
  unchanged:l=>l.changes[0].sha256=l.changes[0].previousSha256,
  issue:l=>l.issue='other',base:l=>l.baseCommit='other',manifest:l=>l.snapshotSha256='other',
}))test(`reject ${name}`,()=>{const copy=structuredClone(ledger);change(copy);assert.throws(()=>maintenanceEntries(original,copy));});
test('valid ledger maps only eight paths',()=>{
  const m=maintenanceEntries(original,ledger);assert.equal(m.size,8);assert.ok(m.has('tests/eliza/run-eliza-baseline-tests.mjs'));assert.ok(m.has('nlp/eliza/integrations/response-chat.lisp'));
  for(const c of ledger.changes)assert.deepEqual(m.get(c.path),c);
});

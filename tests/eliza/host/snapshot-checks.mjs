/** Verify approved copied source; assertion counts are not line coverage. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {PROJECT} from './files.mjs';
// Pin both historical inputs, not hashes computed from the current checkout.
const SNAPSHOT='5a8f74bef206e5162efde23f7dc4151406df93acbf7ff36d449eb8b7972b2de2';
const LEDGER='407e05cf596de0dd5dc13d6a4456bdb45427be53a73e24de7a03f578e1fef134';
const PATHS=new Set(['nlp/eliza/app/stream.lisp','nlp/eliza/init.lisp',
  'nlp/eliza/integrations/response-chat.lisp','nlp/eliza/integrations/topics-chat.lisp','nlp/eliza/integrations/topics.lisp',
  'tests/eliza/run-eliza-baseline-tests.mjs','tests/eliza/run-eliza-topics-tests.mjs','tests/eliza/topics.lisp']);
const digest=data=>createHash('sha256').update(data).digest('hex');

export function maintenanceEntries(original,ledger) {
  assert.equal(ledger.issue,'treytomes/wdos-nlp#38');
  assert.equal(ledger.baseCommit,'2e9bb645a89bb37f66ea8ecd34fa7e16dcc31a77');
  assert.equal(ledger.snapshotSha256,SNAPSHOT);
  assert.ok(Array.isArray(ledger.changes));
  assert.equal(ledger.changes.length,PATHS.size);
  const prior=new Map(original.files.map(f=>[f.path,f.sha256]));
  const changes=new Map();
  for(const entry of ledger.changes) {
    const {path,previousSha256,bytes,sha256}=entry;
    assert.ok(PATHS.has(path)&&!changes.has(path),'unexpected or duplicate maintenance path: '+path);
    assert.ok(prior.has(path),'missing predecessor: '+path);
    assert.equal(previousSha256,prior.get(path),'wrong predecessor: '+path);
    assert.ok(Number.isSafeInteger(bytes)&&bytes>=0);
    assert.match(sha256,/^[0-9a-f]{64}$/u);
    assert.notEqual(sha256,previousSha256);
    changes.set(path,entry);
  }
  return changes;
}

export function verifySnapshot(read) {
  const source=read('docs/eliza/source-snapshot.json');
  const record=read('docs/eliza/maintenance-38.json');
  assert.equal(digest(source),SNAPSHOT,'original #31 manifest digest');
  assert.equal(digest(record),LEDGER,'maintenance #38 record digest');
  const manifest=JSON.parse(source);
  const changes=maintenanceEntries(manifest,JSON.parse(record));
  assert.equal(manifest.files.length,436);
  assert.equal(manifest.format,1);
  assert.equal(manifest.issue,'treytomes/wdos-nlp#31');
  const seen=new Set();
  for(const file of manifest.files) {
    assert.ok(!seen.has(file.path),'duplicate snapshot path: '+file.path);seen.add(file.path);
    assert.ok(!file.path.startsWith('/')&&!file.path.split('/').includes('..'),'invalid snapshot path');
    assert.ok(!/\.pdf$|\.wdimg$|(?:^|\/)\.private\/|(?:^|\/)\.wdos\.json$/u.test(file.path),'private snapshot input');
    const expected=changes.get(file.path)??file;
    const data=read(file.path);
    assert.equal(data.length,expected.bytes,'snapshot size: '+file.path);
    assert.equal(digest(data),expected.sha256,'snapshot digest: '+file.path);
  }
  for(const path of ['nlp/eliza/init.lisp','nlp/eliza/profiles/baseline.lisp',
    'tests/eliza/tests.lisp','nlp/vader/vader.lisp','nlp/expert/domain/init.lisp'])
    assert.ok(seen.has(path),'missing handoff input: '+path);
  return {total:seen.size,replaced:changes.size};
}

export function runSnapshotChecks() {
  const {total,replaced}=verifySnapshot(path=>readFileSync(resolve(PROJECT,path)));
  console.log(`Handoff source snapshot: ${total} inputs verified (${total-replaced} original, ${replaced} documented #38 replacements).`);
}

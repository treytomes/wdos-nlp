/** Verify approved copied source; assertion counts are not line coverage. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {PROJECT} from './files.mjs';
export function runSnapshotChecks() {
  const manifest=JSON.parse(readFileSync(resolve(PROJECT,'docs/eliza/source-snapshot.json'),'utf8'));
  assert.equal(manifest.format,1);
  assert.equal(manifest.issue,'treytomes/wdos-nlp#31');
  const seen=new Set();
  for(const file of manifest.files) {
    assert.ok(!seen.has(file.path),'duplicate snapshot path: '+file.path);seen.add(file.path);
    assert.ok(!file.path.startsWith('/')&&!file.path.split('/').includes('..'),'invalid snapshot path');
    assert.ok(!/\.pdf$|\.wdimg$|(?:^|\/)\.private\/|(?:^|\/)\.wdos\.json$/u.test(file.path),'private snapshot input');
    const data=readFileSync(resolve(PROJECT,file.path));
    assert.equal(data.length,file.bytes,'snapshot size: '+file.path);
    assert.equal(createHash('sha256').update(data).digest('hex'),file.sha256,'snapshot digest: '+file.path);
  }
  for(const path of ['nlp/eliza/init.lisp','nlp/eliza/profiles/baseline.lisp',
    'tests/eliza/tests.lisp','nlp/vader/vader.lisp','nlp/expert/domain/init.lisp'])
    assert.ok(seen.has(path),'missing handoff input: '+path);
  console.log(`Handoff source snapshot: ${seen.size} copied inputs match approved hashes; no personal inputs.`);
}

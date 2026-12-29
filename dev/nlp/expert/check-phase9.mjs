/** Source-free audit of the independent original captures, not a source/runtime dependency. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {binarySha256,hash,here,json,revision} from './phase7-common.mjs';
import {referenceDriver} from './phase9-drivers.mjs';
assert.equal(process.argv.length,2,'check-phase9 takes no options');
const corpus=json('phase9-corpus.json'),reference=json('phase9-reference.json');
assert.equal(corpus.referenceRevision,revision);assert.equal(reference.referenceRevision,revision);
assert.equal(reference.binarySha256,binarySha256);
assert.equal(reference.corpusSha256,hash(readFileSync(resolve(here,'phase9-corpus.json'))));
assert.equal(corpus.cases.length,12);assert.equal(reference.records.length,12);
assert.equal(new Set(corpus.cases.map(c=>c.id)).size,12);
for(const c of corpus.cases) {
  const r=reference.records.find(r=>r.id===c.id);assert.ok(r);
  assert.equal(r.expected,c.expected);assert.equal(hash(r.stdout),r.stdoutSha256);
  assert.equal(hash(referenceDriver(c)),r.driverSha256);
  assert.equal(r.stdout,`P9 ${c.id} ${c.expected}\nP9 END\n`);
}
console.log('Phase9 source-free audit: 12/12 exact independent original captures pass');

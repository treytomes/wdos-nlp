/** Source-free original capture and current capability audit, not engine reexecution. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {binarySha256,hash,here,json,revision} from './phase7-common.mjs';
assert.equal(process.argv.length,2,'check-phase8 takes no options');
const corpus=json('phase8-corpus.json'),reference=json('phase8-reference.json');
assert.equal(reference.referenceRevision,revision);
assert.equal(reference.binarySha256,binarySha256);
assert.equal(reference.corpusSha256,hash(readFileSync(resolve(here,'phase8-corpus.json'))));
assert.equal(corpus.cases.length,6);assert.equal(reference.records.length,6);
assert.equal(new Set(corpus.cases.map(x=>x.id)).size,6);
for(const c of corpus.cases) {
  const r=reference.records.find(x=>x.id===c.id);assert.ok(r);
  assert.equal(r.facts,c.facts);assert.equal(r.rules,c.rules);
  assert.equal(hash(r.stdout),r.stdoutSha256);
  assert.equal((r.stdout.match(/^P8 END$/gmu)??[]).length,1);
  assert.equal(r.stdout.match(/^P8 FACTS (.*)$/mu)?.[1],c.facts);
  assert.equal(r.stdout.match(/^P8 RULES (.*)$/mu)?.[1],String(c.rules));
  assert.ok(r.stdout.includes(c.referenceWitness));
}
console.log('Phase8 source-free audit: 6/6 pinned original session captures verified; no live/provider/physical parity inferred');

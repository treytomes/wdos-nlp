/** Source-free owner-directed implementation layer; never regenerate reference evidence. */
import assert from 'node:assert/strict';
import {readFileSync as readBytes,existsSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {hash,json,project} from './phase7-common.mjs';
import {evidencePath,documentationHash} from './documentation-paths.mjs';
const readFileSync=path=>readBytes(evidencePath(relative(project,path)));
assert.equal(process.argv.length,2,'check-phase9-core-delta takes no options');
const preserved=json('phase7-preserved.json'),p8=json('phase8-delta.json');
const p9=json('phase9-delta.json'),core=json('phase9-core-delta.json');
const consensus=json('phase9-consensus-delta.json');
const cost=json('phase9-cost-delta.json');
const g3=json('phase9-g3-preparation-delta.json');
const p10=json('phase10-delta.json');
// A new explicit implementation layer, never a rewrite of historical hashes.
const p11=existsSync(resolve(project,'dev/nlp/expert/phase11-delta.json'))?json('phase11-delta.json'):{files:{}};
assert.equal(core.parentSnapshot,'874b389');
assert.equal(core.previousDelta,'phase9-delta.json');
assert.equal(consensus.previousDelta,'phase9-core-delta.json');
assert.equal(consensus.parentSnapshot,core.parentSnapshot);
assert.equal(cost.previousDelta,'phase9-consensus-delta.json');
assert.equal(cost.parentSnapshot,core.parentSnapshot);
assert.equal(g3.previousDelta,'phase9-cost-delta.json');
assert.equal(g3.parentSnapshot,core.parentSnapshot);
assert.equal(p10.previousDelta,'phase9-g3-preparation-delta.json');
assert.equal(p10.historicalBaseSnapshot,core.parentSnapshot);
assert.equal(p10.parentSnapshot,'d6f20f2');
function later(path,expected,layers) {
  for(const layer of layers) {
    const next=layer.files[path];
    if(next) {assert.equal(next.from,expected,`broken implementation chain: ${path}`);expected=next.to;}
  }
  return documentationHash(path,expected);
}
let unchanged=0,changed=0;
for(const [path,original] of Object.entries(preserved.files)) {
  let expected=original;
   for(const layer of [p8,p9,core,consensus,cost,g3,p10,p11]) {
    const delta=layer.files[path];
    if(delta) {
      assert.equal(delta.from,expected,`broken implementation chain: ${path}`);
      assert.ok(delta.reason);expected=delta.to;
    }
  }
  assert.equal(hash(readFileSync(resolve(project,path))),documentationHash(path,expected),`unexpected historical input change: ${path}`);
  if(expected===original)unchanged++;else changed++;
}
for(const [path,delta] of Object.entries(core.files)) {
  assert.match(delta.from,/^[0-9a-f]{64}$/u);assert.ok(delta.reason);
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,delta.to,[consensus,cost,g3,p10,p11]),`core/consensus/cost delta drift: ${path}`);
}
for(const [path,expected] of Object.entries(core.currentInputs)) {
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,expected,[consensus,cost,g3,p10,p11]),`current core input drift: ${path}`);
}
for(const [path,delta] of Object.entries(consensus.files)) {
  assert.match(delta.from,/^[0-9a-f]{64}$/u);assert.ok(delta.reason);
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,delta.to,[cost,g3,p10,p11]),`consensus/cost delta drift: ${path}`);
}
for(const [path,expected] of Object.entries(consensus.currentInputs))
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,expected,[cost,g3,p10,p11]),`current consensus input drift: ${path}`);
for(const [path,delta] of Object.entries(cost.files)) {
  assert.match(delta.from,/^[0-9a-f]{64}$/u);assert.ok(delta.reason);
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,delta.to,[g3,p10,p11]),`cost delta drift: ${path}`);
}
for(const [path,expected] of Object.entries(cost.currentInputs))
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,expected,[g3,p10,p11]),`current cost input drift: ${path}`);
for(const [path,delta] of Object.entries(g3.files)) {
  assert.match(delta.from,/^[0-9a-f]{64}$/u);assert.ok(delta.reason);
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,delta.to,[p10,p11]),`G3 preparation delta drift: ${path}`);
}
for(const [path,expected] of Object.entries(g3.currentInputs))
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,expected,[p10,p11]),`G3 preparation input drift: ${path}`);
for(const [path,delta] of Object.entries(p10.files)) {
  assert.match(delta.from,/^[0-9a-f]{64}$/u);assert.ok(delta.reason);
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,delta.to,[p11]),`Phase10 delta drift: ${path}`);
}
for(const [path,expected] of Object.entries(p10.currentInputs))
  assert.equal(hash(readFileSync(resolve(project,path))),later(path,expected,[p11]),`Phase10 input drift: ${path}`);
console.log(`Phase10 implementation audit: ${unchanged} original inputs unchanged; ${changed} explicitly layered; historical G3/cost/core manifests preserved; ${Object.keys(p10.files).length} Phase10 deltas and ${Object.keys(p10.currentInputs).length} current inputs verified`);

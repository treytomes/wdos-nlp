/** Source-free contract/capture audit. Does not infer execution from static coverage. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {binarySha256, engineRevision, hash, here, json, project, revision, save} from './phase7-common.mjs';
import {evidencePath,documentationHash} from './documentation-paths.mjs';

assert.equal(process.argv.length, 2, 'check-phase7.mjs takes no options');
const inventory = json('phase7-inventory.json'), reference = json('phase7-reference.json');
const corpus = json('phase7-corpus.json'), differential = json('phase7-differential.json');
const matrix = JSON.parse(readFileSync(evidencePath('nlp/expert/docs/parity-matrix.json')));
for (const artifact of [inventory, reference, corpus, differential, matrix]) {
  assert.equal(artifact.schemaVersion, 1);
  assert.equal(artifact.referenceRevision, revision);
}
assert.equal(matrix.engineRevision, engineRevision);
assert.equal(reference.binarySha256, binarySha256);
assert.equal(differential.binarySha256, binarySha256);
assert.equal(differential.corpusSha256, hash(readFileSync(resolve(here, 'phase7-corpus.json'))));
const sources = new Map(inventory.files.map(x => [x.path, x]));
assert.equal(sources.size, inventory.files.length);
const decisions = new Set(matrix.decisions.map(x => x.id));
assert.equal(decisions.size, 12);
const features = new Map(matrix.features.map(x => [x.id, x]));
assert.equal(features.size, 55);
const cases = new Map(corpus.cases.map(x => [x.id, x]));
assert.equal(cases.size, 24);
const targetCounts = {}, statuses = {}, owners = new Map(inventory.cases.map(x => [x.id, []]));
for (const feature of features.values()) {
  assert.ok(matrix.statusValues.includes(feature.status), feature.id);
  assert.ok(matrix.targetStateValues.includes(feature.targetState), feature.id);
  assert.ok(Number.isInteger(feature.phase) && feature.phase >= 2 && feature.phase <= 14);
  assert.ok(feature.name && feature.target && feature.host);
  targetCounts[feature.targetState] = (targetCounts[feature.targetState] ?? 0) + 1;
  statuses[feature.status] = (statuses[feature.status] ?? 0) + 1;
  for (const path of [...feature.source, ...feature.tests]) assert.ok(sources.has(path), `${feature.id}/${path}`);
  assert.ok(feature.tests.length || feature.unknown, 'missing evidence must be explicit');
  for (const id of feature.decisions ?? []) assert.ok(decisions.has(id), id);
  for (const id of feature.corpus ?? []) assert.equal(cases.get(id)?.feature, feature.id);
  const profile = matrix.witnessProfiles[feature.profile];
  for (const kind of ['positive', 'refusal', 'lifecycle', 'regression']) {
    assert.ok(profile?.[kind], `${feature.id}/${kind}`);
    if (feature.targetState === 'deferred') {
      assert.equal(feature.profile, 'future', 'future fixtures are not completed witnesses');
    } else {
      const [file, name] = profile[kind].split('#');
      const text = readFileSync(resolve(project, 'nlp/expert', file), 'utf8');
      assert.ok(text.includes(`(define-test ${name}\n`), `${feature.id}/${kind}: missing target test`);
    }
  }
  for (const c of inventory.cases) if (feature.tests.includes(c.path)) owners.get(c.id).push(feature.id);
}
const unassigned = inventory.cases.filter(c => owners.get(c.id).length === 0);
assert.equal(unassigned.length, 0, 'unassigned extracted original test sites');
// Exact dynamic record summaries and raw transcripts, not historical totals.
assert.equal(reference.captures.length, 11);
let checks = 0;
for (const capture of reference.captures) {
  assert.ok(capture.summary.passed > 0);
  assert.equal(capture.summary.failed, 0);
  assert.equal(capture.summary.skipped, 0);
  assert.equal(capture.records.length, capture.summary.passed);
  const stdout = readFileSync(resolve(here, 'phase7-reference', capture.suite + '.stdout'), 'utf8');
  assert.equal(hash(stdout), capture.stdoutSha256);
  const ends = [...stdout.matchAll(/^##END (.+)$/gmu)];
  assert.equal(ends.length, 1);
  assert.deepEqual(JSON.parse(ends[0][1]), capture.summary);
  const records = [...stdout.matchAll(/^##TEST (.+)$/gmu)].map(x => JSON.parse(x[1]));
  assert.deepEqual(records, capture.records);
  assert.ok(records.every(x => x.status === 'pass'));
  for (const record of records) {
    assert.ok(inventory.cases.some(c => c.path === 'test/' + record.file && c.line === record.line),
      `executed original site not inventoried: ${record.file}:${record.line}`);
  }
  checks += capture.summary.passed;
}
assert.equal(checks, 755);
assert.equal(reference.extension.passed, 9);
const extension = readFileSync(resolve(here, 'phase7-reference/extension.stdout'), 'utf8');
assert.equal(hash(extension), reference.extension.stdoutSha256);
assert.match(extension, /^# pass 9$/mu);
assert.match(extension, /^# fail 0$/mu);
assert.match(extension, /^# skipped 0$/mu);
for (const target of differential.targets) {
  assert.ok(['reference', 'compiled'].includes(target.vm));
  assert.equal(target.passed, 24);
  assert.equal(target.results.length, 24);
  for (const record of target.results) assert.equal(record.result, cases.get(record.id).target);
}
assert.equal(new Set(differential.targets.map(x => x.vm)).size, 2);
assert.equal(differential.records.length, 24);
for (const record of differential.records) {
  const c = cases.get(record.id);
  assert.equal(record.result, c.reference);
  assert.equal(hash(`P7 ${c.id} ${c.reference}\nP7 END\n`), record.stdoutSha256);
  assert.ok(features.has(c.feature));
  if (c.decision) assert.ok(decisions.has(c.decision));
  if (c.reference !== c.target) assert.ok(c.decision, 'unexplained differential failure');
}
assert.equal(differential.differences.length, 4);
const preserved = json('phase7-preserved.json');
// Historical frozen evidence stays immutable. Explicit later tooling deltas name
// both the committed Phase6 hash and the approved current implementation hash.
// Source-free verification needs neither Git nor a source sibling.
const delta = json('phase8-delta.json');
const later = json('phase9-delta.json');
const layers=[delta,later,...['phase9-core-delta.json','phase9-consensus-delta.json',
  'phase9-cost-delta.json','phase9-g3-preparation-delta.json','phase10-delta.json'].map(json)];
if(existsSync(resolve(here,'phase11-delta.json')))layers.push(json('phase11-delta.json'));
const approved=new Set();
function advance(path,expected,remaining) {
  for(const layer of remaining) {
    const change=layer.files[path];
    if(change) {assert.equal(change.from,expected,`implementation chain broken: ${path}`);expected=change.to;}
  }
   return documentationHash(path,expected);
}
for (const [path, sha] of Object.entries(preserved.files)) {
  const expected=advance(path,sha,layers);
  assert.equal(hash(readFileSync(evidencePath(path))),expected,`earlier frozen input changed: ${path}`);
  if(expected!==sha)approved.add(path);
}
for (const path of Object.keys(delta.files)) assert.ok(Object.hasOwn(preserved.files, path), path);
for (const [path, change] of Object.entries(later.files)) {
  assert.match(change.from,/^[0-9a-f]{64}$/u);assert.ok(change.reason);
  assert.equal(hash(readFileSync(evidencePath(path))),advance(path,change.to,layers.slice(2)),`Phase9 implementation delta drift: ${path}`);
}
const audit = {schemaVersion: 1, referenceRevision: revision, features: features.size,
  targetCounts, statuses, decisions: decisions.size, originalBlobs: inventory.files.length,
  sourceDeclarations: inventory.definitions.length, staticSites: inventory.cases.length,
  assignedStaticSites: inventory.cases.length - unassigned.length,
  originalExecutedChecks: checks, mockExtensionTests: 9, differentialCasesPerVM: 24,
  equalCases: 20, decidedDifferences: 4, preservedInputs: Object.keys(preserved.files).length,
   immutableInputs: Object.keys(preserved.files).length-approved.size,
   approvedImplementationDeltas:approved.size,
  phase9ParentSnapshot: later.parentSnapshot,
  phase9ExplicitChanges: Object.keys(later.files).length,
  historicalSnapshot: delta.historicalSnapshot,
  caveat: 'File-to-feature/static-site traceability, not assertion-by-assertion semantic equivalence or branch coverage. Deferred features have required future witnesses only. Shared open symmetry remains a known limitation.'};
console.log(JSON.stringify(audit, null, 2));

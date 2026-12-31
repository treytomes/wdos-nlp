/** #47: compare complete evidence, not timings. Caller verifies the checkout
 * revisions before building expectedInputs separately from the measured arms. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {summarize} from './coverage-summary.mjs';
import {reconcile, compareRecords} from './isolated-evidence.mjs';

const pin = 'ada94ca2da7548049b071f3218b218fcb2996ddb';
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = data => hash(JSON.stringify(data));
const metric = 'instrumentable executable-expression lines';
// Reviewed #47 inventory: ordered [suite, case, checks], [id, file, line],
// [file, start, end, reason]. Review changes rather than dropping denominators.
const fixtures = '89f33b40faf6ccbad7927a90243c405f39fc9b22cfc1b23624b7cbcafe7d0e86';
const pointMap = '3593b7727e0ec8c5dc6458377bf784e44d31668af9b58330e5b95a4f16507cdc';
const exclusions = '031034b0e8ef3a608d2fae1590ca78d831cd417f00e3e63a9abe8854c7ca52d1';

export function expectedInputs(project, runtime, revision) {
  assert.match(revision,/^[0-9a-f]{40}$/u);
  const shared = {};
  function visit(path) {
    for (const item of readdirSync(resolve(project,path),{withFileTypes:true})) {
      const key = `${path}/${item.name}`;
      assert.ok(!item.isSymbolicLink(),key);
      if (item.isDirectory()) visit(key);
      else if (/\.(lisp|kb)$/u.test(key)) shared['/home/'+key]=hash(readFileSync(resolve(project,key)));
    }
  }
  for (const path of ['pet','tests/pet','nlp/expert']) visit(path);
  for (const file of ['src/cog/reader.js','src/cog/kernel.js','tools/cog-transcripts.mjs',
    'assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm']) {
    shared['runtime/'+file]=hash(readFileSync(resolve(runtime,file)));
  }
  function tools(names) {
    const hashes = {...shared};
    for (const name of ['coverage-instrument','test-coverage-instrument',...names]) {
      const key = `tests/pet/${name}.mjs`;
      hashes[key]=hash(readFileSync(resolve(project,key)));
    }
    return hashes;
  }
  return {revision,runtime:pin,isolated:tools(['coverage-host','run-coverage']),
    grouped:tools(['grouped-coverage-host','run-grouped-coverage','coverage-hits','fixture-policy'])};
}

function verifySummary(report, calculated) {
  for (const key of ['covered','total','percent']) assert.equal(report[key],calculated[key],key);
  assert.equal(report.metric,metric);
  assert.ok(!Object.hasOwn(report,'focusedSuite'),'partial evidence');
}

export function compareCoverage(input, expected) {
  assert.match(expected.revision,/^[0-9a-f]{40}$/u);
  assert.equal(expected.runtime,pin);
  const modes = ['isolated','grouped'];
  const results = {isolated:[],grouped:[]}, union = new Set(), summary = {};
  for (const mode of modes) {
    assert.equal(input[mode].revision,expected.revision,'candidate revision');
    assert.equal(input[mode].runtime,pin,'runtime pin');
  }
  for (const vm of ['reference','compiled']) {
    const {native,transcripts,runs} = input.isolated[vm];
    const grouped = input.grouped[vm];
    for (const mode of modes) {
      const report = mode==='isolated' ? native : grouped;
      assert.equal(report.vm,vm);
      assert.deepEqual(report.sourceHashes,expected[mode],`${mode} fingerprints`);
      assert.equal(digest(report.points.map(p=>[p.id,p.filename,p.line])),pointMap,'point map');
      assert.equal(digest(report.exclusions.map(e=>[e.filename,e.line,e.endLine,e.reason])),exclusions,'exclusions');
      const {points,...rest} = report;
      results[mode].push(rest);
    }
    assert.equal(digest(native.runs.map(r=>[r.suite,r.case,r.checks])),fixtures,'fixture census');
    const records = reconcile(native,transcripts);
    compareRecords(records,runs);
    compareRecords(records,grouped.runs);
    assert.deepEqual(grouped.points,native.points,'line flags');
    assert.deepEqual(grouped.exclusions,native.exclusions,'exclusions');
    const ids = new Set(records.flatMap(r=>r.hits));
    for (const id of ids) union.add(id);
    summary[vm]=summarize(native.points,ids);
    for (const report of [native,grouped]) {
      verifySummary(report,summary[vm]);
      assert.deepEqual(report.files,summary[vm].files,'per-file results');
    }
  }
  summary.merged=summarize(input.isolated.reference.native.points,union);
  for (const mode of modes) {
    const merged=input[mode].merged;
    verifySummary(merged,summary.merged);
    assert.deepEqual(merged.groups,summary.merged.groups,'core/UI union');
    assert.deepEqual(merged.results,results[mode],'merged evidence differs from evaluator reports');
  }
  return summary;
}

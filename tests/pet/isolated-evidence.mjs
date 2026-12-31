/** Optional evidence only. The authoritative host on disk is never edited. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseIsolated} from './isolated-record.mjs';

const sha = s => createHash('sha256').update(s).digest('hex');
const reviewed = '432c6835a00a47dfb162fa999228b7bab3d950b08d240c8aca2b067e771960f9';
export function observeHost(source) {
  assert.equal(sha(source), reviewed, 'review isolated host revision before capture');
  const signature = 'runCoverage(runtime, project, vm)';
  const call = 'const text=await typeLines(lines,{compiled:vm===\'compiled\',vfs});';
  for (const anchor of [signature,call]) assert.equal(source.split(anchor).length,2);
  return source.replace(signature,'runCoverage(runtime, project, vm, transcripts)')
    .replace(call,call+'\n    transcripts.push(text);');
}

export function reconcile(native, transcripts) {
  const {vm, runs, points, total, covered} = native;
  assert.ok(['reference','compiled'].includes(vm) && runs.length > 0);
  assert.equal(transcripts.length,runs.length);
  assert.equal(points.length,total);
  const names = new Set(), union = new Set(), records = [];
  for (const [i,row] of runs.entries()) {
    assert.equal(row.vm,vm);
    const record = parseIsolated(transcripts[i],row,total);
    assert.ok(!names.has(record.name),`duplicate ${record.name}`);
    names.add(record.name);
    for (const id of record.hits) union.add(id);
    records.push(record);
  }
  assert.equal(union.size,covered);
  for (const [id,point] of points.entries()) {
    assert.equal(point.id,id);
    assert.equal(point.covered,union.has(id),`native line mismatch: ${id}`);
  }
  return records;
}

// Record equality only; whole-report provenance and denominator checks are separate.
export function compareRecords(isolated, candidate) {
  assert.ok(Array.isArray(isolated) && isolated.length > 0);
  assert.deepEqual(candidate,isolated,'ordered fixture evidence differs');
}

export async function collectIsolated(runtime, project, vm) {
  assert.ok(['reference','compiled'].includes(vm));
  const dir = resolve(project,'tests/pet');
  const source = readFileSync(resolve(dir,'coverage-host.mjs'),'utf8');
  const observer = observeHost(source);
  const instrument = pathToFileURL(resolve(dir,'coverage-instrument.mjs')).href;
  const executable = observer.replace("'./coverage-instrument.mjs'",()=>JSON.stringify(instrument));
  const host = await import('data:text/javascript;base64,'+Buffer.from(executable).toString('base64'));
  const transcripts = [];
  const native = await host.runCoverage(runtime,project,vm,transcripts);
  assert.equal(native.sourceHashes['tests/pet/coverage-host.mjs'],reviewed);
  const runs = reconcile(native,transcripts);
  assert.equal(runs.length,97);
  assert.equal(runs.reduce((sum,r)=>sum+r.checks,0),763);
  return {native,transcripts,runs,hostHash:reviewed,observerHash:sha(observer),executableHash:sha(executable)};
}

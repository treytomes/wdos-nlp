/** Deterministic re-read of saved child outputs. Never launches a VM. */
import assert from 'node:assert/strict';
import {parseTiming} from './parse-timing.mjs';
import {measurementPlan,mergeReports} from './measurement-plan.mjs';
import {compareCoverage} from './compare-coverage.mjs';
import {compareRecords,reconcile} from './isolated-evidence.mjs';

export function readMeasurements(read,manifest) {
  return readThrough(read,manifest,manifest.plan.length);
}

// Validate every completed prefix before launching another expensive process.
export function readThrough(read,{id,scope,expected,plan,dirty},count) {
  assert.ok(Number.isInteger(count) && count>0 && count<=plan.length);
  assert.deepEqual(plan,measurementPlan(scope));
  if(scope==='full') assert.equal(dirty,false);
  const {revision,runtime}=expected;
  const arms={isolated:{revision,runtime},grouped:{revision,runtime}},measurements=[];
  for(const {vm,mode,starts} of plan.slice(0,count)) {
    const key=`${vm}-${mode}`;
    const exit=JSON.parse(read(key+'.exit.json'));
    assert.equal(exit.status,0);assert.equal(exit.signal,null);
    const timing=parseTiming(read(key+'.time'));
    const record=JSON.parse(read(key+'.json'));
    assert.deepEqual([record.id,record.scope,record.vm,record.mode,record.starts],[id,scope,vm,mode,starts]);
    const {native,hostHash,observerHash}=record;
    assert.match(observerHash,/^[a-f0-9]{64}$/u);
    const previous=measurements.find(a=>a.mode===mode);
    if(previous)assert.equal(previous.observerHash,observerHash,'observer drift');
    assert.equal(native.vm,vm);
    assert.equal(hostHash,expected[mode][`tests/pet/${mode==='isolated'?'':'grouped-'}coverage-host.mjs`]);
    assert.deepEqual(native.sourceHashes,expected[mode]);
    const raw=read(key+'.jsonl');assert.ok(raw.endsWith('\n'));
    const transcripts=raw.slice(0,-1).split('\n').map((line,i)=>{
      const item=JSON.parse(line);assert.equal(item.id,id);assert.equal(item.index,i);
      assert.ok(typeof item.text==='string' && item.text.length);return item.text;
    });
    assert.equal(transcripts.length,starts);
    if(mode==='isolated') {
      const observed=scope==='full'?native:{...native,total:native.points.length,covered:native.points.filter(p=>p.covered).length};
      arms.isolated[vm]={native,transcripts,runs:reconcile(observed,transcripts)};
    } else arms.grouped[vm]=native;
    measurements.push({vm,mode,starts:record.starts,hostHash,observerHash,...timing});
  }
  if(count<plan.length)return;
  if(scope==='layout') {
    for(const vm of ['reference','compiled']) {
      const {native,runs}=arms.isolated[vm], grouped=arms.grouped[vm];
      for(const report of [native,grouped]) assert.equal(report.focusedSuite,'console-layout');
      assert.equal(runs.length,4);assert.equal(runs.reduce((n,r)=>n+r.checks,0),49);
      assert.ok(runs.every(r=>r.suite==='console-layout'));
      compareRecords(runs,grouped.runs);
      assert.deepEqual(native.points,grouped.points);assert.deepEqual(native.exclusions,grouped.exclusions);
    }
    return {id,scope,measurements,partial:true,suite:'console-layout',fixturesPerVM:4,checksPerVM:49};
  }
  arms.isolated.merged=mergeReports(arms.isolated.reference.native,arms.isolated.compiled.native);
  arms.grouped.merged=mergeReports(arms.grouped.reference,arms.grouped.compiled);
  const coverage=compareCoverage(arms,expected);
  const wall=mode=>measurements.filter(m=>m.mode===mode).reduce((n,m)=>n+m.elapsedSeconds,0);
  return {id,scope,measurements,partial:false,coverage,isolatedMinusGroupedSeconds:wall('isolated')-wall('grouped')};
}

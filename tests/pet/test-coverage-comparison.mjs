import assert from 'node:assert/strict';
import {summarize} from './coverage-summary.mjs';
const names=['pet/z.lisp','pet/console-layout.lisp','pet/a.lisp'];
const points=Object.freeze([0,1,2,0,1,0,0].map((k,id)=>Object.freeze({id,filename:names[k],line:[11,6,1,3,5,2,9][id]})));
const hits=new Set([1,2,5]);
const actual=summarize(points,hits);
assert.deepEqual(actual,{covered:3,total:7,percent:42.86,groups:{core:{covered:2,total:5,percent:40},ui:{covered:1,total:2,percent:50}},files:[{filename:names[0],covered:1,total:4,uncovered:[3,9,11]},{filename:names[1],covered:1,total:2,uncovered:[5]},{filename:names[2],covered:1,total:1,uncovered:[]}]});
assert.deepEqual([...hits],[1,2,5]);
actual.files[0].uncovered.push(22);assert.deepEqual(summarize(points,hits).files[0].uncovered,[3,9,11]);
for(const all of [true,false]){
 const result=summarize(points,new Set(all?points.keys():[]));
 for(const group of [result,result.groups.core,result.groups.ui])assert.equal(group.percent,all?100:0);
 assert.equal(result.files.flatMap(f=>f.uncovered).length,all?0:7);
}
console.log('11 summary checks passed');

import {compareCoverage} from './compare-coverage.mjs';
// Run against a separately prepared full-format fixture, not a partial VM report.
export function exerciseComparison(input, expected) {
  const result = compareCoverage(input, expected);
  const mutations = [
    x => delete x.grouped.compiled,
    x => x.grouped.revision = 'f'.repeat(40),
    x => x.isolated.runtime = '0'.repeat(40),
    x => x.grouped.reference.focusedSuite = 'world',
    x => x.grouped.compiled.runs.pop(),
    x => x.grouped.reference.runs.reverse(),
    x => x.grouped.reference.runs[0].assertions.reverse(),
    x => x.grouped.reference.points[0].line++,
    x => x.grouped.reference.points[0].covered = !x.grouped.reference.points[0].covered,
    x => x.grouped.compiled.exclusions.pop(),
    x => x.grouped.reference.files[0].uncovered.push(123456),
    x => x.isolated.compiled.native.covered++,
    x => x.isolated.compiled.transcripts.pop(),
    x => x.isolated.reference.runs[0].checks++,
    x => x.grouped.compiled.sourceHashes['runtime/src/cog/kernel.js'] = 'x',
    x => delete x.grouped.reference.sourceHashes['tests/pet/fixture-policy.mjs'],
    x => x.grouped.merged.groups.ui.total++,
    x => x.isolated.merged.percent++,
    x => x.grouped.merged.results.reverse(),
    x => { for (const arm of [x.isolated.reference.native,x.grouped.reference]) arm.points[0].line++; },
    x => { for (const arm of [x.isolated.compiled.native,x.grouped.compiled]) arm.sourceHashes['/home/pet/model.lisp']='1'.repeat(64); },
    x => {
      for (const [name,a,b] of [['lab-geometry',963,972],['lab-gauges',972,963]]) {
        const ids=x.grouped.reference.runs.find(r=>r.name==='console-layout/'+name).hits;
        ids[ids.indexOf(a)]=b; ids.sort((left,right)=>left-right);
      }
    },
  ];
  for (const change of mutations) {
    const copy = structuredClone(input);
    change(copy);
    assert.throws(()=>compareCoverage(copy,expected),String(change));
  }
  console.log(mutations.length,'report corruptions rejected');
  return result;
}

import assert from 'node:assert/strict';
import {parseIsolated} from './isolated-record.mjs';
const row=Object.freeze({vm:'compiled',suite:'console-layout',case:'lab-geometry',checks:2,coveredLines:3});
const label='PASS  lab-geometry: (lab-panel  80 25)';
const input=['> > >   '+label,'  '+label,'','== RESULT: 2/2 checks passed ==','"/home/tests/pet/test-console-layout.lisp"','> (PET_COVERAGE 0 2 11)','> PET_COVERAGE_COMPLETE','> '];
const parse=(lines,r=row)=>parseIsolated(lines.join('\r\n'),r,12);
const expected={vm:row.vm,suite:row.suite,name:row.suite+'/'+row.case,checks:2,hits:[0,2,11],assertions:[label,label]};
assert.deepEqual(parse(input),expected);
assert.deepEqual(parse(input.with(5,'(PET_COVERAGE)'),{...row,coveredLines:0}),{...expected,hits:[]});
assert.notEqual(parse(input).hits,parse(input).hits);
let n=3;
for(const i of [0,1,3,4,5,6])for(const bad of [input.toSpliced(i,1),input.toSpliced(i,0,input[i]),input.toSpliced(i,0,'FAIL  stray'),input.slice(0,i)]){assert.throws(()=>parse(bad));n++;}
for(const ids of ['0 0 2','0 2 12','2 1 3','0 1 02','0 2  3','+0 1 2','0 1 2.0','0 1','0 1 2 3','0\t1 2','0 1 2 ']){assert.throws(()=>parse(input.with(5,`(PET_COVERAGE ${ids})`)));n++;}
for(const [i,x] of [[1,'PASS  lab-geometry: '],[1,'PASS  other: ok'],[3,'== RESULT: 1/2 checks passed =='],[4,'"/home/tests/pet/test-x.lisp"'],[6,'PET_COVERAGE_COMPLETE_BAD'],[7,'trailing']]){assert.throws(()=>parse(input.with(i,x)));n++;}
assert.throws(()=>parseIsolated(new String(input.join('\n')),row,12));console.log(n+1,'isolated parser checks passed');

import {reconcile, observeHost, compareRecords} from './isolated-evidence.mjs';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('coverage-host.mjs', import.meta.url), 'utf8');
assert.throws(() => observeHost(source + '\n'), /review/);
const native = {vm:row.vm, runs:[row], total:12, covered:3,
  points:Array.from({length:12}, (_,id)=>({id,covered:expected.hits.includes(id)}))};
const transcript = input.join('\n');
assert.deepEqual(reconcile(native,[transcript]),[expected]);
for (const texts of [[],[transcript,transcript],[transcript.replace('0 2 11','0 3 11')]])
  assert.throws(()=>reconcile(native,texts));
assert.throws(()=>reconcile({...native,runs:[row,row]},[transcript,transcript]));
const pair=[expected,{...expected,name:'console-layout/other',hits:[0,3,11]}];
compareRecords(pair,structuredClone(pair));
assert.throws(()=>compareRecords(pair,pair.map((r,i)=>({...r,hits:pair[1-i].hits}))));
assert.throws(()=>compareRecords(pair,pair.toReversed()));
assert.throws(()=>compareRecords(pair,[{...expected,assertions:[label,'changed']},pair[1]]));
assert.throws(()=>compareRecords([],[]));
console.log('Host drift, native reconciliation and equal-count substitution checks passed');

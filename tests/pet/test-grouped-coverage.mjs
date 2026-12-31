import {coveragePlan} from './fixture-policy.mjs';
import {decodeHits} from './coverage-hits.mjs';
import assert from 'node:assert/strict';
const sparse=['(IMPORTS)',,'(HITS1)'];
Object.setPrototypeOf(sparse,Object.assign(Object.create(Array.prototype),{1:'(HITS0)'}));
assert.throws(()=>decodeHits(sparse,2,1));
const fixtures=['lab-geometry','lab-gauges','lab-knowledge','lab-docks'];
assert.deepEqual(coveragePlan('console-layout',fixtures),[fixtures]);
for(const suite of ['new','instance-fault','simulation','console','console-fault','__proto__'])
  assert.deepEqual(coveragePlan(suite,fixtures),fixtures.map(x=>[x]));
for(const names of [[],fixtures.slice(1),fixtures.slice().reverse(),[...fixtures,'new'],[...fixtures,fixtures[0]]])
  assert.throws(()=>coveragePlan('console-layout',names));
assert.throws(()=>coveragePlan('reasoning',fixtures));
console.log('Sparse, isolation and fixture drift checks passed');
const valid=Object.freeze(['(IMPORTS 0 10)','(HITS0 2 10 11)','(HITS1)']);
const hit=decodeHits(valid,2,12);
assert.deepEqual(hit,[[0,2,10,11],[0,10]]);
const empty=decodeHits(['(IMPORTS)','(HITS0)','(HITS1)'],2,1);
assert.deepEqual(empty,[[],[]]);
assert.notEqual(empty[0],empty[1]);
let n=3;
for(const bad of ['(HITS0 2 2)','(HITS0 3 2)','(HITS0 12)','(HITS0 01)','(HITS0 2.0)','(HITS0 -1)','(HITS0  1)','(HITS0\t2)','(HITS0 )','(HITS0 0)\n','(HITS00 1)','(HITS1 1)','(IMPORTS 1)',' (HITS0)','(HITS0 3) junk',null,1]){
  assert.throws(()=>decodeHits([valid[0],bad,valid[2]],2,12));n++;
}
for(const bad of [null,{},[],Array(3),valid.slice(0,2),[...valid,valid[2]],['(IMPORTS 10 1)',...valid.slice(1)]]){
  assert.throws(()=>decodeHits(bad,2,12));n++;
}
for(const arg of [0,-1,1.5,Infinity,'2',Number.MAX_SAFE_INTEGER+1]){
  assert.throws(()=>decodeHits(valid,arg,12));assert.throws(()=>decodeHits(valid,2,arg));n+=2;
}
console.log(n,'cases passed');

// Keep the isolated control independent. Changes to shared mechanics require review.
import {readFileSync} from 'node:fs';
function compareSection(file, start, end) {
  function section(name) {
    const source = readFileSync(new URL(name, import.meta.url), 'utf8');
    const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
    assert.ok(first >= 0 && last > first, `review ${name}: ${start}`);
    return source.slice(first, last).trim();
  }
  assert.equal(section(file.replace('coverage', 'grouped-coverage')), section(file), start);
}
compareSection('coverage-host.mjs', 'const load=', 'for(const name of');
compareSection('coverage-host.mjs', 'const modules=', ']]) {');
compareSection('coverage-host.mjs', 'covered:covered.size', '};\n}');
compareSection('run-coverage.mjs', 'const merged=', 'console.log(`Merged:');
console.log('Coverage staging, denominator, suite inventory and report parity passed');

import {sequence} from './coverage-hits.mjs';
const cases=Object.freeze(['a','b'].map((name,i)=>Object.freeze({name,checks:i+1})));
const labels=['PASS  a: x','PASS  b: y','PASS  b: z'];
const tags=['(IMPORTS 1)','(HITS0)','(HITS1 2 11)'];
const lines=[tags[0],labels[0],tags[1],...labels.slice(1),tags[2],'== RESULT: 3/3 checks passed ==','"/home/tests/pet/test-x.lisp"','(PET_COVERAGE)','PET_COVERAGE_COMPLETE'];
const one=[labels[0],'== RESULT: 1/1 checks passed ==',lines[7],'(PET_COVERAGE 2 9)',lines[9]];
let checked=0;
for(const [input,expected,plan] of [[lines,{tags,labels},cases],[one,{tags:['(IMPORTS)','(HITS0 2 9)'],labels:labels.slice(0,1)},cases.slice(0,1)]]){
 const parse=x=>sequence(Object.freeze(x),'x',plan);
 assert.deepEqual(parse(input),expected);checked++;
 for(let i=0;i<input.length;i++)for(const bad of [input.toSpliced(i,1),input.toSpliced(i,0,input[i]),input.slice(0,i),input.toSpliced(i,0,'(HITS99')]){assert.throws(()=>parse(bad));checked++;}
}
for(const [i,x] of [[0,'(IMPORTS 01)'],[1,'PASS  b: z'],[2,'(HITS00)'],[5,'(HITS1  1)'],[6,'== RESULT: 3/4 checks passed =='],[7,'"/home/tests/pet/test-y.lisp"'],[8,'(PET_COVERAGE 1)'],[9,'PET_COVERAGE_COMPLETE_BAD'],[10,'late']]){assert.throws(()=>sequence(lines.toSpliced(i,1,x),'x',cases));checked++;}
assert.throws(()=>sequence(lines.toSpliced(2,2,lines[3],lines[2]),'x',cases));console.log(checked+1,'sequence controls passed');

const reasoningSource = readFileSync(new URL('test-reasoning.lisp', import.meta.url), 'utf8');
const reasoningNames = [...reasoningSource.matchAll(/^\(define-test\s+(\S+)/gmu)].map(m => m[1]);
const reasoning = coveragePlan('reasoning', reasoningNames);
assert.deepEqual(reasoning.map(g => g.length), [4,4,4,4,1,1,1,1,1]);
assert.deepEqual(reasoning.slice(-4), [
  ['remove-entry-first'], ['remove-retention-first'], ['improvement-no-eat'], ['stale-affordance'],
]);
console.log('Expensive reasoning cases remain isolated');

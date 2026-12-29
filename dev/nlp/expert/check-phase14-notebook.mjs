/** Actual both-VM standalone diagram selection, without changing historical46 checks. */
import assert from 'node:assert/strict';
import {project} from './phase7-common.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2);
for(const vm of ['reference','compiled']){
  const text=await runTranscript(process.env.WDOS_ROOT,project,vm,
    ['(run-file "/home/tests/expert/test/test-phase14-notebook.lisp")']);
  assert.ok(!/^\s*(?:error:|FAIL\b)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(summaries[0][1],'18',text);assert.equal(summaries[0][2],'18',text);
  console.log(`${vm}/phase14 notebook diagrams: 18/18 checks pass`);
}
console.log('phase14 notebook diagram selection: 36/36 actual-VM checks pass');

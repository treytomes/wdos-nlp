/** Actual reference/compiled VMs, injected finite string ports, no native input. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);
const runtime=resolve(process.env.WDOS_ROOT);
const selected=process.argv.slice(2);
assert.ok(selected.length===0||(selected.length===2&&selected[0]==='--vm'&&
  ['reference','compiled'].includes(selected[1])));
for(const vm of selected.length?[selected[1]]:['reference','compiled']) {
  const text=await runTranscript(runtime,project,vm,
    ['(run-file "/home/tests/expert/test/test-phase13-protocol.lisp")']);
  assert.ok(!/^\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(summaries[0][1],'46',text);
  assert.equal(summaries[0][2],'46',text);
  console.log(`${vm}/phase13 protocol: ${summaries[0][1]}/${summaries[0][2]} checks pass`);
}

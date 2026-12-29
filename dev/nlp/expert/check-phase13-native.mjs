/** Injected trusted adapters in both actual VMs; not live/native Tauri evidence. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT);
for(const vm of ['reference','compiled']) {
  const text=await runTranscript(wdos,project,vm,
    ['(run-file "/home/tests/expert/test/test-phase13-native.lisp")']);
  assert.ok(!/^\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);assert.equal(summaries[0][1],'39',text);
  assert.equal(summaries[0][2],'39',text);
  console.log(`${vm}/phase13 native adapter: ${summaries[0][1]}/${summaries[0][2]} checks pass; injected only`);
}

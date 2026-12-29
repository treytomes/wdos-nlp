/** Scoped runtime regression from the final immutable runtime, with no Tauri launch. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=resolve(process.env.WDOS_ROOT);
checkPhase12Runtime(root);
const before=runtimeInputs(root);
const r=spawnSync(process.execPath,[resolve(root,'tools/paces-run.mjs'),'--module','net','--module','manual-net'],
  {cwd:root,encoding:'utf8',timeout:90000,maxBuffer:1048576});
assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
assert.match(r.stdout,/39 net checks passed, 0 failed/u);
assert.match(r.stdout,/3 passed, 0 failed, 0 skipped/u);
assert.deepEqual(runtimeInputs(root),before);
console.log('phase12 runtime network: 42/42 net/manual checks pass from the final immutable runtime; no Tauri launch');

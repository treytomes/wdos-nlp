/** Current Phase12 pin, with explicit historical compatibility for existing focused cases. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
export function checkPhase12Runtime(root,{legacy=false}={}) {
  const digest=hash(readFileSync(resolve(root,'runtime-snapshot.json')));
  const current=json('phase12-pins.json').runtimeManifestSha256;
  const historical=json('phase11-pins.json').runtimeManifestSha256;
  assert.ok(digest===current||(legacy&&digest===historical),
    'Phase12 requires its final frozen runtime (or the explicitly permitted historical pin)');
  runtimeInputs(root);
  return digest===current?'phase12-final':'phase11-historical';
}

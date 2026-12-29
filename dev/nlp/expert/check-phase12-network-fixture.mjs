/** Real loopback faults through a compiled VM, with an injected Node bridge. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {createNetworkFixture} from './network-fixture.mjs';
import {fixtureVm} from './fixture-vm.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-network-fixture-');
const fixture=await createNetworkFixture({ttlMs:60000});
try {
  const {vfs,net,load}=await fixtureVm(wdos,project);
  const {typeLines}=await load('tools/cog-transcripts.mjs');
  const text=await typeLines([
    '(require "/home/tests/expert/examples/provider-network-acceptance.lisp")',
    `(expert-provider-network-acceptance! #t ${JSON.stringify(fixture.base)} (current-output-port))`,
    '(list %expert-session-owner (expert-base-claims))',
  ],{compiled:true,vfs,lib:true});
  writeFileSync(resolve(out,'compiled.txt'),text);
  assert.ok(!/error:|FAILED/u.test(text),text);
  assert.match(text,/Native network acceptance: 46 checks passed; loopback only\./u);
  assert.ok(text.includes('(#f ())'),text);
  assert.equal(net.openHandles,0);assert.equal(net.openConnections,0);
  console.log(`compiled: 46 loopback redirect/timeout/fault/recovery checks and cleanup pass; ${out}`);
  console.log('Injected Node transport, not physical Tauri; no credentials/public HTTP.');
} finally {await fixture.close();}
console.log('phase12 network fixture model: 46/46 counted checks pass; Node loopback bridge, not native Tauri');

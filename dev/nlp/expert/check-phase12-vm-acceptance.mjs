/** The exact user-run finite acceptance, both actual VMs + source-free compiled CLI. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,cpSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runTranscript} from './vm-host.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),evidence=mkdtempSync('/tmp/opencode/expert-vm-acceptance-');
const entry='/home/tests/expert/examples/provider-acceptance.lisp';
for(const vm of ['reference','compiled']) {
  const text=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(display "QUIET_IMPORT_END") (newline)',
    `(run-file "${entry}")`,
    `(run-file "${entry}")`,
    '(list %expert-session-owner (expert-base-claims))',
  ]);
  writeFileSync(resolve(evidence,vm+'.txt'),text);
  assert.ok(!/error:|FAIL/u.test(text),text);
  assert.ok(!text.split('QUIET_IMPORT_END')[0].includes('Canned acceptance:'),text);
  const summaries=[...text.matchAll(/Phase12 canned acceptance: (\d+) checks passed; no live HTTP\./gu)];
  assert.equal(summaries.length,2,text);
  assert.equal(summaries[0][1],'56',text);
  assert.equal(summaries[1][1],'56',text);
  assert.equal((text.match(/Cleanup complete;/gu)??[]).length,2,text);
  assert.ok(text.includes('(#f ())'),text);
  console.log(`${vm}: repeated finite acceptance, ${summaries[0][1]} checks/run; quiet import and cleanup pass`);
  const failure=await runTranscript(wdos,project,vm,[
    `(guard (e ((error-object? e) (display "EXPECTED_FIXTURE_FAILURE") (newline))) (run-file "${entry}"))`,
    '(list %expert-session-owner (expert-base-claims))',
  ],false,{'/home/tests/expert/examples/provider-ip.json':'{"success":false}'});
  writeFileSync(resolve(evidence,vm+'-failure.txt'),failure);
  assert.ok(failure.includes('EXPECTED_FIXTURE_FAILURE'),failure);
  assert.ok(failure.includes('(#f ())'),failure);
  assert.ok(!failure.includes('checks passed;'),failure);
  assert.ok(!failure.includes('Cleanup complete;'),failure);
  const ownership=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(define acceptance-caller (expert-session-open))',
    '(expert-session-assert! acceptance-caller "keep(a,b)")',
    `(guard (e ((error-object? e) (display "EXPECTED_OWNER_REFUSAL") (newline))) (run-file "${entry}"))`,
    '(list (eq? acceptance-caller %expert-session-owner) (expert-session-history-count acceptance-caller) (map car (expert-base-claims)))',
    '(expert-session-close! acceptance-caller)',
  ]);
  writeFileSync(resolve(evidence,vm+'-ownership.txt'),ownership);
  assert.ok(ownership.includes('EXPECTED_OWNER_REFUSAL'),ownership);
  assert.ok(ownership.includes('(#t 1 (("a" keep "b")))'),ownership);
  assert.ok(!ownership.includes('checks passed;'),ownership);
  console.log(`${vm}: failure unwinds owned session; foreign owner/data remain untouched`);
}
const stage=mkdtempSync('/tmp/opencode/expert-vm-acceptance-cli-');
cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
cpSync(resolve(project,'tests/expert'),resolve(stage,'tests/expert'),{recursive:true});
writeFileSync(resolve(stage,'init.lisp'),'(run-file "tests/expert/examples/provider-acceptance.lisp")\n');
const r=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),stage],{encoding:'utf8',timeout:60000});
assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,'');
writeFileSync(resolve(evidence,'cli.txt'),r.stdout);
assert.match(r.stdout,/Phase12 canned acceptance: 56 checks passed; no live HTTP\./u);
assert.ok(r.stdout.endsWith('Cleanup complete; live Tauri networking remains untested.\n'),r.stdout);
console.log(`compiled source-free CLI acceptance passes; ${evidence}`);
console.log('phase12 VM acceptance: 280/280 counted program checks pass (224 VM +56 CLI); ancillary refusal/ownership checks pass');

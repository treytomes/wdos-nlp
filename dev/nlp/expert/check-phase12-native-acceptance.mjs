/** Model the user-run native card without live HTTP, personal Tauri or credentials. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {runTranscript} from './vm-host.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-native-card-model-');
const entry='/home/tests/expert/examples/provider-native-acceptance.lisp';
const adapter=`(lambda (p t) (%svc-map "ok" #t "status" 200 "json"
  (if (equal? (%svc-get p "method") "LOCAL") (%svc-map "name" "acceptance-user")
    (%svc-map "results" (vector (%svc-map "id" 2988507 "name" "Paris" "country" "France"
      "latitude" 48.85341 "longitude" 2.3488))))))`;
for(const vm of ['reference','compiled']) {
  const text=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(display "QUIET_NATIVE_IMPORT_END") (newline)',
    `(expert-provider-native-acceptance! #t "2026-12-19" (current-output-port) ${adapter})`,
    `(expert-provider-native-acceptance! #t "2026-12-19" (current-output-port) ${adapter})`,
    '(list %expert-session-owner (expert-base-claims))',
    '(guard (e ((error-object? e) (display "UNSUPPORTED_HOST_REFUSED") (newline))) (expert-provider-native-acceptance! #f "2026-12-19" (current-output-port)))',
  ]);
  writeFileSync(resolve(out,vm+'.txt'),text);
  assert.ok(!/error:|FAIL/u.test(text),text);
  assert.ok(!text.split('QUIET_NATIVE_IMPORT_END')[0].includes('Native acceptance:'),text);
  assert.equal((text.match(/Native provider acceptance: 30 checks passed; injected transport, not live evidence\./gu)??[]).length,2,text);
  assert.ok(text.includes('(#f ())'),text);assert.ok(text.includes('UNSUPPORTED_HOST_REFUSED'),text);
  const failure=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    `(guard (e ((error-object? e) (display "EXPECTED_NETWORK_REFUSAL") (newline)))
      (expert-provider-native-acceptance! #t "2026-12-19" (current-output-port)
        (lambda (p t) (if (equal? (%svc-get p "method") "LOCAL")
          (%svc-map "ok" #t "status" 200 "json" (%svc-map "name" "acceptance-user"))
          (%svc-map "ok" #f "status" 503)))))`,
    '(list %expert-session-owner (expert-base-claims))',
  ]);
  writeFileSync(resolve(out,vm+'-refusal.txt'),failure);
  assert.ok(failure.includes('EXPECTED_NETWORK_REFUSAL'),failure);
  assert.ok(failure.includes('(#f ())'),failure);
  assert.ok(!failure.includes('30 checks passed;'),failure);
  console.log(`${vm}: repeated 30-check injected native-card model, quiet import, host refusal and network-failure cleanup pass`);
}
console.log(`No live HTTP or Tauri launch was performed; ${out}`);
console.log('phase12 native acceptance model: 120/120 counted program checks pass; injected transports only');

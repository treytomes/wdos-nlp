/** Credential safety and keyed native-card model; dummy keys, no live HTTP or Tauri. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {runTranscript} from './vm-host.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-native-keyed-model-');
const entry='/home/tests/expert/examples/provider-native-geocode.lisp';
const secret='dummy-private-key-123456',ignored='dummy-ignored-carto-7890';
const reply=[{osm_type:'way',osm_id:501,name:'Tour Eiffel',lat:'48.8584',lon:'2.2945',
  address:{city:'Paris',country:'France'}}];
const files={'/home/dummy.env':`GEOCODE_MAPS_API_KEY="${secret}"\nCARTO_BASEMAP_KEY="${ignored}"\n`,
  '/home/keyed-reply.json':JSON.stringify(reply)};
const adapter=`(lambda (p t) (unless (string-search (%svc-get (%svc-get p "request") "url") "${secret}")
  (error "model missing keyed request")) (%svc-map "ok" #t "status" 200 "json"
    (json-read (%svc-file-text "/home/keyed-reply.json"))))`;
for(const vm of ['reference','compiled']) {
  const text=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(display "QUIET_KEYED_IMPORT_END") (newline)',
    `(expert-provider-native-geocode! #t "2026-12-19" "/home/dummy.env" (current-output-port) ${adapter})`,
    `(expert-provider-native-geocode! #t "2026-12-19" "/home/dummy.env" (current-output-port) ${adapter})`,
    '(list %expert-session-owner (expert-base-claims))',
  ],false,files);
  writeFileSync(resolve(out,vm+'.txt'),text);
  assert.ok(!/error:|FAIL/u.test(text),text);
  assert.ok(!text.split('QUIET_KEYED_IMPORT_END')[0].includes('Native keyed geocode:'),text);
  assert.equal((text.match(/Native keyed geocode acceptance: 26 checks passed; injected transport, not live evidence\./gu)??[]).length,2,text);
  assert.ok(text.includes('(#f ())'),text);
  assert.ok(!text.includes(secret)&&!text.includes(ignored),'dummy credential leaked');
  const failure=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(guard (e ((error-object? e) (display "EXPECTED_KEYED_HOST_REFUSAL") (newline))) (expert-provider-native-geocode! #f "2026-12-19" "/home/not-present.env" (current-output-port)))',
    `(guard (e ((error-object? e) (display "EXPECTED_KEYED_HTTP_REFUSAL") (newline)))
      (expert-provider-native-geocode! #t "2026-12-19" "/home/dummy.env" (current-output-port)
        (lambda (p t) (%svc-map "ok" #f "status" 403 "error" "${secret}"))))`,
    '(list %expert-session-owner (expert-base-claims))',
  ],false,files);
  writeFileSync(resolve(out,vm+'-refusal.txt'),failure);
  assert.ok(failure.includes('EXPECTED_KEYED_HOST_REFUSAL'),failure);
  assert.ok(failure.includes('EXPECTED_KEYED_HTTP_REFUSAL'),failure);
  assert.ok(failure.includes('(#f ())'),failure);
  assert.ok(!failure.includes('26 checks passed;'),failure);
  assert.ok(!failure.includes(secret)&&!failure.includes(ignored),'dummy refusal leaked credential');
  console.log(`${vm}: repeated 26-check keyed model, redaction, host refusal and HTTP-failure cleanup pass`);
}
console.log(`Dummy credential fixtures only; no live HTTP or Tauri launch; ${out}`);
console.log('phase12 native keyed model: 104/104 counted program checks pass; dummy keys and injected transports only');

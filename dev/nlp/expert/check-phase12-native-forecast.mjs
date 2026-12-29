/** Model the exact native forecast workflow, with 24-row fixtures and no live HTTP. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {runTranscript} from './vm-host.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-native-forecast-model-');
const entry='/home/tests/expert/examples/provider-native-forecast.lisp';
const times=Array.from({length:24},(_,i)=>`2026-12-19T${String(i).padStart(2,'0')}:00`);
const temperature={latitude:48.85,longitude:2.35,timezone:'Europe/Paris',utc_offset_seconds:3600,
  hourly:{time:times,temperature_2m:times.map((_,i)=>i/2)},hourly_units:{temperature_2m:'°C'}};
const rain={latitude:48.85,longitude:2.35,timezone:'Europe/Paris',utc_offset_seconds:3600,
  hourly:{time:times,precipitation:times.map((_,i)=>i%3?0:0.5)},hourly_units:{precipitation:'mm'}};
const geo={results:[{id:2988507,name:'Paris',country:'France',latitude:48.85341,longitude:2.3488}]};
const files={'/home/native-geo.json':JSON.stringify(geo),'/home/native-temperature.json':JSON.stringify(temperature),
  '/home/native-rain.json':JSON.stringify(rain)};
const adapter=`(lambda (p t) (%svc-map "ok" #t "status" 200 "json"
  (json-read (%svc-file-text (cond ((string-search (%svc-get p "url") "/v1/search?") "/home/native-geo.json")
    ((string-search (%svc-get p "url") "hourly=temperature_2m") "/home/native-temperature.json")
    (else "/home/native-rain.json"))))))`;
for(const vm of ['reference','compiled']) {
  const text=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    '(display "QUIET_FORECAST_IMPORT_END") (newline)',
    `(expert-provider-native-forecast! #t "2026-12-19" (current-output-port) ${adapter})`,
    `(expert-provider-native-forecast! #t "2026-12-19" (current-output-port) ${adapter})`,
    '(list %expert-session-owner (expert-base-claims))',
    '(guard (e ((error-object? e) (display "UNSUPPORTED_FORECAST_HOST_REFUSED") (newline))) (expert-provider-native-forecast! #f "2026-12-19" (current-output-port)))',
  ],false,files);
  writeFileSync(resolve(out,vm+'.txt'),text);
  assert.ok(!/error:|FAIL/u.test(text),text);
  assert.ok(!text.split('QUIET_FORECAST_IMPORT_END')[0].includes('Native forecast:'),text);
  assert.equal((text.match(/Native forecast acceptance: 36 checks passed; injected transport, not live evidence\./gu)??[]).length,2,text);
  assert.ok(text.includes('(#f ())'),text);assert.ok(text.includes('UNSUPPORTED_FORECAST_HOST_REFUSED'),text);
  const failure=await runTranscript(wdos,project,vm,[
    `(require "${entry}")`,
    `(guard (e ((error-object? e) (display "EXPECTED_FORECAST_FAILURE") (newline)))
      (expert-provider-native-forecast! #t "2026-12-19" (current-output-port)
        (lambda (p t) (if (string-search (%svc-get p "url") "/v1/search?")
          (%svc-map "ok" #t "status" 200 "json" (json-read (%svc-file-text "/home/native-geo.json")))
          (%svc-map "ok" #f "status" 503)))))`,
    '(list %expert-session-owner (expert-base-claims))',
  ],false,files);
  writeFileSync(resolve(out,vm+'-refusal.txt'),failure);
  assert.ok(failure.includes('EXPECTED_FORECAST_FAILURE'),failure);
  assert.ok(failure.includes('(#f ())'),failure);
  assert.ok(!failure.includes('36 checks passed;'),failure);
  console.log(`${vm}: repeated 36-check native forecast model, quiet import, host refusal and partial-acquisition cleanup pass`);
}
console.log(`No live HTTP or Tauri launch was performed; ${out}`);
console.log('phase12 native forecast model: 144/144 counted program checks pass; injected transports only');

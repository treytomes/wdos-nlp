/** Explicit opt-in public-landmark live check; no raw replies, keys, or request URLs are recorded. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readProviderCredentials,prepareGeocodeSearch,providerTransport} from './provider-host.mjs';
import {runTranscript} from './vm-host.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
const args=process.argv.slice(2);
assert.ok(args.length===3 && args[0]==='--live' && args[1]==='--env',
  'usage: WDOS_ROOT=FROZEN-RUNTIME node dev/nlp/expert/live-geocode.mjs --live --env ABSOLUTE-PATH');
assert.ok(process.env.WDOS_ROOT, 'explicit frozen WDOS_ROOT required');
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
const pins=JSON.parse(readFileSync(new URL('./phase11-pins.json',import.meta.url),'utf8'));
assert.equal(createHash('sha256').update(readFileSync(resolve(wdos,'runtime-snapshot.json'))).digest('hex'),
  pins.runtimeManifestSha256,'runtime snapshot must match the qualified manifest');
const prepared=prepareGeocodeSearch('Eiffel Tower',readProviderCredentials(args[2]));
const reply=await providerTransport(prepared,10);
console.log(JSON.stringify({provider:'geocode.maps.co/search',ok:reply.ok,status:reply.status,
  results:Array.isArray(reply.json)?reply.json.length:0}));
assert.ok(reply.ok && Array.isArray(reply.json) && reply.json.length, 'live provider did not supply a result');
const stamp=new Date().toISOString().slice(0,10);
const text=await runTranscript(wdos,project,'compiled',[
  '(require "/home/nlp/expert/services/providers.lisp")',
  '(define live-decl (expert-provider-declaration (expert-service-read (%svc-file-text "/home/nlp/expert/services/providers/geocode.grfon"))))',
  '(define live-json (json-read (%svc-file-text "/home/live-reply.json")))',
  '(define live-session (expert-session-open))',
  `(expert-service-admit! live-session live-decl "search" live-json (%svc-map "q" "Eiffel Tower") #f ${JSON.stringify(stamp)})`,
  '(define live-count (length (expert-base-claims)))',
  '(define live-history (expert-session-history-count live-session))',
  '(expert-session-undo! live-session)',
  '(list (> live-count 0) (= live-history 1) (null? (expert-base-claims)))',
  '(expert-session-close! live-session)',
],false,{'/home/live-reply.json':JSON.stringify(reply.json)});
// Do not print a failure transcript containing any untrusted response.
assert.ok(!/error:|FAIL/u.test(text) && text.includes('(#t #t #t)'), 'compiled admission/history/undo failed');
assert.deepEqual(runtimeInputs(wdos),before,'runtime inputs changed during the live check');
console.log('compiled memory-only mapping, one history group and complete undo: pass');
console.log('This host HTTP check is not compiled-Tauri network certification.');

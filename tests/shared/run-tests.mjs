/** Current-runtime extraction regression. Historical frozen auditors stay intact. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTranscript } from '../../dev/nlp/expert/vm-host.mjs';

const project = resolve(fileURLToPath(new URL('../..', import.meta.url)));
assert.ok(process.env.WDOS_ROOT, 'explicit WDOS_ROOT required');
const wdos = resolve(process.env.WDOS_ROOT);
const oracles = JSON.parse(readFileSync(resolve(project, 'dev/nlp/expert/phase11-oracles.json'), 'utf8'));
const corpus = JSON.parse(readFileSync(resolve(project, 'dev/nlp/expert/phase11-corpus.json'), 'utf8'));
const ascii = x => JSON.stringify(x).replace(/[\u007f-\uffff]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
for (const vm of ['reference', 'compiled']) {
  const lines = ['(require "/home/nlp/expert/services/init.lisp")'], extra = {};
  for (const name of ['geocode', 'ipwhois', 'openmeteo']) {
    lines.push(`(define %p11-${name} (expert-service-resolve
      (expert-service-read (%svc-file-text "/home/nlp/expert/services/documents/${name}.grfon"))))`);
  }
  extra['/home/expected.json'] = ascii({
    'geocode/resolved': oracles.records['geocode/resolved'],
    'ipwhois/resolved': oracles.records['ipwhois/resolved'], schema: oracles.records.schema,
  });
  lines.push('(define %p11-expected (json-read (%svc-file-text "/home/expected.json")))',
    `(define %p11-expected-open (json-read ${JSON.stringify(ascii({...oracles.records['openmeteo/resolved'], endpoints: {}}))}))`);
  for (const [name, endpoint] of Object.entries(oracles.records['openmeteo/resolved'].endpoints)) {
    extra['/home/endpoint-' + name + '.json'] = ascii(endpoint);
    lines.push(`(hash-table-set! (%svc-get %p11-expected-open "endpoints") "${name}"
      (json-read (%svc-file-text "/home/endpoint-${name}.json")))`);
  }
  for (const name of ['geocode', 'ipwhois', 'openmeteo']) {
    lines.push(`(define %p11-again-${name} (expert-service-resolve
      (expert-service-read (expert-service-write %p11-${name}))))`);
  }
  extra['/home/tests/expert/test/phase11-bad-services/a.grfon'] = 'endpoints:{e:{path:/}}';
  extra['/home/tests/expert/test/phase11-bad-services/z.grfon'] = 'unknown:1;endpoints:{e:{path:/}}';
  extra['/home/tests/expert/test/phase11-empty-services/README.txt'] = 'no documents';
  lines.push('(run-file "/home/tests/expert/test/test-phase11-documents.lisp")');
  const docs = await runTranscript(wdos, project, vm, lines, false, extra);
  assert.doesNotMatch(docs, /FAIL|unexpected error|error:/u);
  assert.match(docs, /== RESULT: 53\/53 checks passed ==/u);
  const providers = await runTranscript(wdos, project, vm,
    ['(run-file "/home/tests/expert/test/test-phase12-providers.lisp")'], false, {
      '/home/env-good': 'GEOCODE_MAPS_API_KEY="dummy-key"\nCARTO_BASEMAP_KEY=ignored\n',
      '/home/env-absent': 'OTHER=value\n',
      '/home/env-duplicate': 'GEOCODE_MAPS_API_KEY=a\nGEOCODE_MAPS_API_KEY=b\n',
      '/home/env-command': 'GEOCODE_MAPS_API_KEY="$(evil)"\n',
      '/home/phase12-geocode.json': JSON.stringify(corpus.cases.find(c => c.document === 'geocode').reply),
      '/home/phase12-weather.json': JSON.stringify(corpus.cases.find(c => c.document === 'openmeteo').reply),
      '/home/phase12-ip.json': JSON.stringify(corpus.cases.find(c => c.document === 'ipwhois').reply),
    });
  assert.doesNotMatch(providers, /FAIL|unexpected error|error:/u);
  assert.match(providers, /== RESULT: 112\/112 checks passed ==/u);
  console.log(`${vm}: 53 GRFON/schema + 112 provider/credential checks pass`);
}

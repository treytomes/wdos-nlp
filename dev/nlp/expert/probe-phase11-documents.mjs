/** Development probe: preserve both VM results; independent pinned oracles only. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
const output=mkdtempSync('/tmp/opencode/expert-phase11-doc-probe-');
const o=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-oracles.json')));
const ascii=x=>JSON.stringify(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const result=await Promise.allSettled(['reference','compiled'].map(async vm=>{
  const extra={'/home/expected.json':ascii(o.records)};
  const lines=['(require "/home/nlp/expert/services/document.lisp")',
    '(define expected (json-read (%svc-file-text "/home/expected.json")))',
    ...['geocode','ipwhois','openmeteo'].flatMap(name=>[
      `(define text-${name} (%svc-file-text "/home/nlp/expert/services/documents/${name}.grfon"))`,
      `(define raw-${name} (expert-service-read text-${name}))`,
      `(define doc-${name} (expert-service-resolve raw-${name}))`,
      `(unless (%svc-equal doc-${name} (%svc-get expected "${name}/resolved")) (error "${name} independent map mismatch"))`,
      `(define written-${name} (expert-service-write doc-${name}))`,
      `(define again-${name} (expert-service-read written-${name}))`,
      `(unless (%svc-equal doc-${name} (expert-service-resolve again-${name})) (error "${name} roundtrip mismatch"))`,
      `(display "${name} OK") (newline)`]),
    '(unless (%svc-equal (expert-service-schema) (%svc-get expected "schema")) (error "schema mismatch"))',
    '(display "P11 DOC END") (newline)'];
  // Complete oracle is >64KiB: seed per-document maps separately instead.
  delete extra['/home/expected.json'];
  extra['/home/expected.json']=ascii({...Object.fromEntries(['geocode','ipwhois'].map(n=>[n+'/resolved',o.records[n+'/resolved']])),
    schema:o.records.schema});
  const idx=lines.findIndex(s=>s.includes('openmeteo independent'));
  const open=o.records['openmeteo/resolved'];
  const comparison=[];
  for(const [name,value] of Object.entries(open.endpoints)) {
    extra['/home/endpoint-'+name+'.json']=ascii(value);
    comparison.push(`(unless (%svc-equal (%svc-get (%svc-get doc-openmeteo "endpoints") "${name}") (json-read (%svc-file-text "/home/endpoint-${name}.json"))) (error "openmeteo ${name} mismatch"))`);
  }
  lines.splice(idx,1,...comparison);
  const text=await runTranscript(wdos,project,vm,lines,false,extra);
  writeFileSync(resolve(output,vm+'.stdout'),text);
  assert.ok(text.includes('P11 DOC END'),text);assert.ok(!/error:|warning:|mismatch/iu.test(text),text);
  console.log(vm+' documents/schema/roundtrips OK');
}));
writeFileSync(resolve(output,'runtime.json'),JSON.stringify(before)+'\n');
assert.deepEqual(runtimeInputs(wdos),before);
console.log('probe artifacts '+output);
for(const r of result)if(r.status==='rejected')throw r.reason;

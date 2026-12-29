/** Three independent 22-fact mappings, both actual VMs; development evidence retained. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
const corpus=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-corpus.json')));
const oracles=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-oracles.json')));
const output=mkdtempSync('/tmp/opencode/expert-phase11-reply-probe-');
const ascii=x=>JSON.stringify(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const settled=await Promise.allSettled(['reference','compiled'].map(async vm=>{
  const extra={},lines=['(require "/home/nlp/expert/services/init.lisp")'];
  for(const c of corpus.cases){
    extra['/home/'+c.id+'.json']=ascii(c);
    extra['/home/'+c.id+'-oracle.json']=ascii(oracles.records[c.id]);
    lines.push(`(define c (json-read (%svc-file-text "/home/${c.id}.json")))`,
      `(define raw (expert-service-read (%svc-file-text "/home/nlp/expert/services/documents/${c.document}.grfon")))`,
      '(define decl (expert-service-resolve raw))',
      `(define mapped (expert-service-map decl "${c.endpoint}" (%svc-get c "reply") (%svc-get c "asked") #() #f))`,
      `(unless (%svc-get mapped "ok") (error (%svc-get mapped "error")))`,
      '(unless (%svc-equal (%svc-get mapped "facts") (%svc-get c "expectedFacts")) (error "independent mapped facts mismatch"))',
      `(define original (json-read (%svc-file-text "/home/${c.id}-oracle.json")))`,
      '(unless (%svc-equal (%svc-get mapped "skipped") (%svc-get original "skipped")) (error "independent skips mismatch"))',
      `(display "${c.id} OK") (newline)`);
  }
  lines.push('(display "P11 REPLY END") (newline)');
  const text=await runTranscript(wdos,project,vm,lines,false,extra);
  writeFileSync(resolve(output,vm+'.stdout'),text);
  assert.ok(text.includes('P11 REPLY END')&&!/error:|warning:|mismatch/iu.test(text),text);
  console.log(vm+' 22 exact facts/skips OK');
}));
assert.deepEqual(runtimeInputs(wdos),before);console.log('reply probe '+output);
for(const r of settled)if(r.status==='rejected')throw r.reason;

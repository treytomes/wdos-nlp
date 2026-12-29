/** Actual compiled CLI, disposable read-only home, no .env or real network. */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
checkPhase12Runtime(wdos,{legacy:true});
const output=mkdtempSync('/tmp/opencode/expert-phase12-cli-');
const prelude='(require "/home/nlp/expert/services/cli.lisp")\n';
const cases=[
  {name:'quiet-import',source:prelude,expected:''},
  {name:'local-main',source:prelude+
    '(define out (open-output-string)) (define err (open-output-string))\n'+
    '(define result (expert-provider-main \'("--providers" "/home/nlp/expert/services/providers" "--current-user" "test-user" "--day" "2026-12-18" "--online") (open-input-string "has-user-name(session,?n)\\n/undo\\n/exit\\n") out err))\n'+
    '(unless (and (eq? result \'quit) (string-search (get-output-string out) "has-user-name(\\\"session\\\",\\\"test-user\\\")") (string-search (get-output-string out) "undone") (string=? (get-output-string err) "") (not %expert-session-owner)) (error "local main refused"))\n'+
    '(display "local main and cleanup pass\\n")\n',expected:'local main and cleanup pass\n'},
  {name:'hard-offline',source:prelude+
    '(define out (open-output-string)) (define err (open-output-string))\n'+
    '(unless (eq? (expert-provider-main \'("--offline" "--online" "--credentials" "/dev/forbidden") (open-input-string "") out err) \'refused) (error "offline bypass"))\n'+
    '(unless (and (string=? (get-output-string out) "") (string=? (get-output-string err) "Error: provider options/host/load refused.\\n") (not %expert-session-owner)) (error "offline effects"))\n'+
    '(display "hard offline before credential IO pass\\n")\n',expected:'hard offline before credential IO pass\n'},
  {name:'missing-key',source:prelude+
    '(define s (expert-session-open)) (define calls 0)\n'+
    '(define ds (vector (expert-provider-declaration (expert-service-read (%svc-file-text "/home/nlp/expert/services/providers/geocode.grfon")))))\n'+
    '(define ctx (expert-provider-open s ds (lambda (p t) (set! calls (+ calls 1)) (error "transport must not run")) (lambda () (make-hash-table)) "2026-12-18" #t))\n'+
    '(define out (open-output-string))\n'+
    '(expert-provider-question! ctx "has-latitude(Paris,?lat)" (open-input-string "\\n") out)\n'+
    '(unless (and (= calls 0) (null? (expert-base-claims)) (not (string-search (get-output-string out) "api_key="))) (error "missing key effects"))\n'+
    '(expert-session-close! s) (display "missing key zero transport pass\\n")\n',expected:'missing key zero transport pass\n'},
];
cases.push({name:'quiet-tour-import',source:'(require "/home/tests/expert/examples/provider-tour.lisp")\n',expected:''});
const corpus=json('phase11-corpus.json');
const fact=(f,source)=>{
  const term=v=>typeof v==='string'?JSON.stringify(v):String(v);
  return `${f[1]}(${term(f[0])},${term(f[2])})${f[3]?' @ '+f[3]:''}${f[4]===100?'':' ~ '+f[4]+'%'} # ${source} 2026-12-18\n`;
};
const ip=corpus.cases.find(c=>c.document==='ipwhois'),weather=corpus.cases.find(c=>c.document==='openmeteo');
cases.push({name:'finite-canned-tour',source:'(run-file "/home/tests/expert/examples/provider-tour.lisp")\n',
  expected:'Canned fixture tour, not live location or weather.\n'+
    ip.expectedFacts.map(f=>fact(f,'fixture-ipwhois/lookup')).join('')+
    [0,2,4,6,7,1,3,5].map(i=>fact(weather.expectedFacts[i],'fixture-openmeteo/forecast')).join('')});
for(const c of cases) {
  const stage=resolve(output,c.name);mkdirSync(resolve(stage,'nlp'),{recursive:true});
  cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
  cpSync(resolve(project,'tests/expert'),resolve(stage,'tests/expert'),{recursive:true});
  writeFileSync(resolve(stage,'init.lisp'),c.source);writeFileSync(resolve(stage,'keep.txt'),'unchanged\n');
  const r=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage],
    {cwd:stage,input:'',encoding:'utf8',timeout:90000,maxBuffer:1048576});
  writeFileSync(resolve(output,c.name+'.stdout'),r.stdout??'');writeFileSync(resolve(output,c.name+'.stderr'),r.stderr??'');
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
  assert.equal(r.stdout,c.expected,c.name);assert.equal(readFileSync(resolve(stage,'keep.txt'),'utf8'),'unchanged\n');
}
assert.deepEqual(runtimeInputs(wdos),before);
console.log(`compiled Phase12 CLI: 6/6 exact cases pass; ${output}`);

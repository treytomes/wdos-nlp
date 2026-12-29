/** Finite explicit retained update/diagram workloads; no speed-superiority claim. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {runTranscript} from './vm-host.mjs';
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2,'No implicit workload selection');
const runtime=resolve(process.env.WDOS_ROOT),before=runtimeInputs(runtime),
  evidence=mkdtempSync('/tmp/opencode/expert-phase15-workloads-'),records=[];
const corpus=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-corpus.json'),'utf8'));
const seriesCase=corpus.cases.find(c=>c.document==='openmeteo');
assert.ok(seriesCase,'Frozen series fixture required');
const timed=(name,body)=>`(let ((start (get-internal-real-time))) ${body} `+
  `(display "P15_TIME ${name} ") (write (- (get-internal-real-time) start)) (newline))`;
const phases=[
  ['initial',`(expert-session-network-hold! s '((add (("a" p "b") #f 1 #f))))
    (expert-session-network-rules! s '((("a" q "b") (("a" p "b")) 1/2 0)))
    (expert-session-network-advance! s)`],
  ['unchanged',`(let ((wm *expert-working-memory*))
    (expert-session-network-add! s '(("a" p "b") #f 1 #f))
    (expert-session-network-advance! s)
    (unless (eq? wm *expert-working-memory*) (error "unchanged identity lost")))`],
  ['add-retract-hold',`(expert-session-network-hold! s '((add (("x" p "y") #f 1 #f)) (retract (("a" p "b") #f 1 #f))))
    (expert-session-network-advance! s)
    (expert-session-undo! s) (expert-session-network-advance! s)`],
  ['rule-replacement',`(expert-session-network-rules! s '((("a" r "b") (("a" p "b")) 3/4 0)))
    (expert-session-network-advance! s)
    (unless (pair? (expert-session-network-derived s 'r)) (error "replacement missing"))`],
  ['diagram',`(let ((graph (expert-session-diagram s 'all)))
    (unless (pair? graph) (error "empty diagram")))`],
  ['series',`(let* ((d (expert-service-resolve (expert-service-read (%svc-file-text "/home/nlp/expert/services/documents/openmeteo.grfon"))))
    (c (json-read (%svc-file-text "/home/tests/expert/test/phase15-series.json")))
    (r (expert-service-map d (%svc-get c "endpoint") (%svc-get c "reply") (%svc-get c "asked") #() #f)))
    (unless (and (%svc-get r "ok") (%svc-equal (%svc-get r "facts") (%svc-get c "expectedFacts")))
      (error "frozen series answer/metadata changed")))`]
];
const sourceHashes=Object.fromEntries(['session/network.lisp','session/diagram.lisp','services/reply.lisp'].map(p=>
  [p,hash(readFileSync(resolve(project,'nlp/expert',p)))]));
for(const vm of ['reference','compiled']) {
  const lines=['(require "/home/nlp/expert/session/init.lisp")','(require "/home/nlp/expert/services/init.lisp")',
    '(define s (expert-session-open))',...phases.map(([name,body])=>timed(name,body)),
    '(expert-session-close! s)','(display "P15_WORKLOAD_DONE") (newline)'];
  const start=performance.now(),text=await runTranscript(runtime,project,vm,lines,false,
    {'/home/tests/expert/test/phase15-series.json':JSON.stringify(seriesCase)});
  writeFileSync(resolve(evidence,vm+'.stdout'),text);
  assert.ok(!/error:|FAIL|warning:/u.test(text)&&text.includes('P15_WORKLOAD_DONE'),text);
  const times=[...text.matchAll(/P15_TIME ([a-z-]+) (\d+)/gu)].map(m=>({phase:m[1],ms:Number(m[2])}));
  assert.deepEqual(times.map(t=>t.phase),phases.map(p=>p[0]),'Missing timed phase');
  records.push({vm,times,wallMs:Math.round(performance.now()-start)});
}
assert.deepEqual(runtimeInputs(runtime),before);
for(const [p,h] of Object.entries(sourceHashes))assert.equal(hash(readFileSync(resolve(project,'nlp/expert',p))),h);
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({records,runtime,sourceHashes,
  runtimeInputs:before,asOf:'2026-12-20',clock:'VM monotonic phase time; no wall/zone acquisition',
  seriesCorpusSha256:hash(readFileSync(resolve(project,'dev/nlp/expert/phase11-corpus.json'))),
  methodology:'One fresh VM per evaluator, finite phases, no GC forcing or physical latency/RSS claim. Series uses frozen offline JSON and exact metadata-bearing expected facts, not HTTP or large-series throughput.',
  superiorityClaim:false},null,2)+'\n');
console.log(`phase15 finite workloads complete; ${evidence}/manifest.json`);

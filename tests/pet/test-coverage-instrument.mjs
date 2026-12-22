/** Finite source-transform checks, not a substitute for actual-VM coverage runs. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const runtime=resolve(process.env.WDOS_ROOT??resolve(import.meta.dirname,'../../../wdos'));
const {readSource}=await import(pathToFileURL(resolve(runtime,'src/cog/reader.js')).href);
const {instrumentCoverage}=await import('./coverage-instrument.mjs');
let checks=0;
function verify(condition,message) {assert.ok(condition,message);checks++;}
const source=`; comment only, never executable
(define-record-type <sample> (make-sample value) sample? (value sample-value))
(define quoted '(literal (lambda (x) x) (set! never 1)))
(define explicit (quote (literal (if #t 1 2))))
(define (calculate x)
  "Retained documentation, λ and 😺."
  (let loop ((n x))
    (guard (e (else -1))
      (cond ((= n 0) '(done))
            (else (case n
                    ((1) (lambda () n))
                    (else (set! n (- n 1))
                          (loop n))))))))
`;
const result=instrumentCoverage(source,'sample.lisp',readSource,7);
verify(readSource(result.source).error===null,'generated source parses');
verify(result.source.includes("'(literal (lambda (x) x) (set! never 1))"),'shorthand data is untouched');
verify(result.source.includes('(quote (literal (if #t 1 2)))'),'explicit data is untouched');
verify(result.source.includes('"Retained documentation, λ and 😺."'),'documentation retained');
verify(!result.points.some(point=>point.line===1||point.line===2||point.line===6),'comments/records/docs excluded');
verify(result.points.every(point=>point.id>=7),'caller offset used');
verify(new Set(result.points.map(point=>point.line)).size===result.points.length,'one id per original line');
verify(result.excluded.length===1,'generated declaration exclusion recorded');
verify(!result.source.includes('(lambda (begin'),'lambda arguments not instrumented');
verify(!result.source.includes('(set! (begin'),'assignment target not instrumented');
verify(result.source.includes('(begin (%pet-test-coverage-hit!'),'hit wrappers inserted');
for(const unsupported of ['(do ((x 0 (+ x 1))) ((= x 1)) x)',
  '(parameterize ((x 1)) x)','(cond (x => f))','`(x ,y)','(define-syntax x (syntax-rules () ((_ y) y)))']) {
  assert.throws(()=>instrumentCoverage(unsupported,'unsupported.lisp',readSource),/unsupported|needs explicit/u);
  checks++;
}
for(const unsupported of ['(define x #(1\n 2\n 3))','(define x (|quote| (a\n b)))',
  '(guard (e (e\n =>\n f)) 1)','(letrec* ((x 1)) x)']) {
  assert.throws(()=>instrumentCoverage(unsupported,'unsupported.lisp',readSource),/unsupported|needs explicit/u);
  checks++;
}
const returnString=instrumentCoverage('(let ()\n "ordinary executable return")','string.lisp',readSource);
verify(returnString.points.some(point=>point.line===2),'only procedure documentation strings excluded');
assert.throws(()=>instrumentCoverage('(define x','broken.lisp',readSource),/unexpected end|unterminated/u);
checks++;
console.log(`Coverage instrumentation: ${checks} checks passed`);

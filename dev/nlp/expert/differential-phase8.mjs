/** Source-free target side of independent session corpus; one fresh child/VM/case. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {json,project} from './phase7-common.mjs';
const corpus=json('phase8-corpus.json'),args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===4&&args[0]==='--vm'&&['reference','compiled'].includes(args[1])
  &&args[2]==='--case'),'invalid differential selection');
const selected=args.length?corpus.cases.filter(c=>c.id===args[3]):corpus.cases;
assert.ok(selected.length,'no matching differential case');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
if(args.length) {
  const c=selected[0],{runTranscript}=await import('./vm-host.mjs');
  const driver=`(require "/home/nlp/expert/session/cli.lisp")
(define s (expert-session-open))
(define state (expert-session-state s))
(%expert-session-commit! s (expert-domain-stage (expert-domain-read-schema "s" ${JSON.stringify(c.schema)})
  (caddr state) (cadddr state)) #f)
(define in (open-input-string ${JSON.stringify(c.script.join('\n')+'\n')}))
(define out (open-output-string))
(expert-session-run! s in out)
(display "P8 WITNESS ") (write (and (string-search (get-output-string out) ${JSON.stringify(c.targetWitness)}) #t)) (newline)
(display "P8 FACTS ")
(display (string-join (map (lambda (c) (let ((f (car c)))
  (string-join (map (lambda (v) (if (symbol? v) (symbol->string v) (if (string? v) v (number->string v)))) f) ",")))
  (%expert-session-claims s)) ";")) (newline)
(display "P8 RULES ") (display (length *expert-rules*)) (newline)
(expert-session-close! s)
(close-input-port in) (close-output-port out)
(display "P8 END") (newline)
`;
  const path='/home/tests/expert/test/phase8-case.lisp';
  const text=await runTranscript(wdos,project,args[1],[`(run-file "${path}")`],false,{[path]:driver});
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL)|warning:/gmu.test(text),text);
  assert.equal(text.match(/^(?:> )?P8 FACTS (.*)$/mu)?.[1],c.facts,text);
  assert.equal(text.match(/^(?:> )?P8 RULES (.*)$/mu)?.[1],String(c.rules),text);
  assert.match(text,/^(?:> )?P8 WITNESS #t$/mu);
  assert.equal((text.match(/^(?:> )?P8 END$/gmu)??[]).length,1,text);
  console.log(`${args[1]}/${c.id}: PASS`);
} else {
  for(const vm of ['reference','compiled'])for(const c of selected) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,'--case',c.id],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos}});
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');process.stdout.write(result.stdout);
  }
  console.log('Phase8 differential targets: 12/12 independent case/VM checks pass');
}

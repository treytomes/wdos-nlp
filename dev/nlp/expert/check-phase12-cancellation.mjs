/** Real compiled CLI cancellation while the production provider callback is pending; not native HTTP. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
checkPhase12Runtime(wdos,{legacy:true});
const root=mkdtempSync('/tmp/opencode/expert-provider-cancel-'),records=[];
for(const signal of ['SIGINT','SIGTERM']) {
  const stage=resolve(root,signal);mkdirSync(resolve(stage,'nlp'),{recursive:true});
  cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
  writeFileSync(resolve(stage,'keep.txt'),'unrelated data\n');
  writeFileSync(resolve(stage,'init.lisp'),`(require "/home/nlp/expert/services/providers.lisp")
(define s (expert-session-open))
(define d (expert-provider-declaration (expert-service-read (%svc-file-text "/home/nlp/expert/services/providers/current-user.grfon"))))
(define ctx (expert-provider-open s (vector d) (lambda (prepared timeout)
  (display "P12 CALLBACK READY\\n") (read-line)
  (%svc-map "ok" #t "status" 200 "json" (%svc-map "name" "test-user")))
  (lambda () (make-hash-table)) "2026-12-18" #t))
(expert-provider-acquire! ctx '(session has-user-name ?n))
(display "P12 DONE\\n")
`);
  const child=spawn(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--timeout','30000',stage],
    {cwd:stage,stdio:['pipe','pipe','pipe']});
  let stdout='',stderr='',ready=false,watchdog=false;
  const guard=setTimeout(()=>{watchdog=true;child.kill('SIGKILL');},45000);
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',text=>{
    stdout+=text;
    if(!ready&&stdout.includes('P12 CALLBACK READY\n')) {ready=true;assert.equal(child.kill(signal),true);}
    if(Buffer.byteLength(stdout)+Buffer.byteLength(stderr)>1048576)child.kill('SIGKILL');
  });
  child.stderr.on('data',text=>{stderr+=text;});
  const result=await new Promise((accept,reject)=>{
    child.once('error',reject);child.once('close',(status,signal)=>accept({status,signal}));
  }).finally(()=>{clearTimeout(guard);child.stdin.destroy();});
  assert.equal(watchdog,false);assert.equal(ready,true,'callback readiness is required');
  assert.equal(result.status,signal==='SIGINT'?130:143);assert.equal(result.signal,null);
  assert.ok(!stdout.includes('P12 DONE'));assert.equal(readFileSync(resolve(stage,'keep.txt'),'utf8'),'unrelated data\n');
  records.push({requestedSignal:signal,...result,ready,stdout,stderr});
}
assert.deepEqual(runtimeInputs(wdos),before);
writeFileSync(resolve(root,'records.json'),JSON.stringify(records,null,2)+'\n');
console.log(`compiled Phase12 pending-provider cancellation: 2/2 actual CLI cases pass; ${root}`);

/** Fresh VM attribution, optional isolated port snapshot. No runtime edits. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--snapshot','--workload'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]),'invalid profile options');
  options[args[i]]=args[i+1];
}
const workload=options['--workload']??'rete-8';
assert.ok(['rete-8','g2-full-rule'].includes(workload),'unknown profile workload');
assert.ok(!options['--vm']||['reference','compiled'].includes(options['--vm']),'unknown profile VM');
if(process.env.EXPERT_PROFILE_CHILD!=='1') {
  const out=mkdtempSync('/tmp/opencode/expert-structural-profile-');
  const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
  function identity() {
    return {
      workload,snapshot:options['--snapshot']??null,node:process.version,
      runtime:Object.fromEntries(['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm','src/cog/interpreter.js'].map(p=>[p,hash(resolve(wdos,p))])),
      engine:Object.fromEntries(['forward-chaining.lisp','backward-chaining.lisp','inference-core.lisp','domain/goals.lisp'].map(p=>[p,hash(resolve(options['--snapshot']??project,'nlp/expert',p))])),
      profile:hash(resolve(project,'dev/nlp/expert/profile-indexing.lisp')),
      methodology:'Fresh VM, optional immutable port overlay; targeted actual comparison counts and public hash API counts, not VM internal hash/equality totals. Instrumented walls/RSS are not query speed or Lisp allocation.',
    };
  }
  const before=identity();
  writeFileSync(resolve(out,'metadata.json'),JSON.stringify(before,null,2)+'\n');
  for(const vm of options['--vm']?[options['--vm']]:['reference','compiled']) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,...args.filter((_,i)=>args[i-(i%2)]!=='--vm')],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos,EXPERT_PROFILE_CHILD:'1'},
    });
    writeFileSync(resolve(out,vm+'.stdout'),result.stdout??'');
    writeFileSync(resolve(out,vm+'.stderr'),result.stderr??'');
    writeFileSync(resolve(out,vm+'.status.json'),JSON.stringify({status:result.status,error:result.error?.message??null})+'\n');
    console.log(`${vm}: ${result.status===0?'PASS':'FAIL'}; ${out}`);
    if(result.error||result.status!==0||result.stderr!=='')process.exitCode=1;
  }
  const after=identity();
  writeFileSync(resolve(out,'after-sha.json'),JSON.stringify(after,null,2)+'\n');
  assert.deepEqual(after,before,'profile inputs moved');
} else {
  const {runTranscript}=await import('./vm-host.mjs');
  const extra={};
  if(options['--snapshot'])for(const file of ['forward-chaining.lisp','backward-chaining.lisp','inference-core.lisp'])
    extra['/home/nlp/expert/'+file]=readFileSync(resolve(options['--snapshot'],'nlp/expert',file),'utf8');
  let profile=readFileSync(resolve(project,'dev/nlp/expert/profile-indexing.lisp'),'utf8');
  const forward=extra['/home/nlp/expert/forward-chaining.lisp']??readFileSync(resolve(project,'nlp/expert/forward-chaining.lisp'),'utf8');
  if(forward.includes('(define (%expert-forward-internal-rete-find-beta-entry '))
    profile+=`\n(define %expert-profile-entry %expert-forward-internal-rete-find-beta-entry)
(set! %expert-forward-internal-rete-find-beta-entry
  (lambda (alpha row)
    (set! %expert-profile-pairs (+ 1 %expert-profile-pairs))
    (%expert-profile-entry alpha row)))\n`;
  const goals=extra['/home/nlp/expert/domain/goals.lisp']??readFileSync(resolve(options['--snapshot']??project,'nlp/expert/domain/goals.lisp'),'utf8');
  // The wrapper has exactly the same comparison behavior. Explicitly recognize
  // that test-only wrapper, so instrumentation does not force the unknown-policy
  // fallback and hide the production exact-key path.
  if(goals.includes('(define %expert-domain-distinct-value-equality '))
    profile+='\n(set! %expert-domain-distinct-value-equality %expert-domain-value=?)\n';
  if(options['--snapshot'])
    extra['/home/nlp/expert/domain/goals.lisp']=goals;
  extra['/home/tests/expert/test/optimization-profile.lisp']=profile;
  const lines=['(require "/home/nlp/expert/domain/forward.lisp")','(load "/home/tests/expert/test/optimization-profile.lisp")'];
  if(workload==='rete-8')lines.push(
    '(expert-reset-kb) (expert-reset-rules) (do ((i 0 (+ i 1))) ((= i 8)) (expert-assert-spo i \'edge (+ i 1)))',
    '(expert-defrule (?a path ?b) (?a edge ?b)) (expert-defrule (?a path ?c) (?a edge ?b) (?b path ?c))',
    '(%expert-profile-reset!) (expert-run-inference) (unless (= (length *expert-working-memory*) 36) (error "profile closure")) (%expert-profile-report)');
  else lines.push(
    '(expert-domain-load! "/home/nlp/expert/domains/family")',
    '(expert-domain-run-inference! "2026-12-16")',
    '(%expert-profile-reset!) (unless (= (length (expert-domain-query "shares-age-group-with(?x,?y)" "2026-12-16")) 110) (error "profile query")) (%expert-profile-report)');
  lines.push('(display "PROFILE COMPLETE") (newline)');
  const start=performance.now();
  const text=await runTranscript(wdos,project,options['--vm'],lines,false,extra);
  console.log(text);
  assert.ok(text.includes('PROFILE COMPLETE\n')&&text.includes('STRUCTURAL_PROFILE ')&&!/error:|FAIL|warning:/u.test(text),'profile incomplete/error');
  console.log(JSON.stringify({wallMs:Math.round(performance.now()-start),maxRSSKiB:process.resourceUsage().maxRSS,scope:'instrumented whole VM, not query latency or Lisp allocation'}));
}

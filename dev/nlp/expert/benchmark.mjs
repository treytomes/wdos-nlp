/** Controlled finite benchmarks. Failures are retained and return nonzero. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import os from 'node:os';
import {runtimeInputs,runtimeOrigin} from './runtime-inputs.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const names=['backward-8','backward-16','backward-24','rete-8','rete-16','rete-24',
  'g2-backward','g2-forward','g2-fact-only','g2-full-rule'];
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--workload','--diagnostics','--implementation'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]),'invalid benchmark options');
  options[args[i]]=args[i+1];
}
const vm=options['--vm'],name=options['--workload'],diagnostics=options['--diagnostics']??'off';
const implementation=options['--implementation']??'current';
assert.ok(!vm||['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!name||names.includes(name),'no matching workload');
assert.ok(['on','off'].includes(diagnostics),'diagnostics on|off');
assert.ok(['current','before-g2'].includes(implementation),'implementation current|before-g2');
assert.ok(implementation==='current'||name?.startsWith('g2-'),'before-g2 requires an exact G2 workload');
const engineFiles=['backward-chaining.lisp','forward-chaining.lisp','inference-core.lisp','domain/init.lisp','domain/forward.lisp','domain/goals.lisp'];
const overlay={};
if(implementation==='before-g2')for(const file of engineFiles) {
  // Read committed PORT blobs only; no checkout, original source sibling or
  // working-tree changes. This optional baseline is not a delivered dependency.
  const result=spawnSync('git',['show',`4086950:nlp/expert/${file}`],{cwd:project,encoding:'utf8',maxBuffer:1048576});
  assert.ifError(result.error);assert.equal(result.status,0,result.stderr);
  overlay['/home/nlp/expert/'+file]=result.stdout;
}
const family=JSON.parse(readFileSync(resolve(project,'nlp/expert/domains/family/provenance.json'),'utf8'));
for(const [file,expected] of Object.entries(family.files)) {
  const bytes=readFileSync(resolve(project,'nlp/expert/domains/family',file));
  assert.equal(bytes.length,expected.bytes,'frozen family length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256,'frozen family hash');
}
if(process.env.EXPERT_BENCH_CHILD!=='1') {
  const output=mkdtempSync('/tmp/opencode/expert-benchmark-');
  const hash=path=>createHash('sha256').update(readFileSync(resolve(wdos,path))).digest('hex');
  const metadata={date:new Date().toISOString(),asOf:'2026-12-16',node:process.version,wdos,family,host:{platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model},
    runtime:hash('assets/wasm/wdos-runtime.wasm'),compiler:hash('assets/wasm/wdos-compiler.wasm'),
    interpreter:hash('src/cog/interpreter.js'),diagnostics,implementation,deadlineMs:90000,maxOutput:1048576,
    methodology:'Fresh child and VM per workload; cold boot/import and warmed query phases separated by Lisp monotonic clock. MaxRSS is child process high-water KiB (includes worker, host and compilation), NOT Lisp allocation. No GC forcing. One sample per invocation; repeat command for distributions.'};
  metadata.runtimeOrigin=runtimeOrigin(wdos);
  metadata.runtimeRevision=metadata.runtimeOrigin.revision;
  metadata.runtimeDirty=metadata.runtimeOrigin.dirty;
  metadata.runtimeInputs=runtimeInputs(wdos);
  metadata.engine=Object.fromEntries(engineFiles.map(file=>
    [file,createHash('sha256').update(overlay['/home/nlp/expert/'+file]??readFileSync(resolve(project,'nlp/expert',file))).digest('hex')]));
  metadata.transcriptDeadlineMs=60000;
  writeFileSync(resolve(output,'metadata.json'),JSON.stringify(metadata,null,2)+'\n');
  let failed=0;
  const records=[];
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const workload of name?[name]:names) {
      const start=performance.now();
       const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--workload',workload,'--diagnostics',diagnostics,'--implementation',implementation],{
        cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:wdos,EXPERT_BENCH_CHILD:'1'},
      });
      const id=evaluator+'-'+workload;
      writeFileSync(resolve(output,id+'.stdout'),result.stdout??'');
      writeFileSync(resolve(output,id+'.stderr'),result.stderr??'');
      const pass=!result.error&&result.status===0&&result.stderr===''&&result.stdout.includes('BENCHMARK PASS');
      if(!pass)failed++;
      const record={vm:evaluator,workload,status:result.status,signal:result.signal,error:result.error?.message??null,
        pass,wallMs:Math.round(performance.now()-start)};
      records.push(record);console.log(`${evaluator}/${workload}: ${pass?'PASS':'FAIL'} ${record.wallMs}ms`);
    }
  writeFileSync(resolve(output,'results.json'),JSON.stringify(records,null,2)+'\n');
  const after={runtime:hash('assets/wasm/wdos-runtime.wasm'),compiler:hash('assets/wasm/wdos-compiler.wasm'),
    interpreter:hash('src/cog/interpreter.js'),engine:Object.fromEntries(engineFiles.map(file=>
      [file,createHash('sha256').update(overlay['/home/nlp/expert/'+file]??readFileSync(resolve(project,'nlp/expert',file))).digest('hex')]))};
  after.unchanged=after.runtime===metadata.runtime&&after.compiler===metadata.compiler&&
     after.interpreter===metadata.interpreter&&JSON.stringify(after.engine)===JSON.stringify(metadata.engine);
  after.runtimeInputs=runtimeInputs(wdos);
  after.unchanged=after.unchanged&&JSON.stringify(after.runtimeInputs)===JSON.stringify(metadata.runtimeInputs);
  writeFileSync(resolve(output,'after-sha.json'),JSON.stringify(after,null,2)+'\n');
  assert.ok(after.unchanged,'benchmark engine/runtime inputs moved');
  console.log(`Evidence: ${output}; ${records.length-failed}/${records.length} workloads pass`);
  if(failed)process.exitCode=1;
} else {
  assert.ok(vm&&name,'exact benchmark selection required');
  const {runTranscript}=await import('./vm-host.mjs');
  const timer=body=>`(let ((started (get-internal-real-time))) ${body} (display "PHASE_MS ") (write (- (get-internal-real-time) started)) (newline))`;
  const expect=body=>`(unless ${body} (error "independent benchmark expectation failed"))`;
  const lines=['(require "/home/nlp/expert/domain/forward.lisp")'];
  if(diagnostics==='on')lines.push('(require "/home/tests/expert/test/phase6-diagnostics.lisp")');
  const adults=['anna','bill','diane','doris','george','henry','rachel','susan','tim','walter'];
  const children=['clara','jack','mark','nina','oliver'];
  const pairs=[adults,children].flatMap(group=>group.flatMap(a=>group.filter(b=>a!==b).map(b=>`("${a}" "${b}")`))).sort();
  const expected=`'(${pairs.join(' ')})`;
  const normalize=`(lambda (envs) (sort (delete-duplicates (map (lambda (e) (list (expert-walk '?x e) (expert-walk '?y e))) envs)) (lambda (a b) (string<? (format #f "~S" a) (format #f "~S" b)))))`;
  if(name.startsWith('g2-')) {
    lines.push(timer('(expert-domain-load! "/home/nlp/expert/domains/family") (display "STATE ") (write (list (length *expert-spo-kb*) (length *expert-rules*) (length *expert-working-memory*))) (newline)'));
    if(name!=='g2-backward')
      lines.push(timer('(expert-domain-run-inference! "2026-12-16") (display "FORWARD_STATE ") (write (list (length *expert-spo-kb*) (length *expert-rules*) (length *expert-working-memory*))) (newline)'));
    const query=`(expert-domain-query "shares-age-group-with(?x,?y)" "2026-12-16")`;
    const factAnswers=`(map (lambda (t) (list (cons '?x (car t)) (cons '?y (caddr t)))) (filter (lambda (t) (eq? (cadr t) 'shares-age-group-with)) (expert-all-spo-facts)))`;
    const operation=name==='g2-forward'?factAnswers:name==='g2-fact-only'
      ?`(parameterize ((*expert-claims-facts-only* #t)) ${query})`:query;
    if(diagnostics==='on')lines.push('(%expert-diag-report) (%expert-diag-reset!)');
    lines.push(timer(`(let* ((raw ${operation}) (answers (${normalize} raw))) (display "RAW_DISTINCT ") (write (list (length raw) (length answers))) (newline) ${expect(`(equal? answers ${expected})`)})`));
  } else {
    const n=Number(name.split('-')[1]);
    lines.push(timer(`(expert-reset-kb) (expert-reset-rules) (do ((i 0 (+ i 1))) ((= i ${n})) (expert-assert-spo i 'edge (+ i 1)))`));
    if(name.startsWith('backward')) {
      const query=`(expert-eval-query '(and (?a edge ?b) (?b edge ?c) (?c edge ?d)) '())`;
      lines.push(timer(expect(`(= (length ${query}) ${n-2})`)));
      lines.push(timer(expect(`(= (length ${query}) ${n-2})`))); // warm memo
    } else {
      lines.push(`(expert-defrule (?a triple ?d) (?a edge ?b) (?b edge ?c) (?c edge ?d))`);
      lines.push(timer(`(expert-run-inference) ${expect(`(= (length *expert-working-memory*) ${n-2})`)}`));
      lines.push(timer(`(expert-retract-fact 0 'edge 1) (expert-run-inference) ${expect(`(= (length *expert-working-memory*) ${n-3})`)}`));
      lines.push(timer(`(expert-reset-derived-state) (expert-reset-rules) (expert-defrule (?a path ?b) (?a edge ?b)) (expert-defrule (?a path ?c) (?a edge ?b) (?b path ?c)) (expert-run-inference) ${expect(`(= (length *expert-working-memory*) ${n*(n-1)/2})`)}`));
      lines.push(timer(`(expert-reset-derived-state) (expert-reset-rules) (expert-defrule (total count ?n) (count ?n (?a edge ?b))) (expert-run-inference) ${expect(`(expert-working-memory-contains? 'total 'count ${n-1})`)} (expert-assert-spo 0 'edge 1) (expert-run-inference) ${expect(`(expert-working-memory-contains? 'total 'count ${n})`)}`));
    }
  }
  if(diagnostics==='on')lines.push('(%expert-diag-report)');
  lines.push('(display "BENCHMARK COMPLETE") (newline)');
  const start=performance.now();
   const text=await runTranscript(wdos,project,vm,lines,false,overlay);
  process.stdout.write(text);
  console.log(JSON.stringify({hostWallMs:Math.round(performance.now()-start),maxRSSKiB:process.resourceUsage().maxRSS}));
  assert.ok(text.includes('BENCHMARK COMPLETE\n')&&!/error:|FAIL|warning:/u.test(text),'benchmark refusal/error/missing completion');
  const phaseCount=name.startsWith('backward')?3:name.startsWith('rete')?5:name==='g2-backward'?2:3;
  assert.equal((text.match(/PHASE_MS \d+/gu)??[]).length,phaseCount,'missing successful timed phase');
  console.log('BENCHMARK PASS');
}

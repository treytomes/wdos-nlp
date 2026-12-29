/** G3: real compiled CLI failure contracts, only private native directories. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve, relative, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const wdos = resolve(process.env.WDOS_ROOT ?? resolve(project, '../wdos'));
assert.equal(process.argv.length, 2, 'usage: check-g3-failures.mjs (no arguments)');
const scratch = mkdtempSync('/tmp/opencode/expert-g3-failures-');
const records = [];
const oldFiles = {'schema.kb':'old schema\n', 'facts.kb':'old facts\n', 'rules.kb':'old rules\n'};
const header = `(require "/home/nlp/expert/domain/writer.lisp")
(expert-domain-install!
  (expert-domain-stage (expert-domain-read-schema "s" "p(text,number)")
                       (expert-domain-read-facts "f" "p(a,1)")
                       (expert-domain-read-rules "r" "")))
`;
const ready = '(display "G3 READY\\n") (read-line)';
const caught = body => `(guard (e (#t (display "G3 REFUSED\\n"))) ${body})`;
const scenarios = [
  {name:'existing-component', body:caught('(expert-domain-save-component! \'facts "/home/existing/facts.kb")')},
  {name:'existing-domain', body:caught('(expert-domain-save! "/home/existing")')},
  {name:'ordinary-domain', body:`(let ((real (%expert-domain-output)))
    ${caught(`(parameterize ((%expert-domain-output
      (lambda (path text) (if (string-suffix? "facts.kb" path)
        (error "G3 ordinary failure") (real path text)))))
      (expert-domain-save! "/home/new-domain"))`)})`},
  {name:'ordinary-component', body:caught(`(parameterize ((%expert-domain-output
    (lambda (path text) (call-with-output-file path
      (lambda (port) (display "partial" port))) (error "G3 ordinary failure"))))
    (expert-domain-save-component! 'facts "/home/new-facts.kb"))`)},
];
for (const mode of ['domain', 'component']) {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGKILL', 'deadline']) {
    const body = mode === 'domain'
      ? `(let ((real (%expert-domain-output)))
          (parameterize ((%expert-domain-output
            (lambda (path text)
              (if (string-suffix? "facts.kb" path) (begin ${ready}) (real path text)))))
            (expert-domain-save! "/home/new-domain")))`
      : `(parameterize ((%expert-domain-output
          (lambda (path text)
            (call-with-output-file path (lambda (port) (display "partial" port)))
            ${ready})))
          (expert-domain-save-component! 'facts "/home/new-facts.kb"))`;
    scenarios.push({name:`${mode}-${signal}`, mode, signal, body});
  }
}

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const runtimePaths=['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm',
  'src/cog/interpreter.js','bin/wdos.mjs','src/node/script.mjs'];
const runtimeSnapshot=()=>Object.fromEntries(runtimePaths.map(path=>[path,sha(readFileSync(resolve(wdos,path)))]));
const runtimeBefore=runtimeSnapshot();
const pins=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/g3-fixture-sources.json'),'utf8'));
assert.deepEqual(Object.keys(pins.files),scenarios.map(item=>item.name));
const fixtureSource=item=>header+item.body+'\n(display "G3 DONE\\n")\n';
for(const item of scenarios)assert.equal(sha(fixtureSource(item)),pins.files[item.name],'original fixture source drift');
const sources=new Map();
function dependency(path) {
  path=normalize(path);
  assert.ok(path.startsWith('nlp/expert/')&&path.endsWith('.lisp'),'dependency outside expert source');
  if(sources.has(path))return;
  const bytes=readFileSync(resolve(project,path)),source=bytes.toString('utf8');
  const imports=[...source.matchAll(/^\(require "([^"]+)"\)\s*$/gmu)].map(m=>m[1]);
  assert.equal((source.match(/^\(require\b/gmu)??[]).length,imports.length,'uncovered top-level require');
  sources.set(path,{source,sourceSha256:sha(bytes),imports});
  for(const name of imports)dependency(resolve(project,dirname(path),name).slice(project.length+1));
}
dependency('nlp/expert/domain/writer.lisp');
assert.equal(sources.size,14,'writer dependency coverage changed');
assert.ok(sources.has('nlp/expert/context-state.lisp'),'owned-state dependency was not captured');
function put(stage,path,bytes) {
  const target=resolve(stage,path);assert.ok(relative(stage,target)&&!relative(stage,target).startsWith('..'));
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,bytes);
}
function fresh(stage) {
  mkdirSync(stage,{recursive:true});
  mkdirSync(resolve(stage, 'existing'));
  for (const [name, text] of Object.entries(oldFiles)) writeFileSync(resolve(stage, 'existing', name), text);
  writeFileSync(resolve(stage, 'keep.txt'), 'unrelated data\n');
}
async function execute(stage,timeout,signal,tag,watchdogMs=45000) {
  const child = spawn(process.execPath, [resolve(wdos, 'bin/wdos.mjs'),
    '--writable-home', '--timeout', String(timeout), '--max-output', '1048576', stage],
    {cwd:stage, stdio:['pipe','pipe','pipe']});
  let stdout = '', stderr = '', reached = false, readinessMs=null, watchdogFired = false;
  const start = performance.now();
  const watchdog = setTimeout(() => {watchdogFired=true; child.kill('SIGKILL');}, watchdogMs);
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', text => {
    stdout += text;
    if (Buffer.byteLength(stdout) + Buffer.byteLength(stderr) > 1048576) child.kill('SIGKILL');
    if (!reached && stdout.includes('G3 READY\n')) {
      reached = true;
      readinessMs=Math.round(performance.now()-start);
      if (signal && signal !== 'deadline') assert.equal(child.kill(signal), true);
    }
  });
  child.stderr.on('data', text => {stderr += text;});
  if (!signal) child.stdin.end();
  const result = await new Promise((accept, reject) => {
    child.once('error', reject);
    child.once('close', (status, signal) => accept({status, signal}));
  }).finally(() => {clearTimeout(watchdog); child.stdin.destroy();});
  writeFileSync(resolve(scratch, tag+'.stdout'), stdout);
  writeFileSync(resolve(scratch, tag+'.stderr'), stderr);
  assert.equal(watchdogFired, false, `${tag}: host watchdog is not a pass`);
  assert.ok(Buffer.byteLength(stdout) + Buffer.byteLength(stderr) <= 1048576);
  return {...result,stdout,stderr,reached,readinessMs,wallMs:Math.round(performance.now()-start),timeoutMs:timeout};
}
const coldStage=resolve(scratch,'cold-source-observation');fresh(coldStage);
for(const [path,entry] of sources)put(coldStage,path,entry.source);
put(coldStage,'init.lisp',fixtureSource(scenarios[0]));
const cold=await execute(coldStage,30000,null,'cold-source-observation');
writeFileSync(resolve(scratch,'cold-source-observation.json'),JSON.stringify({
  ...cold,sourceSha256:pins.files[scenarios[0].name],
  meaning:'Separate original-source ordinary control; NOT an eight-second cancellation pass.'
},null,2)+'\n');
assert.equal(cold.status,0,cold.stderr);assert.equal(cold.signal,null);assert.equal(cold.stderr,'');
assert.equal(cold.stdout,'G3 REFUSED\nG3 DONE\n');

const setupStage=resolve(scratch,'compile-setup');mkdirSync(setupStage);
for(const [path,entry] of sources)put(setupStage,path,entry.source);
for(const item of scenarios)put(setupStage,'fixtures/'+item.name+'.lisp',fixtureSource(item));
const compilePaths=[...sources.keys(),...scenarios.map(item=>'fixtures/'+item.name+'.lisp')];
for(const path of compilePaths)mkdirSync(dirname(resolve(setupStage,'compiled',path)),{recursive:true});
put(setupStage,'init.lisp',`(define g3-setup-start (get-internal-real-time))
(require "/home/nlp/expert/domain/writer.lisp")
(define g3-compile-start (get-internal-real-time))
${compilePaths.map(path=>`(compile-file "/home/${path}" :output-file "/home/compiled/${path}.wasm")`).join('\n')}
(display "G3 PREPARED ") (write (list (- g3-compile-start g3-setup-start)
  (- (get-internal-real-time) g3-compile-start))) (newline)
`);
const setup=await execute(setupStage,90000,null,'compile-setup',100000);
const setupRecord={...setup,compilationStatusValidated:false};
writeFileSync(resolve(scratch,'compile-setup.json'),JSON.stringify(setupRecord,null,2)+'\n');
assert.equal(setup.status,0,setup.stderr);assert.equal(setup.signal,null);assert.equal(setup.stderr,'');
const phase=setup.stdout.match(/^G3 PREPARED \((\d+) (\d+)\)\n$/u);assert.ok(phase,'setup did not complete');
setupRecord.initializationMs=Number(phase[1]);setupRecord.compileMs=Number(phase[2]);
setupRecord.compilationStatusValidated=true;
assert.equal(existsSync(resolve(setupStage,'new-domain')),false,'compilation executed save');
assert.equal(existsSync(resolve(setupStage,'new-facts.kb')),false,'compilation executed save');
const modules=new Map(),moduleManifest=[];
for(const path of compilePaths) {
  const bytes=readFileSync(resolve(setupStage,'compiled',path+'.wasm'));
  assert.equal(bytes.subarray(0,4).toString('hex'),'0061736d','source fallback in prepared module');
  assert.ok(WebAssembly.validate(bytes),'invalid prepared module');
  const source=readFileSync(resolve(setupStage,path));
  const sourceSha256=sha(source);
  assert.equal(sourceSha256,path.startsWith('fixtures/')?pins.files[path.slice(9,-5)]:sources.get(path).sourceSha256);
  modules.set(path,bytes);
  moduleManifest.push({path,sourceSha256,moduleSha256:sha(bytes),moduleBytes:bytes.length});
}
for(const [path,entry] of sources)assert.equal(sha(readFileSync(resolve(project,path))),entry.sourceSha256);
assert.deepEqual(runtimeSnapshot(),runtimeBefore,'runtime changed during preparation');
writeFileSync(resolve(scratch,'compile-setup.json'),JSON.stringify(setupRecord,null,2)+'\n');
writeFileSync(resolve(scratch,'preparation.json'),JSON.stringify({
  date:new Date().toISOString(),runtimeBefore,coldSourceObservation:cold,
  setup:setupRecord,literalDependencyCount:sources.size,
  sources:[...sources].map(([path,entry])=>({path,sourceSha256:entry.sourceSha256,imports:entry.imports})),
  modules:moduleManifest,entry:'Fresh directory /home -> init.lisp with compiled contents; original require paths hold compiled contents.',
  scope:'Owner-approved compilation setup outside cancellation clock; no personal home/source checkout or runtime changes.'
},null,2)+'\n');

async function run(item) {
  const stage=resolve(scratch,item.name);fresh(stage);
  for(const path of sources.keys())put(stage,path,modules.get(path));
  put(stage,'init.lisp',modules.get('fixtures/'+item.name+'.lisp'));
  // There is no source file anywhere on the literal production load path.
  for(const path of [...sources.keys(),'init.lisp']) {
    const expected=path==='init.lisp'?modules.get('fixtures/'+item.name+'.lisp'):modules.get(path);
    assert.equal(sha(readFileSync(resolve(stage,path))),sha(expected),'staged module drift');
  }
  const timeout=item.signal==='deadline'?8000:30000;
  const execution=await execute(stage,timeout,item.signal,item.name);
  const {stdout,stderr,reached,...result}=execution;
  const record={name:item.name,...result,readiness:reached,
    sourceSha256:pins.files[item.name],moduleSha256:sha(modules.get('fixtures/'+item.name+'.lisp')),
    assertionsValidated:false};
  records.push(record);
  writeFileSync(resolve(scratch,'timed-cases.json'),JSON.stringify(records,null,2)+'\n');
  for (const [name, text] of Object.entries(oldFiles))
    assert.equal(readFileSync(resolve(stage, 'existing', name), 'utf8'), text, `${item.name}: old domain`);
  assert.equal(readFileSync(resolve(stage, 'keep.txt'), 'utf8'), 'unrelated data\n');
  if (item.signal) {
    assert.equal(reached, true, `${item.name}: cancellation must follow committed readiness`);
    assert.equal(stdout, 'G3 READY\n', `${item.name}: interrupted save must not report success`);
    if (item.signal === 'SIGKILL') {
      assert.equal(result.status, null); assert.equal(result.signal, 'SIGKILL'); assert.equal(stderr, '');
    } else {
      assert.equal(result.signal, null);
      assert.equal(result.status, {SIGINT:130, SIGTERM:143, deadline:124}[item.signal]);
      assert.equal(stderr, item.signal === 'deadline'
        ? `wdos: script exceeded ${timeout} ms deadline\n` : 'wdos: script cancelled\n');
    }
    if (item.mode === 'domain') {
      assert.equal(existsSync(resolve(stage,'new-domain/rules.kb')), false);
      assert.equal(existsSync(resolve(stage,'new-domain/facts.kb')), false);
      if (existsSync(resolve(stage,'new-domain/schema.kb')))
        assert.equal(readFileSync(resolve(stage,'new-domain/schema.kb'),'utf8'),'p(text,number)\n');
    } else if (existsSync(resolve(stage,'new-facts.kb'))) {
      assert.equal(readFileSync(resolve(stage,'new-facts.kb'),'utf8'),'partial');
    }
  } else {
    assert.equal(result.status, 0); assert.equal(result.signal, null);
    assert.equal(stderr, ''); assert.equal(stdout, 'G3 REFUSED\nG3 DONE\n');
    if (item.name === 'ordinary-domain') assert.equal(existsSync(resolve(stage,'new-domain')), false);
    if (item.name === 'ordinary-component')
      assert.equal(readFileSync(resolve(stage,'new-facts.kb'),'utf8'),'partial');
  }
  const leftovers = {};
  for (const file of ['new-domain/schema.kb', 'new-domain/facts.kb', 'new-domain/rules.kb', 'new-facts.kb'])
    if (existsSync(resolve(stage,file))) leftovers[file] = readFileSync(resolve(stage,file),'utf8');
  record.leftovers=leftovers;record.assertionsValidated=true;
  writeFileSync(resolve(scratch,'timed-cases.json'),JSON.stringify(records,null,2)+'\n');
  console.log(`G3 ${item.name}: PASS`);
}

for (const item of scenarios) await run(item);
assert.equal(records.length, 12);
assert.deepEqual(runtimeSnapshot(),runtimeBefore,'runtime changed during timed cases');
for(const [path,entry] of sources)assert.equal(sha(readFileSync(resolve(project,path))),entry.sourceSha256);
writeFileSync(resolve(scratch, 'results.json'), JSON.stringify({
  date:new Date().toISOString(), wdos, node:process.version,
  runtime:runtimeBefore['assets/wasm/wdos-runtime.wasm'], compiler:runtimeBefore['assets/wasm/wdos-compiler.wasm'],
  runtimeBefore,runtimeAfter:runtimeSnapshot(),setup:setupRecord,
  coldSourceObservation:cold,preparationManifest:'preparation.json',
  scope:'Disposable writable native home only; readiness-triggered signals, actual CLI deadline; no power-loss/fsync/durability proof.',
  records,
}, null, 2)+'\n');
console.log(`compiled G3 CLI: ${records.length}/${records.length} failure-contract checks pass; captures ${scratch}`);

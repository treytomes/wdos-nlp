/** Actual-VM finite Pet checks. No personal init, OS devices or publication. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runDatums} from './datum-host.mjs';
import {checkInstanceBoundaries} from './instance-fault-host.mjs';
import {checkReviewBoundaries} from './instance-review-host.mjs';
import {checkCanonicalSize} from './instance-size-host.mjs';

const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const runtime=resolve(process.env.WDOS_ROOT ?? resolve(project,'../wdos'));
const args=process.argv.slice(2);
const options={},suites={import:8,cognition:29,ownership:28,lifecycle:26,quota:7,fault:7,cost:3,
  generation:25,physiology:30,instance:47,'instance-fault':31,
  'long-run':7,'long-run-batch':7};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i]) && i+1<args.length &&
    !Object.hasOwn(options,args[i]),
    'usage: WDOS_ROOT=PATH node tests/pet/run-tests.mjs [--vm reference|compiled] [--suite NAME]; suites: '+Object.keys(suites).join(','));
  options[args[i]]=args[i+1];
}
const selectedVM=options['--vm'],selectedSuite=options['--suite'];
assert.ok(!selectedVM || ['reference','compiled'].includes(selectedVM),'unknown VM');
assert.ok(!selectedSuite || Object.hasOwn(suites,selectedSuite),'unknown suite/no matches');
assert.ok(!(['long-run','long-run-batch','cost'].includes(selectedSuite) && selectedVM==='reference'),
  'continuous long-run qualification is compiled-only; reference finite ownership is separate');
if(process.env.PET_TEST_CHILD!=='1') {
  mkdirSync('/tmp/opencode',{recursive:true});
  const evidence=mkdtempSync('/tmp/opencode/pet-cognition-');
  const hashes={};
  function hashTree(directory,key) {
    for(const entry of readdirSync(directory,{withFileTypes:true})) {
      assert.ok(!entry.isSymbolicLink(),'source symlink refused');
      const path=resolve(directory,entry.name),name=key+'/'+entry.name;
      if(entry.isDirectory())hashTree(path,name);
      else if(entry.isFile())
        hashes[name]=createHash('sha256').update(readFileSync(path)).digest('hex');
    }
  }
  for(const path of ['pet','tests/pet','nlp/expert'])hashTree(resolve(project,path),path);
  for(const name of ['wdos-runtime.wasm','wdos-compiler.wasm'])
    hashes['runtime/assets/wasm/'+name]=createHash('sha256')
      .update(readFileSync(resolve(runtime,'assets/wasm',name))).digest('hex');
  for(const path of ['src/wasm/repl-worker.js','src/wasm/repl-worker-kernel.js',
    'src/node/script.mjs','tools/repl-worker-node.mjs','tools/cog-transcripts.mjs'])
    hashes['runtime/'+path]=createHash('sha256')
      .update(readFileSync(resolve(runtime,path))).digest('hex');
  const runs=[],toolChecks=[];
  function record() {
    writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({
      scope:'Pet M0 regression and M1 generation/physiology/owned-domain qualification',
      runtime,node:process.version,nodeFlags:process.execArgv,runs,toolChecks,
      longRunDeadlineMs:180000,longRunWorkerHeapLimitMiB:256,hashes,
    },null,2)+'\n');
  }
  record();
  if(!selectedSuite) {
    const result=spawnSync(process.execPath,[...process.execArgv,
      resolve(project,'tests/pet/test-coverage-instrument.mjs')],{
      cwd:project,encoding:'utf8',timeout:30000,
      env:{...process.env,WDOS_ROOT:runtime},
    });
    writeFileSync(resolve(evidence,'coverage-instrument.stdout'),result.stdout??'');
    writeFileSync(resolve(evidence,'coverage-instrument.stderr'),result.stderr??'');
    toolChecks.push({name:'coverage-instrument',status:result.status,expectedChecks:22});record();
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
    assert.equal(result.stderr,'');assert.match(result.stdout,/22 checks passed/u);
    console.log(result.stdout.trim());
  }
  // Both long runs are explicit (roughly 1-2min each), not silently certified
  // by the faster finite default selection.
  for(const suite of selectedSuite?[selectedSuite]:Object.keys(suites).filter(name=>!name.startsWith('long-run')))
    for(const vm of selectedVM?[selectedVM]:['reference','compiled']) {
    if(['long-run','long-run-batch','cost'].includes(suite) && vm==='reference')continue;
    const started=Date.now();
    const result=spawnSync(process.execPath,[...process.execArgv,fileURLToPath(import.meta.url),'--vm',vm,'--suite',suite],{
      // Ten shared fault cases and one VM-specific size case add startup time. Each VM's
      // fuel/journal and each transcript's existing60s deadline are unchanged.
      cwd:project,encoding:'utf8',timeout:suite==='instance-fault'?240000:
        (suite.startsWith('long-run')?200000:120000),maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:runtime,PET_TEST_CHILD:'1'},
    });
    writeFileSync(resolve(evidence,vm+'-'+suite+'.stdout'),result.stdout??'');
    writeFileSync(resolve(evidence,vm+'-'+suite+'.stderr'),result.stderr??'');
    runs.push({vm,suite,expectedChecks:suites[suite],status:result.status,
      signal:result.signal,wallMs:Date.now()-started,error:result.error?.message,
      host:suite==='long-run'?'bounded-datum':(['cost','long-run-batch'].includes(suite)?'script-cli':'transcript'),
      workerHeapLimitMiB:['cost','long-run','long-run-batch'].includes(suite)?256:null});
    record();
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
    assert.equal(result.stderr,'');
    console.log(`${vm}/${suite}: ${suites[suite]}/${suites[suite]} checks pass`);
    for(const line of result.stdout.split('\n').filter(line=>/PET_(?:LONG_RUN|STAGE_COST|INSTANCE_BOUNDARIES|CANONICAL_SIZE) /u.test(line)))
      console.log(line);
  }
  console.log('Evidence: '+evidence);
  if(!selectedSuite)console.log('Long-run gates not rerun: use --suite long-run and --suite long-run-batch.');
} else {
  assert.ok(selectedVM && selectedSuite,'child requires exact VM and suite');
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
    ['/'+path,readFileSync(resolve(runtime,path),'utf8')])]});
  const files={};
  function stage(directory,path) {
    root.mkdir(path);
    for(const entry of readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      assert.ok(!entry.isSymbolicLink(),'source symlink refused');
      const source=resolve(directory,entry.name);
      if(entry.isDirectory())stage(source,path+'/'+entry.name);
      else if(entry.isFile() && /\.(lisp|kb)$/u.test(entry.name))
        files[path+'/'+entry.name]=readFileSync(source,'utf8');
    }
  }
  root.mkdir('/home/nlp');root.mkdir('/home/tests');
  stage(resolve(project,'nlp/expert'),'/home/nlp/expert');
  stage(resolve(project,'pet'),'/home/pet');
  stage(resolve(project,'tests/pet'),'/home/tests/pet');
  let text;
  if(selectedSuite==='long-run') {
    const lines=[
      '(load "/home/tests/pet/test-long-run.lisp")',
      '(pet-test-long-start!)',
      ...Array.from({length:1000},()=>'(pet-test-long-advance!)'),
      '(pet-test-long-close!)',
      '(run-tests/report)',
    ];
    text=await runDatums(runtime,root,files,lines,chunk=>process.stdout.write(chunk));
  } else if(['cost','long-run-batch'].includes(selectedSuite)) {
    // The transcript utility has a fixed 60s total deadline. Use the actual
    // script CLI with an explicit 180s host deadline, unchanged VM/fuel limits,
    // and a fresh exact source tree instead of the user's mounted repository.
    const stageRoot=mkdtempSync('/tmp/opencode/pet-long-run-');
    for(const [path,source] of Object.entries(files)) {
      assert.ok(path.startsWith('/home/'));
      const target=resolve(stageRoot,path.slice('/home/'.length));
      mkdirSync(dirname(target),{recursive:true});
      writeFileSync(target,source);
    }
    const driver=resolve(stageRoot,'init.lisp');
    const scriptSuite=selectedSuite==='long-run-batch'?'long-run':selectedSuite;
    writeFileSync(driver,`(run-file "/home/tests/pet/test-${scriptSuite}.lisp")\n`);
    const result=spawnSync(process.execPath,[...process.execArgv,resolve(runtime,'bin/wdos.mjs'),
      '--timeout','180000','--max-output','1048576',driver],{
      encoding:'utf8',timeout:190000,maxBuffer:1048576,
    });
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
    assert.equal(result.stderr,'');
    text=result.stdout;
  } else {
    text=await typeLines([`(run-file "/home/tests/pet/test-${selectedSuite}.lisp")`],
      {compiled:selectedVM==='compiled',vfs:root,files,lib:true});
  }
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(Number(summaries[0][1]),suites[selectedSuite],text);
  assert.equal(Number(summaries[0][2]),suites[selectedSuite],text);
  if(selectedSuite!=='long-run')process.stdout.write(text);
  if(selectedSuite==='instance-fault') {
    const count=await checkInstanceBoundaries(runtime,selectedVM,files)+
      await checkReviewBoundaries(runtime,selectedVM,files)+
      await checkCanonicalSize(runtime,selectedVM,files);
    console.log(`PET_INSTANCE_BOUNDARIES ${selectedVM}: ${count} actual-VFS scenarios passed`);
  }
}

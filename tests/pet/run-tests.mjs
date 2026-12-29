import {replayChild,replayMatrix} from './console-replay.mjs';
import {checkLab} from './console-host.mjs';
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

import {readTrial} from './survival-check.mjs';
const seeds=[1,1,42,42,2026,2026];
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const runtime=resolve(process.env.WDOS_ROOT ?? resolve(project,'../wdos'));
import {checkSimulationBoundary,faultModes} from './simulation-fault-host.mjs';
const faultCounts=[12, 6, 7, 7, 7, 5, 3, 7, 4, 6];
const simulationCounts=[29, 26, 5, 8, 2, 3];
const reasoningCounts=[23,6,4,4,2,11,8,7,8];
const reasoningOffsets=[0,4,8,12,16,17,18,19,20,21];
const args=process.argv.slice(2);
const options={},suites={import:8,cognition:29,ownership:28,lifecycle:26,quota:7,fault:7,cost:3,
  generation:25,physiology:30,world:33,actions:73,perception:44,reasoning:73,controller:79,'console-layout':49,console:12,'console-clock':16,'console-inspect':19,'console-evidence':39,'console-memory':25,'console-fault':9,'console-break':7,'console-input':8,'console-terminal':7,simulation:73,'simulation-fault':64,instance:47,'instance-fault':31,
  'console-replay':8,survival:6,'long-run':7,'long-run-batch':7};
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
if(selectedSuite==='console-replay')assert.equal(selectedVM,'compiled','console replay requires --vm compiled');
if(selectedSuite==='survival')assert.equal(selectedVM,'compiled','survival requires --vm compiled');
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
      scope:selectedSuite==='console-replay'?'Pet M3 production application replay':selectedSuite==='survival'?'Pet M2 continuous survival and replay':'Pet M0 regression and M1 generation/physiology/owned-domain qualification plus M2 world, actions, perception, reasoning, controller, simulation and fault handling',
      runtime,node:process.version,nodeFlags:process.execArgv,runs,toolChecks,
      longRunDeadlineMs:180000,longRunWorkerHeapLimitMiB:256,hashes,
    },null,2)+'\n');
  }
  record();
  if(!selectedSuite) {
    for(const name of ['check-boundaries','test-survival-check']) {
      const check=spawnSync(process.execPath,[resolve(project,`tests/pet/${name}.mjs`)],{
        cwd:project,encoding:'utf8',timeout:30000,env:{...process.env,WDOS_ROOT:runtime}});
      writeFileSync(resolve(evidence,name+'.stdout'),check.stdout??'');
      writeFileSync(resolve(evidence,name+'.stderr'),check.stderr??'');
      toolChecks.push({name,status:check.status});record();
      assert.ifError(check.error);assert.equal(check.status,0,check.stderr);assert.equal(check.stderr,'');
      console.log(check.stdout.trim());
    }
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
  if(selectedSuite==='console-replay'){replayMatrix(runtime,evidence,runs,record);process.exitCode=0;}
  if(selectedSuite==='survival') {
    console.log('Survival evidence: '+evidence);
    let first;
    for(const [i,seed] of seeds.entries()) {
      const name=`survival-${seed}-${i%2+1}`,started=Date.now();
      const trial=spawnSync(process.execPath,[fileURLToPath(import.meta.url),...args],{
        cwd:project,encoding:'utf8',timeout:200000,maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:runtime,PET_TEST_CHILD:'1',PET_SEED:String(seed)}});
      const text=trial.stdout??'';
      writeFileSync(resolve(evidence,name+'.stdout'),text);
      writeFileSync(resolve(evidence,name+'.stderr'),trial.stderr??'');
      const ticks=[...text.matchAll(/PET_TICK \((\d+) /gu)];
      const row={suite:name,vm:'compiled',seed,status:trial.status,signal:trial.signal,
        wallMs:Date.now()-started,lastObservedTick:ticks.at(-1)?.[1]??null,verified:false};
      runs.push(row);record();console.log(name,row.wallMs+'ms','last tick',row.lastObservedTick);
      assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr?.slice(0,450));
      assert.equal(trial.stderr,'');
      const {trace,result}=readTrial(text);
      if(i%2===0)first=trace;else assert.ok(first===trace,`seed ${seed} trace diverged`);
      Object.assign(row,result,{verified:true,traceSHA256:createHash('sha256').update(trace).digest('hex')});
      record();console.log(name,result);
    }
    console.log('Survival: six verified trials; three exact trace pairs');
  }
  // Both long runs are explicit (roughly 1-2min each), not silently certified
  // by the faster finite default selection.
  for(const suite of ['console-replay','survival'].includes(selectedSuite)?[]:selectedSuite?[selectedSuite]:Object.keys(suites).filter(name=>name!=='survival'&&name!=='console-replay'&&!name.startsWith('long-run')))
    for(const vm of selectedVM?[selectedVM]:['reference','compiled']) {
    if(['long-run','long-run-batch','cost'].includes(suite) && vm==='reference')continue;
    // Independent fixture batches; each child keeps the existing 120s
    // cap, and each fixture retains its own 60s transcript and VM budgets.
    const counts=suite==='reasoning'?reasoningCounts:suite==='simulation'?simulationCounts:
      suite==='simulation-fault'?faultCounts:[suites[suite]];
    assert.equal(counts.reduce((a,b)=>a+b,0),suites[suite]);
    for(const [group] of counts.entries()) {
      const part=counts.length===1?suite:`${suite}-${group+1}`;
      const started=Date.now();
      const result=spawnSync(process.execPath,[...process.execArgv,fileURLToPath(import.meta.url),'--vm',vm,'--suite',suite],{
        // Ten shared fault cases and one VM-specific size case add startup time. Each VM's
        // fuel/journal and each transcript's existing60s deadline are unchanged.
        cwd:project,encoding:'utf8',timeout:suite==='instance-fault'?240000:
          (suite.startsWith('long-run')?200000:120000),maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:runtime,PET_TEST_CHILD:'1',PET_REASONING_GROUP:String(group)},
      });
      writeFileSync(resolve(evidence,vm+'-'+part+'.stdout'),result.stdout??'');
      writeFileSync(resolve(evidence,vm+'-'+part+'.stderr'),result.stderr??'');
      runs.push({vm,suite:part,expectedChecks:counts[group],status:result.status,
        signal:result.signal,wallMs:Date.now()-started,error:result.error?.message,
        host:suite==='long-run'?'bounded-datum':(['cost','long-run-batch'].includes(suite)?'script-cli':'transcript'),
        workerHeapLimitMiB:['cost','long-run','long-run-batch'].includes(suite)?256:null});
      record();
      assert.ifError(result.error);
      assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
      assert.equal(result.stderr,'');
      for(const line of result.stdout.split('\n').filter(line=>/PET_(?:CONSOLE|SIM_BOUNDARY|LONG_RUN|STAGE_COST|INSTANCE_BOUNDARIES|CANONICAL_SIZE) /u.test(line)))
        console.log(line);
    }
    console.log(`${vm}/${suite}: ${suites[suite]}/${suites[suite]} checks pass`);
  }
  console.log('Evidence: '+evidence);
  if(!selectedSuite)console.log('Replay and survival not run: use --vm compiled --suite console-replay and --vm compiled --suite survival. M0 long-run and long-run-batch are also explicit.');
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
  if(selectedSuite==='console-replay'){
    const args=process.argv.splice(2);
    try {await replayChild(runtime,root,files,process.env.PET_REPLAY);}finally{process.argv.push(...args);}
  }else if(selectedSuite==='survival') {
    const seed=Number(process.env.PET_SEED);assert.ok(seeds.includes(seed));
    const lines=['(load "/home/tests/pet/test-survival.lisp")',
      `(define trial (pet-simulation-open ${seed} survival-config))`,
      ...Array.from({length:257},(_,t)=>`(survival-row trial ${t})`),
      '(begin (display "PET_CLOSED ") (write (pet-simulation-close! trial)) (newline))'];
    try {await runDatums(runtime,root,files,lines,chunk=>process.stdout.write(chunk));}
    catch(e) {throw Error(e.message.split('\n')[0]);}
  } else if(['reasoning','simulation','simulation-fault'].includes(selectedSuite)) {
    const counts=selectedSuite==='reasoning'?reasoningCounts:selectedSuite==='simulation'?simulationCounts:faultCounts;
    const offsets=selectedSuite==='reasoning'?reasoningOffsets:counts.map((_,i)=>i).concat(counts.length);
    // Each independent fixture owns an empty VM. Preserve every assertion,
    // the per-form deadline and the aggregate suite process timeout.
    const {readSource}=await load('src/cog/reader.js');
    const path=`/home/tests/pet/test-${selectedSuite}.lisp`,source=files[path];
    const parsed=readSource(source),chars=Array.from(source);
    assert.equal(parsed.error,null);
    const slice=node=>chars.slice(node.start,node.end).join('');
    const cases=parsed.nodes.filter(n=>n.children?.length && slice(n.children[0])==='define-test');
    const group=Number(process.env.PET_REASONING_GROUP);
    assert.ok(Number.isInteger(group) && group>=0 && group<counts.length);
    assert.equal(offsets.length,counts.length+1);
    assert.equal(cases.length,offsets.at(-1));
    let count=0;
    for(const selected of cases.slice(offsets[group],offsets[group+1])) {
      const fixture=parsed.nodes.filter(n=>!cases.includes(n)||n===selected).map(slice).join('\n');
      const output=await typeLines([`(run-file "${path}")`],{compiled:selectedVM==='compiled',
        vfs:root,files:{...files,[path]:fixture},lib:true});
      assert.doesNotMatch(output,/error:|FAIL\s|unexpected error|warning:/u,output);
      const rows=[...output.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
      assert.equal(rows.length,1,output);
      const expected=(slice(selected).match(/\(check\s/gu)??[]).length;
      assert.ok(expected>0);
      assert.equal(Number(rows[0][1]),expected,output);
      assert.equal(Number(rows[0][2]),expected,output);
      count+=expected;
      process.stdout.write(output);
    }
    assert.equal(count,counts[group]);
    if(selectedSuite==='simulation-fault') {
      assert.ok(faultModes.length<=counts.length);
      if(group<faultModes.length)await checkSimulationBoundary(runtime,selectedVM,files,faultModes[group]);
    }
  } else if(selectedSuite==='long-run') {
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
  if(!['console-replay','survival','reasoning','simulation','simulation-fault'].includes(selectedSuite)) {
    assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
    const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
    assert.equal(summaries.length,1,text);
    assert.equal(Number(summaries[0][1]),suites[selectedSuite],text);
    assert.equal(Number(summaries[0][2]),suites[selectedSuite],text);
    if(selectedSuite!=='long-run')process.stdout.write(text);
    if(['console','console-fault','console-break','console-input'].includes(selectedSuite) && selectedVM==='compiled') {
      // WDOS pace fixtures parse process arguments on first import. Pet has
      // already validated its own flags; do not pass them to another parser.
      const args=process.argv.splice(2);
      try {await checkLab(runtime,files,selectedSuite);} finally {process.argv.push(...args);}
    }
    if(selectedSuite==='instance-fault') {
      const count=await checkInstanceBoundaries(runtime,selectedVM,files)+
        await checkReviewBoundaries(runtime,selectedVM,files)+
        await checkCanonicalSize(runtime,selectedVM,files);
      console.log(`PET_INSTANCE_BOUNDARIES ${selectedVM}: ${count} actual-VFS scenarios passed`);
    }
  }
}

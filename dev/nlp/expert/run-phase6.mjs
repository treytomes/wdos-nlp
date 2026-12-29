/** Phase 6 fixtures in fresh actual VMs, using the real package VFS. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const counts={'phase6-recovery':33,'phase6-coexistence':12,'g1-recovery':672,'g4-vectors':960,'g2-regression':50,'g2-family':121,'indexing':120};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]),'invalid options');
  options[args[i]]=args[i+1];
}
const vm=options['--vm'],suite=options['--suite'];
assert.ok(!vm||['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!suite||Object.hasOwn(counts,suite),'no matching suite');
if(process.env.EXPERT_PHASE6_CHILD!=='1') {
  if(!suite||suite==='g4-vectors') {
    const fixture=spawnSync(process.execPath,[resolve(project,'dev/nlp/expert/g4-fixtures.mjs')],{
      cwd:project,encoding:'utf8',timeout:10000,maxBuffer:1048576,
    });
    assert.ifError(fixture.error);assert.equal(fixture.status,0,fixture.stdout+fixture.stderr);
    assert.equal(fixture.stderr,'');process.stdout.write(fixture.stdout);
  }
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const name of suite?[suite]:Object.keys(counts)) {
      const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--suite',name],{
        cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:wdos,EXPERT_PHASE6_CHILD:'1'},
      });
      assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
      assert.equal(result.stderr,'');process.stdout.write(result.stdout);
    }
} else {
  assert.ok(vm&&suite,'exact child selection required');
  const {runTranscript}=await import('./vm-host.mjs');
  const started=performance.now();
  const lines=suite==='g2-family'?[
    '(require "/home/nlp/expert/domain/forward.lisp")',
    '(expert-domain-load! "/home/nlp/expert/domains/family")',
    '(expert-domain-run-inference! "2026-12-16")',
  ]:[];
  lines.push(`(run-file "/home/tests/expert/test/test-${suite}.lisp")`);
  const text=await runTranscript(wdos,project,vm,lines,suite==='phase6-coexistence');
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(Number(summaries[0][1]),counts[suite],text);
  assert.equal(Number(summaries[0][2]),counts[suite],text);
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,counts[suite],text);
  if(suite==='g1-recovery') {
    const samples=[...text.matchAll(/G1 reset\/rebuild\/control ms: (\d+)/gu)].map(match=>Number(match[1]));
    assert.equal(samples.length,28,'missing recovery-cost observations');
    console.log(`G1 RECOVERY COST ${vm}: ${JSON.stringify({sampleMs:samples,minMs:Math.min(...samples),maxMs:Math.max(...samples),sumMs:samples.reduce((a,b)=>a+b,0),scope:'reset/rebuild, assertions, idempotent rerun and independent control; not reset-only timing'})}`);
  }
  console.log(`PHASE6 METRICS ${vm}/${suite}: ${JSON.stringify({wallMs:Math.round(performance.now()-started),maxRSSKiB:process.resourceUsage().maxRSS})}`);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass`);
}

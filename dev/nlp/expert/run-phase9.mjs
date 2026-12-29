/** Isolated actual-VM Phase9 tests; exact positive summaries, no budget changes or retries. */
import assert from 'node:assert/strict';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runTranscript} from './vm-host.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const counts={'phase9-temporal':35,'phase9-claims':30,'phase9-provenance':25,'phase9-scope':46,'phase9-core':83,'phase9-identity':114,'phase9-consensus':115};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i])&&i+1<args.length&&!Object.hasOwn(options,args[i]),'invalid selection');
  options[args[i]]=args[i+1];
}
const vm=options['--vm'],suite=options['--suite'];
assert.ok(!vm||['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!suite||Object.hasOwn(counts,suite),'no matching suite');
if(process.env.EXPERT_PHASE9_CHILD!=='1') {
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const name of suite?[suite]:Object.keys(counts)) {
      const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--suite',name],{
        cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:wdos,EXPERT_PHASE9_CHILD:'1'}});
      assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
      assert.equal(result.stderr,'');process.stdout.write(result.stdout);
    }
} else {
  assert.ok(vm&&suite);
  const text=await runTranscript(wdos,project,vm,[`(run-file "/home/tests/expert/test/test-${suite}.lisp")`]);
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(+summaries[0][1],counts[suite],text);assert.equal(+summaries[0][2],counts[suite],text);
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,counts[suite],text);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass`);
}

/** Phase10 actual-VM retained/graph/export suites, isolated per suite; no live/native app. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const counts={'phase10-diagram':47,'phase10-network':95,'phase10-export':43};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]),'invalid options');
  options[args[i]]=args[i+1];
}
assert.ok(!options['--vm']||['reference','compiled'].includes(options['--vm']),'unknown VM');
assert.ok(!options['--suite']||Object.hasOwn(counts,options['--suite']),'unknown suite');
if(process.env.EXPERT_PHASE10_CHILD!=='1') {
  for(const vm of options['--vm']?[options['--vm']]:['reference','compiled'])
  for(const suite of options['--suite']?[options['--suite']]:Object.keys(counts)) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,'--suite',suite],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos,EXPERT_PHASE10_CHILD:'1'},
    });
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');process.stdout.write(result.stdout);
  }
} else {
  assert.ok(options['--vm']&&options['--suite'],'exact child selection required');
  const {runTranscript}=await import('./vm-host.mjs');
  const vm=options['--vm'],suite=options['--suite'],count=counts[suite];
  const text=await runTranscript(wdos,project,vm,
    [`(run-file "/home/tests/expert/test/test-${suite}.lisp")`]);
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(summaries[0][1],String(count));assert.equal(summaries[0][2],String(count));
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,count,text);
  console.log(`${vm}/${suite}: ${count}/${count} checks pass`);
}

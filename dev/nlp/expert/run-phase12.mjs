/** Focused incremental provider tests, fresh VMs on the immutable Phase11 runtime. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {runTranscript} from './vm-host.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
const project=resolve(fileURLToPath(new URL('../../..', import.meta.url)));
assert.ok(process.env.WDOS_ROOT, 'explicit frozen WDOS_ROOT required');
const wdos=resolve(process.env.WDOS_ROOT), before=runtimeInputs(wdos), args=process.argv.slice(2);
const counts={providers:112,online:109,transport:59},options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]));
  options[args[i]]=args[i+1];
}
checkPhase12Runtime(wdos,{legacy:true});
assert.ok(!options['--vm']||['reference','compiled'].includes(options['--vm']));
assert.ok(!options['--suite']||Object.hasOwn(counts,options['--suite']));
if(!options['--vm'] || !options['--suite']) {
  for(const suite of options['--suite']?[options['--suite']]:Object.keys(counts))
  for(const vm of options['--vm']?[options['--vm']]:['reference','compiled']) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,'--suite',suite],
      {cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,env:process.env});
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');process.stdout.write(result.stdout);
  }
} else {
  const suite=options['--suite'],count=counts[suite];
  const corpus=JSON.parse(readFileSync(new URL('./phase11-corpus.json',import.meta.url),'utf8'));
  const text=await runTranscript(wdos,project,options['--vm'],
    [`(run-file "/home/tests/expert/test/test-phase12-${suite}.lisp")`],false,{
      '/home/env-good':'GEOCODE_MAPS_API_KEY="dummy-key"\nCARTO_BASEMAP_KEY=ignored\n',
      '/home/env-absent':'OTHER=value\n',
      '/home/env-duplicate':'GEOCODE_MAPS_API_KEY=a\nGEOCODE_MAPS_API_KEY=b\n',
      '/home/env-command':'GEOCODE_MAPS_API_KEY="$(evil)"\n',
      '/home/phase12-geocode.json':JSON.stringify(corpus.cases.find(c=>c.document==='geocode').reply),
      '/home/phase12-weather.json':JSON.stringify(corpus.cases.find(c=>c.document==='openmeteo').reply),
      '/home/phase12-ip.json':JSON.stringify(corpus.cases.find(c=>c.document==='ipwhois').reply),
      '/home/transport-good':'{"value":4}',
      '/home/transport-bad':'invalid JSON',
      '/home/transport-trailing':'{} {}',
      '/home/transport-large':' '.repeat(65537),
    });
  const normalized=text.replace(/^(?:> *)+/gmu,'');
  assert.ok(!/^\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(normalized),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(summaries[0][1],String(count),text);assert.equal(summaries[0][2],String(count),text);
  assert.equal((normalized.match(/^\s*PASS\s/gmu)??[]).length,count,text);
  console.log(`${options['--vm']}/phase12-${suite}: ${count}/${count} checks pass`);
}
assert.deepEqual(runtimeInputs(wdos),before);

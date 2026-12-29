/** Focused actual-VM UID qualification only; fixed runtime, fresh memory, finite old budgets. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {hash,project,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT,'explicit fixed WDOS_ROOT required');
const wdos=resolve(process.env.WDOS_ROOT),pins=json('phase11-pins.json');
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const before=runtimeInputs(wdos),args=process.argv.slice(2);
if(args.length===0) {
  const output=mkdtempSync('/tmp/opencode/expert-phase11-uid-');
  const sources=['nlp/expert/services/uid.lisp','tests/expert/test/test-phase11-uid.lisp',
    'dev/nlp/expert/run-phase11-uid.mjs','dev/nlp/expert/phase11-pins.json'];
  const inputs=Object.fromEntries(sources.map(path=>[path,hash(readFileSync(resolve(project,path)))]));
  for(const vm of ['reference','compiled']) {
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),vm],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos},
    });
    writeFileSync(resolve(output,vm+'.stdout'),r.stdout??'');
    writeFileSync(resolve(output,vm+'.stderr'),r.stderr??'');
    writeFileSync(resolve(output,vm+'.status.json'),JSON.stringify({status:r.status,error:r.error?.message??null})+'\n');
    assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
    process.stdout.write(r.stdout);
  }
  assert.deepEqual(runtimeInputs(wdos),before);
  assert.deepEqual(Object.fromEntries(sources.map(path=>[path,hash(readFileSync(resolve(project,path)))])),inputs);
  writeFileSync(resolve(output,'inputs.json'),JSON.stringify({inputs,runtimeInputs:before},null,2)+'\n');
  console.log('UID-only artifacts '+output);
} else {
  assert.equal(args.length,1);assert.ok(['reference','compiled'].includes(args[0]));
  const {runTranscript}=await import('./vm-host.mjs');
  const text=await runTranscript(wdos,project,args[0],
    ['(run-file "/home/tests/expert/test/test-phase11-uid.lisp")']);
  process.stdout.write(text);
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(summaries[0][1],'40');assert.equal(summaries[0][2],'40');
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,40,text);
  assert.deepEqual(runtimeInputs(wdos),before);
  console.log(`${args[0]}/phase11-uid: 40/40 checks pass`);
}

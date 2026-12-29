/** Source-free Phase7 targets against frozen independent captures; no oracle refresh. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {binarySha256,hash,json,project,revision} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT,'Explicit frozen runtime required');
const corpus=json('phase7-corpus.json'),capture=json('phase7-differential.json');
assert.equal(corpus.referenceRevision,revision);assert.equal(capture.referenceRevision,revision);
assert.equal(capture.binarySha256,binarySha256);
assert.equal(capture.corpusSha256,hash(readFileSync(resolve(project,'dev/nlp/expert/phase7-corpus.json'))));
assert.equal(corpus.cases.length,24);assert.equal(capture.records.length,24);
assert.equal(new Set(capture.records.map(r=>r.id)).size,24);
for(const c of corpus.cases){
  const r=capture.records.find(r=>r.id===c.id);assert.ok(r);assert.equal(r.result,c.reference);
  assert.equal(r.stdoutSha256,hash(`P7 ${c.id} ${c.reference}\nP7 END\n`));
  if(c.reference!==c.target)assert.ok(c.decision,'Unexplained semantic difference');
}
const runtime=resolve(process.env.WDOS_ROOT),before=runtimeInputs(runtime);
const evidence=mkdtempSync('/tmp/opencode/expert-phase15-differential-'),records=[];
const script=resolve(project,'dev/nlp/expert/differential-phase7.mjs');
const sourceBefore=hash(readFileSync(script)),corpusBefore=hash(readFileSync(resolve(project,'dev/nlp/expert/phase7-corpus.json')));
for(const vm of ['reference','compiled'])for(const c of corpus.cases){
  const r=spawnSync(process.execPath,[script,'--vm',vm,'--case',c.id],{
    cwd:project,env:{PATH:'/usr/bin:/bin',HOME:evidence,WDOS_ROOT:runtime,EXPERT_PHASE7_CHILD:'1'},
    encoding:'utf8',timeout:90000,maxBuffer:1048576});
  writeFileSync(resolve(evidence,`${vm}-${c.id}.stdout`),r.stdout??'');
  writeFileSync(resolve(evidence,`${vm}-${c.id}.stderr`),r.stderr??'');
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
  const result=JSON.parse(r.stdout);assert.equal(result.vm,vm);assert.equal(result.passed,1);
  assert.equal(result.results[0].id,c.id);assert.equal(result.results[0].result,c.target);
  records.push(result);console.log(`${vm}/${c.id}: PASS`);
}
assert.deepEqual(runtimeInputs(runtime),before);
assert.equal(hash(readFileSync(script)),sourceBefore);
assert.equal(hash(readFileSync(resolve(project,'dev/nlp/expert/phase7-corpus.json'))),corpusBefore);
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({records,referenceRevision:revision,
  corpusSha256:corpusBefore,captureSha256:hash(readFileSync(resolve(project,'dev/nlp/expert/phase7-differential.json'))),
  runtimeInputs:before,fullParity:false,
  scope:'48 fresh target VM cases against24 audited frozen independent MiniScript captures; four explicit differences. No source checkout, fresh MiniScript run, oracle refresh, live network or physical acceptance.'},null,2)+'\n');
console.log(`Phase15 source-free Phase7 targets: 48/48 pass; frozen reference captures audited; ${evidence}/manifest.json`);

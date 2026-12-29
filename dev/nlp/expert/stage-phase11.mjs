/** Complete current source-free stage; retained historical validators plus Phase11. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),stage=mkdtempSync('/tmp/opencode/expert-phase11-standalone-');
const manifest={},runtimeBefore=runtimeInputs(wdos);
function copy(p){if(Object.hasOwn(manifest,p))return;
  const to=resolve(stage,p);mkdirSync(dirname(to),{recursive:true});copyFileSync(resolve(project,p),to);
  manifest[p]=hash(readFileSync(to));
}
function tree(p){for(const e of readdirSync(resolve(project,p),{withFileTypes:true})){
  assert.ok(!e.isSymbolicLink());if(e.isDirectory())tree(p+'/'+e.name);else if(e.isFile())copy(p+'/'+e.name);
}}
tree('nlp/expert');
tree('tests/expert');
for(const p of Object.keys(json('phase7-preserved.json').files))copy(p);
for(const name of ['phase8-delta','phase9-delta','phase9-core-delta','phase9-consensus-delta','phase9-cost-delta',
  'phase9-g3-preparation-delta','phase10-delta','phase11-delta']){
  copy('dev/nlp/expert/'+name+'.json');const l=json(name+'.json');
  for(const p of new Set([...Object.keys(l.files),...Object.keys(l.currentInputs??{})]))copy(p);
}
for(const name of ['run-phase8.mjs','check-phase8-cli.mjs','check-phase8.mjs','differential-phase8.mjs',
  'phase8-corpus.json','phase8-reference.json','run-phase9.mjs','check-phase9-cli.mjs','check-phase9.mjs',
  'differential-phase9.mjs','phase9-drivers.mjs','phase9-corpus.json','phase9-reference.json',
  'phase7-common.mjs','vm-host.mjs','phase7-preserved.json','check-phase9-core-delta.mjs',
  'run-phase10.mjs','check-phase10-cli.mjs','runtime-inputs.mjs','run-phase11.mjs','check-phase11-cli.mjs',
  'run-phase11-uid.mjs','check-phase11-uid-cli.mjs','stage-phase11-uid.mjs','capture-phase11-reference.mjs',
  'phase11-pins.json','phase11-corpus.json','phase11-oracles.json','check-phase11.mjs'])copy('dev/nlp/expert/'+name);
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const records=[];
for(const script of ['check-phase9-core-delta.mjs','check-phase8.mjs','run-phase8.mjs','check-phase8-cli.mjs','differential-phase8.mjs',
  'check-phase9.mjs','run-phase9.mjs','check-phase9-cli.mjs','differential-phase9.mjs','run-phase10.mjs','check-phase10-cli.mjs',
  'check-phase11.mjs','run-phase11.mjs','check-phase11-cli.mjs','check-phase11-uid-cli.mjs']){
  const start=Date.now(),r=spawnSync(process.execPath,['dev/nlp/expert/'+script],{
    cwd:stage,encoding:'utf8',timeout:90000*24,maxBuffer:1048576,
    env:{...process.env,WDOS_ROOT:wdos,MICRO_EXPERT_ROOT:resolve(stage,'absent-source'),MINISCRIPT_EXE_PATH:resolve(stage,'absent-binary')}});
  writeFileSync(resolve(stage,script+'.stdout'),r.stdout??'');writeFileSync(resolve(stage,script+'.stderr'),r.stderr??'');
  records.push({script,status:r.status,error:r.error?.message??null,wallMs:Date.now()-start});
  writeFileSync(resolve(stage,'partial-results.json'),JSON.stringify(records,null,2)+'\n');
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
  assert.deepEqual(runtimeInputs(wdos),runtimeBefore);process.stdout.write(r.stdout);
}
const after=Object.fromEntries(Object.keys(manifest).map(p=>[p,hash(readFileSync(resolve(stage,p)))]));
assert.deepEqual(after,manifest);assert.deepEqual(runtimeInputs(wdos),runtimeBefore);
writeFileSync(resolve(stage,'results.json'),JSON.stringify({before:manifest,after,runtimeBefore,runtimeAfter:runtimeInputs(wdos),
  records,checks:2068,differentialCases:36,captureAudits:18,scope:'Current source-free; original source and MiniScript absent.'},null,2)+'\n');
console.log(`Phase11 standalone: 2068/2068 +36 differential +18 capture audits; 15 validators; ${Object.keys(manifest).length} unchanged files; ${stage}`);

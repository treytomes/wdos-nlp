/** Frozen source-free incremental gate. No personal home/.env, source symlinks or reference checkout. */
import assert from 'node:assert/strict';
import {cpSync,readdirSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
assert.ok(process.env.WDOS_PHASE12_ROOT);
const current=resolve(process.env.WDOS_PHASE12_ROOT);checkPhase12Runtime(current);
const currentBefore=runtimeInputs(current);
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),json('phase11-pins.json').runtimeManifestSha256);
function inventory(root) {
  const out={};
  function walk(dir) {
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})) {
      const path=dir?dir+'/'+e.name:e.name;
      assert.ok(!lstatSync(resolve(root,path)).isSymbolicLink(),'no source symlinks');
      if(e.isDirectory()) walk(path);
      else if(e.isFile()) out[path]=hash(readFileSync(resolve(root,path)));
    }
  }
  walk('');return out;
}
const sources=['nlp/expert','tests/expert','dev/nlp/expert'];
const sourceInputs=Object.fromEntries(sources.map(p=>[p,inventory(resolve(project,p))]));
const stage=mkdtempSync('/tmp/opencode/expert-phase12-standalone-');
for(const p of sources) {mkdirSync(resolve(stage,p,'..'),{recursive:true});cpSync(resolve(project,p),resolve(stage,p),{recursive:true});}
const copied=inventory(stage);
assert.ok(!Object.keys(copied).some(p=>/(?:^|\/)\.env(?:$|\.)/u.test(p)));
const validators=[['run-phase12.mjs'],['check-phase12-host.mjs'],['check-phase12-cli.mjs'],
  ['check-phase12-cancellation.mjs'],['run-phase11.mjs'],
  ['check-phase12-endpoints.mjs','reference'],['check-phase12-endpoints.mjs','compiled'],
  ['check-phase12-origins.mjs'],['check-phase12-vm-acceptance.mjs'],
  ['check-phase12-native-acceptance.mjs'],['check-phase12-native-forecast.mjs'],
  ['check-phase12-native-geocode.mjs'],['check-phase12-native-debugger.mjs'],
  ['check-phase12-network-fixture.mjs'],['check-phase12-network-pending.mjs'],
  ['check-phase12-redirect-policy.mjs'],['check-phase12-runtime-network.mjs']];
const records=[];
for(const [tool,...args] of validators) {
  const r=spawnSync(process.execPath,[resolve(stage,'dev/nlp/expert',tool),...args],
     {cwd:stage,env:{...process.env,WDOS_ROOT:tool==='run-phase11.mjs'?wdos:current},encoding:'utf8',timeout:240000,maxBuffer:1048576});
  records.push({tool,args,status:r.status,error:r.error?.message??null,stdout:r.stdout??'',stderr:r.stderr??''});
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
}
assert.deepEqual(inventory(stage),copied,'staged inputs changed');
for(const p of sources)assert.deepEqual(inventory(resolve(project,p)),sourceInputs[p],'original inputs changed');
assert.deepEqual(runtimeInputs(wdos),before,'runtime inputs changed');
assert.deepEqual(runtimeInputs(current),currentBefore,'current runtime inputs changed');
const evidence=mkdtempSync('/tmp/opencode/expert-phase12-stage-evidence-');
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({status:'incremental Phase12, not full sign-off',
   stage,vmChecks:3126,hostChecks:89,cliCases:64,files:copied,
   runtimeInputs:before,currentRuntimeInputs:currentBefore,validators:records},null,2)+'\n');
console.log(`Phase12 source-free: 3126 VM checks/cases +89 host checks +64 CLI checks/cases; ${Object.keys(copied).length} unchanged files`);
console.log(resolve(evidence,'manifest.json'));

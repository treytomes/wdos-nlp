/** Source-free notebook gate on explicitly selected frozen runtime.
 * Includes current owned-state core, not Phase12's historical isolated source.
 */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,lstatSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {project} from './phase7-common.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT,'Explicit frozen WDOS_ROOT required');
const runtime=resolve(process.env.WDOS_ROOT);checkPhase12Runtime(runtime);
const modules=[
  ['file','check-phase13-file.mjs',23,'phase13 file/frame: 23/23 checks pass',120000],
  ['protocol','check-phase13-protocol.mjs',92,
    ['reference/phase13 protocol: 46/46 checks pass','compiled/phase13 protocol: 46/46 checks pass'],180000],
  ['host','check-phase13-host.mjs',35,'phase13 compiled host: 35/35 checks pass',420000],
  ['cli','check-phase13-cli.mjs',7,'phase13 batch CLI: 7/7 checks pass',300000],
  ['native-adapter','check-phase13-native.mjs',78,
    ['reference/phase13 native adapter: 39/39 checks pass',
      'compiled/phase13 native adapter: 39/39 checks pass'],180000],
  ['native-host','check-phase13-native-host.mjs',27,
    'phase13 native host: 27/27 checks pass; injected HTTP only',300000],
  ['session-regression','run-phase8.mjs',300,
    ['reference/phase8: 81/81 checks pass','compiled/phase8: 81/81 checks pass',
     'reference/phase8-asking: 30/30 checks pass','compiled/phase8-asking: 30/30 checks pass',
     'reference/phase8-options: 26/26 checks pass','compiled/phase8-options: 26/26 checks pass',
     'reference/phase8-bounds: 13/13 checks pass','compiled/phase8-bounds: 13/13 checks pass'],900000],
  ['provider-regression','run-phase12.mjs',560,
    ['reference/phase12-providers: 112/112 checks pass','compiled/phase12-providers: 112/112 checks pass',
     'reference/phase12-online: 109/109 checks pass','compiled/phase12-online: 109/109 checks pass',
     'reference/phase12-transport: 59/59 checks pass','compiled/phase12-transport: 59/59 checks pass'],900000],
];
const args=process.argv.slice(2);
assert.ok(!args.length||(args.length===2&&args[0]==='--module'&&modules.some(m=>m[0]===args[1])),
  'Unknown module/no matching checks');
const evidence=mkdtempSync('/tmp/opencode/expert-phase13-gate-'),stage=resolve(evidence,'stage');
mkdirSync(stage);
for(const path of ['nlp/expert','tests/expert','dev/nlp/expert']) {
  mkdirSync(resolve(stage,path,'..'),{recursive:true});
  cpSync(resolve(project,path),resolve(stage,path),{recursive:true,filter:p=>{
    if(lstatSync(p).isSymbolicLink())throw new Error('Qualification source symlink');
    return !p.split('/').at(-1).startsWith('.');
  }});
}
function snapshot(root) {
  const files={};
  function walk(dir) {
    for(const entry of readdirSync(dir,{withFileTypes:true})) {
      const path=resolve(dir,entry.name);
      if(entry.isDirectory())walk(path);
      else if(entry.isFile())files[path.slice(root.length+1)]=createHash('sha256').update(readFileSync(path)).digest('hex');
      else throw new Error('Unexpected staged source');
    }
  }
  walk(root);return files;
}
const before=snapshot(stage),runtimeBefore=runtimeInputs(runtime),records=[];
for(const [name,script,count,expected,timeout] of modules.filter(m=>!args.length||m[0]===args[1])) {
  const result=spawnSync(process.execPath,[resolve(stage,'dev/nlp/expert',script)],
    {cwd:stage,env:{PATH:'/usr/bin:/bin',HOME:evidence,WDOS_ROOT:runtime},
      encoding:'utf8',timeout,maxBuffer:2097152});
  writeFileSync(resolve(evidence,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(evidence,name+'.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
  assert.equal(result.stderr,'');
  for(const summary of Array.isArray(expected)?expected:[expected])
    assert.ok(result.stdout.includes(summary),result.stdout);
  records.push({name,script,count,status:result.status,summaryValidated:true});
  console.log(`${name}: ${count}/${count} checks pass`);
}
assert.deepEqual(snapshot(stage),before,'Staged inputs changed');
assert.deepEqual(runtimeInputs(runtime),runtimeBefore,'Frozen runtime inputs changed');
const count=records.reduce((n,r)=>n+r.count,0);
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({
  scope:'Headless notebook and injected native adapter/compiled-host checks plus current session/provider regressions; not physical native/editor/full parity qualification',
  runtime,records,checks:count,files:before,runtimeFiles:runtimeBefore,
},null,2)+'\n');
console.log(`phase13 notebook gate: ${count}/${count}; ${records.length} validators; `+
  `${Object.keys(before).length} unchanged source files; ${evidence}/manifest.json`);

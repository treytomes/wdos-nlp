/** Execute copied editor/tour validators in a new self-contained delivery. */
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2);
const runtime=resolve(process.env.WDOS_ROOT),before=runtimeInputs(runtime);
const evidence=mkdtempSync('/tmp/opencode/expert-delivery-execution-'),out=resolve(evidence,'delivery');
const records=[];
const run=(name,script,args,root,selectedRuntime,timeout,extraEnv={})=>{
  const result=spawnSync(process.execPath,[script,...args],{cwd:root,
    env:{PATH:'/usr/bin:/bin',HOME:evidence,WDOS_ROOT:selectedRuntime,...extraEnv},encoding:'utf8',
    timeout,maxBuffer:4194304});
  writeFileSync(resolve(evidence,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(evidence,name+'.stderr'),result.stderr??'');
  records.push({name,status:result.status,error:result.error?.message??null});
  assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stderr,'');
  return result.stdout;
};
run('package',resolve(project,'dev/nlp/expert/package-phase15.mjs'),
  ['--runtime',runtime,'--out',out],project,runtime,120000);
const manifest=JSON.parse(readFileSync(resolve(out,'delivery-manifest.json'),'utf8'));
const copiedRuntime=resolve(out,'wdos'),copiedBefore=runtimeInputs(copiedRuntime);
assert.ok(run('delivered-layout',resolve(out,'dev/nlp/expert/check-source-layout.mjs'),[],
  out,copiedRuntime,300000).includes('runtime has no test-tree imports'));
const manual=run('delivered-manual',resolve(out,'dev/nlp/expert/check-manual.mjs'),['--run'],
  out,copiedRuntime,300000);
assert.ok(manual.includes('6 compiled notebook cells and both-VM core/context cleanup passed'));
const editor=run('delivered-editor',resolve(out,'dev/nlp/expert/check-phase14.mjs'),[],
  out,copiedRuntime,900000);assert.ok(editor.includes('phase14 candidate checks complete'));
const tours=run('delivered-tours',resolve(out,'dev/nlp/expert/check-phase15-tours.mjs'),[],
  out,copiedRuntime,900000);assert.ok(tours.includes('phase15 offline tours complete'));
for(const [name,script,expected,timeout] of [
  ['delivered-renderer','check-phase14-renderer.mjs','phase14 production renderer: 43/43 checks pass',120000],
  ['delivered-service-ownership','check-phase14-services.mjs','phase14 service/test ownership: 13/13 checks pass',120000],
  ['delivered-test-refusals','check-phase14-tests.mjs','phase14 compiled test refusals: 9/9 checks pass',900000]
])assert.ok(run(name,resolve(out,'dev/nlp/expert',script),[],out,copiedRuntime,timeout).includes(expected));
for(const name of ['vscode-ext/expert','extension']){
  const result=run(name==='extension'?'packaged-test-cli':'source-layout-test-cli',resolve(out,name,'test-cli.mjs'),
    ['--runtime',copiedRuntime,'--node',process.execPath,'--file','test-phase8.lisp','--name','session-positive'],
    out,copiedRuntime,900000);
  const selected=JSON.parse(result.trim());assert.equal(selected.pass,true);assert.equal(selected.code,0);
}
for(const [name,script,expected] of [
  ['packaged-extension','check-phase14-extension.mjs','phase14 production extension: 13/13 checks pass'],
  ['packaged-service-ownership','check-phase14-services.mjs','phase14 service/test ownership: 13/13 checks pass']
])assert.ok(run(name,resolve(out,'dev/nlp/expert',script),[],out,copiedRuntime,120000,
  {WDOS_EXPERT_EXTENSION_ROOT:resolve(out,'extension')}).includes(expected));
for(const file of manifest.files)
  assert.equal(hash(readFileSync(resolve(out,file.path))),file.sha256,'Delivered source changed: '+file.path);
assert.deepEqual(runtimeInputs(copiedRuntime),copiedBefore);
assert.deepEqual(runtimeInputs(runtime),before);
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({records,delivery:out,
  inputFiles:manifest.files.length,runtimeUnchanged:true,filesUnchanged:true,fullParity:false,
  scope:'Actual compiled editor/negative-test and notebook tour validators, source-layout/packaged default test CLI and packaged extension activation/service-ownership fixtures executed from delivered source/runtime only. No installation, live HTTP, physical renderer or clean-release certification.'},null,2)+'\n');
console.log(`phase15 delivered execution complete; ${manifest.files.length} unchanged copied inputs; ${evidence}/manifest.json`);

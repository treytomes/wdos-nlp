/** Exact-allowlist UID-only source-free qualification, not a Phase11 completion stage. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2,'stage-phase11-uid takes no options');
assert.ok(process.env.WDOS_ROOT,'explicit fixed WDOS_ROOT required');
const wdos=resolve(process.env.WDOS_ROOT),pins=json('phase11-pins.json');
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const before=runtimeInputs(wdos),output=mkdtempSync('/tmp/opencode/expert-phase11-uid-standalone-');
const stage=resolve(output,'stage');
const files=[
  'nlp/expert/services/uid.lisp','nlp/expert/services/LICENSE',
  'tests/expert/test/test-phase11-uid.lisp',
  'dev/nlp/expert/phase11-pins.json','dev/nlp/expert/phase7-common.mjs',
  'dev/nlp/expert/runtime-inputs.mjs','dev/nlp/expert/vm-host.mjs',
  'dev/nlp/expert/run-phase11-uid.mjs','dev/nlp/expert/check-phase11-uid-cli.mjs',
];
const inputs={};
for(const path of files) {
  const from=resolve(project,path),to=resolve(stage,path),stat=lstatSync(from);
  assert.ok(stat.isFile()&&!stat.isSymbolicLink(),path);
  const bytes=readFileSync(from);inputs[path]=hash(bytes);
  mkdirSync(dirname(to),{recursive:true});writeFileSync(to,bytes);
}
assert.equal(inputs['nlp/expert/services/LICENSE'],pins.files.LICENSE);
writeFileSync(resolve(output,'inputs.json'),JSON.stringify(inputs,null,2)+'\n');
const env={...process.env,WDOS_ROOT:wdos,MICRO_EXPERT_ROOT:'/unavailable/phase11-reference',
  MINISCRIPT_EXE_PATH:'/unavailable/phase11-miniscript'};
async function run(name) {
  const stdout=[],stderr=[];
  const result=await new Promise((accept,reject)=>{
    const child=spawn(process.execPath,[resolve(stage,'dev/nlp/expert',name)],{cwd:stage,env});
    let size=0;
    const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error(name+' exceeded unchanged 90s process budget'));},90000);
    child.stdout.on('data',data=>{size+=data.length;stdout.push(data);if(size>1048576)child.kill('SIGKILL');});
    child.stderr.on('data',data=>{size+=data.length;stderr.push(data);if(size>1048576)child.kill('SIGKILL');});
    child.on('error',error=>{clearTimeout(timer);reject(error);});
    child.on('close',(status,signal)=>{clearTimeout(timer);accept({status,signal});});
  });
  const out=Buffer.concat(stdout),err=Buffer.concat(stderr);
  writeFileSync(resolve(output,name+'.stdout'),out);
  writeFileSync(resolve(output,name+'.stderr'),err);
  writeFileSync(resolve(output,name+'.status.json'),JSON.stringify(result)+'\n');
  assert.equal(result.status,0,out.toString()+err.toString());assert.equal(result.signal,null);
  assert.equal(err.length,0);assert.ok(out.length+err.length<=1048576);
  return {name,...result,stdoutSha256:hash(out),stderrSha256:hash(err)};
}
const settled=await Promise.allSettled(['run-phase11-uid.mjs','check-phase11-uid-cli.mjs'].map(run));
// Both frozen jobs finish before any inputs can be edited or a failure is raised.
for(const r of settled)if(r.status==='rejected')throw r.reason;
const records=settled.map(r=>r.value);
for(const path of files){
  assert.equal(hash(readFileSync(resolve(project,path))),inputs[path],path+' origin drift');
  assert.equal(hash(readFileSync(resolve(stage,path))),inputs[path],path+' stage drift');
}
assert.deepEqual(runtimeInputs(wdos),before);
writeFileSync(resolve(output,'results.json'),JSON.stringify({
  scope:'UID-only source-free subset; no GRFON/request/reply/admission or full old catalog qualification.',
  records,inputs,runtimeInputs:before,checks:86,miniScriptDependency:false,
},null,2)+'\n');
console.log(`UID-only source-free stage: 86/86, ${files.length} unchanged staged files; ${output}`);

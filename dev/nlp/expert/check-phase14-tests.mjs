/** Real compiled test-adapter refusals in owned fixtures; never alters user suites. */
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {hash} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {config} from '../../../vscode-ext/expert/runtime.mjs';
import {discover,runCase} from '../../../vscode-ext/expert/tests.mjs';
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2);
const evidence=mkdtempSync('/tmp/opencode/expert-test-refusals-'),root=resolve(evidence,'nlp/expert'),
  testsRoot=resolve(evidence,'tests/expert');
mkdirSync(root,{recursive:true});
mkdirSync(resolve(testsRoot,'test'),{recursive:true});
const sources={
  'selection.lisp':`(require 'test)\n(define-test good (check 1 1))\n(define-test excluded-bad (check 1 2))\n`,
  'empty.lisp':`(require 'test)\n(define-test empty (if #f #f))\n`,
  'empty-receipt.lisp':`(require 'test)\n(define-test empty-receipt (check 1 1))\n(display "== RESULT: 0/0 checks passed ==\\n")\n(exit 0)\n`,
  'missing.lisp':`(require 'test)\n(define-test missing (check 1 1))\n(exit 0)\n`,
  'multiple.lisp':`(require 'test)\n(define-test multiple (check 1 1))\n(run-tests/report)\n`
};
for(const [name,source] of Object.entries(sources))writeFileSync(resolve(testsRoot,'test',name),source,{flag:'wx'});
const before=runtimeInputs(process.env.WDOS_ROOT),records=[];
const c=config({runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,
  timeoutMs:300000,maxOutputBytes:4194304},evidence,root);
const check=async(name,fn)=>{await fn();records.push({name,pass:true});console.log('PASS '+name);};
await check('no-match discovery refuses',()=>assert.throws(()=>discover(root,{name:'absent'}),/No matching/));
await check('file/name filters select exactly one case',()=>{
  const found=discover(root,{file:'selection.lisp',name:'good'});
  assert.equal(found.length,1);assert.equal(found[0].name,'good');
});
for(const [name,file,test,pass,code,total] of [
  ['nonselected failing body stays inert','selection.lisp','good',true,0,1],
  ['selected failed assertion refuses','selection.lisp','excluded-bad',false,1,1],
  ['zero-check framework exit refuses','empty.lisp','empty',false,1,0],
  ['zero-check status-zero receipt refuses','empty-receipt.lisp','empty-receipt',false,0,0],
  ['missing summary refuses normal exit','missing.lisp','missing',false,0,null],
  ['multiple passing summaries refuse','multiple.lisp','multiple',false,0,null]
])await check(name,async()=>{
  const item=discover(root,{file,name:test})[0],result=await runCase(c,item);
  writeFileSync(resolve(evidence,test+'.json'),JSON.stringify(result,null,2)+'\n');
  assert.equal(result.cancelled,false);assert.equal(result.problem,null);assert.equal(result.stderr,'');
  assert.equal(result.code,code,JSON.stringify(result));assert.equal(result.pass,pass,JSON.stringify(result));
  assert.equal(result.checks?.total??null,total);
  if(pass)assert.ok(!result.stdout.includes('excluded-bad'));
});
await check('selected removed declaration refuses before execution',async()=>{
  await assert.rejects(runCase(c,{file:'test/selection.lisp',name:'removed',id:'removed'}),/no longer exists/);
});
for(const [name,source] of Object.entries(sources))assert.equal(hash(readFileSync(resolve(testsRoot,'test',name))),hash(source));
assert.deepEqual(runtimeInputs(process.env.WDOS_ROOT),before);
writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({records,runtimeUnchanged:true,sourceUnchanged:true,
  scope:'Actual compiled adapter positive selection and failed/zero/missing/multiple summaries; no physical VS Code certification'},null,2)+'\n');
console.log(`phase14 compiled test refusals: ${records.length}/${records.length} checks pass; ${evidence}/manifest.json`);

/** Internal child only. Parent supplies exclusive transcript and report FDs. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {measurementPlan} from './measurement-plan.mjs';
import {observeHost} from './isolated-evidence.mjs';

const [scope,vm,mode,project,runtime,id]=process.argv.slice(2);
assert.ok(id && measurementPlan(scope).some(a=>a.vm===vm && a.mode===mode));
const isolated=mode==='isolated', dir=resolve(project,'tests/pet');
const hash=s=>createHash('sha256').update(s).digest('hex');
const source=readFileSync(resolve(dir,isolated?'coverage-host.mjs':'grouped-coverage-host.mjs'),'utf8');
let code;
if(isolated) code=observeHost(source);
else {
  assert.equal(hash(source),'7b139dacbc281123f138f87defab526c5dfc27844ca9c939311e58a93f6d15be','review grouped host revision');
  const call="const text=await typeLines(lines,{compiled:vm==='compiled',vfs});";
  assert.equal(source.split(call).length,2);
  code=source.replace('vm, only) {','vm, only, transcripts) {').replace(call,call+'\n      transcripts.push(text);');
}
if(scope==='layout') {
  const anchor='    const testPath=';
  assert.equal(code.split(anchor).length,2);
  code=code.replace(anchor,"    if(suite!=='console-layout')continue;\n"+anchor);
}
code=code.replace(/from '\.\/(.+?\.mjs)'/gu,(_,name)=>'from '+JSON.stringify(pathToFileURL(resolve(dir,name)).href));
const host=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
let starts=0;
const capture={push(text){writeFileSync(3,JSON.stringify({id,index:starts++,text})+'\n');}};
const native=isolated ? await host.runCoverage(runtime,project,vm,capture) :
  await host.runGroupedCoverage(runtime,project,vm,undefined,capture);
if(scope==='layout') {
  native.focusedSuite='console-layout';
  for(const key of ['covered','total','percent','files']) delete native[key];
}
writeFileSync(4,JSON.stringify({scope,id,vm,mode,starts,hostHash:hash(source),observerHash:hash(code),native}));

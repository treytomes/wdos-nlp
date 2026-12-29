/** Frozen input validation, one full sequential catalog execution, no retry or timeout-as-pass. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
assert.equal(process.argv.length,2,'validate-phase9 takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const output=mkdtempSync('/tmp/opencode/expert-phase9-validation-'),paths=[];
function tree(path,extensions) {
  for(const e of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!e.isSymbolicLink());const file=path+'/'+e.name;
    if(e.isDirectory())tree(file,extensions);else if(e.isFile()&&extensions.test(file))paths.push(file);
  }
}
tree('nlp/expert',/\.(lisp|kb|json)$/u);tree('dev/nlp/expert',/\.(mjs|lisp|json|stdout)$/u);
tree('tests/expert',/\.(lisp|kb|json|grfon|kbnb)$/u);
paths.push('dev/nlp/run-expert-tests.mjs');
function snapshot() {
  return Object.fromEntries([...paths.map(path=>[path,resolve(project,path)]),
    ...['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm','src/cog/interpreter.js']
      .map(path=>['WDOS_ROOT/'+path,resolve(wdos,path)])]
    .map(([key,path])=>[key,createHash('sha256').update(readFileSync(path)).digest('hex')]));
}
const before=snapshot(),start=Date.now();
const planning=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs','--plan'],{
  cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576});
assert.ifError(planning.error);assert.equal(planning.status,0,planning.stderr);assert.equal(planning.stderr,'');
const plan=JSON.parse(planning.stdout);
assert.equal(plan.length,94);assert.equal(plan.reduce((n,item)=>n+item.count,0),8243);
assert.ok(plan.every(item=>Number.isSafeInteger(item.timeoutMs)&&item.timeoutMs>0));
// Only the outer orchestration bound changes. Each existing independently
// bounded invocation and its evaluator/output limits remain exactly unchanged.
const aggregateTimeoutMs=plan.reduce((n,item)=>n+item.timeoutMs,0)+60000;
writeFileSync(resolve(output,'plan.json'),JSON.stringify({plan,aggregateTimeoutMs},null,2)+'\n');
const result=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs'],{
  cwd:project,encoding:'utf8',timeout:aggregateTimeoutMs,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:wdos,EXPERT_VALIDATION_REPORT:resolve(output,'cases.json')}});
writeFileSync(resolve(output,'unified.stdout'),result.stdout??'');
writeFileSync(resolve(output,'unified.stderr'),result.stderr??'');
const after=snapshot();
writeFileSync(resolve(output,'evidence.json'),JSON.stringify({before,after,status:result.status,
  wallMilliseconds:Date.now()-start,aggregateTimeoutMs,date:new Date().toISOString(),wdos,
  error:result.error?.message??null,
  scope:'Expert functional/test/tool/capture inputs and three named runtime inputs; not unrelated runtime source or physical certification.'},null,2)+'\n');
assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stderr,'');
assert.deepEqual(after,before,'inputs changed during validation');
assert.match(result.stdout,/EXPERT TOTAL: 8243\/8243 checks; 94 isolated runs;/u);
const records=JSON.parse(readFileSync(resolve(output,'cases.json')));
assert.equal(records.length,plan.length);
for(let i=0;i<plan.length;i++) {
  const record=records[i];assert.deepEqual(
    {name:record.name,vm:record.vm,count:record.count,timeoutMs:record.timeoutMs},plan[i]);
  assert.equal(record.status,0);assert.equal(record.signal,null);assert.equal(record.error,null);
  assert.equal(record.summaryValidated,true);
}
console.log(`Phase9 Option2+B frozen unified: 8243/8243; 94 validated isolated runs; ${Object.keys(before).length} SHA-identical inputs; ${Date.now()-start}ms wall; evidence ${output}`);

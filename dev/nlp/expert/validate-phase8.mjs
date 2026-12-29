/** One explicit final current-code run, with input hashes before/after; no retries. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
assert.equal(process.argv.length,2,'validate-phase8 takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const output=mkdtempSync('/tmp/opencode/expert-phase8-validation-'),paths=[];
function tree(path,extensions) {
  for(const entry of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!entry.isSymbolicLink());
    const file=path+'/'+entry.name;
    if(entry.isDirectory())tree(file,extensions);
    else if(entry.isFile()&&extensions.test(file))paths.push(file);
  }
}
tree('nlp/expert',/\.(lisp|kb|json)$/u);
tree('tests/expert',/\.(lisp|kb|json|grfon|kbnb)$/u);
tree('dev/nlp/expert',/\.(mjs|lisp|json|stdout)$/u);
paths.push('dev/nlp/run-expert-tests.mjs');
function snapshot() {
  return Object.fromEntries([...paths.map(path=>[path,resolve(project,path)]),
    ...['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm','src/cog/interpreter.js']
      .map(path=>['WDOS_ROOT/'+path,resolve(wdos,path)])]
    .map(([key,path])=>[key,createHash('sha256').update(readFileSync(path)).digest('hex')]));
}
const before=snapshot(),start=Date.now();
const result=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs'],{
  cwd:project,encoding:'utf8',timeout:900000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos}});
writeFileSync(resolve(output,'unified.stdout'),result.stdout??'');
writeFileSync(resolve(output,'unified.stderr'),result.stderr??'');
const after=snapshot();
writeFileSync(resolve(output,'evidence.json'),JSON.stringify({before,after,status:result.status,
  wallMilliseconds:Date.now()-start,wdos,scope:'Expert functional/test/tool/capture inputs and three explicitly named runtime inputs, not all runtime source or whole-engine performance certification.'},null,2)+'\n');
assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
assert.equal(result.stderr,'');assert.deepEqual(after,before,'inputs changed during validation');
assert.match(result.stdout,/EXPERT TOTAL: 7337\/7337 checks; 79 isolated runs;/u);
console.log(`Phase8 final unified: 7337/7337; 79 isolated runs; ${Object.keys(before).length} SHA-identical inputs; evidence ${output}`);

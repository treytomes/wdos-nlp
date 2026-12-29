/** Freeze functional/runtime inputs around one explicit validation, no retries. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
assert.equal(process.argv.length,2,'validate-indexing.mjs takes no options');
function inventory() {
  const files={};
  function add(base,path,key=path) {files[key]=createHash('sha256').update(readFileSync(resolve(base,path))).digest('hex');}
  function walk(path) {
    for(const e of readdirSync(resolve(project,path),{withFileTypes:true})) {
      assert.ok(!e.isSymbolicLink(),'symlink in functional inputs');
      const file=path+'/'+e.name;
      if(e.isDirectory())walk(file);
      else if(e.isFile()&&/\.(?:lisp|kb|mjs|json)$/u.test(file))add(project,file);
    }
  }
  walk('nlp/expert');walk('dev/nlp/expert');add(project,'dev/nlp/run-expert-tests.mjs');
  for(const p of ['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm','src/cog/interpreter.js'])
    add(wdos,p,'runtime/'+p);
  return files;
}
const out=mkdtempSync('/tmp/opencode/expert-index-validation-'),before=inventory();
writeFileSync(resolve(out,'before-sha.json'),JSON.stringify(before,null,2)+'\n');
console.log(`Frozen validation: ${out}; ${Object.keys(before).length} inputs`);
const started=performance.now();
const result=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs'],{
  cwd:project,encoding:'utf8',timeout:600000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos},
});
writeFileSync(resolve(out,'validation.stdout'),result.stdout??'');
writeFileSync(resolve(out,'validation.stderr'),result.stderr??'');
const after=inventory();
writeFileSync(resolve(out,'after-sha.json'),JSON.stringify(after,null,2)+'\n');
writeFileSync(resolve(out,'status.json'),JSON.stringify({
  status:result.status,signal:result.signal,error:result.error?.message??null,wallMs:Math.round(performance.now()-started),
  unchanged:JSON.stringify(before)===JSON.stringify(after),
},null,2)+'\n');
assert.deepEqual(after,before,'functional inputs moved during validation');
assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
assert.equal(result.stderr,'');assert.match(result.stdout,/EXPERT TOTAL: [1-9]\d*\/[1-9]\d* checks;/u);
process.stdout.write(result.stdout);

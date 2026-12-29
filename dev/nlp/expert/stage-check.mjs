/** Disposable delivery validation: no personal home/images or source generators. */
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
assert.equal(process.argv.length,2,'stage-check.mjs takes no options');
const stage=mkdtempSync('/tmp/opencode/expert-delivery-');
const manifest=[];
function copy(file) {
  const source=resolve(project,file),target=resolve(stage,file);
  mkdirSync(dirname(target),{recursive:true});copyFileSync(source,target);
  manifest.push({file,sha256:createHash('sha256').update(readFileSync(target)).digest('hex')});
}
function tree(path) {
  for(const entry of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!entry.isSymbolicLink(),`symlink refused: ${path}/${entry.name}`);
    const file=path+'/'+entry.name;
    if(entry.isDirectory())tree(file);
    else if(entry.isFile()&&!/\.(?:wdimg|wasm|zip|png)$/u.test(entry.name))copy(file);
  }
}
for(const name of ['expert','eliza','vader','lemma','delivery'])tree('nlp/'+name);
copy('nlp/README.md');copy('dev/nlp/README.md');copy('dev/nlp/run-expert-tests.mjs');
for(const file of ['run-phase1.mjs','run-phase2.mjs','run-phase2b.mjs','run-phase3.mjs',
  'run-phase4.mjs','run-phase5.mjs','run-phase6.mjs','vm-host.mjs','benchmark.mjs','summary.mjs','stage-g2.mjs',
  'profile-indexing.mjs','profile-indexing.lisp','validate-indexing.mjs',
   'check-phase5-cli.mjs','check-phase5-console.mjs','check-g3-failures.mjs',
   'run-phase8.mjs','check-phase8-cli.mjs',
  'g1-recovery-evidence.json','g2-evidence.json','g3-failure-evidence.json','g4-fixtures.mjs',
  'g4-inputs.json','g4-reference.json','g4-policy.json','g4-comparison.json',
  'compare-g4-vectors.mjs','source-inventory.json','expected.json',
  'phase6-baseline.json','phase6-diagnostics.json','phase6-validation.json'])
  copy('dev/nlp/expert/'+file);
tree('dev/nlp/expert/pharo-baseline');
writeFileSync(resolve(stage,'delivery-manifest.json'),JSON.stringify({wdos,files:manifest},null,2)+'\n');
// Only the explicit external runtime remains. Source/generator scripts were not
// delivered; tests/fixtures, licenses and historical captures are local.
const result=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs'],{
  cwd:stage,encoding:'utf8',timeout:600000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos},
});
writeFileSync(resolve(stage,'validation.stdout'),result.stdout??'');
writeFileSync(resolve(stage,'validation.stderr'),result.stderr??'');
console.log(`Staged delivery: ${stage}; ${manifest.length} hash-inventoried files`);
assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
assert.equal(result.stderr,'');
assert.match(result.stdout,/EXPERT TOTAL: [1-9]\d*\/[1-9]\d* checks;/u);
process.stdout.write(result.stdout);

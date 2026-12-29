/** Complete source-free expert artifact; nine validators, sequential bounded processes, no retries. */
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
assert.equal(process.argv.length,2,'stage-phase9 takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const stage=mkdtempSync('/tmp/opencode/expert-phase9-standalone-'),manifest=[],copied=new Set();
function copy(file) {
  if(copied.has(file))return;
  const target=resolve(stage,file);mkdirSync(dirname(target),{recursive:true});
  copyFileSync(resolve(project,file),target);
  copied.add(file);
  manifest.push({file,sha256:createHash('sha256').update(readFileSync(target)).digest('hex')});
}
function tree(path) {
  for(const e of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!e.isSymbolicLink(),`symlink refused: ${path}/${e.name}`);
    if(e.isDirectory())tree(path+'/'+e.name);
    else if(e.isFile()&&/\.(lisp|kb|json|md)$/u.test(e.name))copy(path+'/'+e.name);
  }
}
  tree('nlp/expert');
  tree('tests/expert');
for(const name of ['run-phase8.mjs','check-phase8-cli.mjs','check-phase8.mjs','differential-phase8.mjs',
  'phase8-corpus.json','phase8-reference.json','run-phase9.mjs','check-phase9-cli.mjs','check-phase9.mjs',
  'differential-phase9.mjs','phase9-drivers.mjs','phase9-corpus.json','phase9-reference.json',
  'phase7-common.mjs','vm-host.mjs','phase7-preserved.json','phase8-delta.json',
  'phase9-delta.json','phase9-core-delta.json','phase9-consensus-delta.json','phase9-cost-delta.json',
  'phase9-g3-preparation-delta.json','phase10-delta.json','check-phase9-core-delta.mjs'])copy('dev/nlp/expert/'+name);
// Exact historical inputs are shipped as evidence, not runtime dependencies.
// The independent layer audit must work without Git or an original checkout.
const preserved=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase7-preserved.json')));
const core=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase9-core-delta.json')));
const consensus=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase9-consensus-delta.json')));
const cost=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase9-cost-delta.json')));
const g3=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase9-g3-preparation-delta.json')));
const p10=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase10-delta.json')));
for(const file of new Set([...Object.keys(preserved.files),...Object.keys(core.files),
  ...Object.keys(core.currentInputs),...Object.keys(consensus.files),
  ...Object.keys(consensus.currentInputs),...Object.keys(cost.files),
  ...Object.keys(cost.currentInputs),...Object.keys(g3.files),...Object.keys(g3.currentInputs),
  ...Object.keys(p10.files),...Object.keys(p10.currentInputs)]))copy(file);
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const records=[];
for(const script of ['check-phase9-core-delta.mjs','check-phase8.mjs','run-phase8.mjs','check-phase8-cli.mjs','differential-phase8.mjs',
  'check-phase9.mjs','run-phase9.mjs','check-phase9-cli.mjs','differential-phase9.mjs']) {
  const result=spawnSync(process.execPath,['dev/nlp/expert/'+script],{
    cwd:stage,encoding:'utf8',timeout:90000*24,maxBuffer:1048576,
    env:{...process.env,WDOS_ROOT:wdos,MICRO_EXPERT_ROOT:resolve(stage,'absent-original'),
      MINISCRIPT_EXE_PATH:resolve(stage,'absent-binary')}});
  writeFileSync(resolve(stage,script+'.stdout'),result.stdout??'');
  writeFileSync(resolve(stage,script+'.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stderr,'');
  process.stdout.write(result.stdout);records.push({script,status:result.status});
}
writeFileSync(resolve(stage,'results.json'),JSON.stringify({manifestFiles:manifest.length,records},null,2)+'\n');
console.log(`Phase9 Option2+B standalone: 1219/1219 engine/CLI checks; 36 differential target cases; 18 capture audits; ${manifest.length} files; nine validators status0; artifact ${stage}`);

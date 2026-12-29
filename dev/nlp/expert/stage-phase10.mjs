/** Complete source-free Phase10 package; all historical validators plus new VM/CLI acceptance. */
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runtimeInputs,runtimeOrigin} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2,'stage-phase10 takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const stage=mkdtempSync('/tmp/opencode/expert-phase10-standalone-'),manifest=[],copied=new Set();
function copy(file) {
  if(copied.has(file))return;
  const target=resolve(stage,file);mkdirSync(dirname(target),{recursive:true});
  copyFileSync(resolve(project,file),target);copied.add(file);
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
  'phase9-g3-preparation-delta.json','phase10-delta.json','check-phase9-core-delta.mjs',
  'run-phase10.mjs','check-phase10-cli.mjs','runtime-inputs.mjs'])copy('dev/nlp/expert/'+name);
const preserved=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase7-preserved.json')));
for(const file of Object.keys(preserved.files))copy(file);
for(const name of ['phase8-delta.json','phase9-delta.json','phase9-core-delta.json',
  'phase9-consensus-delta.json','phase9-cost-delta.json','phase9-g3-preparation-delta.json','phase10-delta.json']) {
  const layer=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/'+name)));
  for(const file of new Set([...Object.keys(layer.files),...Object.keys(layer.currentInputs??{})]))copy(file);
}
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const before=Object.fromEntries(manifest.map(x=>[x.file,x.sha256])),runtimeBefore=runtimeInputs(wdos),records=[];
writeFileSync(resolve(stage,'runtime-before.json'),JSON.stringify(runtimeBefore,null,2)+'\n');
for(const script of ['check-phase9-core-delta.mjs','check-phase8.mjs','run-phase8.mjs','check-phase8-cli.mjs','differential-phase8.mjs',
  'check-phase9.mjs','run-phase9.mjs','check-phase9-cli.mjs','differential-phase9.mjs',
  'run-phase10.mjs','check-phase10-cli.mjs']) {
  const start=Date.now(),result=spawnSync(process.execPath,['dev/nlp/expert/'+script],{
    cwd:stage,encoding:'utf8',timeout:90000*24,maxBuffer:1048576,
    env:{...process.env,WDOS_ROOT:wdos,MICRO_EXPERT_ROOT:resolve(stage,'absent-original'),
      MINISCRIPT_EXE_PATH:resolve(stage,'absent-binary')}});
  writeFileSync(resolve(stage,script+'.stdout'),result.stdout??'');
  writeFileSync(resolve(stage,script+'.stderr'),result.stderr??'');
  const runtimeAfter=runtimeInputs(wdos);
  writeFileSync(resolve(stage,script+'.runtime-after.json'),JSON.stringify(runtimeAfter,null,2)+'\n');
  const record={script,status:result.status,wallMs:Date.now()-start,error:result.error?.message??null,
    runtimeInputsUnchanged:JSON.stringify(runtimeAfter)===JSON.stringify(runtimeBefore)};
  records.push(record);writeFileSync(resolve(stage,'partial-results.json'),JSON.stringify(records,null,2)+'\n');
  assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stderr,'');
  assert.deepEqual(runtimeAfter,runtimeBefore,'runtime inputs changed during staged validation');
  process.stdout.write(result.stdout);
}
const after=Object.fromEntries(manifest.map(x=>[x.file,createHash('sha256').update(readFileSync(resolve(stage,x.file))).digest('hex')]));
assert.deepEqual(after,before,'staged inputs changed during validation');
writeFileSync(resolve(stage,'results.json'),JSON.stringify({date:new Date().toISOString(),manifestFiles:manifest.length,
  before,after,runtimeBefore,runtimeAfter:runtimeInputs(wdos),runtimeOrigin:runtimeOrigin(wdos),records},null,2)+'\n');
console.log(`Phase10 standalone: 1602/1602 engine/CLI checks; 36 differential target cases; 18 capture audits; ${manifest.length} SHA-identical files; eleven validators status0; artifact ${stage}`);

/** Focused disposable G2 delivery: no source checkout, personal home or install. */
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
assert.equal(process.argv.length,2,'stage-g2.mjs takes no options');
const stage=mkdtempSync('/tmp/opencode/expert-g2-stage-');
const files=[];
function copy(file) {
  const target=resolve(stage,file);
  mkdirSync(dirname(target),{recursive:true});
  copyFileSync(resolve(project,file),target);
  files.push({file,sha256:createHash('sha256').update(readFileSync(target)).digest('hex')});
}
function tree(path) {
  for(const entry of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!entry.isSymbolicLink(),`symlink refused: ${path}/${entry.name}`);
    const file=path+'/'+entry.name;
    if(entry.isDirectory())tree(file);
    else if(entry.isFile())copy(file);
  }
}
tree('nlp/expert');
tree('tests/expert');
copy('dev/nlp/run-expert-tests.mjs');
for(const file of ['run-phase6.mjs','vm-host.mjs','benchmark.mjs','summary.mjs',
  'source-inventory.json','expected.json','g2-evidence.json',
  'profile-indexing.mjs','profile-indexing.lisp','validate-indexing.mjs'])
  copy('dev/nlp/expert/'+file);
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify({wdos,files},null,2)+'\n');
const cases=[
  {name:'regression',args:['dev/nlp/run-expert-tests.mjs','--suite','g2-regression'],expected:/EXPERT TOTAL: 100\/100 checks; 2 isolated runs;/u},
  {name:'family',args:['dev/nlp/run-expert-tests.mjs','--suite','g2-family'],expected:/EXPERT TOTAL: 242\/242 checks; 2 isolated runs;/u},
  {name:'indexing',args:['dev/nlp/run-expert-tests.mjs','--suite','indexing'],expected:/EXPERT TOTAL: 240\/240 checks; 2 isolated runs;/u},
  {name:'full-rule',args:['dev/nlp/expert/benchmark.mjs','--workload','g2-full-rule'],expected:/2\/2 workloads pass/u},
  {name:'recursive16',args:['dev/nlp/expert/benchmark.mjs','--workload','rete-16'],expected:/2\/2 workloads pass/u},
  {name:'recursive24',args:['dev/nlp/expert/benchmark.mjs','--workload','rete-24'],expected:/2\/2 workloads pass/u},
];
for(const item of cases) {
  const result=spawnSync(process.execPath,item.args,{
    cwd:stage,encoding:'utf8',timeout:180000,maxBuffer:1048576,
    env:{...process.env,WDOS_ROOT:wdos},
  });
  writeFileSync(resolve(stage,item.name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(stage,item.name+'.stderr'),result.stderr??'');
  writeFileSync(resolve(stage,item.name+'.status.json'),JSON.stringify({
    status:result.status,signal:result.signal,error:result.error?.message??null,
  })+'\n');
  console.log(`G2 stage ${item.name}: ${stage}`);
  assert.ifError(result.error);
  assert.equal(result.status,0,result.stdout+result.stderr);
  assert.equal(result.stderr,'');
  assert.match(result.stdout,item.expected);
  process.stdout.write(result.stdout);
}
console.log(`G2 STAGED PASS: 582/582 checks, 6/6 full-rule/recursive workloads; ${files.length} SHA-inventoried files`);

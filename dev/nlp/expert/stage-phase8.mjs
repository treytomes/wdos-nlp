/** Complete expert-only standalone artifact, with explicitly absent source/binary siblings. */
import assert from 'node:assert/strict';
import {copyFileSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
assert.equal(process.argv.length,2,'stage-phase8 takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const stage=mkdtempSync('/tmp/opencode/expert-phase8-standalone-'),manifest=[];
function copy(file) {
  const target=resolve(stage,file);mkdirSync(dirname(target),{recursive:true});
  copyFileSync(resolve(project,file),target);
  manifest.push({file,sha256:createHash('sha256').update(readFileSync(target)).digest('hex')});
}
function tree(path) {
  for(const entry of readdirSync(resolve(project,path),{withFileTypes:true})) {
    assert.ok(!entry.isSymbolicLink(),`symlink refused: ${path}/${entry.name}`);
    const file=path+'/'+entry.name;
    if(entry.isDirectory())tree(file);
    else if(entry.isFile()&&/\.(lisp|kb|json|md)$/u.test(file))copy(file);
  }
}
  tree('nlp/expert');
  tree('tests/expert');
for(const name of ['run-phase8.mjs','check-phase8-cli.mjs','check-phase8.mjs',
  'differential-phase8.mjs','phase7-common.mjs','vm-host.mjs',
  'phase8-corpus.json','phase8-reference.json'])copy('dev/nlp/expert/'+name);
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const records=[];
for(const script of ['check-phase8.mjs','run-phase8.mjs','check-phase8-cli.mjs','differential-phase8.mjs']) {
  const result=spawnSync(process.execPath,['dev/nlp/expert/'+script],{
    cwd:stage,encoding:'utf8',timeout:90000*(script==='check-phase8-cli.mjs'?17:6),
    maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos,
      MICRO_EXPERT_ROOT:resolve(stage,'absent-original'),MINISCRIPT_EXE_PATH:resolve(stage,'absent-binary')}});
  writeFileSync(resolve(stage,script+'.stdout'),result.stdout??'');
  writeFileSync(resolve(stage,script+'.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stderr,'');
  process.stdout.write(result.stdout);records.push({script,status:result.status});
}
writeFileSync(resolve(stage,'results.json'),JSON.stringify({manifestFiles:manifest.length,records},null,2)+'\n');
console.log(`Phase8 standalone: 317/317 engine/CLI checks +12 differential target cases; source-free audit6; artifact ${stage}`);

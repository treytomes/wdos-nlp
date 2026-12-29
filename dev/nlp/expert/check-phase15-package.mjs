/** Fresh delivery integrity/refusal checks. No VM, install, publication or live network. */
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,lstatSync,writeFileSync,symlinkSync} from 'node:fs';
import {resolve,relative,isAbsolute,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {project} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT);
const runtime=resolve(process.env.WDOS_ROOT),before=runtimeInputs(runtime);
const evidence=mkdtempSync('/tmp/opencode/expert-package-validation-'),out=resolve(evidence,'delivery');
const script=resolve(project,'dev/nlp/expert/package-phase15.mjs'),records=[];
const hash=data=>createHash('sha256').update(data).digest('hex');
const execute=(name,args)=>{
  const result=spawnSync(process.execPath,[script,...args],{cwd:evidence,
    env:{PATH:'/usr/bin:/bin',HOME:evidence},encoding:'utf8',timeout:120000,maxBuffer:1048576});
  writeFileSync(resolve(evidence,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(evidence,name+'.stderr'),result.stderr??'');assert.ifError(result.error);
  records.push({name,status:result.status});return result;
};
const made=execute('fresh',['--runtime',runtime,'--out',out]);assert.equal(made.status,0,made.stderr);
const manifest=JSON.parse(readFileSync(resolve(out,'delivery-manifest.json'),'utf8')),paths=new Set();
let bytes=0;
for(const file of manifest.files){
  assert.ok(!paths.has(file.path),'Duplicate manifest entry');paths.add(file.path);
  assert.ok(!isAbsolute(file.path)&&!file.path.split('/').some(p=>!p||p.startsWith('.')),'Hidden/traversing entry');
  const path=resolve(out,file.path);assert.ok(!relative(out,path).startsWith('..'));
  assert.ok(lstatSync(path).isFile());const data=readFileSync(path);bytes+=data.length;
  assert.equal(data.length,file.bytes);assert.equal(hash(data),file.sha256);
  assert.ok(!/\.(?:env|wdimg)$/iu.test(file.path));
}
const inventory=[];
function walk(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const path=resolve(dir,entry.name);assert.ok(!entry.isSymbolicLink());
    if(entry.isDirectory())walk(path);else {assert.ok(entry.isFile());inventory.push(relative(out,path));}
  }
}
walk(out);assert.deepEqual(inventory.filter(p=>p!=='delivery-manifest.json').sort(),[...paths].sort());
assert.ok(paths.size<=8192&&bytes<=268435456);
for(const path of ['extension/package.json','extension/LICENSE','vscode-ext/expert/LICENSE',
  'extension/resources/expert/notebook/host.mjs',
  'vscode-ext/expert/runtime.mjs','vscode-ext/expert/tests.mjs',
  'extension/resources/fixtures/phase11-corpus.json','extension/resources/fixtures/phase11-oracles.json',
  'docs/expert/README.md','docs/expert/12-scope.md','docs/expert/examples/first-family.kbnb',
  'tests/expert/README.md','tests/expert/test/test-phase8.lisp',
  'nlp/expert/session/init.lisp','extension/tests/expert/README.md',
  'extension/tests/expert/test/test-phase8.lisp','extension/resources/expert/session/init.lisp',
  'nlp/expert/docs/remaining-work.md','dev/nlp/expert/documentation/inventory.json',
  'dev/nlp/expert/documentation/archive/phase-11-progress.md',
  'dev/nlp/run-expert-tests.mjs','wdos/runtime-snapshot.json',
  'extension/resources/expert/services/LICENSE','extension/resources/expert/domains/family/LICENSE.micro-expert'])
  assert.ok(paths.has(path),'Required delivery input missing: '+path);
assert.equal(JSON.parse(readFileSync(resolve(out,'extension/package.json'),'utf8')).license,'MIT');
assert.deepEqual(readFileSync(resolve(out,'extension/LICENSE')),readFileSync(resolve(project,'vscode-ext/expert/LICENSE')));
assert.ok(![...paths].some(path=>path.startsWith('nlp/expert/editor/')),'Legacy nested extension copied');
assert.ok(manifest.licensing.includes('MIT')&&!manifest.licensing.includes('UNLICENSED'));
for(const peer of ['eliza','vader','lemma','delivery'])
  assert.ok([...paths].some(path=>path.startsWith('extension/resources/peers/'+peer+'/')),'Missing copied peer');
// Standalone extension documentation must not point outside its copied assets.
let documentationLinks=0;
for(const path of [...paths].filter(path=>path.endsWith('.md')&&(
  path==='extension/README.md'||path==='extension/resources/documentation/README.md'||
  path.startsWith('extension/resources/manual/')||path==='extension/tests/expert/README.md'||
  path==='extension/tests/expert/tours/README.md'||
  ['README.md','TODO.md','docs/README.md','docs/remaining-work.md','docs/known-gaps.md',
    'docs/physical-editor-acceptance.md']
    .some(name=>path==='extension/resources/expert/'+name)))) {
  const text=readFileSync(resolve(out,path),'utf8').replace(/```[\s\S]*?```/gu,'');
  for(const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/gu)){
    const href=match[1];if(/^(?:https?:|mailto:|#)/u.test(href))continue;
    const target=resolve(dirname(resolve(out,path)),href.split('#')[0]);
    const local=relative(resolve(out,'extension'),target);
    assert.ok(local!=='..'&&!local.startsWith('../')&&!isAbsolute(local),'External portable documentation link: '+path);
    assert.ok(paths.has(relative(out,target)),'Missing portable documentation target: '+path+' '+href);
    documentationLinks++;
  }
}
assert.deepEqual(runtimeInputs(resolve(out,'wdos')),before,'Copied runtime contract differs');
const saved=readFileSync(resolve(out,'delivery-manifest.json'));
assert.notEqual(execute('existing',['--runtime',runtime,'--out',out]).status,0);
assert.deepEqual(readFileSync(resolve(out,'delivery-manifest.json')),saved);
assert.notEqual(execute('relative-output',['--runtime',runtime,'--out','relative-output']).status,0,
  'Relative output must refuse before publication');
const link=resolve(evidence,'linked-output');symlinkSync(out,link);
assert.notEqual(execute('symlink-output',['--runtime',runtime,'--out',link]).status,0);
assert.deepEqual(readFileSync(resolve(out,'delivery-manifest.json')),saved);
assert.deepEqual(runtimeInputs(runtime),before,'Original runtime changed');
writeFileSync(resolve(evidence,'validation.json'),JSON.stringify({records,files:paths.size,bytes,documentationLinks,
  runtime,delivery:out,runtimeUnchanged:true,fullParity:false,
  scope:'Exact copied file/runtime integrity and CLI refusals; no VM execution, install or publication.'},null,2)+'\n');
console.log(`phase15 package checks complete: ${paths.size}/${paths.size} file hashes, exact runtime and fresh/existing/relative/symlink contracts; ${evidence}/validation.json`);

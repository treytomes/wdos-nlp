/** One source inventory for headless VMs and isolated CLI packages.
 * No runtime JavaScript dependency: this is developer-side fixture plumbing.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,resolve,posix} from 'node:path';
import {fileURLToPath} from 'node:url';
export const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
export const ELIZA_ROOT=resolve(PROJECT,'nlp/eliza');
export const ELIZA_DOCS=resolve(PROJECT,'docs/eliza');
export const ELIZA_TESTS=resolve(PROJECT,'tests/eliza');

export function readElizaSources({tests=true}={}) {
  const files={};
  const walk=(directory,prefix='')=>{
    for(const entry of readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      const name=prefix+entry.name,path=resolve(directory,entry.name);
      if(entry.isDirectory()) walk(path,name+'/');
      else if(entry.isFile() && entry.name.endsWith('.lisp')) files[name]=readFileSync(path,'utf8');
      else if(entry.isFile()) assert.ok(!/\.(?:mjs|js|ts)$/u.test(entry.name),'host code in runtime package: '+name);
    }
  };
  walk(ELIZA_ROOT);
  if(tests) {
    // Preserve the isolated VM/CLI fixture topology, not repository ownership.
    // Real suites live only at tests/eliza and import the real runtime there.
    // Copied fixtures mount the runtime as one package with local test aliases.
    for(const entry of readdirSync(ELIZA_TESTS,{withFileTypes:true})) {
      if(!entry.isFile() || !entry.name.endsWith('.lisp')) continue;
      let source=readFileSync(resolve(ELIZA_TESTS,entry.name),'utf8');
      if(entry.name==='tests.lisp') {
        source=source.replace(/(\((?:require|load|run-file) ")\.\//gu,'$1tests/');
        files['tests.lisp']=source;
      } else {
        source=source.replace(/(\((?:require|load|run-file) ")\.\.\/\.\.\/nlp\/eliza\//gu,'$1../');
        files['tests/'+entry.name]=source;
      }
    }
  }
  return files;
}

export function createElizaDirectories(vfs,base='/home/nlp/eliza') {
  const directories=new Set();
  for(const name of Object.keys(readElizaSources())) {
    let directory=posix.dirname(name);
    while(directory!=='.') {directories.add(directory);directory=posix.dirname(directory);}
  }
  for(const directory of [...directories].sort((a,b)=>a.split('/').length-b.split('/').length || a.localeCompare(b)))
    vfs.mkdir(base+'/'+directory);
}

export function stageElizaSources(directory) {
  for(const [name,source] of Object.entries(readElizaSources())) {
    const path=resolve(directory,name);
    mkdirSync(dirname(path),{recursive:true});writeFileSync(path,source);
  }
}

export function checkElizaBoundaries() {
  const files=readElizaSources({tests:false});
  assert.ok(!existsSync(resolve(ELIZA_ROOT,'tests')),'test suites returned to the runtime package');
  assert.ok(!existsSync(resolve(ELIZA_ROOT,'tests.lisp')),'test entry returned to the runtime package');
  for(const entry of readdirSync(ELIZA_TESTS,{withFileTypes:true})) {
    if(!entry.isFile() || !entry.name.endsWith('.lisp'))continue;
    const path=resolve(ELIZA_TESTS,entry.name);
    for(const match of readFileSync(path,'utf8').matchAll(/\((?:require|load|run-file) "([^"]+)"/gu))
      assert.ok(existsSync(resolve(dirname(path),match[1])),'missing relocated test import: '+path+' -> '+match[1]);
  }
  for(const [name,source] of Object.entries(files)) {
    if(!name.startsWith('core/')) continue;
     for(const match of source.matchAll(/\((?:require|load) "([^"]+)"\)/gu)) {
       const target=posix.normalize(posix.join(posix.dirname(name),match[1]));
       assert.ok(target.startsWith('core/') ||
         (name==='core/rules.lisp' && target==='profiles/original.lisp'),
         'outward core dependency: '+name+' -> '+target);
   }
   const original=files['profiles/original.lisp'];
   assert.ok(original,'isolated ORIGINAL policy missing');
   const policyCode=original.replace(/"(?:\\.|[^"\\])*"|;[^\n]*/gu,'');
   assert.ok(!/\((?:require|load|run-file|eliza-register-profile!|eliza-install-script!|make-eliza|display|read-line)\s/u.test(policyCode),
     'base profile must only declare policy data');
   for(const name of ['%eliza-original-policy','%eliza-rules','%eliza-groups',
     '%eliza-contractions','%eliza-reflections','%eliza-fallbacks'])
     assert.ok(original.includes(`(define ${name}`),'base policy missing '+name);
    const code=source.replace(/"(?:\\.|[^"\\])*"|;[^\n]*/gu,'');
    assert.ok(!/\((?:read-line|display|console-[\w!?-]+|input-read-event|with-input-events)\s/u.test(code),
      'physical I/O in core: '+name);
  }
  assert.ok(files['app/stream.lisp'].includes('(define (eliza-run'),'stream adapter missing');
  assert.ok(!files['core/eliza.lisp'].includes('(define (eliza-run'),'stream loop leaked into core');
  assert.ok(!/\(require "(?:evaluate|chat-actions|chat-model)\.lisp"\)/u.test(files['app/chat-state.lisp']),
    'state imports evaluator/dispatcher or compatibility composition');
  assert.ok(!/\(define \((?:eliza-chat-submit!|eliza-chat-choose!|%eliza-chat-evaluate!|%eliza-chat-submit-source!)/u
    .test(files['app/chat-state.lisp']),'command/evaluation dispatcher leaked into state');
  for(const [name,source] of Object.entries(files)) {
     for(const match of source.matchAll(/\((?:require|load) "([^"]+)"\)/gu)) {
      const target=posix.normalize(posix.join(posix.dirname(name),match[1]));
      if(target.startsWith('../')) continue; // explicit external VADER library
      assert.ok(files[target]!==undefined,'missing runtime import: '+name+' -> '+target);
    }
  }
  const documents=directory=>{
    for(const entry of readdirSync(directory,{withFileTypes:true})) {
      const path=resolve(directory,entry.name);
      if(entry.isDirectory()) documents(path);
      else if(entry.isFile() && entry.name.endsWith('.md')) {
        for(const match of readFileSync(path,'utf8').matchAll(/\]\(([^)]+)\)/gu)) {
          const target=match[1].split('#')[0];
          if(!target || /^(?:https?:|mailto:)/u.test(target)) continue;
          assert.ok(existsSync(resolve(dirname(path),decodeURIComponent(target))),'broken documentation link: '+path+' -> '+target);
        }
      }
    }
  };
  documents(ELIZA_ROOT);
  assert.ok(!existsSync(resolve(ELIZA_ROOT,'docs')),'documentation returned to the runtime package');
  documents(ELIZA_DOCS);
  documents(ELIZA_TESTS);
  console.log('ELIZA package: inward core dependencies, separate stream adapter, no runtime host code and documentation links pass');
}

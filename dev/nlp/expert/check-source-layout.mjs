/** Relocation invariants only; no oracle rewriting, VM execution or publishing. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {project} from './phase7-common.mjs';
import {currentSourceKey} from './source-layout.mjs';

assert.equal(process.argv.length,2);
const roots=['nlp/expert','tests/expert'],files=[];
function walk(path) {
  for(const entry of readdirSync(path,{withFileTypes:true})) {
    assert.ok(!entry.isSymbolicLink(),'Source symlink refused');
    const next=resolve(path,entry.name);
    if(entry.isDirectory())walk(next);else if(entry.isFile())files.push(next);
  }
}
for(const root of roots)walk(resolve(project,root));
for(const name of ['examples','parity','probes','test','tours'])
  assert.ok(!existsSync(resolve(project,'nlp/expert',name)),'Old source folder remains: '+name);
assert.equal(readdirSync(resolve(project,'nlp/expert/session')).filter(name=>name.endsWith('.lisp')).length,9);
const tests=files.filter(path=>relative(project,path).startsWith('tests/expert/'));
assert.equal(tests.length,97,'96 relocated test/walkthrough files plus README expected');
let imports=0;
for(const path of files.filter(path=>path.endsWith('.lisp'))) {
  const text=readFileSync(path,'utf8'),runtime=relative(project,path).startsWith('nlp/expert/');
  for(const match of text.matchAll(/\((?:require|load|run-file)\s+"([^"\n]+)"/gu)) {
    const arg=match[1];if(!arg.startsWith('.'))continue;
    const target=resolve(dirname(path),arg);
    assert.ok(existsSync(target),relative(project,path)+' unresolved import: '+arg);
    if(runtime)assert.ok(!relative(project,target).startsWith('tests/'),'Runtime imports a test asset');
    imports++;
  }
  assert.ok(!/\/home\/nlp\/expert\/(?:parity|test|probes|examples|tours)(?:\/|")/u.test(text),
    relative(project,path)+' stale execution path');
}
assert.equal(currentSourceKey('nlp/expert/parity/init.lisp'),'nlp/expert/session/init.lisp');
assert.equal(currentSourceKey('nlp/expert/parity/phase9/init.lisp'),'tests/expert/parity/phase9/init.lisp');
assert.equal(currentSourceKey('nlp/expert/test/test-domain.lisp'),'tests/expert/test/test-domain.lisp');
assert.equal(currentSourceKey('nlp/expert/domain/init.lisp'),'nlp/expert/domain/init.lisp');
console.log(`Expert layout: 9 runtime session modules, 96 relocated assets and ${imports} resolved relative imports; runtime has no test-tree imports.`);

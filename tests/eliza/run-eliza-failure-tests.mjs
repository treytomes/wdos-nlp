/** Phase16: actual independent evaluators and compiled CLI, fresh memory only. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
checkElizaBoundaries();
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');createElizaDirectories(root);
  const files=Object.fromEntries(Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
  const text=await typeLines([
    '(require "/home/nlp/eliza/experiments/failures.lisp")',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "study loaded VADER"))',
    '(run-file "/home/nlp/eliza/tests/failures.lisp")',
    '(run-file "/home/nlp/eliza/tests/trace.lisp")',
    '(run-file "/home/nlp/eliza/tests/extensions.lisp")',
    '(load "/home/nlp/eliza/examples/failures.lisp")',
    '(display "FAILURE_STUDY_END") (newline)',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/ELIZA failures: \d+ checks passed\./u);
  assert.match(text,/ELIZA trace: \d+ checks passed\./u);
  assert.match(text,/ELIZA extensions: \d+ checks passed\./u);
  assert.ok(!text.includes('Finite authored-rule study;'), 'example import executed');
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA failures: \d+ checks passed\./u)[0]} Trace/extensions regression and quiet unscored imports pass.`);
}
const fixture=mkdtempSync('/tmp/opencode/eliza-failures-');
stageElizaSources(fixture);
writeFileSync(resolve(fixture,'phase16.lisp'),'(require "tests.lisp")\n(eliza-run-tests "failures")\n(require "example.lisp")\n(eliza-run-example "failures")\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(fixture,'phase16.lisp')],{
  encoding:'utf8',timeout:120000,maxBuffer:1048576,
});
assert.ifError(cli.error);assert.equal(cli.status,0,cli.stdout+'\n'+cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/ELIZA failures: \d+ checks passed\./u);
assert.match(cli.stdout,/Finite authored-rule study; not understanding or human sentiment\./u);
console.log('Compiled CLI: Phase16 tests and finite report example pass; no input/network/native sessions.');

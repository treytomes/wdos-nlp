/** Phase14 focused pure helper checks in both actual wdos evaluators. */
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
import {runMemoryStudyImageChecks} from './host/memory-study-images.mjs';

const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
checkElizaBoundaries();
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
    ['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');
  createElizaDirectories(root);
  const files=Object.fromEntries(Object.entries(readElizaSources()).map(([name,source])=>
    ['/home/nlp/eliza/'+name,source]));
  const output=await typeLines([
    '(require "/home/nlp/eliza/experiments/slip-hash.lisp")',
    '(display "P14_QUIET_END") (newline)',
    '(run-file "/home/nlp/eliza/tests/slip-hash.lisp")',
    '(run-file "/home/nlp/eliza/tests/memory-study.lisp")',
    '(run-file "/home/nlp/eliza/tests/profiles.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!output.includes('error:'),output);
  assert.ok(!output.split('P14_QUIET_END')[0].includes('checks passed.'),'quiet helper ran tests');
  assert.match(output,/ELIZA SLIP hash: 51 checks passed\./u);
  assert.match(output,/ELIZA memory study: \d+ checks passed\./u);
  assert.match(output,/ELIZA profiles: 85 checks passed\./u);
  console.log(`${compiled?'Compiled':'Reference'}: 51 SLIP hash, ${output.match(/ELIZA memory study: \d+ checks passed\./u)[0]} and85 profile checks pass; no historical emulator`);
}
const directory=mkdtempSync('/tmp/opencode/eliza-memory-suite-');
stageElizaSources(directory);
writeFileSync(resolve(directory,'p14-suite.lisp'),
  '(run-file "tests/slip-hash.lisp")\n(run-file "tests/memory-study.lisp")\n(run-file "examples/historical-memory.lisp")\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(directory,'p14-suite.lisp')],{
  encoding:'utf8',timeout:60000,
});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/ELIZA SLIP hash: 51 checks passed\./u);
assert.match(cli.stdout,/ELIZA memory study: \d+ checks passed\./u);
assert.ok(cli.stdout.includes('DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR NOTEBOOK HERE'),cli.stdout);
assert.ok(cli.stdout.includes('Why do you say your notebook here?'),cli.stdout);
assert.ok(cli.stdout.includes('Source-backed memory study; not an executed CTSS/Nolan conformance test.'),cli.stdout);
console.log('Phase14 compiled CLI: pure suites and finite FIFO/periodic/LIMIT/raw-replay comparison pass in a disposable source package');
await runMemoryStudyImageChecks();

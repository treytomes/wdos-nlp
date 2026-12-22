/** Phase19 corpus and native feature plan: never external bots or AIML execution. */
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
    '(run-file "/home/nlp/eliza/tests/traditions.lisp")',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "tradition import loaded VADER"))',
    '(load "/home/nlp/eliza/examples/traditions.lisp")',
    '(display "TRADITIONS_END") (newline)',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/ELIZA traditions: \d+ checks passed\./u);
  assert.ok(!text.includes('Local ELIZA evidence only;'), 'example import executed');
  assert.ok(!text.includes('Native feature plan:'), 'feature example import executed');
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA traditions: \d+ checks passed\./u)[0]} No external bot, data import or VADER.`);
}
const fixture=mkdtempSync('/tmp/opencode/eliza-traditions-');
stageElizaSources(fixture);
writeFileSync(resolve(fixture,'phase19.lisp'),'(require "tests.lisp")\n(eliza-run-tests "traditions")\n(require "example.lisp")\n(eliza-run-example "traditions")\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(fixture,'phase19.lisp')],{
  encoding:'utf8',timeout:120000,maxBuffer:1048576,
});
assert.ifError(cli.error);assert.equal(cli.status,0,cli.stdout+'\n'+cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/ELIZA traditions: \d+ checks passed\./u);
assert.match(cli.stdout,/Local ELIZA evidence only; PARRY\/Jabberwacky\/A\.L\.I\.C\.E\. not observed\./u);
assert.match(cli.stdout,/Native feature plan: design only, not implemented or AIML-compatible\./u);
console.log('Compiled CLI: shared nine-case corpus, native feature plan and finite example pass in fresh memory; no historical executions.');

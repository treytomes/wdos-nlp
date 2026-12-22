/** Phase28 focused actual-VM/CLI suite; no personal app, image or init. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
import {runResponseChecks} from './host/response-checks.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=p=>import(pathToFileURL(resolve(WDOS,p)).href);
checkElizaBoundaries();
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');root.mkdir('/home/nlp/vader');createElizaDirectories(root);
  const files=Object.fromEntries(Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,s]));
  for(const p of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    files['/home/nlp/vader/'+p]=readFileSync(resolve(PROJECT,'nlp/vader',p),'utf8');
  const out=await typeLines([
    '(load "/home/nlp/eliza/init.lisp")',
    '(unless (guard (e ((error-object? e) #t)) eliza-enable-response-policy! #f) (error "initializer imported response policy"))',
    '(run-file "/home/nlp/eliza/tests/response-policy.lisp")',
    '(run-file "/home/nlp/eliza/examples/response-policy.lisp")',
    '(run-file "/home/nlp/eliza/tests.lisp")',
    '(run-file "/home/nlp/eliza/tests/sentiment.lisp")',
    '(run-file "/home/nlp/eliza/tests/trace.lisp")',
    '(run-file "/home/nlp/eliza/tests/profiles.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!out.includes('error:'),out);
  for(const label of ['ELIZA response policy','ELIZA','ELIZA sentiment','ELIZA trace','ELIZA profiles'])
    assert.match(out,new RegExp(`${label}: \\d+ checks passed\\.`,'u'));
  console.log(`${compiled?'Compiled':'Reference'}: ${out.match(/ELIZA response policy: \d+ checks passed\./u)[0]} Legacy/sentiment/trace/profile regressions pass.`);
}
const dir=mkdtempSync('/tmp/opencode/eliza-response-suite-');
mkdirSync(resolve(dir,'eliza'));mkdirSync(resolve(dir,'vader'));stageElizaSources(resolve(dir,'eliza'));
for(const p of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
  writeFileSync(resolve(dir,'vader',p),readFileSync(resolve(PROJECT,'nlp/vader',p)));
writeFileSync(resolve(dir,'suite.lisp'),'(run-file "eliza/tests/response-policy.lisp")\n(run-file "eliza/examples/response-policy.lisp")\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(dir,'suite.lisp')],{encoding:'utf8',timeout:60000});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/ELIZA response policy: \d+ checks passed\./u);
assert.match(cli.stdout,/What about feeling awful would you like to discuss/u);
assert.match(cli.stdout,/What do you appreciate about feeling happy/u);
console.log('Phase28 compiled CLI: authored selection and protected legacy cases pass in a disposable package.');
// Exercise the actual shipped default in a fresh read-only CLI home. Unlike the
// old baseline fixtures, this deliberately leaves the new startup flag enabled.
writeFileSync(resolve(dir,'default.lisp'),'(with-input-from-file "dialogue.txt" (lambda () (run-file "eliza")))\n');
writeFileSync(resolve(dir,'dialogue.txt'),'I feel awful\nI feel happy\nbye\n');
const startup=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(dir,'default.lisp')],{encoding:'utf8',timeout:60000});
assert.equal(startup.status,0,startup.stderr);assert.equal(startup.stderr,'');
assert.match(startup.stdout,/What about feeling awful would you like to discuss/u);
assert.match(startup.stdout,/What do you appreciate about feeling happy/u);
assert.match(startup.stdout,/Turns: 2/u);
console.log('Phase28 compiled CLI: default ORIGINAL startup selects actual authored replies and scores exactly two turns.');
await runResponseChecks();

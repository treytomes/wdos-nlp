/** Phase31 first tranche: actual evaluators, CLI and fresh images; no personal host. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,stageElizaSources,checkElizaBoundaries} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
export async function runCategoryChecks() {
  checkElizaBoundaries();
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const sources=[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text]),
  ];
  for(const compiled of [false,true]) {
    const root=createRoot();seedRoot(root,sources);
    const output=await typeLines(['(run-file "/home/nlp/eliza/tests/categories.lisp")',
      '(run-file "/home/nlp/eliza/tests/validation.lisp")',
      '(run-file "/home/nlp/eliza/tests/trace.lisp")'],{compiled,vfs:root});
    assert.ok(!output.includes('error:'),output);
    assert.match(output,/ELIZA categories: \d+ checks passed\./u);
    console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA categories: [^\n]+/u)[0]} Legacy validation/trace regression also passes.`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-category-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  mkdirSync(resolve(directory,'nlp/vader'),{recursive:true});
  // Optional neighboring imports in legacy tests remain explicit fixture data.
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    writeFileSync(resolve(directory,'nlp/vader',name),readFileSync(resolve(PROJECT,'nlp/vader',name)));
  writeFileSync(resolve(directory,'init.lisp'),
    '(run-file "nlp/eliza/tests/categories.lisp")\n(run-file "nlp/eliza/examples/categories.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),directory],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA categories: \d+ checks passed\./u);
  assert.ok(cli.stdout.includes('Hello.\nHowdy!\nYou said my worry.\nWhat makes you feel your worry?\n'),cli.stdout);
  console.log('Compiled CLI: category validation/translation and independent profile tests pass.');
  const root=createRoot();seedRoot(root,sources);
  const before=await typeLines([
    '(load "/home/nlp/eliza/tests/categories.lisp")',
    "(define category-stage (make-eliza-author (eliza-categories->profile (%eliza-category-test-profile) (%eliza-category-test-source))))",
    '(define category-profile (eliza-author-install! category-stage))',
    '(define category-session (make-eliza category-profile))',
    '(eliza-reply category-session "hello")',
    '(save "/home/category.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!before.includes('error:'),before);
  const after=await typeLines([
    '(restore "/home/category.wdimg")',
    '(unless (string=? (eliza-reply category-session "hi") "Howdy!") (error "category rotation image"))',
    '(unless (string=? (eliza-reply category-session "I feel my worry") "Raw: my worry; reflected: your worry.") (error "category raw/reflection image"))',
    '(unless (string=? (cdr (assq \'reply (car (eliza-author-preview category-stage "I feel my worry")))) "Raw: my worry; reflected: your worry.") (error "category stage image"))',
    '(eliza-author-cancel! category-stage)',
    '(display "CATEGORY_IMAGE_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!after.includes('error:'),after);assert.ok(after.includes('CATEGORY_IMAGE_OK'),after);
  console.log('Compiled fresh-VM image: staged data,installed profile,rotation and raw/reflected templates pass.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runCategoryChecks();

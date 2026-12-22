/** Phase24 focused tests in both actual VMs; fresh memory only. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
import {runContextChecks} from './host/context-checks.mjs';
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
checkElizaBoundaries();
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
    ['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');root.mkdir('/home/nlp/vader');
  createElizaDirectories(root);
  const files=Object.fromEntries(Object.entries(readElizaSources()).map(([name,source])=>
    ['/home/nlp/eliza/'+name,source]));
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    files['/home/nlp/vader/'+name]=readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8');
  const initializer=files['/home/nlp/eliza/init.lisp'];
  files['/home/nlp/eliza/context-invalid.lisp']=initializer.replace('(define eliza-app-context? #t)','(define eliza-app-context? "bad")');
  files['/home/nlp/eliza/context-unsupported.lisp']=initializer
    .replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'doctor)")
    .replace('(define eliza-app-vader? #t)','(define eliza-app-vader? #f)')
    .replace('(define eliza-app-chat? #t)','(define eliza-app-chat? #f)')
    .replace('(define eliza-app-trace? #t)','(define eliza-app-trace? #f)')
    .replace('(define eliza-app-personality? #t)','(define eliza-app-personality? #f)');
  files['/home/context-empty.txt']='';
  const output=await typeLines([
    '(load "/home/nlp/eliza/init.lisp")',
    '(unless (guard (e ((error-object? e) #t)) make-eliza-context #f) (error "quiet initializer imported context"))',
    '(unless (guard (e ((error-object? e) #t)) (run-file "/home/nlp/eliza/context-invalid.lisp") #f) (error "invalid context flag accepted"))',
    '(with-input-from-file "/home/context-empty.txt" (lambda () (run-file "/home/nlp/eliza/context-unsupported.lisp")))',
    '(unless (guard (e ((error-object? e) #t)) make-eliza-context #f) (error "unsupported startup attached context"))',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "refused context startup loaded lexicons"))',
    '(require "/home/nlp/eliza/integrations/context.lisp")',
    '(display "P24_QUIET_END") (newline)',
    '(run-file "/home/nlp/eliza/tests/context.lisp")',
    '(run-file "/home/nlp/eliza/tests/context-chat.lisp")',
    '(run-file "/home/nlp/eliza/examples/context.lisp")',
    '(run-file "/home/nlp/eliza/tests/sentiment.lisp")',
    '(run-file "/home/nlp/eliza/tests/profiles.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!output.includes('error:'),output);
  assert.ok(!output.split('P24_QUIET_END')[0].includes('checks passed.'),'import ran tests');
  assert.match(output,/ELIZA context: \d+ checks passed\./u);
  assert.match(output,/ELIZA context Chat: \d+ checks passed\./u);
  assert.match(output,/ELIZA sentiment: 156 checks passed\./u);
  assert.match(output,/ELIZA profiles: 85 checks passed\./u);
  assert.match(output,/ignored \/ explicit-intent/u);
  assert.match(output,/clarification \/ negative-wording/u);
  console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA context: \d+ checks passed\./u)[0]} ${output.match(/ELIZA context Chat: \d+ checks passed\./u)[0]} Sentiment156/profile85 regressions pass.`);
}
const directory=mkdtempSync('/tmp/opencode/eliza-context-suite-');
const eliza=resolve(directory,'eliza'),vader=resolve(directory,'vader');
mkdirSync(eliza);mkdirSync(vader);stageElizaSources(eliza);
for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
  writeFileSync(resolve(vader,name),readFileSync(resolve(PROJECT,'nlp/vader',name)));
writeFileSync(resolve(directory,'p24-suite.lisp'),
  '(run-file "eliza/tests/context.lisp")\n(run-file "eliza/tests/context-chat.lisp")\n(run-file "eliza/examples/context.lisp")\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(directory,'p24-suite.lisp')],{
  encoding:'utf8',timeout:60000,
});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/ELIZA context: 113 checks passed\./u);
assert.match(cli.stdout,/ELIZA context Chat: \d+ checks passed\./u);
assert.match(cli.stdout,/ignored \/ explicit-intent/u);
assert.match(cli.stdout,/clarification \/ negative-wording/u);
console.log('Compiled CLI: context113/Chat53 checks and finite contrast example pass in a disposable package.');
await runContextChecks();

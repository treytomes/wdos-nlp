import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,stageElizaSources,checkElizaBoundaries} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
export async function runRegexAdapterChecks() {
  checkElizaBoundaries();
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const sources=[...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text])];
  for (const compiled of [false,true]) {
    const root=createRoot();seedRoot(root,sources);
    const output=await typeLines(['(run-file "/home/nlp/eliza/tests/regex-adapter.lisp")'],{compiled,vfs:root});
    assert.ok(!output.includes('error:'),output);
    assert.match(output,/ELIZA regex adapter: 79 checks passed\./u);
    console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA regex adapter: [^\n]+/u)[0]}`);
    const authorRoot=createRoot();seedRoot(authorRoot,sources);
    const author=await typeLines(['(run-file "/home/nlp/eliza/tests/regex-authoring.lisp")'],{compiled,vfs:authorRoot});
    assert.ok(!author.includes('error:'),author);
    assert.match(author,/ELIZA regex author: 35 checks passed\./u);
    console.log(`${compiled?'Compiled':'Reference'}: ${author.match(/ELIZA regex author: [^\n]+/u)[0]}`);
    for (const sample of ['greeting','long-capture','near-work']) {
      const sampleRoot=createRoot();seedRoot(sampleRoot,sources);
      const timing=await typeLines(['(require "/home/nlp/eliza/tests/regex-adapter.lisp")',
        `(eliza-regex-adapter-timing '${sample})`],{compiled,vfs:sampleRoot});
      assert.ok(!timing.includes('error:'),timing);
      assert.ok(timing.includes('Regex adapter sample '+sample),timing);
      console.log((compiled?'Compiled':'Reference')+': '+timing.match(/Regex adapter sample [^\n]+/u)[0]);
    }
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-regex-adapter-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  writeFileSync(resolve(directory,'init.lisp'),'(run-file "nlp/eliza/tests/regex-adapter.lisp")\n(run-file "nlp/eliza/tests/regex-authoring.lisp")\n(run-file "nlp/eliza/examples/regex-categories.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),directory],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA regex adapter: 79 checks passed\./u);
  assert.match(cli.stdout,/ELIZA regex author: 35 checks passed\./u);
  assert.ok(cli.stdout.includes('I feel my worry -> What makes you feel your worry?'),cli.stdout);
  console.log('Compiled CLI: actual bounded regex context passes.');
  const root=createRoot();seedRoot(root,sources);
  const before=await typeLines([
    '(require "/home/nlp/eliza/tests/regex-authoring.lisp")',
    '(define rx-data (eliza-profile-settings (eliza-profile \'workshop)))',
    '(set-cdr! (assq \'id rx-data) \'regex-image-study)',
    '(set-cdr! (assq \'version rx-data) 1)',
    '(define rx-stage (make-eliza-regex-author rx-data %eliza-regex-test-categories))',
    '(define rx-context (eliza-regex-author-install! rx-stage))',
    '(unless (string=? (eliza-regex-reply rx-context "hello") "Hello.") (error "before image"))',
    '(eliza-regex-detach! rx-context)',
    '(save "/home/regex-adapter.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!before.includes('error:'),before);
  const after=await typeLines([
    '(restore "/home/regex-adapter.wdimg")',
    '(unless (not (cdr (assq \'attached? (eliza-regex-settings rx-context)))) (error "saved patterns"))',
    '(eliza-regex-attach! rx-context)',
    '(unless (string=? (eliza-regex-reply rx-context "hello") "Howdy.") (error "image rotation"))',
    '(unless (equal? (eliza-regex-author-categories rx-stage) %eliza-regex-test-categories) (error "image source stage"))',
    '(unless (eliza-regex-author-validate rx-stage) (error "image native model"))',
    '(display "REGEX_ADAPTER_IMAGE_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!after.includes('error:'),after);assert.ok(after.includes('REGEX_ADAPTER_IMAGE_OK'),after);
  console.log('Compiled fresh VM: detached portable context reattaches and preserves rotation.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runRegexAdapterChecks();

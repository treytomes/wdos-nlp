/** Actual both-VM prerequisite checks and copied timings. No regex adapter/UI publication. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,stageElizaSources,checkElizaBoundaries} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
export async function runRegexPreflightChecks() {
  checkElizaBoundaries();
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const sources=[...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text])];
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  const artifact=mkdtempSync('/tmp/opencode/eliza-phase31-regex-');
  const evidence={host:process.platform,node:process.version,scope:'prerequisites only; no physical latency or regex profile adapter',
    hashes:Object.fromEntries(['lib/regex.lisp','assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm']
      .map(path=>[path,sha(readFileSync(resolve(WDOS,path)))])),
    applicationHashes:Object.fromEntries(sources.filter(([path])=>path.startsWith('/home/nlp/eliza/'))
      .map(([path,text])=>[path,sha(text)])),results:[]};
  for(const compiled of [false,true]) {
    const root=createRoot();seedRoot(root,sources);
    const output=await typeLines(['(run-file "/home/nlp/eliza/tests/regex-preflight.lisp")'],{compiled,vfs:root});
    assert.ok(!output.includes('error:'),output);
    assert.match(output,/ELIZA regex preflight: 52 checks passed\./u);
    const categoryOutput=await typeLines(['(run-file "/home/nlp/eliza/tests/categories.lisp")'],{compiled,vfs:root});
    assert.ok(!categoryOutput.includes('error:'),categoryOutput);
    assert.match(categoryOutput,/ELIZA categories: 111 checks passed\./u);
    evidence.results.push({compiled,output});
    console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA regex preflight: [^\n]+/u)[0]} Word-category regression passes.`);
    for(const line of output.split('\n').filter(line=>line.startsWith('Regex sample '))) console.log(line);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-regex-preflight-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  writeFileSync(resolve(directory,'init.lisp'),'(run-file "nlp/eliza/tests/regex-preflight.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),directory],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA regex preflight: 52 checks passed\./u);
  evidence.cli=cli.stdout;
  console.log('Compiled CLI: bounded declaration/aggregate/template refusals pass; no installation.');
  const root=createRoot();seedRoot(root,sources);
  const before=await typeLines([
    '(require "/home/nlp/eliza/authoring/regex-preflight.lisp")',
    "(define regex-source '((category greeting (priority 1) (pattern (regex \"hi|hello|howdy\")) (templates (\"Hello.\")))))",
    '(define regex-report (eliza-regex-categories-preflight regex-source))',
    '(save "/home/regex-preflight.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!before.includes('error:'),before);
  const after=await typeLines([
    '(restore "/home/regex-preflight.wdimg")',
    '(unless (equal? regex-report (eliza-regex-categories-preflight regex-source)) (error "plain regex report image"))',
    '(define restored-regex-source (cdr (assq \'derived-source (car (cdr (assq \'categories regex-report))))))',
    '(unless (regexp-matches? (regexp-bounded restored-regex-source) "hello") (error "fresh derived compile"))',
    '(display "REGEX_PREFLIGHT_IMAGE_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!after.includes('error:'),after);assert.ok(after.includes('REGEX_PREFLIGHT_IMAGE_OK'),after);
  console.log('Compiled fresh-VM image: plain declarations/reports survive and derive a new pattern.');
  writeFileSync(resolve(artifact,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log('Phase31 prerequisite source/clock evidence: '+resolve(artifact,'evidence.json'));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runRegexPreflightChecks();

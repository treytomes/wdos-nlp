/** Execute real root-level test imports, independently of package-local aliases. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,ELIZA_TESTS,readElizaSources,checkElizaBoundaries} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
export async function runRelocationChecks() {
  checkElizaBoundaries();
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const projectFiles=[
    ...Object.entries(readElizaSources({tests:false})).map(([name,source])=>['nlp/eliza/'+name,source]),
    ...readdirSync(ELIZA_TESTS).filter(name=>name.endsWith('.lisp'))
      .map(name=>['tests/eliza/'+name,readFileSync(resolve(ELIZA_TESTS,name),'utf8')]),
  ];
  const sources=[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...projectFiles.map(([name,source])=>['/home/'+name,source]),
  ];
  const lines=[
    '(run-file "/home/tests/eliza/tests.lisp")',
    '(run-file "/home/tests/eliza/validation.lisp")',
    '(run-file "/home/tests/eliza/categories.lisp")',
  ];
  for(const compiled of [false,true]) {
    const root=createRoot();seedRoot(root,sources);
    const output=await typeLines(lines,{compiled,vfs:root});
    assert.ok(!output.includes('error:'),output);
    for(const label of ['ELIZA:','ELIZA validation:','ELIZA categories:'])
      assert.ok(output.includes(label),output);
    assert.match(output,/checks passed\./u);
    console.log(`${compiled?'Compiled':'Reference'}: real tests/eliza entry,relative runtime imports and category suites pass without aliases.`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-root-tests-');
  for(const [name,source] of projectFiles) {
    const path=resolve(directory,name);mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,source);
  }
  const launcher=resolve(directory,'run.lisp');
  writeFileSync(launcher,'(run-file "tests/eliza/tests.lisp")\n(run-file "tests/eliza/categories.lisp")\n');
  const result=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),launcher],{
    encoding:'utf8',timeout:60000,
  });
  assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
  assert.match(result.stdout,/ELIZA: \d+ checks passed\./u);
  assert.match(result.stdout,/ELIZA categories: \d+ checks passed\./u);
  console.log('Compiled CLI: real root-level test files and project-root wrapper pass; no runtime test copies.');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))await runRelocationChecks();

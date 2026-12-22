/** Inline profile category lowering: frozen native policy,actual VMs and CLI. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {PROJECT,ELIZA_ROOT,readElizaSources,stageElizaSources,checkElizaBoundaries} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const tokens=source=>(source.match(/"(?:\\.|[^"\\])*"|;[^\n]*|[()]|[^\s();"]+/gu)??[])
  .filter(token=>!token.startsWith(';'));
const digest=source=>createHash('sha256').update(JSON.stringify(tokens(source))).digest('hex');
// Frozen before the inline rewrite: *entire* native profile settings,not new answers.
const nativeHashes={
  baseline:'4ff188bd030de3e974464251855f6ffa40faaa78158086662a6c206e40d435bf',
  workshop:'99ced8ba9887b0f86f0de013293c99bc3299a389233f333436cd498ca6b45b96',
};
const protectedHashes={
  patterns:'f111e1ca3d481597037a398f1c0cc29b9f9d98d33baff3c843642463fbc6eaca',
  'wdos-lisp':'570dba73d033e4a3b6ca780e4197e2d7e6fd4692e22866e3038df60b02f94198',
  original:'21558a875a418be6aa8a7009830039682a258f0cb78e7b47dded0821d47324c8',
  doctor:'0d4539a9ec6bf1cdaf19599e4150de9df3d7f5f990478a01882c349217fe791c',
  'doctor-memory':'98aec3739be9886865f0b0d5e370deb7d6a3949ed30c87a6572ddebe0adbaa12',
  parry:'741f382b94b0b46446f2099a8cc9a6d90243d56b05233db27b85e035f595db80',
};
const snapshot=`(for-each (lambda (id)
  (display "NATIVE_PROFILE_BEGIN ") (display id) (newline)
  (write (eliza-profile-settings (eliza-profile id))) (newline)
  (display "NATIVE_PROFILE_END ") (display id) (newline)) '(baseline workshop))`;
function checkNative(output) {
  for(const [id,hash] of Object.entries(nativeHashes)) {
    const text=output.split(`NATIVE_PROFILE_BEGIN ${id}\n`)[1]?.split(`\nNATIVE_PROFILE_END ${id}`)[0];
    assert.ok(text,'missing native snapshot: '+output);
    assert.equal(digest(text),hash,`native policy drift: ${id}`);
  }
}

export async function runProfileCategoryChecks() {
  checkElizaBoundaries();
  for(const [id,hash] of Object.entries(protectedHashes)) {
    let source=readFileSync(resolve(ELIZA_ROOT,`profiles/${id}.lisp`),'utf8');
    // Only normalize the relocated documentary provenance pointer; all policy
    // tokens still match the original frozen snapshot.
    if(id==='doctor'||id==='parry') {
      const name=id.toUpperCase()+'.md';
      source=source.replaceAll('docs/eliza/'+name,'docs/'+name);
    }
    assert.equal(digest(source),hash,
      'protected profile source drift: '+id);
  }
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const sources=[...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text])];
  for(const compiled of [false,true]) {
    const quiet=createRoot();seedRoot(quiet,sources);
    const output=await typeLines([
      '(require "/home/nlp/eliza/profiles/baseline.lisp")',
      '(require "/home/nlp/eliza/profiles/workshop.lisp")',
      '(unless (guard (e ((error-object? e) #t)) make-eliza-author #f) (error "profile imported author model"))',
      '(unless (guard (e ((error-object? e) #t)) eliza-trace-lines #f) (error "profile imported trace adapter"))',
      '(unless (guard (e ((error-object? e) #t)) regexp-bounded #f) (error "profile imported regex"))',
      snapshot,
    ],{compiled,vfs:quiet});
    assert.ok(!output.includes('error:'),output);checkNative(output);
    const root=createRoot();seedRoot(root,sources);
    const tests=await typeLines(['(run-file "/home/nlp/eliza/tests/profile-categories.lisp")',
      '(run-file "/home/nlp/eliza/examples/pattern-regex.lisp")'],{compiled,vfs:root});
    assert.ok(!tests.includes('error:'),tests);
    assert.match(tests,/ELIZA profile categories: 49 checks passed\./u);
    assert.ok(tests.includes('greedy red green blue -> Greedy left: red green; right: blue.'),tests);
    assert.ok(tests.includes('lazy red green blue -> Lazy left: red; right: green blue.'),tests);
    console.log(`${compiled?'Compiled':'Reference'}: ${tests.match(/ELIZA profile categories: [^\n]+/u)[0]} Entire native policy snapshots and quiet category loading pass.`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-inline-category-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  writeFileSync(resolve(directory,'init.lisp'),
    '(run-file "nlp/eliza/tests/profile-categories.lisp")\n'+snapshot+
    '\n(run-file "nlp/eliza/examples/pattern-regex.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),directory],
    {encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA profile categories: 49 checks passed\./u);checkNative(cli.stdout);
  console.log('Compiled CLI: inline categories preserve frozen full native profiles; finite regex lesson passes.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length,2,'inline profiles have no generation/write mode');
  await runProfileCategoryChecks();
}

/** Phase23, actual independent contexts in each evaluator; no personal mounts. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runExpertImages} from './host/expert-images.mjs';
import {readElizaSources} from './host/files.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const files={};
function collect(dir,virtual) {
  for(const entry of readdirSync(dir,{withFileTypes:true})) {
    if(entry.isDirectory())collect(resolve(dir,entry.name),`${virtual}/${entry.name}`);
    else if(/\.(lisp|kb)$/u.test(entry.name))files[`${virtual}/${entry.name}`]=readFileSync(resolve(dir,entry.name),'utf8');
  }
}
for(const [name,source] of Object.entries(readElizaSources()))files['/home/nlp/eliza/'+name]=source;
collect(resolve(project,'nlp/eliza/domains'),'/home/nlp/eliza/domains');
collect(resolve(project,'nlp/expert'),'/home/nlp/expert');
collect(resolve(project,'tests/expert'),'/home/tests/expert');
const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')])]});
  const dirs=new Set(['/home/nlp']);
  for(const path of Object.keys(files)) {
    const parts=path.split('/');parts.pop();
    while(parts.length>2){dirs.add(parts.join('/'));parts.pop();}
  }
  for(const dir of [...dirs].sort((a,b)=>a.length-b.length))root.mkdir(dir);
  const started=performance.now();
  const output=await typeLines([
    '(require "/home/nlp/eliza/init.lisp")',
    '(unless (guard (e ((error-object? e) #t)) expert-context-create #f) (error "startup loaded Expert"))',
    '(run-file "/home/tests/expert/test/test-contexts.lisp")',
    '(run-file "/home/nlp/eliza/tests/expert.lisp")',
    '(run-file "/home/nlp/eliza/examples/expert.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!/error:|FAIL/u.test(output),output);
  assert.match(output,/ELIZA Expert: 31 checks passed\./u);
  assert.match(output,/Expert contexts: 60 checks passed\./u);
  assert.match(output,/20 warm interleaved queries, elapsed-ms=\d+/u);
  assert.match(output,/A: confirmed \+ like -> complete/u);
  assert.match(output,/B: same IDs \+ avoid -> no-answer/u);
  console.log(output.match(/Expert contexts: 20 warm interleaved queries, elapsed-ms=\d+/u)[0]);
  console.log(output.match(/Expert contexts: \d+ checks passed\./u)[0]);
  console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA Expert: \d+ checks passed\./u)[0]} fixture total ${(performance.now()-started).toFixed(0)}ms (includes imports, not physical latency).`);
}
const temp=mkdtempSync('/tmp/opencode/eliza-expert-');
for(const [path,source] of Object.entries(files)) {
  const target=resolve(temp,path.slice('/home/'.length));
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,source);
}
const script=resolve(temp,'suite.lisp');
writeFileSync(script,'(run-file "tests/expert/test/test-contexts.lisp")\n(run-file "nlp/eliza/tests/expert.lisp")\n(run-file "nlp/eliza/examples/expert.lisp")\n');
const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),script],{encoding:'utf8',timeout:120000});
assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
assert.match(result.stdout,/ELIZA Expert: 31 checks passed\./u);
assert.match(result.stdout,/Expert contexts: 60 checks passed\./u);
console.log('Compiled CLI: independent domain contexts pass in a disposable source package.');
await runExpertImages();
const {prepareApplication}=await load('tools/package-app.mjs');
const app=await prepareApplication({source:project,manifest:resolve(wdos,'docs/applications/eliza.app.json')});
const isolated=mkdtempSync('/tmp/opencode/eliza-expert-allowlist-');
for(const file of app.files) {
  const target=resolve(isolated,file.path);
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,Buffer.from(file.base64,'base64'));
}
const entry=resolve(isolated,'check.lisp');
writeFileSync(entry,`
(require "nlp/eliza/integrations/expert.lisp")
(define a (make-eliza-expert-context (make-eliza)))
(define b (make-eliza-expert-context (make-eliza)))
(eliza-expert-admit! a "m1" "t1" 1 'confirmed "gardening" 'like)
(eliza-expert-admit! b "m1" "t1" 1 'confirmed "gardening" 'avoid)
(unless (eq? (cdr (assq 'status (eliza-expert-query a '(?m eligible-topic ?label)))) 'complete) (error "allowlist A"))
(unless (eq? (cdr (assq 'status (eliza-expert-query b '(?m eligible-topic ?label)))) 'no-answer) (error "allowlist B"))
(eliza-expert-release! a) (eliza-expert-release! b)
(display "ELIZA_EXPERT_ALLOWLIST_OK") (newline)
`);
const allowed=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),entry],{encoding:'utf8',timeout:120000});
assert.equal(allowed.status,0,allowed.stderr);assert.equal(allowed.stderr,'');
assert.match(allowed.stdout,/ELIZA_EXPERT_ALLOWLIST_OK/u);
console.log(`Exact app allowlist: ${app.files.length} runtime files/${app.total} bytes; isolated compiled CLI executes the optional adapter. No bundle or publishing.`);

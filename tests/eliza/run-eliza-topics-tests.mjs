/** Phase27 fresh model/domain fixtures. No personal mount/image/network. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runTopicsChecks} from './host/topics-checks.mjs';
import {readElizaSources} from './host/files.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
assert.ok(process.argv.slice(2).every(arg=>arg==='--cli-only')&&process.argv.length<=3,'usage: run-eliza-topics-tests.mjs [--cli-only]');
const cliOnly=process.argv.includes('--cli-only');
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
for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
  files['/home/nlp/vader/'+name]=readFileSync(resolve(project,'nlp/vader',name),'utf8');
const initializer=files['/home/nlp/eliza/init.lisp'];
files['/home/nlp/eliza/topics-invalid.lisp']=initializer.replace('(define eliza-app-topics? #t)','(define eliza-app-topics? "bad")');
files['/home/nlp/eliza/topics-unsupported.lisp']=initializer
  .replace("(define eliza-app-profile 'baseline)","(define eliza-app-profile 'doctor)")
  .replace('(define eliza-app-vader? #t)','(define eliza-app-vader? #f)')
  .replace('(define eliza-app-chat? #t)','(define eliza-app-chat? #f)')
  .replace('(define eliza-app-trace? #t)','(define eliza-app-trace? #f)')
  .replace('(define eliza-app-personality? #t)','(define eliza-app-personality? #f)');
files['/home/empty-topics.txt']='';
const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of cliOnly?[]:[false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')])]});
  const dirs=new Set(['/home/nlp']);
  for(const file of Object.keys(files)) {
    const parts=file.split('/');parts.pop();
    while(parts.length>2){dirs.add(parts.join('/'));parts.pop();}
  }
  for(const dir of [...dirs].sort((a,b)=>a.length-b.length))root.mkdir(dir);
  const output=await typeLines([
    '(require "/home/nlp/eliza/init.lisp")',
    '(unless (guard (e ((error-object? e) #t)) make-eliza-topics #f) (error "startup loaded topic policy"))',
    '(unless (guard (e ((error-object? e) #t)) (run-file "/home/nlp/eliza/topics-invalid.lisp") #f) (error "invalid topic flag accepted"))',
    '(with-input-from-file "/home/empty-topics.txt" (lambda () (run-file "/home/nlp/eliza/topics-unsupported.lisp")))',
    '(unless (guard (e ((error-object? e) #t)) make-eliza-topics #f) (error "unsupported startup attached topic policy"))',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "disabled startup loaded VADER"))',
    // Same VM, independent sessions. Each datum keeps the original budget.
    '(load "/home/nlp/eliza/tests/topics.lisp")',
    '(define topics-first-count (topics-first))',
    '(topics-second topics-first-count)',
    '(eliza-topics-benchmark)',
    '(run-file "/home/nlp/eliza/examples/topics.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!/error:|FAIL/u.test(output),output);
  assert.match(output,/ELIZA topics: 131 checks passed\./u);
  assert.match(output,/Earlier you said:/u);
  assert.match(output,/Phase27 20 bounded accepted turns, elapsed-ms=\d+/u);
  console.log(`${compiled?'Compiled':'Reference'}: ${output.match(/ELIZA topics: \d+ checks passed\./u)[0]}`);
  console.log(output.match(/Phase27 20 bounded accepted turns, elapsed-ms=\d+/u)[0]);
}
if(!cliOnly) {
const temp=mkdtempSync('/tmp/opencode/eliza-topics-');
for(const [path,source] of Object.entries(files)) {
  const target=resolve(temp,path.slice('/home/'.length));
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,source);
}
const script=resolve(temp,'suite.lisp');
writeFileSync(script,'(run-file "nlp/eliza/tests/topics.lisp")\n(eliza-topics-benchmark)\n(run-file "nlp/eliza/examples/topics.lisp")\n');
const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),script],{encoding:'utf8',timeout:120000});
assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
assert.match(result.stdout,/ELIZA topics: 131 checks passed\./u);
console.log('Compiled CLI: structured topic policy checks pass in a disposable package.');
await runTopicsChecks();
}
const {prepareApplication}=await load('tools/package-app.mjs');
const app=await prepareApplication({source:project,manifest:resolve(wdos,'docs/applications/eliza.app.json')});
const allowed=mkdtempSync('/tmp/opencode/eliza-topics-allowlist-');
for(const file of app.files) {
  const target=resolve(allowed,file.path);mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,Buffer.from(file.base64,'base64'));
}
const configured=initializer.replace('(define eliza-app-topics? #f)','(define eliza-app-topics? #t)')
  .replace('(define eliza-app-loading? #t)','(define eliza-app-loading? #f)')
  .replace('(define eliza-app-summary? #t)','(define eliza-app-summary? #f)');
const entry=resolve(allowed,'nlp/eliza/init-topics-cli.lisp');
writeFileSync(entry,configured);
const launcher=resolve(allowed,'check.lisp');
writeFileSync(launcher,'(run-file "nlp/eliza/init-topics-cli.lisp")\n');
const cli=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),launcher],{
  encoding:'utf8',timeout:120000,input:'My garden has roses\nclouds\nflowers\n/topics why\n/topics show t1\n/topics off\nbye\n',
});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/Earlier you said: "my garden has roses"/u);
assert.match(cli.stdout,/Topics: related-topic/u);
assert.match(cli.stdout,/Origin: turn:1/u);
assert.match(cli.stdout,/Structured topics off and cleared/u);
console.log(`Phase27 exact allowlist/configured compiled CLI: ${app.files.length} runtime files/${app.total} bytes; recall/inspect/off pass. No bundle or publishing.`);

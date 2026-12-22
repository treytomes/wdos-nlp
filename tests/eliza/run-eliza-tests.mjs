/** Host-only ELIZA tests: both VMs, file-backed dialogue and actual CLI EOF. */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runPanelChecks} from './host/panel-checks.mjs';
import {runRelocationChecks} from './host/relocation-checks.mjs';
import {runSnapshotChecks} from './host/snapshot-checks.mjs';
import {runChatChecks} from './host/chat-checks.mjs';
import {runImageChecks} from './host/image-checks.mjs';
import {runAuthorChecks} from './host/author-checks.mjs';
import {runCategoryChecks} from './host/category-checks.mjs';
import {runRegexPreflightChecks} from './host/regex-preflight-checks.mjs';
import {runRegexAdapterChecks} from './host/regex-adapter-checks.mjs';
import {runProfileCategoryChecks} from './host/profile-category-checks.mjs';
import {runLearningChecks} from './host/learning-checks.mjs';
import {runPhase26Checks} from './host/phase26-checks.mjs';
import {runChoiceFocusChecks} from './host/choice-focus-checks.mjs';
import {runRenderReviewChecks} from './host/render-review-checks.mjs';
import {runContinuationChecks} from './host/continuation-checks.mjs';
import {runWorkbenchChecks} from './host/workbench-checks.mjs';
import {runLoadingChecks} from './host/loading-checks.mjs';
import {runComparisonChecks} from './host/comparison-checks.mjs';
import {runMemoryStudyImageChecks} from './host/memory-study-images.mjs';
import {runContextChecks} from './host/context-checks.mjs';
import {runResponseChecks} from './host/response-checks.mjs';
import {readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
runSnapshotChecks();
await runRelocationChecks();
const initializer=readFileSync(resolve(PROJECT,'nlp/eliza/init.lisp'),'utf8');
// Exercise explicit configurations, never change the user's chosen constants.
const option=(source,name,value)=>{
  const pattern=new RegExp(`\\(define ${name.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&')} (?:#t|#f)\\)`,'u');
  assert.match(source,pattern,`missing editable startup option ${name}`);
  return source.replace(pattern,`(define ${name} ${value})`);
};
const baselineInitializer=option(option(option(option(option(option(option(option(initializer,'eliza-app-vader?','#f'),'eliza-app-summary?','#f'),'eliza-app-chat?','#f'),'eliza-app-trace?','#f'),'eliza-app-response-policy?','#f'),'eliza-app-topics?','#f'),'eliza-app-personality?','#f'),'eliza-app-context?','#f')
  .replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'original)");
const vaderInitializer=option(option(baselineInitializer,'eliza-app-vader?','#t'),'eliza-app-summary?','#t');
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
checkElizaBoundaries();
await runComparisonChecks();
await runCategoryChecks();
await runRegexPreflightChecks();
await runRegexAdapterChecks();
await runProfileCategoryChecks();
await runPhase26Checks();
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
    ['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');root.mkdir('/home/nlp/vader');
  createElizaDirectories(root);
  const files={
    '/home/dialogue.txt':'Hello\nI feel sad\nbye\nSHOULD_NOT_BE_READ\n',
    '/home/eof.txt':'I need help\n',
    '/home/workshop-dialogue.txt':'Hello\nI want my project\ndone\nSHOULD_NOT_BE_READ\n',
    '/home/sentiment-dialogue.txt':'\n...\nThe book was good.\nToday SUX!\nbye\nSHOULD_NOT_BE_READ\n',
    '/home/sentiment-eof.txt':'table chair\n',
  };
  for(const [name,source] of Object.entries(readElizaSources()))
    files['/home/nlp/eliza/'+name]=source;
  files['/home/nlp/eliza/init.lisp']=baselineInitializer;
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    files['/home/nlp/vader/'+name]=readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8');
  files['/home/nlp/eliza/init-vader.lisp']=vaderInitializer;
  files['/home/nlp/eliza/init-no-panel.lisp']=vaderInitializer
    .replace('(define eliza-app-panel? #t)','(define eliza-app-panel? #f)');
  files['/home/nlp/eliza/init-invalid.lisp']=baselineInitializer
    .replace('(define eliza-app-clear? #t)','(define eliza-app-clear? "bad")');
  files['/home/nlp/eliza/init-chat.lisp']=option(vaderInitializer,'eliza-app-chat?','#t');
  files['/home/nlp/eliza/init-workshop.lisp']=baselineInitializer
    .replace("(define eliza-app-profile 'original)","(define eliza-app-profile 'workshop)");
  const text=await typeLines([
    '(require "/home/nlp/eliza/core/eliza.lisp")',
    '(define saved-eliza eliza-reply)',
    '(require "/home/nlp/eliza/core/eliza.lisp")',
    '(unless (eq? saved-eliza eliza-reply) (error "require not cached"))',
    '(load "/home/nlp/eliza/init.lisp")',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "quiet initializer loaded VADER"))',
    '(unless (guard (e ((error-object? e) #t)) eliza-panel-run #f) (error "quiet initializer loaded panel"))',
    '(unless (guard (e ((error-object? e) #t)) eliza-reply/trace #f) (error "quiet initializer loaded trace"))',
    '(load "/home/nlp/eliza/example.lisp")',
    '(run-file "/home/nlp/eliza/tests.lisp")',
    '(run-file "/home/nlp/eliza/tests/validation.lisp")',
     '(run-file "/home/nlp/eliza/tests/profiles.lisp")',
     '(run-file "/home/nlp/eliza/tests/extensions.lisp")',
     '(run-file "/home/nlp/eliza/tests/slip-hash.lisp")',
     '(run-file "/home/nlp/eliza/tests/memory-study.lisp")',
     '(run-file "/home/nlp/eliza/examples/policies.lisp")',
    '(with-input-from-file "/home/workshop-dialogue.txt" (lambda () (run-file "/home/nlp/eliza/init-workshop.lisp")))',
    '(run-file "/home/nlp/eliza/tests/chat.lisp")',
    '(run-file "/home/nlp/eliza/tests/trace.lisp")',
    '(unless (guard (e ((error-object? e) #t)) (run-file "/home/nlp/eliza/init-invalid.lisp") #f) (error "invalid app option accepted"))',
    '(load "/home/nlp/eliza/init-vader.lisp")',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "enabled initializer load acquired VADER"))',
    '(with-input-from-file "/home/sentiment-dialogue.txt" (lambda () (run-file "/home/nlp/eliza/init-vader.lisp")))',
    '(with-input-from-file "/home/sentiment-dialogue.txt" (lambda () (run-file "/home/nlp/eliza/init-no-panel.lisp")))',
    '(with-input-from-file "/home/eof.txt" (lambda () (run-file "/home/nlp/eliza/init-chat.lisp")))',
    '(run-file "/home/nlp/eliza/tests/sentiment.lisp")',
     '(run-file "/home/nlp/eliza/tests/vader-detail.lisp")',
     '(run-file "/home/nlp/eliza/tests/context.lisp")',
     '(run-file "/home/nlp/eliza/tests/context-chat.lisp")',
     '(run-file "/home/nlp/eliza/tests/response-policy.lisp")',
    '(run-file "/home/nlp/eliza/tests/authoring.lisp")',
    '(run-file "/home/nlp/eliza/tests/author-workbench.lisp")',
     '(run-file "/home/nlp/eliza/tests/learning.lisp")',
     '(run-file "/home/nlp/eliza/tests/teacher.lisp")',
     '(run-file "/home/nlp/eliza/tests/followups.lisp")',
     '(run-file "/home/nlp/eliza/tests/markdown.lisp")',
     '(run-file "/home/nlp/eliza/tests/choices.lisp")',
     '(run-file "/home/nlp/eliza/tests/evaluate.lisp")',
    '(define tracked (make-eliza)) (eliza-enable-sentiment! tracked)',
    '(with-input-from-file "/home/sentiment-dialogue.txt" (lambda () (eliza-run tracked)))',
    '(unless (= 2 (cdr (assq \'turns (eliza-sentiment-stats tracked)))) (error "tracking dialogue count"))',
    '(with-input-from-file "/home/sentiment-eof.txt" (lambda () (eliza-run tracked)))',
    '(unless (= 3 (cdr (assq \'turns (eliza-sentiment-stats tracked)))) (error "tracking EOF count"))',
    '(display "OPTIONAL_DIALOGUE_END") (newline)',
    '(load "/home/nlp/eliza/examples/sentiment.lisp")',
    '(load "/home/nlp/eliza/examples/panel.lisp")',
    '(display "DIALOGUE_BEGIN") (newline)',
    '(with-input-from-file "/home/dialogue.txt" (lambda () (run-file "/home/nlp/eliza")))',
    '(with-input-from-file "/home/eof.txt" (lambda () (eliza-run)))',
    '(run-file "/home/nlp/eliza/example.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/ELIZA: \d+ checks passed\./u);
  assert.match(text,/ELIZA sentiment: \d+ checks passed\./u);
   assert.match(text,/ELIZA VADER detail: \d+ checks passed\./u);
   assert.match(text,/ELIZA context: \d+ checks passed\./u);
   assert.match(text,/ELIZA context Chat: \d+ checks passed\./u);
   assert.match(text,/ELIZA response policy: \d+ checks passed\./u);
  assert.match(text,/ELIZA author: \d+ checks passed\./u);
  assert.match(text,/ELIZA author workbench: \d+ checks passed\./u);
   assert.match(text,/ELIZA learning: \d+ checks passed\./u);
   assert.match(text,/ELIZA teacher: \d+ checks passed\./u);
   assert.match(text,/ELIZA follow-ups: \d+ checks passed\./u);
   assert.match(text,/ELIZA markdown: \d+ checks passed\./u);
   assert.match(text,/ELIZA choices: \d+ checks passed\./u);
   assert.match(text,/ELIZA evaluation: \d+ checks passed\./u);
  assert.match(text,/ELIZA chat: \d+ checks passed\./u);
  assert.match(text,/ELIZA trace: \d+ checks passed\./u);
  assert.match(text,/ELIZA validation: \d+ checks passed\./u);
   assert.match(text,/ELIZA profiles: \d+ checks passed\./u);
   assert.match(text,/ELIZA extensions: \d+ checks passed\./u);
   assert.match(text,/ELIZA SLIP hash: 51 checks passed\./u);
   assert.match(text,/ELIZA memory study: \d+ checks passed\./u);
  const before=text.split('ELIZA:')[0];
  assert.ok(!before.includes('ELIZA-inspired'),text);
  assert.ok(!before.includes('YOU>'),text);
  assert.ok(text.includes('ELIZA> Hello. What would you like to discuss?'),text);
  assert.ok(text.includes('ELIZA> Why do you feel sad?'),text);
  assert.ok(text.includes('ELIZA> Goodbye.'),text);
  assert.ok(!text.includes('SHOULD_NOT_BE_READ'),text);
  assert.ok(text.includes('ELIZA> Earlier you mentioned your mother worries you.'),text);
  assert.ok(text.includes('ELIZA / workshop - rule-based planning toy, not advice.'),text);
  assert.ok(text.includes('What is one small step towards your project?'),text);
  assert.ok(text.includes('Good luck with your next small step.'),text);
  assert.equal(text.split('Mean compound: -0.0529 | Turns: 2').length-1,2,'configured app creates fresh tracking state each run');
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA: \d+ checks passed\./u)[0]} ${text.match(/ELIZA sentiment: \d+ checks passed\./u)[0]} ${text.match(/ELIZA VADER detail: \d+ checks passed\./u)[0]} ${text.match(/ELIZA chat: \d+ checks passed\./u)[0]} ${text.match(/ELIZA trace: \d+ checks passed\./u)[0]} ${text.match(/ELIZA validation: \d+ checks passed\./u)[0]} ${text.match(/ELIZA profiles: \d+ checks passed\./u)[0]} ${text.match(/ELIZA extensions: \d+ checks passed\./u)[0]} Quiet-load and original/workshop dialogue/EOF checks pass`);
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA author: \d+ checks passed\./u)[0]} ${text.match(/ELIZA author workbench: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA learning: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA teacher: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA follow-ups: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA markdown: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA choices: \d+ checks passed\./u)[0]}`);
   console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA evaluation: \d+ checks passed\./u)[0]}`);
}
const plain=mkdtempSync('/tmp/opencode/eliza-plain-');
stageElizaSources(plain);
writeFileSync(resolve(plain,'init.lisp'),baselineInitializer);
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),plain],{
  input:'Hello\nI feel sad\nbye\nSHOULD_NOT_BE_READ\n',encoding:'utf8',timeout:60000,
});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.ok(cli.stdout.includes('ELIZA> Why do you feel sad?'),cli.stdout);
assert.ok(cli.stdout.endsWith('ELIZA> Goodbye.\n'),cli.stdout);
assert.ok(!cli.stdout.includes('SHOULD_NOT_BE_READ'),cli.stdout);
const eof=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),plain],{
  input:'',encoding:'utf8',timeout:60000,
});
assert.equal(eof.status,0,eof.stderr);assert.equal(eof.stderr,'');
assert.ok(eof.stdout.endsWith('ELIZA> Goodbye.\n'),eof.stdout);
const recovery=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),plain],{
  input:'x'.repeat(4097)+'\nI feel sad\nbye\n',encoding:'utf8',timeout:60000,
});
assert.equal(recovery.status,0,recovery.stderr);assert.equal(recovery.stderr,'');
assert.ok(recovery.stdout.includes('ELIZA: input exceeds 4096 characters'),recovery.stdout);
assert.ok(recovery.stdout.includes('ELIZA> Why do you feel sad?'),recovery.stdout);
assert.ok(recovery.stdout.endsWith('ELIZA> Goodbye.\n'),recovery.stdout);
console.log('Compiled CLI: live stdin, quit, EOF and oversized-input recovery checks pass');
// Explicit historical-profile CLI acceptance uses the same initializer and VM.
writeFileSync(resolve(plain,'init.lisp'),baselineInitializer.replace("(define eliza-app-profile 'original)","(define eliza-app-profile 'doctor)"));
const doctor=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),plain],{
  input:'how now\nmy cat\ntable\nchair\nbye\nSHOULD_NOT_BE_READ\n',encoding:'utf8',timeout:60000,
});
assert.equal(doctor.status,0,doctor.stderr);assert.equal(doctor.stderr,'');
assert.ok(doctor.stdout.includes('not a therapist'),doctor.stdout);
assert.ok(doctor.stdout.includes('ELIZA> Why do you ask?'),doctor.stdout);
assert.ok(doctor.stdout.includes('ELIZA> Lets discuss further why your cat.'),doctor.stdout);
assert.ok(doctor.stdout.endsWith('ELIZA> Goodbye.\n'),doctor.stdout);
assert.ok(!doctor.stdout.includes('SHOULD_NOT_BE_READ'),doctor.stdout);
const extensionCLI=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(plain,'tests.lisp'),'extensions'],{
  encoding:'utf8',timeout:60000,
});
assert.equal(extensionCLI.status,0,extensionCLI.stderr);assert.equal(extensionCLI.stderr,'');
assert.match(extensionCLI.stdout,/ELIZA extensions: \d+ checks passed\./u);
console.log('Compiled CLI: DOCTOR selection/delegation/periodic recall/quit and extension suite pass');
const policiesCLI=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(plain,'example.lisp'),'policies'],{
  encoding:'utf8',timeout:60000,
});
assert.equal(policiesCLI.status,0,policiesCLI.stderr);assert.equal(policiesCLI.stderr,'');
assert.ok(policiesCLI.stdout.includes('Profile: original'),policiesCLI.stdout);
assert.ok(policiesCLI.stdout.includes('Profile: doctor'),policiesCLI.stdout);
assert.ok(policiesCLI.stdout.includes('ELIZA> Lets discuss further why your cat.'),policiesCLI.stdout);
// CLI mounts only the entry's parent as /home. Optional VADER needs both sibling
// folders: stage a finite package root, not an escaping ../ path or native bridge.
const fixture=mkdtempSync('/tmp/opencode/eliza-sentiment-');
for(const folder of ['eliza','vader']) mkdirSync(resolve(fixture,'nlp',folder),{recursive:true});
stageElizaSources(resolve(fixture,'nlp/eliza'));
writeFileSync(resolve(fixture,'nlp/eliza/init-vader.lisp'),option(vaderInitializer,'eliza-app-chat?','#t'));
for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
  writeFileSync(resolve(fixture,'nlp/vader',name),readFileSync(resolve(PROJECT,'nlp/vader',name)));
writeFileSync(resolve(fixture,'init.lisp'),
  '(run-file "nlp/eliza/tests/validation.lisp")\n(run-file "nlp/eliza/tests/profiles.lisp")\n(run-file "nlp/eliza/tests/sentiment.lisp")\n(run-file "nlp/eliza/tests/vader-detail.lisp")\n(run-file "nlp/eliza/tests/chat.lisp")\n(run-file "nlp/eliza/tests/trace.lisp")\n(run-file "nlp/eliza/examples/trace.lisp")\n(run-file "nlp/eliza/examples/vader.lisp")\n(run-file "nlp/eliza/examples/sentiment.lisp")\n(run-file "nlp/eliza/init-vader.lisp")\n');
const optional=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),fixture],{
  input:'The book was good.\ntable chair\nbye\n',encoding:'utf8',timeout:60000,
});
assert.equal(optional.status,0,optional.stderr);assert.equal(optional.stderr,'');
assert.match(optional.stdout,/ELIZA sentiment: \d+ checks passed\./u);
assert.match(optional.stdout,/ELIZA VADER detail: \d+ checks passed\./u);
assert.ok(optional.stdout.includes('VADER wording analysis'),optional.stdout);
assert.ok(optional.stdout.includes('compound 0.7005'),optional.stdout);
assert.ok(optional.stdout.includes('Mean compound: n/a | Turns: 0'),optional.stdout);
assert.ok(optional.stdout.includes('Mean compound: -0.0352 | Turns: 3'),optional.stdout);
assert.match(optional.stdout,/ELIZA trace: \d+ checks passed\./u);
assert.ok(optional.stdout.includes('Decision: rule feel, priority 55'),optional.stdout);
assert.ok(optional.stdout.endsWith('Mean compound: +0.2202 | Turns: 2\n'),optional.stdout);
console.log('Compiled CLI: optional statistics/pure panel formatting, finite example and configured VADER app pass (no drawing)');
await runPanelChecks();
await runChatChecks();
await runChoiceFocusChecks();
await runRenderReviewChecks();
await runContinuationChecks();
await runWorkbenchChecks();
await runLoadingChecks();
await runImageChecks();
await runContextChecks();
await runResponseChecks();
await runMemoryStudyImageChecks();
await runAuthorChecks({pure:false});
await runLearningChecks({pure:false});
// Phase23 needs a separate source inventory and fresh contexts, never another
// global Expert KB installed in one of the ordinary ELIZA fixture workers.
const expert=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-expert-tests.mjs')],{
  cwd:PROJECT,encoding:'utf8',timeout:120000,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(expert.error);
assert.equal(expert.status,0,expert.stdout+'\n'+expert.stderr);
assert.equal(expert.stderr,'');
assert.match(expert.stdout,/Expert contexts: 60 checks passed\./u);
assert.match(expert.stdout,/ELIZA Expert: 31 checks passed\./u);
process.stdout.write(expert.stdout);
const topics=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-topics-tests.mjs')],{
  cwd:PROJECT,encoding:'utf8',timeout:240000,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(topics.error);
assert.equal(topics.status,0,topics.stdout+'\n'+topics.stderr);
assert.equal(topics.stderr,'');
assert.match(topics.stdout,/ELIZA topics: 131 checks passed\./u);
process.stdout.write(topics.stdout);
const failures=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-failure-tests.mjs')],{
  cwd:PROJECT,encoding:'utf8',timeout:120000,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(failures.error);
assert.equal(failures.status,0,failures.stdout+'\n'+failures.stderr);
assert.equal(failures.stderr,'');
assert.match(failures.stdout,/ELIZA failures: \d+ checks passed\./u);
process.stdout.write(failures.stdout);
const traditions=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-tradition-tests.mjs')],{
  cwd:PROJECT,encoding:'utf8',timeout:120000,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(traditions.error);
assert.equal(traditions.status,0,traditions.stdout+'\n'+traditions.stderr);
assert.equal(traditions.stderr,'');
assert.match(traditions.stdout,/ELIZA traditions: \d+ checks passed\./u);
process.stdout.write(traditions.stdout);
const personality=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-personality-tests.mjs')],{
  cwd:PROJECT,encoding:'utf8',timeout:120000,maxBuffer:1048576,
  env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(personality.error);
assert.equal(personality.status,0,personality.stdout+'\n'+personality.stderr);
assert.equal(personality.stderr,'');
assert.match(personality.stdout,/ELIZA personality: \d+ checks passed\./u);
process.stdout.write(personality.stdout);
const {runPersonalityChecks}=await import('./host/personality-checks.mjs');
await runPersonalityChecks();
const baseline=spawnSync(process.execPath,[resolve(PROJECT,'tests/eliza/run-eliza-baseline-tests.mjs')],{
  encoding:'utf8',timeout:180000,maxBuffer:4*1024*1024,env:{...process.env,WDOS_ROOT:WDOS},
});
assert.ifError(baseline.error);assert.equal(baseline.status,0,baseline.stdout+'\n'+baseline.stderr);
assert.equal(baseline.stderr,'');process.stdout.write(baseline.stdout);

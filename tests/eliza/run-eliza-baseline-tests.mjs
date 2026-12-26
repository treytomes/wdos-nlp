/** BASELINE/PARRY: both VMs, composed defaults, fresh images and exact app allowlist. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,checkElizaBoundaries} from './host/files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=p=>import(pathToFileURL(resolve(WDOS,p)).href);
const [{typeLines},{createRoot},{COG_LIBRARY},{SEED_FILES},{prepareApplication}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/kernel.js','src/cog/programs.js','tools/package-app.mjs',
].map(load));
checkElizaBoundaries();
const files={};
function collect(dir,virtual){for(const e of readdirSync(dir,{withFileTypes:true})){
  if(e.isDirectory())collect(resolve(dir,e.name),virtual+'/'+e.name);
  else if(/\.(?:lisp|kb)$/u.test(e.name))files[virtual+'/'+e.name]=readFileSync(resolve(dir,e.name),'utf8');
}}
for(const [name,source] of Object.entries(readElizaSources()))files['/home/nlp/eliza/'+name]=source;
collect(resolve(PROJECT,'nlp/eliza/domains'),'/home/nlp/eliza/domains');
collect(resolve(PROJECT,'nlp/expert'),'/home/nlp/expert');
for(const n of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
  files['/home/nlp/vader/'+n]=readFileSync(resolve(PROJECT,'nlp/vader',n),'utf8');
const initializer=files['/home/nlp/eliza/init.lisp'];
assert.match(initializer,/\(define eliza-app-profile 'baseline\)/u);
for(const name of ['vader','panel','summary','chat','trace','response-policy','topics','personality'])
  assert.ok(initializer.includes(`(define eliza-app-${name}? #t)`),'default '+name);
for(const compiled of [false,true]){
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')])]});
  const dirs=new Set(['/home/nlp']);for(const p of Object.keys(files)){
    let d=dirname(p);while(d!='/home'){dirs.add(d);d=dirname(d);}
  }
  for(const d of [...dirs].sort((a,b)=>a.length-b.length))root.mkdir(d);
  const suites=['baseline','baseline-personality','baseline-conversation','parry','emotion','coherence','response-policy','personality','topics','profiles','core'];
  const output=await typeLines(suites.flatMap(n=>n==='topics'?[
    '(load "/home/nlp/eliza/tests/topics.lisp")',
    '(define topics-first-count (topics-first))',
    '(topics-second topics-first-count)',
  ]:[`(run-file "/home/nlp/eliza/tests/${n}.lisp")`]),
    {compiled,vfs:root,files,lib:true});
  assert.ok(!/error:|FAIL/u.test(output),output);
  for(const label of ['baseline','baseline personality','conversation','PARRY','emotion','coherence','response policy','personality','topics','profiles'])
    assert.match(output,new RegExp(`ELIZA ${label}: \\d+ checks passed\\.`,'u'));
  assert.match(output,/ELIZA: 138 checks passed\./u);
  console.log(compiled?'Compiled':'Reference',output.match(/ELIZA[^>\n]*checks passed\./gu).join(' '));
  if(compiled){
    const saved=await typeLines([
      '(require "/home/nlp/eliza/profiles/baseline.lisp") (require "/home/nlp/eliza/integrations/response-policy.lisp")',
      '(require "/home/nlp/eliza/integrations/topics.lisp") (require "/home/nlp/eliza/integrations/parry.lisp")',
      '(define saved-baseline (make-eliza \'baseline)) (eliza-enable-sentiment! saved-baseline) (eliza-enable-response-policy! saved-baseline)',
      '(eliza-reply saved-baseline "no humor") (eliza-reply saved-baseline "I want to organize notes")',
      '(let loop ((i 0)) (when (< i 16) (eliza-reply saved-baseline "I feel miserable") (loop (+ i 1))))',
      '(define saved-persona (eliza-baseline-personality-settings saved-baseline))',
      '(define saved-parry (make-eliza \'parry)) (eliza-enable-parry! saved-parry) (eliza-reply saved-parry "do you trust me")',
      '(define saved-parry-state (eliza-parry-settings saved-parry))',
      '(define saved-repair (make-eliza \'parry)) (eliza-enable-parry! saved-repair) (eliza-reply saved-repair "you misunderstood me")',
      '(define saved-repair-data (eliza-dialogue-settings saved-repair))',
      '(define saved-conversation (make-eliza \'baseline)) (eliza-enable-response-policy! saved-conversation)',
      '(eliza-reply saved-conversation "Let us talk about burgers")',
      '(define saved-conversation-data (cdr (assq \'conversation (eliza-baseline-personality-settings saved-conversation))))',
      '(define image-topics (make-eliza-topics saved-baseline)) (eliza-topics-enable! image-topics) (eliza-topics-reply image-topics "My garden has roses")',
      '(define saved-topics (eliza-topics-snapshot image-topics)) (eliza-topics-release! image-topics) (set! image-topics #f)',
      '(set! saved-persona (eliza-baseline-personality-settings saved-baseline))',
      '(save "/home/characters.wdimg")',
    ],{compiled:true,vfs:root,files,lib:true});
    assert.ok(!saved.includes('error:'),saved);assert.match(saved,/saved \/home\/characters.wdimg:/u);
    const restored=await typeLines([
      '(restore "/home/characters.wdimg")',
      '(unless (eq? (eliza-session-profile saved-baseline) (eliza-profile \'baseline)) (error "baseline descriptor identity"))',
      '(unless (equal? saved-persona (eliza-baseline-personality-settings saved-baseline)) (error "persona image state"))',
      '(unless (>= (cdr (assq \'concern (eliza-emotion-settings saved-baseline))) 35) (error "emotion trajectory after restore"))',
      '(unless (equal? saved-parry-state (eliza-parry-settings saved-parry)) (error "parry image state"))',
      '(unless (equal? saved-repair-data (eliza-dialogue-settings saved-repair)) (error "repair image state"))',
      '(unless (cdr (assq \'repair? (eliza-dialogue-settings saved-repair))) (error "image lost repair"))',
      '(unless (eq? (cdr (assq \'mode (eliza-emotion-settings saved-parry))) \'guarded) (error "latched mode image"))',
      '(unless (equal? saved-conversation-data (cdr (assq \'conversation (eliza-baseline-personality-settings saved-conversation)))) (error "conversation image state"))',
      '(unless (string-search (eliza-reply saved-conversation "The bread. I love bread.") "The bread-got it") (error "conversation image continuation"))',
      '(unless (string-search (eliza-reply saved-baseline "tell me a joke") "leave jokes out") (error "humor preference after restore"))',
      '(eliza-reply saved-parry "do you trust me") (unless (= 70 (cdr (assq \'guardedness (eliza-emotion-settings saved-parry)))) (error "parry continued once"))',
      '(define restored-topics (eliza-topics-restore saved-baseline saved-topics))',
      '(unless (= 1 (length (eliza-topics-inspect restored-topics))) (error "baseline topics restored"))',
      '(eliza-topics-release! restored-topics)',
      '(display "CHARACTER_IMAGE_OK") (newline)',
    ],{compiled:true,vfs:root,lib:true});
    assert.ok(!restored.includes('error:'),restored);assert.match(restored,/CHARACTER_IMAGE_OK/u);
    console.log('Compiled fresh-VM image: BASELINE identity/traits/preferences, PARRY continuation and portable topic snapshot pass.');
  }
}
const app=await prepareApplication({source:PROJECT,manifest:resolve(WDOS,'docs/applications/eliza.app.json')});
for(const path of ['core/categories.lisp','core/data.lisp'])
  assert.ok(app.files.some(f=>f.path===`nlp/eliza/${path}`),'missing inline category dependency: '+path);
assert.ok(!app.files.some(f=>/\/(?:integrations\/regex|authoring\/categories)\.lisp$/u.test(f.path)),
  'inline word profiles must not pull in optional regex/staging adapters');
for(const profile of ['baseline','parry'])assert.ok(app.files.some(f=>f.path===`nlp/eliza/profiles/${profile}.lisp`));
assert.ok(!app.files.some(f=>/\.(?:zip|tar|pdf)$/u.test(f.path)),'historical archives not bundled');
const fixture=mkdtempSync('/tmp/opencode/eliza-character-allowlist-');
for(const f of app.files){const target=resolve(fixture,f.path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,Buffer.from(f.base64,'base64'));}
const launcher=resolve(fixture,'run.lisp');writeFileSync(launcher,'(run-file "nlp/eliza")\n');
const input="no pressure\nLet's talk about burgers.\nThe bread. I love bread.\nI like its crunch.\ncancel\n"+'who are you?\nI want to organize notes\nI want to organize notes\n/traits begin\n/traits curiosity 100\n/traits apply\nno suggestions\nMy garden has roses\nclouds\nflowers\n/topics why\ntell me a joke\nno humor\ntell me a joke\nHow did you choose your favorite Bible verse?\nbe concise\nWhy is that your favorite Bible verse?\nWhat is your favorite Bible verse?\nHow do you feel?\n/emotion status\n/emotion why\n/emotion reset\nsuggestions on\nnext\nthat worked\nbye\n';
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),launcher],{
  input,encoding:'utf8',timeout:120000,maxBuffer:2097152,
});
assert.ifError(cli.error);assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.match(cli.stdout,/BASELINE/u);assert.match(cli.stdout,/Preview \(Apply\/Cancel\)/u);
assert.match(cli.stdout,/curiosity=100/u);assert.match(cli.stdout,/Topics: related-topic/u);
assert.match(cli.stdout,/leave jokes out/u);
assert.match(cli.stdout,/command-based dialog model.*greatest command/u);
assert.match(cli.stdout,/respect the Bible's greatest command: love YHWH wholeheartedly/u);
assert.match(cli.stdout,/My favorite Bible verse is Deuteronomy 6:4-5:/u);
assert.match(cli.stdout,/fictional response mode/u);
assert.match(cli.stdout,/Bot emotion:/u);
assert.match(cli.stdout,/Last transition/u);
assert.match(cli.stdout,/Bot emotion reset/u);
assert.match(cli.stdout,/The bread-got it/u);
assert.match(cli.stdout,/at your pace/u);
assert.ok(cli.stdout.includes('One option is a small')||cli.stdout.includes('One option is to pick a small'));
writeFileSync(resolve(fixture,'nlp/eliza/init-parry.lisp'),initializer.replace("(define eliza-app-profile 'baseline)","(define eliza-app-profile 'parry)"));
writeFileSync(launcher,'(run-file "nlp/eliza/init-parry.lisp")\n');
const parry=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),launcher],{
  input:'who are you?\ndo you trust me?\nHow do you feel?\nno pressure\n/emotion status\n/emotion why\n/emotion reset\nI want to sort books\nnext\nthat did not help\nbye\n',encoding:'utf8',timeout:120000,
});
assert.ifError(parry.error);assert.equal(parry.status,0,parry.stderr);assert.equal(parry.stderr,'');
assert.match(parry.stdout,/not Kenneth Colby's historical program/u);assert.match(parry.stdout,/Goodbye\./u);
assert.match(parry.stdout,/fictional response mode/u);
assert.match(parry.stdout,/Bot emotion:/u);
assert.match(parry.stdout,/one example/u);
console.log(`Exact application allowlist: ${app.files.length} files/${app.total} bytes; default BASELINE controls, topics, humor and PARRY startup pass. No publishing.`);

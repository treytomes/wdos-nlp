/** Pattern Lab: isolated both-VM data checks, CLI, images and existing chat adapter. */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,stageElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
export async function runLearningChecks({pure=true,recovery=true}={}) {
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  const sources=()=>[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]),
  ];
  if(pure) for(const compiled of [false,true]) {
    const vfs=createRoot();seedRoot(vfs,sources());
    const text=await typeLines([
      '(require "/home/nlp/eliza/profiles/patterns.lisp")',
      '(define pattern-descriptor eliza-patterns-profile)',
      '(require "/home/nlp/eliza/profiles/patterns.lisp")',
      '(unless (eq? pattern-descriptor eliza-patterns-profile) (error "profile require not cached"))',
      '(display "QUIET_PATTERN_END") (newline)',
       '(run-file "/home/nlp/eliza/tests/learning.lisp")',
       '(require "/home/nlp/eliza/app/teacher.lisp")',
       '(define teacher-descriptor eliza-wdos-lisp-profile)',
       '(require "/home/nlp/eliza/app/teacher.lisp")',
       '(unless (eq? teacher-descriptor eliza-wdos-lisp-profile) (error "teacher require not cached"))',
       '(run-file "/home/nlp/eliza/tests/teacher.lisp")',
       '(run-file "/home/nlp/eliza/tests/followups.lisp")',
       '(run-file "/home/nlp/eliza/tests/markdown.lisp")',
       '(run-file "/home/nlp/eliza/tests/choices.lisp")',
       '(run-file "/home/nlp/eliza/tests/evaluate.lisp")',
    ],{compiled,vfs});
    assert.ok(!text.includes('error:'),text);
     assert.match(text,/ELIZA learning: \d+ checks passed\./u);
     assert.match(text,/ELIZA teacher: \d+ checks passed\./u);
     assert.match(text,/ELIZA follow-ups: \d+ checks passed\./u);
     assert.match(text,/ELIZA markdown: \d+ checks passed\./u);
     assert.match(text,/ELIZA choices: \d+ checks passed\./u);
     assert.match(text,/ELIZA evaluation: \d+ checks passed\./u);
    assert.ok(!text.split('QUIET_PATTERN_END')[0].includes('CHOICES:'),text);
    assert.ok(!text.split('QUIET_PATTERN_END')[0].includes('YOU>'),text);
     console.log(`${compiled?'Compiled':'Reference'}: quiet/cached profiles; ${text.match(/ELIZA learning: [^\n]+/u)[0]} ${text.match(/ELIZA teacher: [^\n]+/u)[0]}`);
     console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA follow-ups: [^\n]+/u)[0]}`);
     console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA markdown: [^\n]+/u)[0]}`);
     console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA choices: [^\n]+/u)[0]}`);
     console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA evaluation: [^\n]+/u)[0]}`);
  }
  const dir=mkdtempSync('/tmp/opencode/eliza-learning-cli-');
  stageElizaSources(resolve(dir,'nlp/eliza'));mkdirSync(resolve(dir,'nlp/vader'),{recursive:true});
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    writeFileSync(resolve(dir,'nlp/vader',name),readFileSync(resolve(PROJECT,'nlp/vader',name)));
  writeFileSync(resolve(dir,'init.lisp'),'(run-file "nlp/eliza/tests/learning.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),dir],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA learning: \d+ checks passed\./u);
  // Execute the known dispatcher in its actual active file frame; relative
  // require is caller-file-relative, not lexical to a procedure definition.
  const example=spawnSync(process.execPath,
    [resolve(WDOS,'bin/wdos.mjs'),resolve(dir,'nlp/eliza/example.lisp'),'learning'],
    {encoding:'utf8',timeout:60000});
  assert.equal(example.status,0,example.stderr);assert.equal(example.stderr,'');
  assert.ok(example.stdout.includes('ANSWER KEY (captures):'),example.stdout);
  assert.ok(example.stdout.includes('DEMO (echo again): [your book]'),example.stdout);
  assert.ok(example.stdout.includes('Rejected empty required capture:'),example.stdout);
  let app=readFileSync(resolve(dir,'nlp/eliza/init.lisp'),'utf8');
  for(const name of ['eliza-app-vader?','eliza-app-panel?','eliza-app-clear?','eliza-app-summary?','eliza-app-chat?','eliza-app-trace?'])
    app=app.replace(new RegExp(`\\(define ${name.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&')} #[tf]\\)`,'u'),`(define ${name} #f)`);
  app=app.replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'patterns)");
  writeFileSync(resolve(dir,'nlp/eliza/init.lisp'),app);
  writeFileSync(resolve(dir,'init.lisp'),'(run-file "nlp/eliza")\n');
  const dialogue=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),dir],{
    input:'rotation\npause\nreturn captures\necho my book\necho my book\ndone\nUNREAD\n',
    encoding:'utf8',timeout:60000,
  });
  assert.equal(dialogue.status,0,dialogue.stderr);assert.equal(dialogue.stderr,'');
  assert.ok(dialogue.stdout.includes('ELIZA / patterns - Pattern Lab'),dialogue.stdout);
  assert.ok(dialogue.stdout.includes('FACT (rotation):'),dialogue.stdout);
  assert.ok(dialogue.stdout.includes('FACT (captures):'),dialogue.stdout);
  assert.ok(dialogue.stdout.includes('DEMO (echo again):'),dialogue.stdout);
  assert.ok(dialogue.stdout.endsWith('ELIZA> Pattern Lab finished. No answers were graded; this profile writes no files.\n'),dialogue.stdout);
  assert.ok(!dialogue.stdout.includes('UNREAD'),dialogue.stdout);
   console.log('Compiled CLI: known lesson dispatcher, independent route/trace, selected profile and quit pass');
   const teacherExample=spawnSync(process.execPath,
     [resolve(WDOS,'bin/wdos.mjs'),resolve(dir,'nlp/eliza/example.lisp'),'teacher'],
     {encoding:'utf8',timeout:60000});
   assert.equal(teacherExample.status,0,teacherExample.stderr);
   assert.equal(teacherExample.stderr,'');
   assert.match(teacherExample.stdout,/ANSWER KEY \(values\):/u);
   assert.match(teacherExample.stdout,/reference evaluator/u);
   writeFileSync(resolve(dir,'nlp/eliza/init.lisp'),app.replace(
     "(define eliza-app-profile 'patterns)","(define eliza-app-profile 'wdos-lisp)"));
   const teacherDialogue=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),dir],{
     input:'demo expressions\n(+ 2 3)\nanswer values\nroute guided\nactivity lists\nhint lists\nanswer lists\nquit\nUNREAD\n',
     encoding:'utf8',timeout:60000,
   });
   assert.equal(teacherDialogue.status,0,teacherDialogue.stderr);
   assert.equal(teacherDialogue.stderr,'');
   assert.match(teacherDialogue.stdout,/wdos Lisp Teacher/u);
   assert.match(teacherDialogue.stdout,/DEMO \(expressions\):/u);
   assert.match(teacherDialogue.stdout,/LIMIT:/u);
   assert.match(teacherDialogue.stdout,/ROUTE \(guided\):/u);
   assert.match(teacherDialogue.stdout,/ACTIVITY \(lists\):/u);
   assert.match(teacherDialogue.stdout,/whole tail/u);
   assert.match(teacherDialogue.stdout,/`cdr` gives `\(2 3\)`/u);
   assert.ok(!teacherDialogue.stdout.includes('UNREAD'));
   console.log('Compiled CLI: wdos-lisp selection, fixed arithmetic, code-as-text, explicit quit pass');
   const numbered=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),dir],{
     input:'topics\n99\ncancel\ntopics\n4\nquit\nUNREAD\n',encoding:'utf8',timeout:60000,
   });
   assert.equal(numbered.status,0,numbered.stderr);assert.equal(numbered.stderr,'');
   assert.match(numbered.stdout,/4\. Lists/u);
   assert.match(numbered.stdout,/Invalid choice number/u);
   assert.match(numbered.stdout,/Choice cancelled/u);
   assert.equal(numbered.stdout.split('ACTIVITY (lists):').length-1,1,'number dispatches exactly one canonical turn');
   assert.ok(!numbered.stdout.includes('UNREAD'));
   console.log('Compiled CLI: numbered choice/invalid number/Cancel/canonical selection and quit pass');
   const evaluation=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),dir],{
     input:'=(+ 2 3)\n=\'(1 2)\n=(+ 2 3) (+ 4 5)\nquit\nUNREAD\n',
     encoding:'utf8',timeout:60000,
   });
   assert.equal(evaluation.status,0,evaluation.stderr);assert.equal(evaluation.stderr,'');
   assert.match(evaluation.stdout,/LISP> 5/u);
   assert.match(evaluation.stdout,/LISP> \(\n  1,\n  2\n\)/u);
   assert.match(evaluation.stdout,/expected exactly one expression/u);
   assert.ok(!evaluation.stdout.includes('UNREAD'));
   console.log('Compiled CLI: explicit = evaluation, pretty result, trailing-form refusal and quit pass');
  await learningImageChecks(typeLines,createRoot,seedRoot,sources);
  await learningConsoleChecks(sources,recovery);
}

async function learningImageChecks(typeLines,createRoot,seedRoot,sources) {
  const vfs=createRoot();seedRoot(vfs,sources());
  const start=await typeLines([
    '(require "/home/nlp/eliza/profiles/patterns.lisp")',
    '(require "/home/nlp/eliza/integrations/sentiment.lisp")',
    '(require "/home/nlp/eliza/app/chat.lisp")',
    '(require "/home/nlp/eliza/diagnostics/trace.lisp")',
    '(define lesson-session (make-eliza \'patterns)) (define lesson-chat (make-eliza-chat lesson-session))',
    '(eliza-chat-set-tracing! lesson-chat #t) (eliza-chat-set-sentiment-detail! lesson-chat #t)',
    '(for-each (lambda (c) (eliza-chat-edit! lesson-chat \'insert c)) (string->list "echo my book")) (eliza-chat-submit! lesson-chat)',
    '(for-each (lambda (c) (eliza-chat-edit! lesson-chat \'insert c)) (string->list "kept draft"))',
    '(define lesson-analysis (eliza-chat-message-analysis lesson-chat 0)) (define lesson-trace (eliza-chat-trace lesson-chat))',
    '(save "/home/learning-image.wdimg")',
  ],{compiled:true,vfs});
  assert.ok(!start.includes('error:'),start);
  const restored=await typeLines([
    '(restore "/home/learning-image.wdimg")',
    '(unless (eq? (eliza-session-profile lesson-session) (eliza-profile \'patterns)) (error "lesson registry image"))',
    '(unless (and (equal? lesson-analysis (eliza-chat-message-analysis lesson-chat 0)) (equal? lesson-trace (eliza-chat-trace lesson-chat)) (string=? (eliza-chat-draft lesson-chat) "kept draft")) (error "lesson owned data image"))',
    '(unless (= (cdr (assq \'turns (eliza-sentiment-stats lesson-session))) 1) (error "image rescored"))',
    '(unless (string=? (eliza-reply lesson-session "echo my book") "DEMO (echo again): [your book]. Same input; next authored template.") (error "lesson rotation image"))',
    '(unless (= (eliza-memory-count lesson-session) 0) (error "hidden lesson memory"))',
     '(display "LEARNING_IMAGE_OK") (newline)',
  ],{compiled:true,vfs});
   assert.ok(!restored.includes('error:'),restored);assert.ok(restored.includes('LEARNING_IMAGE_OK'),restored);
   const teacherStart=await typeLines([
     '(require "/home/nlp/eliza/app/teacher.lisp")',
     '(define teacher (make-wdos-lisp-teacher))',
     '(for-each (lambda (c) (eliza-chat-edit! teacher \'insert c)) (string->list "route guided")) (eliza-chat-submit! teacher)',
     '(for-each (lambda (c) (eliza-chat-edit! teacher \'insert c)) (string->list "activity lists")) (eliza-chat-submit! teacher)',
     '(%eliza-chat-submit-source! teacher "topics")',
     '(for-each (lambda (c) (eliza-chat-edit! teacher \'insert c)) (string->list "retained draft"))',
     '(define teacher-history (eliza-chat-history teacher)) (define teacher-trace (eliza-chat-trace teacher))',
     '(define teacher-offer (eliza-choice-offer (eliza-chat-session teacher)))',
     '(save "/home/teacher-image.wdimg")',
   ],{compiled:true,vfs});
   assert.ok(!teacherStart.includes('error:'),teacherStart);
   const teacherRestored=await typeLines([
     '(restore "/home/teacher-image.wdimg")',
     '(unless (and (equal? teacher-history (eliza-chat-history teacher)) (equal? teacher-trace (eliza-chat-trace teacher)) (string=? (eliza-chat-draft teacher) "retained draft")) (error "teacher image"))',
     '(unless (eq? (eliza-session-profile (eliza-chat-session teacher)) (eliza-profile \'wdos-lisp)) (error "teacher registry image"))',
     '(unless (and (equal? teacher-offer (eliza-choice-offer (eliza-chat-session teacher))) (string=? (eliza-choice-input (eliza-chat-session teacher) (car teacher-offer) 3) "activity lists")) (error "choice image data"))',
     '(display "TEACHER_IMAGE_OK") (newline)',
   ],{compiled:true,vfs});
   assert.ok(!teacherRestored.includes('error:'),teacherRestored);
   assert.ok(teacherRestored.includes('TEACHER_IMAGE_OK'),teacherRestored);
  console.log('Compiled: fresh-VM lesson profile/chat/rotation/VADER/trace image preserves ordinary owned state');
}

async function learningConsoleChecks(sources,recovery) {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},{createReplWorkerKernel},
    {spawnNodeWorker},{createRoot},{seedRoot},{APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
      'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
      'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
      'tools/app-config.mjs','tools/paces-fixtures.mjs',
    ].map(load));
  const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],vfs=createRoot();
  manager.registerType(1,options=>new SolidColorDisplay(options));
  manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
  manager.reset({3:2,7:1});manager.layout(pageOf(640,300));const text=manager.display(3);
  // This lesson fixture intentionally excludes Expert/topic data.
  seedRoot(vfs,sources().map(([path,source])=>[path,path==='/home/nlp/eliza/init.lisp'?
    source.replace('(define eliza-app-topics? #t)','(define eliza-app-topics? #f)'):source]));
  const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
    runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
    compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
    spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
  });
  const machine=new Machine({terminal:text,kernel,vfs});
  let paintedCells=0,clears=0;
  const drawCell=text.setConsoleCell.bind(text),clear=text.clear.bind(text);
  text.setConsoleCell=(...args)=>{paintedCells++;return drawCell(...args);};
  text.clear=(...args)=>{clears++;return clear(...args);};
  const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
  const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
  const ready=()=>text.inputActive&&text.consoleInput.line!==null;
  const raw=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
    text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
  const wait=async predicate=>{
    for(const start=Date.now();Date.now()-start<30000;) {
      machine.tick();await new Promise(resolve=>setTimeout(resolve,2));
      if(predicate()){await new Promise(resolve=>setTimeout(resolve,5));if(predicate())return;}
    }
    throw new Error('learning console did not settle:\n'+screen());
  };
   const line=async(source,toRaw=false,debuggerInput=false)=>{
    await wait(ready);for(const c of source){keyboard.key(c);keyboard.release(c);}
    keyboard.key('Enter');keyboard.release('Enter');await Promise.resolve();await wait(toRaw?raw:ready);
     if(!debuggerInput)assert.ok(!screen().includes('error:'),screen());
  };
  const key=async(name,options={})=>{
    await wait(raw);keyboard.key(name,options);keyboard.release(name,options);await Promise.resolve();await wait(raw);
  };
  const type=async value=>{for(const c of value)await key(c);};
  try {
    machine.boot();await wait(ready);
    await line('(require "/home/nlp/eliza/app/chat.lisp")');
    await line('(unless eliza-chat-standard-radio? (error "approved standard radio is not default"))');
    await line('(begin (console-clear!) (console-write-at! 0 0 "LESSON PRIOR") (set-console-position! 0 10))');
     await line('(run-file "/home/nlp/eliza")',true);
     await type('/profile wdos-lisp');await key('Enter');
     assert.match(screen(),/Choose a Lisp activity/u,'profile switch opens its initial radio');
     assert.ok(!screen().includes('(*)'),'initial menu has no default selection');
     assert.match(row(3),/Turns: 0/u,'initial menu is not scored');
      const panel=()=>Array.from({length:4},(_,i)=>Array.from({length:29},(_,j)=>
        [text.cell(text.cols-29+j,i+1),text.getCellColor(text.cols-29+j,i+1)]));
      const oldPanel=panel(),beforePaint=paintedCells,beforeClears=clears,start=performance.now();
      await key('ArrowDown');
      assert.match(screen(),/\(\*\) Values/u,'prototype standard arrows select immediately, not submit');
      assert.match(row(3),/Turns: 0/u,'navigation stays unscored');
      assert.deepEqual(panel(),oldPanel,'radio navigation retains exact top-right panel cells/colors');
      assert.equal(clears,beforeClears,'radio navigation paints overlay only');
      console.log(`Phase26 compiled Node console 80x25: radio navigation ${paintedCells-beforePaint} cell writes, ${clears-beforeClears} full clears; fixture key-to-ready ${(performance.now()-start).toFixed(1)}ms (not physical latency)`);
      const fullPaint=paintedCells,fullClears=clears;
      keyboard.blur();await wait(raw);keyboard.focus();await wait(raw);
      console.log(`Phase26 same radio state after recovery full invalidation: ${paintedCells-fullPaint} cell writes, ${clears-fullClears} full clears (recovery notice differs)`);
      assert.deepEqual(panel(),oldPanel,'full recovery baseline retains panel RGB/glyphs');
      await key('ArrowDown');await key('ArrowDown');
     await key(' ');await key('Tab');await key('Enter');
     assert.match(screen(),/ACTIVITY \(lists\)/u,'initial selector produces the first real request');
     assert.match(screen(),/messages 2\/64/u,'only the actual selection adds user/assistant messages');
     assert.match(row(3),/Turns: 1/u);
     await type('/profile patterns');await key('Enter');
     assert.match(row(0),/ELIZA \/ patterns v2/u,'standard initializer includes explicit lesson selection');
     assert.match(row(3),/Turns: 0/u,'selection is not scored');
     assert.match(screen(),/Choose a Pattern Lab activity/u);
     await key('Escape');assert.equal(text.consoleScreenActive,true,'initial Cancel stays in chat');
    await type('echo my book');await key('Enter');
    assert.match(screen(),/DEMO \(echo\)/u);assert.match(row(3),/Turns: 1/u);
    await key('e',{ctrlKey:true});
    assert.match(screen(),/Decision: rule echo-full/u,'existing separate Ctrl+E');
    await key('e',{ctrlKey:true});
     await key('d',{ctrlKey:true});assert.match(screen(),/VADER wording analysis/u,'existing Ctrl+D');
     await key('d',{ctrlKey:true});
     await type('route guided');await key('Enter');assert.match(screen(),/ROUTE \(guided\)/u);
     await type('activity reflection');await key('Enter');assert.match(screen(),/ACTIVITY \(reflection\)/u);
     await key('e',{ctrlKey:true});
     assert.match(screen(),/Decision: rule activity-reflection/u,'new activity uses real Ctrl+E trace');
     await key('e',{ctrlKey:true});
     await type('pause');await key('Enter');assert.match(screen(),/Choose a Pattern Lab activity/u);
     await key('Escape'); // Cancel the structured offer, not the chat.
     await type('return rotation');await key('Enter');assert.match(screen(),/FACT \(rotation\)/u);
    await type('unsent');
    manager.layout(pageOf(320,216));await wait(raw);assert.match(screen(),/unsent/u);
    await key('u',{ctrlKey:true});await type('/new');await key('Enter');
     assert.match(screen(),/patterns v2/u);assert.match(screen(),/Turns: 0/u);
     assert.match(screen(),/Choose a Pattern Lab activity/u,'new/reset reseeds a fresh initial offer');
     await key('Escape');
    await type('/profile original');await key('Enter');assert.ok(!row(0).includes('patterns'));
     await type('/profile patterns');await key('Enter');
     await key('Escape');
    await type('done');await wait(raw);
    keyboard.key('Enter');keyboard.release('Enter');await wait(ready);
    assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
    manager.layout(pageOf(640,300));await wait(ready);
     assert.equal(row(0).slice(0,12),'LESSON PRIOR','ordinary lesson exit restores original caller backing');
     console.log('Compiled initial menus: direct profile switch/selection, zero synthetic messages/scoring, reset/Cancel and exit pass');
     // Retained teacher: a real top-level REPL between views, not a chat illusion.
     await line('(require "/home/nlp/eliza/app/teacher.lisp")');
     await line('(define teacher (make-wdos-lisp-teacher))');
     await line('(wdos-lisp-teacher teacher)',true);
       assert.match(row(0),/wdos-lisp v2/u);
     assert.match(screen(),/Choose a Lisp activity/u,'fresh teacher starts with its initial radio');
     await key('Escape');
     await type('demo expressions');await key('Enter');assert.match(screen(),/DEMO \(expressions\)/u);
     await type('kept draft');
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
     await line('(unless (= (+ 2 3) 5) (error "real teacher REPL arithmetic"))');
     await line('(unless (and (= (eliza-chat-history-count teacher) 2) (string=? (eliza-chat-draft teacher) "kept draft")) (error "teacher exit model"))');
      await line('(wdos-lisp-teacher teacher)',true);
      assert.match(screen(),/kept draft/u);
      if(recovery) {
     assert.equal(machine.interrupt(),true);await wait(ready);
     await line('(define teacher-break-result (+ 2 (* 3 4)))',false,true);
     await line('continue',true);
     assert.match(screen(),/kept draft/u);
     assert.equal(machine.interrupt(),true);await wait(ready);
     await line('abort');
     assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
     await line('(unless (= teacher-break-result 14) (error "teacher break arithmetic"))');
     await line('(unless (and (= (eliza-chat-history-count teacher) 2) (string=? (eliza-chat-draft teacher) "kept draft") (= (cdr (assq \'turns (eliza-sentiment-stats (eliza-chat-session teacher)))) 0)) (error "teacher abort model"))');
     await line('(wdos-lisp-teacher teacher)',true);
     assert.match(screen(),/kept draft/u);
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     assert.equal(text.consoleScreenActive,false);
     await line('(wdos-lisp-teacher teacher)',true);
      await key('u',{ctrlKey:true});
      } else {
        console.log('Scoped Phase26 UI checks omit known raw-wait debugger continuation; broad recovery gate remains OPEN');
        await key('u',{ctrlKey:true});
      }
     await type('route guided');await key('Enter');assert.match(screen(),/ROUTE \(guided\)/u);
     await type('activity lists');await key('Enter');assert.match(screen(),/ACTIVITY \(lists\)/u);
     assert.ok(!screen().includes('```'),'fences are presentation, not drawn markers');
     assert.ok(!screen().includes('**'),'emphasis delimiters hidden on assistant text');
     const codeY=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(value=>value.includes("(cdr '(1 2 3))"));
     assert.ok(codeY>=0,screen());
     const codeX=row(codeY).indexOf('cdr');
     const symbolColor=text.getCellColor(codeX,codeY).fg;
     assert.deepEqual([symbolColor.r,symbolColor.g,symbolColor.b],[85,255,255],'Lisp symbol is cyan');
     const numberColor=text.getCellColor(row(codeY).indexOf('1'),codeY).fg;
     assert.deepEqual([numberColor.r,numberColor.g,numberColor.b],[255,85,255],'Lisp number is magenta');
     await type('hint lists');await key('Enter');assert.match(screen(),/whole tail/u);
     await type('answer lists');await key('Enter');assert.match(screen(),/\(2 3\)/u);
     await key('e',{ctrlKey:true});assert.match(screen(),/Decision: rule answer-lists/u);
     await key('e',{ctrlKey:true});
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
     // One transient radio owner; no default selection or composer consumption.
     await line('(eliza-chat-new! teacher)');
     await line('(%eliza-chat-submit-source! teacher "topics")');
     await line('(for-each (lambda (c) (eliza-chat-edit! teacher \'insert c)) (string->list "choice draft"))');
     await line('(wdos-lisp-teacher teacher)',true);
     assert.match(screen(),/Choose a Lisp activity/u);
     assert.ok(!screen().includes('(*)'),'no default selection');
     await key('Enter');assert.match(screen(),/\(\*\) Expressions/u,'group Enter selects only');
     await key('Tab');await key('Enter');
     assert.match(screen(),/ACTIVITY \(expressions\)/u,'Choose submits canonical request');
     assert.match(screen(),/choice draft/u,'radio selection preserves composer');
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     await line('(unless (string=? (cadr (list-ref (eliza-chat-history teacher) 2)) "activity expressions") (error "canonical choice history"))');
     await line('(%eliza-chat-submit-source! teacher "topics")');
     await line('(wdos-lisp-teacher teacher)',true);
     await key('ArrowDown');await key('ArrowDown');await key('ArrowDown');
     await key(' ');assert.match(screen(),/\(\*\) Lists/u);
     await key('Tab');
     keyboard.key('Enter');await wait(raw); // arm Choose, but do not release
     keyboard.blur();await wait(raw);keyboard.focus();await wait(raw);
     keyboard.release('Enter');await wait(raw);
      assert.match(screen(),/\(\*\) Lists/u,'recovery retains selection but stale release cannot Choose');
      if(recovery) {
     assert.equal(machine.interrupt(),true);await wait(ready);
     await line('continue',true);assert.match(screen(),/\(\*\) Lists/u,'continue retains data selection');
     assert.equal(machine.interrupt(),true);await wait(ready);await line('abort');
      assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
      } else {
        await key('Escape');
        keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
      }
     await line('(wdos-lisp-teacher teacher)',true);
     assert.ok(!screen().includes('(*)'),'reattach creates fresh transient selection');
      if(recovery) {
        await key('Escape');assert.equal(text.consoleScreenActive,true,'first Escape cancels, not exits');
      }
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
      console.log(`Compiled radio: select/Choose/Cancel, preserved draft, canonical history, recovery/reattach and cleanup pass${recovery?' (including debugger checks)':' (raw-wait debugger checks explicitly excluded)'}`);
     await line('(define eliza-ui-eval-count 0)');
     await line('(eliza-enable-sentiment-trace! (eliza-chat-session teacher))');
     await line('(wdos-lisp-teacher teacher)',true);
     await key('u',{ctrlKey:true});
     await type('=(begin (set! eliza-ui-eval-count (+ eliza-ui-eval-count 1)) (vector 3 "hi" #f))');
     await key('Enter');assert.match(screen(),/Lisp result/u);
     const resultY=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(value=>/^\s*3,\s*$/u.test(value));
     assert.ok(resultY>=0,screen());
     const resultColor=text.getCellColor(row(resultY).indexOf('3'),resultY).fg;
     assert.deepEqual([resultColor.r,resultColor.g,resultColor.b],[255,85,255],'pretty result uses shared number syntax color');
     await key('e',{ctrlKey:true});assert.ok(!screen().includes('Decision: rule'),'evaluation is not an ELIZA explanation');
     manager.layout(pageOf(320,216));await wait(raw);manager.layout(pageOf(640,300));await wait(raw);
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     await line('(unless (and (= eliza-ui-eval-count 1) (= (cdr (assq \'turns (eliza-sentiment-stats (eliza-chat-session teacher)))) 0)) (error "eval replay/scoring"))');
     await line('(wdos-lisp-teacher teacher)',true);
     await type('=(begin (set! eliza-ui-eval-count (+ eliza-ui-eval-count 1)) (let loop () (wait-frame) (loop)))');
     keyboard.key('Enter');keyboard.release('Enter');
     await wait(()=>machine.host.waitingForFrame);
     assert.equal(machine.interrupt(),true);await wait(ready);
     await wait(ready);
     for (const c of 'continue'){keyboard.key(c);keyboard.release(c);}
     keyboard.key('Enter');keyboard.release('Enter');await Promise.resolve();
     await wait(()=>machine.host.waitingForFrame);
     assert.equal(machine.interrupt(),true);await wait(ready);await line('abort');
     assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
     await line('(unless (and (= eliza-ui-eval-count 2) (string=? (eliza-chat-draft teacher) "")) (error "continued eval replay"))');
     await line('(wdos-lisp-teacher teacher)',true);
     keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
     await line('(unless (= eliza-ui-eval-count 2) (error "reattach eval replay"))');
     console.log('Compiled =: real evaluation, pretty syntax colors, no scoring, reflow, interrupt/continue/abort/reattach do not reevaluate');
     console.log('Compiled: both v2 teacher routes/activities and targeted hint/key render through unchanged chat/why ownership');
      console.log(recovery
        ? 'Compiled teacher: Escape / real REPL / reattach, debugger arithmetic / continue / abort / reattach preserve history/draft and release scopes'
        : 'Compiled teacher: Escape / real REPL / reattach preserve history/draft and release scopes; raw-wait debugger arithmetic/continue/abort gate explicitly NOT tested');
    console.log('Compiled console: existing profile selection/dialogue/why/VADER/draft/resize/reset/quit and cleanup pass');
  } finally {
    for(const port of ports)port.terminate();
    if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runLearningChecks();

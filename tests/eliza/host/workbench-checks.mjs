/** EDIT chrome and outer Chat/Author/stale navigation in isolated actual VMs. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
export async function runWorkbenchChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {typeLines},{APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/cog-transcripts.mjs','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  const sources=()=>[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]),
  ];
  for(const compiled of [false,true]) {
    const vfs=createRoot();seedRoot(vfs,sources());
    const text=await typeLines([
      '(require "/home/nlp/eliza/app/workbench.lisp")',
      '(unless (guard (e ((error-object? e) #t)) make-eliza-author #f) (error "workbench imported authoring eagerly"))',
      '(unless (guard (e ((error-object? e) #t)) eliza-author-application #f) (error "workbench imported author UI eagerly"))',
      '(require "/home/nlp/eliza/profiles/workshop.lisp")',
      '(define data-chat (make-eliza-chat (make-eliza \'workshop)))',
      '(define data-work (make-eliza-workbench data-chat))',
      '(define data-stage (eliza-workbench-stage data-work))',
      '(unless (guard (e ((error-object? e) #t)) eliza-author-application #f) (error "stage getter imported author UI"))',
      '(eliza-author-set! data-stage \'description "Owned staged text")',
      '(unless (and (eq? data-stage (eliza-workbench-stage data-work)) (eq? data-chat (eliza-workbench-chat data-work)) (= (eliza-chat-history-count data-chat) 0) (eq? (eliza-workbench-mode data-work) \'closed)) (error "data constructor/stage effects"))',
      '(require "/home/nlp/eliza/profiles/patterns.lisp")',
      '(eliza-chat-new! data-chat \'patterns)',
      '(define other-stage (eliza-workbench-stage data-work))',
      '(eliza-chat-new! data-chat \'workshop)',
      '(unless (and (not (eq? data-stage other-stage)) (eq? data-stage (eliza-workbench-stage data-work)) (= (length (eliza-workbench-stages data-work)) 2) (string=? (eliza-author-field data-stage \'description) "Owned staged text")) (error "profile stage association"))',
      '(display "WORKBENCH_DATA_OK") (newline)',
    ],{compiled,vfs});
    assert.ok(!text.includes('error:'),text);assert.match(text,/WORKBENCH_DATA_OK/u);
    console.log(`${compiled?'Compiled':'Reference'} workbench: quiet/lazy imports, explicit copied stages, independent profile-ID association and unchanged chat data pass`);
  }
  const keyboard=makeKeyboard(),manager=new DisplayManager(),vfs=createRoot(),ports=[],scopes=[];
  manager.registerType(1,options=>new SolidColorDisplay(options));
  manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
  manager.reset({3:2,7:1});manager.layout(pageOf(640,300));const text=manager.display(3);
  seedRoot(vfs,sources());
  let cellWrites=0,fullClears=0;
  const draw=text.setConsoleCell.bind(text),clear=text.clear.bind(text);
  text.setConsoleCell=(...args)=>{cellWrites++;return draw(...args);};
  text.clear=(...args)=>{fullClears++;return clear(...args);};
  const take=text.saveConsoleScreen.bind(text),release=text.restoreConsoleScreen.bind(text);
  text.saveConsoleScreen=(...args)=>{
    assert.equal(text.consoleScreenActive,false,'navigation must close the old screen BEFORE acquiring the next');
    const token=take(...args);scopes.push('take');return token;
  };
  text.restoreConsoleScreen=(...args)=>{const result=release(...args);scopes.push('release');return result;};
  const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
    runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
    compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
    spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
  });
  const machine=new Machine({terminal:text,kernel,vfs});
  const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
  const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
  const lineReady=()=>text.inputActive&&text.consoleInput.line!==null;
  const drained=()=>text.consoleInput.selection===2&&text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
  const chatReady=()=>drained()&&text.consoleInput.pending?.kind==='general';
  const uiReady=()=>drained()&&machine.host.waitingForFrame&&text.consoleScreenActive;
  const wait=async predicate=>{
    const deadline=Date.now()+30000;
    do {machine.tick();await new Promise(resolve=>setImmediate(resolve));if(predicate())return;}
    while(Date.now()<deadline);
    throw new Error('workbench owner did not settle:\n'+screen());
  };
  const line=async(source,ready=lineReady)=>{
    await wait(lineReady);for(const c of source){keyboard.key(c);keyboard.release(c);}
    keyboard.key('Enter');keyboard.release('Enter');await wait(ready);
    assert.ok(!screen().includes('error:'),screen());
  };
  const key=async(name,options={},ready=chatReady)=>{
    await wait(drained);keyboard.key(name,options);keyboard.release(name,options);await wait(ready);
  };
  const type=async(value,ready=uiReady)=>{for(const c of value)await key(c,{},ready);};
  const authorReady=()=>uiReady()&&screen().includes('ELIZA Profile Author');
  const staleReady=()=>uiReady()&&screen().includes('Profile changed; chat is stale.');
  const toAuthor=async()=>{
    await key('t',{altKey:true});assert.match(screen(),/Profile Author/u);
    const beforeWrites=cellWrites,beforeClears=fullClears;
    await pointer(1,0,5);
    assert.equal(cellWrites,beforeWrites,'irrelevant active-menu motion paints no cells/status');
    assert.equal(fullClears,beforeClears,'irrelevant active-menu motion never clears history');
    await key('Enter',{},authorReady);
    assert.equal(text.consoleInput.line,null,'author has one raw owner, no nested line input');
  };
  const pointer=async(action,x,y,button=0,buttons=0,ready=chatReady)=>{
    await wait(drained);text.consoleInput.admitDevice({kind:'pointer',id:1,pointerType:1,action,
      x:x*8+1,y:y*12+1,button,buttons,modifiers:0});await wait(ready);
  };
  try {
    machine.boot();await wait(lineReady);
    await line('(begin (console-clear!) (console-write-at! 0 0 "WORK PRIOR") (set-console-position! 0 10))');
    await line('(require "/home/nlp/eliza/app/workbench.lisp")');
    await line('(require "/home/nlp/eliza/profiles/workshop.lisp")');
    await line('(require "/home/nlp/eliza/app/panel.lisp")');
    await line('(require "/home/nlp/eliza/diagnostics/trace.lisp")');
    await line('(define live-chat (make-eliza-chat (make-eliza \'workshop)))');
    await line('(begin (eliza-chat-set-tracing! live-chat #t) (eliza-chat-set-sentiment-detail! live-chat #t) (define live-session (eliza-chat-session live-chat)) (define live-generations 0) (define live-scores 0) (define all-generations 0) (define original-pass %eliza-reply/trace-pass) (define original-scorer (%eliza-scorer live-session)))');
    await line('(set! %eliza-reply/trace-pass (lambda (session text engine) (set! all-generations (+ all-generations 1)) (when (eq? session live-session) (set! live-generations (+ live-generations 1))) (original-pass session text engine)))');
    await line('(%eliza-set-scorer! live-session (lambda (text old) (set! live-scores (+ live-scores 1)) (original-scorer text old)))');
    await line('(begin (do ((i 0 (+ i 1))) ((= i 4)) (for-each (lambda (c) (eliza-chat-edit! live-chat \'insert c)) (string->list "The book was good.")) (eliza-chat-submit! live-chat)) (for-each (lambda (c) (eliza-chat-edit! live-chat \'insert c)) (string->list "unsent")) (eliza-chat-edit! live-chat \'left))');
    await line('(begin (define work (make-eliza-workbench live-chat)) (define retained-stage (eliza-workbench-stage work)) (eliza-author-set! retained-stage \'version 3) (eliza-author-set! retained-stage \'description "Kept stage"))');
    await line('(define before-history (eliza-chat-history live-chat))');
    await line('(define before-trace (eliza-chat-trace live-chat))');
    await line('(define (live-rotation) (map (lambda (id) (cons id (hash-table-ref (%eliza-choices live-session) id))) (hash-table-keys (%eliza-choices live-session))))');
    await line('(define before-rotation (live-rotation))');
    await line('(begin (console-clear!) (console-write-at! 0 0 "WORK PRIOR") (set-console-position! 0 10) (define completed-work (eliza-workbench-run! work #t)))',chatReady);
    assert.match(row(0),/File.*View.*Tools.*Help/u);
    assert.deepEqual(Object.values(text.getCellColor(1,0).bg).slice(0,3),[170,170,170],'approved EDIT menu background');
    assert.match(row(1),/ELIZA \/ workshop v2/u);
    assert.match(row(2),/Mean compound: \+0.4404/u);assert.match(row(3),/Turns: 4/u);
    assert.match(row(24),/F10 menu/u);assert.match(row(22),/You> unsent/u);
    assert.equal(row(21).charCodeAt(4),196,'body/composer separator is unchanged');
    await key('PageUp');assert.match(row(5),/Reviewing history/u);
    await toAuthor();
    assert.deepEqual(scopes.slice(0,3),['take','release','take'],'Chat closes BEFORE Author opens');
    await key('F2',{},()=>uiReady()&&screen().includes('Profile field'));
    await key('Escape',{},()=>authorReady()&&screen().includes('Field selection cancelled'));
    await key('F2',{},()=>uiReady()&&screen().includes('Profile field'));
    await key('Tab',{},uiReady);await key('Enter',{},()=>uiReady()&&screen().includes('Edit field'));
    await type(' +ui');await key('Enter',{},()=>authorReady()&&screen().includes('Field staged only'));
    await key('F4',{},()=>uiReady()&&screen().includes('Preview wording'));
    await key('Enter',{},()=>authorReady()&&screen().includes('Isolated two-turn preview'));
    await key('Escape',{},chatReady);
    assert.match(row(22),/You> unsent/u);assert.match(row(5),/Reviewing history/u);
    assert.match(row(3),/Turns: 4/u);
    await key('Escape',{},lineReady);
    await line('(unless (and (eq? completed-work work) (equal? before-history (eliza-chat-history live-chat)) (equal? before-trace (eliza-chat-trace live-chat)) (equal? before-rotation (live-rotation)) (= (eliza-memory-count live-session) 0) (= live-generations 4) (= live-scores 4) (= all-generations 6) (= (%eliza-chat-cursor live-chat) 5) (= (%eliza-chat-offset live-chat) 15) (string=? (eliza-chat-draft live-chat) "unsent") (eq? retained-stage (eliza-workbench-stage work))) (error "Chat Author Chat changed live state"))');
    await line('(begin (console-clear!) (console-write-at! 0 0 "WORK PRIOR") (set-console-position! 0 10) (eliza-workbench-run! work #t) (if #f #f))',chatReady);
    // Pointer selects the standard Tools heading/item, without fake typed input.
    await pointer(2,14,0,1,1);await pointer(3,14,0,1,0);
    assert.match(screen(),/Profile Author/u);
    await pointer(2,15,2,1,1,authorReady);
    await key('F6',{},()=>uiReady()&&screen().includes('Install profile'));
    await key('Escape',{},()=>authorReady()&&screen().includes('Install cancelled'));
    await key('F6',{},()=>uiReady()&&screen().includes('Install profile'));
    await key('Enter',{},()=>authorReady()&&screen().includes('Installed.'));
    await key('Escape',{},staleReady);
    assert.ok(!chatReady(),'stale chat is NOT silently reattached');
    await key('F10',{},uiReady);await key('ArrowDown',{},uiReady);
    await key('Enter',{},authorReady);
    assert.match(screen(),/version 3/u,'retained stage survives another visit after installation');
    await key('Escape',{},staleReady);
    await key('n',{ctrlKey:true},chatReady); // explicit adoption, not an implicit callback
    assert.match(row(1),/ELIZA \/ workshop v3/u);assert.match(row(3),/Turns: 0/u);
    assert.match(row(22),/You> unsent/u);assert.match(screen(),/messages 0\/64/u);
    await key('Escape',{},lineReady);
    assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
    assert.equal(row(0).slice(0,10),'WORK PRIOR','outer navigation restores caller backing');
    assert.equal(scopes.length,18,'nine non-overlapping screen visits across two invocations');
    for(let i=0;i<scopes.length;i++)assert.equal(scopes[i],i%2===0?'take':'release');
    await line('(unless (and (eq? completed-work work) (eq? live-chat (eliza-workbench-chat work)) (eq? retained-stage (eliza-workbench-stage work)) (string=? (eliza-author-field retained-stage \'description) "Kept stage +ui") (= live-generations 4) (= live-scores 4) (= all-generations 6) (string=? (eliza-chat-draft live-chat) "unsent") (= (%eliza-chat-cursor live-chat) 5) (= (%eliza-turns live-session) 0) (not (eliza-chat-trace live-chat))) (error "workbench data/counters/reset"))');
    await line('(save "/home/workbench.wdimg")');
    const restored=await typeLines([
      '(restore "/home/workbench.wdimg")',
      '(unless (and (eliza-workbench? work) (eq? live-chat (eliza-workbench-chat work)) (eq? retained-stage (eliza-workbench-stage work)) (eq? (eliza-workbench-mode work) \'closed) (string=? (eliza-chat-draft live-chat) "unsent") (= (%eliza-chat-cursor live-chat) 5)) (error "closed workbench image"))',
      '(display "WORKBENCH_IMAGE_OK") (newline)',
    ],{compiled:true,vfs});
    assert.ok(!restored.includes('error:'),restored);assert.match(restored,/WORKBENCH_IMAGE_OK/u);
    // Public retained helper still returns unspecified rather than a UI/controller.
    await line("'facade-sentinel");
    await line('(eliza-chat-resume! live-chat #t)',chatReady);
    await key('F10');await key('Escape'); // Esc closes a menu, not chat
    assert.equal(text.consoleScreenActive,true);
    keyboard.blur();await wait(chatReady);keyboard.focus();await wait(chatReady);
    manager.layout(pageOf(320,216));await wait(chatReady);
    assert.match(row(15),/You> unsent/u);assert.match(row(17),/F10 menu/u);
    await key('Escape',{},lineReady);
    await line('(unless (eq? _ \'facade-sentinel) (error "public resume return contract"))');
    manager.layout(pageOf(640,300));await wait(lineReady);
    await line('(require "/home/nlp/eliza/app/teacher.lisp")');
    await line('(begin (define chooser (make-wdos-lisp-teacher)) (for-each (lambda (c) (eliza-chat-edit! chooser \'insert c)) (string->list "kept")))');
    await line('(wdos-lisp-teacher chooser)',chatReady);
    assert.match(screen(),/Choose a Lisp activity/u);assert.ok(!screen().includes('(*)'));
    await key('Enter');assert.match(screen(),/\(\*\) Expressions/u);
    await key('F10');await key('Escape');
    assert.match(screen(),/\(\*\) Expressions/u,'closing a menu retains choice selection');
    await toAuthor();
    await key('F2',{},()=>uiReady()&&screen().includes('Profile field'));
    await key('F10',{},uiReady);
    assert.match(screen(),/Profile field/u,'author modal has precedence over menu activation');
    keyboard.blur();await wait(()=>authorReady()&&screen().includes('Input recovered'));
    assert.ok(!screen().includes('Profile field'),'author retains its explicit cancel-on-recovery policy');
    keyboard.focus();await wait(authorReady);
    await key('Escape',{},chatReady);
    assert.match(screen(),/Choose a Lisp activity/u);
    assert.ok(!screen().includes('(*)'),'reattachment reconstructs transient radio selection');
    assert.match(screen(),/messages 0\/64/u);assert.match(row(22),/You> kept/u);
    await key('Escape');
    await key('F10');await key('u',{ctrlKey:true});
    assert.match(row(22),/You>\s*$/u,'Ctrl+U still works while a menu is open');
    await type('kept',chatReady);await key('Escape',{},lineReady);
    await line('(unless (and (= (eliza-chat-history-count chooser) 0) (= (%eliza-turns (eliza-chat-session chooser)) 0) (string=? (eliza-chat-draft chooser) "kept") (= (%eliza-chat-cursor chooser) 4)) (error "choice/menu/author generated or lost draft"))');
    console.log('Compiled workbench: EDIT menu/status, keyboard/pointer Chat→Author→Chat, cancel/edit/isolated preview/install, stale refusal/explicit reset, nine non-overlapping owners across two invocations, retained stage/draft/caret/review, scorer/trace counts, caller restoration, closed images and public facade return pass');
  } finally {
    for(const port of ports)port.terminate();
    if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runWorkbenchChecks();

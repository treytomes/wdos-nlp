/** Phase24 production compiled Chat, configured startup and fresh-worker images.
 * Synthetic keyboard/native cell recorder only; no personal host or OS access.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);

export async function runContextChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf},{typeLines}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs','tools/cog-transcripts.mjs',
  ].map(load));
  const vfs=createRoot();
  seedRoot(vfs,[
    ...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')]),
    ...Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,s]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(p=>['/home/nlp/vader/'+p,readFileSync(resolve(PROJECT,'nlp/vader',p),'utf8')]),
  ]);
  const config=readFileSync(resolve(PROJECT,'nlp/eliza/init.lisp'),'utf8')
    .replace('(define eliza-app-context? #f)','(define eliza-app-context? #t)')
    .replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'workshop)")
    .replace('(define eliza-app-loading? #t)','(define eliza-app-loading? #f)')
    .replace('(define eliza-app-summary? #t)','(define eliza-app-summary? #f)');
  seedRoot(vfs,[['/home/nlp/eliza/init-context.lisp',config]]);

  const open=()=>{
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],scopes=[];
    manager.registerType(1,o=>new SolidColorDisplay(o));
    manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,420));
    const text=manager.display(3);
    const take=text.saveConsoleScreen.bind(text),release=text.restoreConsoleScreen.bind(text);
    text.saveConsoleScreen=(...args)=>{
      assert.equal(text.consoleScreenActive,false,'no overlapping context/UI screen owners');
      const receipt=take(...args);scopes.push('take');return receipt;
    };
    text.restoreConsoleScreen=(...args)=>{const r=release(...args);scopes.push('release');return r;};
    const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
    });
    const machine=new Machine({terminal:text,kernel,vfs});
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const lineReady=()=>text.inputActive&&text.consoleInput.line!==null;
    const rawReady=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
    const wait=async predicate=>{
      const deadline=Date.now()+45000;
      do {machine.tick();await new Promise(r=>setImmediate(r));if(predicate())return;}
      while(Date.now()<deadline);
      throw new Error('context fixture readiness:\n'+screen());
    };
    const line=async(source,ready=lineReady)=>{
      await wait(lineReady);for(const c of source){keyboard.key(c);keyboard.release(c);}
      keyboard.key('Enter');keyboard.release('Enter');await wait(ready);
      assert.ok(!screen().includes('error:'),screen());
    };
    const key=async(name,options={},ready=rawReady)=>{
      await wait(rawReady);keyboard.key(name,options);keyboard.release(name,options);await wait(ready);
    };
    const type=async value=>{for(const c of value)await key(c);};
    const send=async value=>{await type(value);await key('Enter');};
    const close=()=>{
      for(const p of ports)p.terminate();
      if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
    };
    return {keyboard,manager,text,machine,scopes,row,screen,lineReady,rawReady,wait,line,key,type,send,close};
  };

  let host=open();
  try {
    host.machine.boot();await host.wait(host.lineReady);
    await host.line('(run-file "/home/nlp/eliza/init-context.lisp")',host.rawReady);
    assert.equal(host.text.consoleInput.line,null,'configured context uses one general reader');
    assert.match(host.screen(),/ELIZA \/ workshop/u);
    await host.send('/wording reviewed');await host.send('Today SUX!');
    assert.match(host.screen(),/smaller next step/u,'configured path produces actual notice');
    await host.key('Escape',{},host.lineReady);
    assert.equal(host.text.consoleScreenActive,false);
    await host.line('(unless (and (not (%eliza-chat-command-handler)) (not (%eliza-chat-accepted-observer))) (error "startup seams leaked"))');
    await host.line('(require "/home/nlp/eliza/integrations/context-chat.lisp")');
    await host.line('(define cx-chat (make-eliza-chat (make-eliza \'workshop)))');
    await host.line('(define cx (make-eliza-context cx-chat))');
    await host.line('(begin (eliza-chat-set-tracing! cx-chat #t) (eliza-chat-set-sentiment-detail! cx-chat #t) (define cx-calls 0) (define cx-score (%eliza-scorer (eliza-chat-session cx-chat))) (%eliza-set-scorer! (eliza-chat-session cx-chat) (lambda (text old) (set! cx-calls (+ cx-calls 1)) (cx-score text old))))');
    await host.line('(begin (console-clear!) (console-write-at! 0 0 "CONTEXT PRIOR") (set-console-position! 0 10) (eliza-context-resume! cx #t))',host.rawReady);
    await host.send('/context on');await host.send('/intent debugging');
    await host.send('/wording reviewed');await host.send('This awful bug fails');
    await host.send('/context why');
    assert.match(host.screen(),/ignored \/ explicit-intent/u,'actual decision shown');
    await host.send('/wording reviewed');await host.send('Today SUX!');
    assert.match(host.screen(),/smaller next step/u);
    await host.key('Enter',{repeat:true});
    assert.match(host.screen(),/Turns: 2/u,'repeat never scores/resubmits');
    await host.type('kept draft');await host.key('ArrowLeft');
    await host.key('e',{ctrlKey:true});
    assert.match(host.screen(),/Why this reply/u,'Ctrl+E remains responder explanation');
    await host.key('d',{ctrlKey:true});
    assert.match(host.screen(),/VADER message/u,'Ctrl+D remains VADER explanation');
    host.manager.layout(pageOf(320,216));await host.wait(host.rawReady);
    assert.match(host.screen(),/You> kept draft/u);
    host.keyboard.blur();await host.wait(host.rawReady);
    assert.match(host.screen(),/Input recovered/u);
    assert.match(host.screen(),/You> kept draft/u);
    host.manager.layout(pageOf(640,420));await host.wait(host.rawReady);
    await host.key('d',{ctrlKey:true});
    // Actual EDIT menu items use the scoped callback, not a synthetic slash command.
    await host.key('t',{altKey:true});await host.key('ArrowDown');await host.key('Enter');
    assert.match(host.screen(),/Context off/u,'menu disables without losing draft');
    await host.key('t',{altKey:true});await host.key('ArrowDown');await host.key('Enter');
    assert.match(host.screen(),/Context on/u);
    assert.match(host.screen(),/You> kept draft/u);
    await host.key('Escape',{},host.lineReady);
    assert.equal(host.row(0).slice(0,13),'CONTEXT PRIOR');
    assert.equal(host.text.consoleInput.selection,0);
    await host.line('(unless (and (= cx-calls 2) (= (%eliza-turns (eliza-chat-session cx-chat)) 2) (null? (eliza-context-history cx)) (string=? (eliza-chat-draft cx-chat) "kept draft") (= (%eliza-chat-cursor cx-chat) 9)) (error "live context counters/draft"))');
    await host.line('(unless (and (not (%eliza-chat-command-handler)) (not (%eliza-chat-accepted-observer)) (not (%eliza-chat-context-menu))) (error "context scope leaked"))');
    // A new accepted context plus a next-turn declaration survives a closed image.
    await host.line('(begin (eliza-chat-edit! cx-chat \'clear-draft) (for-each (lambda (c) (eliza-chat-edit! cx-chat \'insert c)) (string->list "Today SUX!")) (eliza-context-submit! cx \'unspecified \'unspecified \'()) (eliza-context-configure! cx \'debugging \'no-acknowledgment \'(quotation)) (define cx-saved (eliza-context-history cx)) (define cx-settings (eliza-context-settings cx)))');
    await host.line('(save "/home/context-image.wdimg")');
    assert.match(host.screen(),/saved \/home\/context-image.wdimg/u);
  } finally {host.close();}

  host=open(); // Entirely fresh kernel/Host; only memory VFS/image shared.
  try {
    host.machine.boot();await host.wait(host.lineReady);
    await host.line('(restore "/home/context-image.wdimg")');
    await host.line('(require "/home/nlp/eliza/integrations/context-chat.lisp")');
    await host.line('(unless (and (eliza-context? cx) (eq? cx-chat (eliza-context-chat cx)) (equal? cx-saved (eliza-context-history cx)) (equal? cx-settings (eliza-context-settings cx)) (= cx-calls 3) (not (%eliza-chat-command-handler)) (not (%eliza-chat-accepted-observer))) (error "fresh context image identity/data"))');
    await host.line('(eliza-context-resume! cx #t)',host.rawReady);
    await host.send('/context why');
    assert.match(host.screen(),/negative-wording/u,'restored inspection does not replay');
    await host.send('Today SUX!');
    await host.send('/context why');
    assert.match(host.screen(),/explicit-intent/u,'restored explicit metadata takes precedence');
    await host.key('Escape',{},host.lineReady);
    await host.line('(unless (and (= cx-calls 4) (= (length (eliza-context-history cx)) 2) (eq? (%eliza-context-intent cx) \'unspecified) (eq? (%eliza-context-preference cx) \'no-acknowledgment)) (error "fresh resume rescored/lost settings"))');
    // An actual initial choice uses the same accepted observer and retains draft.
    await host.line('(eliza-context-reset! cx \'wdos-lisp)');
    await host.line('(begin (eliza-context-configure! cx \'factual-answer \'unspecified \'()) (for-each (lambda (c) (eliza-chat-edit! cx-chat \'insert c)) (string->list "choice draft")) (eliza-chat-edit! cx-chat \'left))');
    await host.line('(eliza-context-resume! cx #t)',host.rawReady);
    await host.key('ArrowDown');await host.key('Tab');await host.key('Enter');
    assert.match(host.screen(),/You> choice draft/u,'graphical choice retains draft');
    await host.key('Escape',{},()=>host.rawReady()||host.lineReady()); // dismiss offer or exit
    if(host.text.consoleInput.selection===2) await host.key('Escape',{},host.lineReady);
    await host.wait(host.lineReady);
    await host.line('(unless (and (= cx-calls 5) (= (length (eliza-context-history cx)) 1) (eq? (cdr (assq \'reason (car (eliza-context-history cx)))) \'explicit-intent) (string=? (eliza-chat-draft cx-chat) "choice draft") (= (%eliza-chat-cursor cx-chat) 11)) (error "graphical choice context counts/caret"))');
    assert.equal(host.text.consoleScreenActive,false);
    assert.deepEqual(host.scopes,['take','release','take','release']);
  } finally {host.close();}

  // Data-only image saved BEFORE chat.lisp/the owning facade ever existed.
  const cold=await typeLines([
    '(require "/home/nlp/eliza/integrations/context.lisp")',
    '(require "/home/nlp/eliza/profiles/workshop.lisp")',
    '(define cold-chat (make-eliza-chat (make-eliza \'workshop))) (define cold-context (make-eliza-context cold-chat))',
    '(eliza-chat-set-sentiment-detail! cold-chat #t) (eliza-context-enable! cold-context)',
    '(for-each (lambda (c) (eliza-chat-edit! cold-chat \'insert c)) (string->list "Today SUX!")) (eliza-context-submit! cold-context \'unspecified \'unspecified \'())',
    '(for-each (lambda (c) (eliza-chat-edit! cold-chat \'insert c)) (string->list "cold draft")) (define cold-evidence (eliza-context-history cold-context))',
    '(unless (guard (e ((error-object? e) #t)) eliza-chat-resume! #f) (error "cold model imported owning view"))',
    '(save "/home/context-cold-image.wdimg")',
  ],{compiled:true,vfs});
  assert.ok(!cold.includes('error:'),cold);
  assert.match(cold,/saved \/home\/context-cold-image.wdimg/u);
  host=open();
  try {
    host.machine.boot();await host.wait(host.lineReady);
    await host.line('(restore "/home/context-cold-image.wdimg")');
    await host.line('(require "/home/nlp/eliza/integrations/context-chat.lisp")');
    await host.line('(unless (and (eliza-context? cold-context) (eliza-chat? cold-chat) (eq? cold-chat (eliza-context-chat cold-context)) (equal? cold-evidence (eliza-context-history cold-context))) (error "first UI import replaced cold model types"))');
    await host.line('(eliza-context-resume! cold-context)',host.rawReady);
    assert.match(host.screen(),/You> cold draft/u,'first owning attachment preserves cold draft');
    await host.key('Enter');
    await host.key('Escape',{},host.lineReady);
    await host.line('(unless (and (= (%eliza-turns (eliza-chat-session cold-chat)) 2) (= (length (eliza-context-history cold-context)) 2) (= 2 (cdr (assq \'turns (eliza-sentiment-stats (eliza-chat-session cold-chat))))) (not (%eliza-chat-command-handler))) (error "cold first attachment repeated scoring or leaked hook"))');
    assert.deepEqual(host.scopes,['take','release']);
  } finally {host.close();}
  console.log('Phase24 compiled console: configured startup, Enter/menu/choice routing, exactly-once scoring, Ctrl+E/D, resize/recovery, draft/caret, cleanup and warm/data-only fresh-worker adapter image/resume pass (synthetic host evidence).');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runContextChecks();

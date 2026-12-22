/** Actual compiled Chat/worker evidence, isolated memory home; no personal app. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=p=>import(pathToFileURL(resolve(WDOS,p)).href);
export async function runPersonalityChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf},{typeLines}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs','tools/cog-transcripts.mjs',
  ].map(load));
  const vfs=createRoot();
  seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')]),
    ...Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,s]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(p=>['/home/nlp/vader/'+p,readFileSync(resolve(PROJECT,'nlp/vader',p),'utf8')]),
  ]);
  const open=()=>{
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[];
    manager.registerType(1,o=>new SolidColorDisplay(o));
    manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(800,504));const text=manager.display(3);
    const take=text.saveConsoleScreen.bind(text);
    text.saveConsoleScreen=(...args)=>{
      assert.equal(text.consoleScreenActive,false,'no competing screen owner');return take(...args);
    };
    const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
    });
    const machine=new Machine({terminal:text,kernel,vfs});
    const screen=()=>Array.from({length:text.rows},(_,y)=>
      Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('')).join('\n');
    const lineReady=()=>text.inputActive&&text.consoleInput.line!==null;
    const rawReady=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
    const wait=async predicate=>{
      const deadline=Date.now()+45000;
      do{machine.tick();await new Promise(r=>setImmediate(r));if(predicate())return;}
      while(Date.now()<deadline);throw new Error('personality readiness:\n'+screen());
    };
    const line=async(source,ready=lineReady)=>{
      await wait(lineReady);for(const c of source){keyboard.key(c);keyboard.release(c);}
      keyboard.key('Enter');keyboard.release('Enter');await wait(ready);
      assert.ok(!screen().includes('error:'),screen());
    };
    const key=async(name,options={},ready=rawReady)=>{
      await wait(rawReady);keyboard.key(name,options);keyboard.release(name,options);await wait(ready);
    };
    const type=async s=>{for(const c of s)await key(c);};
    const send=async s=>{await type(s);await key('Enter');};
    const close=()=>{for(const p of ports)p.terminate();if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);};
    return {machine,keyboard,manager,text,screen,lineReady,rawReady,wait,line,key,type,send,close};
  };
  let h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(require "/home/nlp/eliza/integrations/personality-chat.lisp")');
    await h.line('(define ps (make-eliza-personality)) (define pc (make-eliza-chat ps)) (eliza-chat-set-tracing! pc #t)');
    await h.line('(require "/home/nlp/eliza/integrations/sentiment.lisp") (eliza-enable-sentiment! ps)');
    await h.line('(eliza-chat-set-sentiment-detail! pc #t)');
    await h.line('(define p-calls 0) (define p-score (%eliza-scorer ps))');
    await h.line('(%eliza-set-scorer! ps (lambda (text old) (set! p-calls (+ 1 p-calls)) (p-score text old)))');
    await h.line('(begin (console-clear!) (console-write-at! 0 0 "PERSONALITY PRIOR") (eliza-personality-chat-resume! pc))',h.rawReady);
    await h.send('/traits begin');assert.match(h.screen(),/Preview \(Apply\/Cancel\)/u);
    await h.send('/traits curiosity 100');await h.send('/traits apply');
    await h.send('notes');assert.match(h.screen(),/Which small part of organizing notes/u);
    await h.key('e',{ctrlKey:true});assert.match(h.screen(),/TASK STRATEGY \/ AUTHORED TRAITS/u);
    await h.key('e',{ctrlKey:true});await h.send('yes');
    assert.match(h.screen(),/small reversible trial/u);
    await h.key('d',{ctrlKey:true});assert.match(h.screen(),/VADER wording analysis/u);
    await h.key('d',{ctrlKey:true});
    await h.type('kept draft');await h.key('ArrowLeft');
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);
    await h.line('continue',h.rawReady);assert.match(h.screen(),/You> kept draft/u);
    h.manager.layout(pageOf(480,300));await h.wait(h.rawReady);
    h.keyboard.blur();await h.wait(h.rawReady);assert.match(h.screen(),/You> kept draft/u);
    h.manager.layout(pageOf(800,504));await h.wait(h.rawReady);
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);await h.line('abort');
    assert.equal(h.text.consoleScreenActive,false);
    await h.line('(unless (and (= p-calls 2) (= 2 (cdr (assq \'turns (eliza-sentiment-stats ps)))) (= 2 (cdr (assq \'accepted (eliza-personality-settings ps)))) (string=? (eliza-chat-draft pc) "kept draft") (= (%eliza-chat-cursor pc) 9) (not (%eliza-chat-command-handler))) (error "personality replay/draft/counters"))');
    await h.line('(define p-settings (eliza-personality-settings ps)) (define p-history (eliza-chat-history pc)) (define p-decision (eliza-personality-decision ps))');
    await h.line('(save "/home/personality.wdimg")');
  } finally {h.close();}
  h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);await h.line('(restore "/home/personality.wdimg")');
    await h.line('(require "/home/nlp/eliza/integrations/personality-chat.lisp")');
    await h.line('(unless (and (eliza-chat? pc) (eq? ps (eliza-chat-session pc)) (equal? p-settings (eliza-personality-settings ps)) (equal? p-history (eliza-chat-history pc)) (equal? p-decision (eliza-personality-decision ps))) (error "personality fresh-worker image"))');
    await h.line('(eliza-personality-chat-resume! pc)',h.rawReady);
    assert.match(h.screen(),/You> kept draft/u);await h.key('u',{ctrlKey:true});
    await h.send('/traits begin');await h.send('/traits initiative 100');await h.send('/traits cancel');
    await h.send('I mean testing');assert.match(h.screen(),/testing code/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= p-calls 3) (= 50 (cdr (assq \'initiative (cdr (assq \'traits (eliza-personality-settings ps)))))) (eq? (vector-ref (cdr (assq \'state (eliza-personality-settings ps))) 0) \'testing)) (error "restored controls repeated or lost state"))');
    // Repeated attachment preserves counters, history and owner.
    await h.line('(eliza-personality-chat-resume! pc)',h.rawReady);
    await h.send('/clear');
    await h.send('/profile original');
    await h.send('I feel ready');assert.match(h.screen(),/Why do you feel ready/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= p-calls 4) (not (%eliza-response-selector ps)) (eq? (eliza-profile-id (eliza-session-profile ps)) \'original)) (error "reattach/clear/profile repeated or leaked selector"))');
  } finally {h.close();}
  const cold=await typeLines([
    '(require "/home/nlp/eliza/integrations/personality-controls.lisp")',
    '(require "/home/nlp/eliza/app/chat-model.lisp")',
    '(define cold-ps (make-eliza-personality)) (define cold-pc (make-eliza-chat cold-ps))',
    '(eliza-chat-set-tracing! cold-pc #t)',
    '(for-each (lambda (c) (eliza-chat-edit! cold-pc \'insert c)) (string->list "notes")) (eliza-chat-submit! cold-pc)',
    '(define cold-settings (eliza-personality-settings cold-ps)) (define cold-history (eliza-chat-history cold-pc))',
    '(unless (guard (e ((error-object? e) #t)) eliza-chat-resume! #f) (error "cold personality imported UI"))',
    '(save "/home/personality-cold.wdimg")',
  ],{compiled:true,vfs});
  assert.ok(!cold.includes('error:'),cold);assert.match(cold,/saved \/home\/personality-cold/u);
  h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(restore "/home/personality-cold.wdimg")');
    await h.line('(require "/home/nlp/eliza/integrations/personality-chat.lisp")');
    await h.line('(unless (and (eliza-chat? cold-pc) (eliza-session? cold-ps) (equal? cold-settings (eliza-personality-settings cold-ps)) (equal? cold-history (eliza-chat-history cold-pc))) (error "cold personality graph replaced on first UI import"))');
    await h.line('(eliza-personality-chat-resume! cold-pc)',h.rawReady);
    await h.send('yes');assert.match(h.screen(),/small reversible trial/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (= 2 (cdr (assq \'accepted (eliza-personality-settings cold-ps)))) (error "cold personality state repeated"))');
  } finally {h.close();}
  h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(require "/home/nlp/eliza/integrations/personality-chat.lisp")');
    await h.line('(define qs (make-eliza-personality)) (define qc (make-eliza-chat qs)) (define qcalls 0)');
    await h.line('(%eliza-set-scorer! qs (lambda (text old) (set! qcalls (+ 1 qcalls)) #f))');
    await h.line('(eliza-personality-chat-resume! qc)',h.rawReady);
    await h.send('/traits begin');
    await h.send('/traits curiosity 0');await h.send('/traits directness 0');
    await h.send('/traits initiative 100');await h.send('/traits verbosity 0');
    h.manager.layout(pageOf(320,216));await h.wait(h.rawReady);
    h.keyboard.blur();await h.wait(h.rawReady);
    await h.send('/traits apply');
    h.manager.layout(pageOf(800,504));await h.wait(h.rawReady);
    await h.send('notes');assert.match(h.screen(),/small reversible trial/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(define qold (eliza-personality-decision qs))');
    await h.line('(unless (and (= qcalls 1) (= 100 (cdr (assq \'initiative (cdr (assq \'traits (eliza-personality-settings qs))))))) (error "narrow preview/recovery/apply"))');
    await h.line('(eliza-personality-chat-resume! qc)',h.rawReady);
    await h.send('/traits begin');await h.send('/traits defaults');await h.send('/traits cancel');
    await h.type('preserved draft');await h.key('ArrowLeft');
    h.manager.layout(pageOf(320,216));await h.wait(h.rawReady);
    h.keyboard.blur();await h.wait(h.rawReady);
    h.manager.layout(pageOf(800,504));await h.wait(h.rawReady);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= qcalls 1) (equal? qold (eliza-personality-decision qs)) (string=? "preserved draft" (eliza-chat-draft qc)) (= 14 (%eliza-chat-cursor qc))) (error "midconversation defaults/cancel/draft"))');
    await h.line('(eliza-personality-chat-resume! qc)',h.rawReady);
    await h.key('u',{ctrlKey:true});
    await h.send('/traits begin');await h.send('/traits defaults');await h.send('/traits apply');
    await h.send('notes');assert.match(h.screen(),/Which small part/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= qcalls 2) (equal? (eliza-personality-defaults) (cdr (assq \'traits (eliza-personality-settings qs)))) (eq? (cdr (assq \'strategy qold)) \'suggest-next-step)) (error "defaults apply/old evidence"))');
  } finally {h.close();}
  console.log('Phase20/29 compiled Chat: numeric preview/Apply/Cancel, actual strategy, Ctrl+E/D, exactly-once VADER, draft/caret, resize/recovery, Continue/Abort, repeated attachment and fresh-worker image pass (synthetic evidence).');
  console.log('Personality next round: narrow320x216 preview/recovery/Apply, midconversation defaults/Cancel, draft/caret and immutable earlier decision pass (synthetic, not physical acceptance).');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runPersonalityChecks();

/** Phase28 actual compiled Chat/ORIGINAL startup and warm/cold image acceptance.
 * Synthetic input/native recorder only; no personal app, OS clipboard or publishing.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=p=>import(pathToFileURL(resolve(WDOS,p)).href);
export async function runResponseChecks() {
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
    ...Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,p==='init.lisp'?
      s.replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'original)")
       .replace('(define eliza-app-topics? #t)','(define eliza-app-topics? #f)'):s]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(p=>['/home/nlp/vader/'+p,readFileSync(resolve(PROJECT,'nlp/vader',p),'utf8')]),
  ]);
  const open=()=>{
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],scopes=[];
    manager.registerType(1,o=>new SolidColorDisplay(o));
    manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,420));const text=manager.display(3);
    const take=text.saveConsoleScreen.bind(text),release=text.restoreConsoleScreen.bind(text);
    text.saveConsoleScreen=(...args)=>{
      assert.equal(text.consoleScreenActive,false,'no competing response-policy screen owner');
      const r=take(...args);scopes.push('take');return r;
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
      do{machine.tick();await new Promise(r=>setImmediate(r));if(predicate())return;}
      while(Date.now()<deadline);
      throw new Error('response-policy fixture readiness:\n'+screen());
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
    const close=()=>{
      for(const p of ports)p.terminate();
      if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
    };
    return {machine,keyboard,manager,text,scopes,row,screen,lineReady,rawReady,wait,line,key,type,send,close};
  };
  let h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(run-file "/home/nlp/eliza")',h.rawReady);
    assert.match(h.screen(),/ELIZA/u);
    assert.equal(h.text.consoleInput.line,null,'default uses one general reader');
    await h.send('I feel awful');
    assert.match(h.screen(),/What about feeling awful would you like to discuss/u,'default actual reply');
    await h.key('Enter',{repeat:true});assert.match(h.screen(),/Turns: 1/u,'repeat does not score');
    await h.send('/response off');await h.send('I feel awful');
    assert.match(h.screen(),/Why do you feel awful/u,'legacy first rotation untouched');
    await h.send('/response on');await h.send('I feel awful');
    assert.match(h.screen(),/What would you like to explore about feeling awful/u,'bank second rotation');
    await h.key('e',{ctrlKey:true});
    assert.match(h.screen(),/feel-negative-2/u,'Ctrl+E explains selected template');
    assert.match(h.screen(),/message #5/u,'reply trace belongs to accepted user ID');
    await h.key('d',{ctrlKey:true});
    assert.match(h.screen(),/VADER wording analysis/u,'Ctrl+D remains separate arithmetic');
    await h.key('d',{ctrlKey:true});
    await h.send('/intent debugging');await h.send('I feel awful');
    await h.send('/response why');
    assert.match(h.screen(),/explicit-intent/u,'intent takes precedence');
    await h.key('Escape',{},h.lineReady);
    assert.equal(h.text.consoleScreenActive,false);
    await h.line('(unless (and (not (%eliza-chat-command-handler)) (not (%eliza-chat-response-menu))) (error "default response hooks leaked"))');
    await h.line('(define rp-chat (make-eliza-chat)) (define rp-session (eliza-chat-session rp-chat))');
    await h.line('(begin (eliza-chat-set-tracing! rp-chat #t) (eliza-chat-set-sentiment-detail! rp-chat #t) (eliza-enable-response-policy! rp-session) (define rp-calls 0) (define rp-scorer (%eliza-scorer rp-session)) (%eliza-set-scorer! rp-session (lambda (text old) (set! rp-calls (+ rp-calls 1)) (rp-scorer text old))))');
    await h.line('(begin (console-clear!) (console-write-at! 0 0 "RESPONSE PRIOR") (set-console-position! 0 10) (eliza-response-chat-resume! rp-chat #t))',h.rawReady);
    await h.send('I feel happy');await h.send('I feel awful');
    await h.type('kept draft');await h.key('ArrowLeft');
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);
    await h.line('continue',h.rawReady);
    assert.match(h.screen(),/You> kept draft/u,'debugger Continue preserves draft');
    h.manager.layout(pageOf(320,216));await h.wait(h.rawReady);
    h.keyboard.blur();await h.wait(h.rawReady);assert.match(h.screen(),/Input recovered/u);
    assert.match(h.screen(),/You> kept draft/u);
    h.manager.layout(pageOf(640,420));await h.wait(h.rawReady);
    await h.key('t',{altKey:true});await h.key('ArrowDown');await h.key('Enter');
    assert.match(h.screen(),/legacy rotation/u,'menu toggles off without scoring');
    await h.key('t',{altKey:true});await h.key('ArrowDown');await h.key('Enter');
    assert.match(h.screen(),/reply selection on/u,'menu toggles back on');
    // Explicit USER evaluation is excluded from scorer and selection, preserves
    // no implicit retry on debugger Continue/Abort (existing editor semantics).
    await h.key('u',{ctrlKey:true});await h.send('=(+ 2 3)');
    assert.match(h.screen(),/5/u);
    await h.type('kept draft');await h.key('ArrowLeft');
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);
    await h.line('abort');
    assert.equal(h.row(0).slice(0,14),'RESPONSE PRIOR');
    await h.line('(unless (and (= rp-calls 2) (= 2 (cdr (assq \'turns (eliza-sentiment-stats rp-session)))) (= (%eliza-chat-cursor rp-chat) 9) (string=? (eliza-chat-draft rp-chat) "kept draft") (not (%eliza-chat-command-handler))) (error "Continue/Abort/evaluation/menu repeated work"))');
    await h.line('(begin (eliza-response-policy-context! rp-session \'debugging \'no-acknowledgment \'(quotation)) (define rp-settings (eliza-response-policy-settings rp-session)) (define rp-history (eliza-chat-history rp-chat)))');
    await h.line('(save "/home/response-warm.wdimg")');
  } finally {h.close();}
  h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(restore "/home/response-warm.wdimg")');
    await h.line('(require "/home/nlp/eliza/integrations/response-chat.lisp")');
    await h.line('(unless (and (eliza-chat? rp-chat) (eq? rp-session (eliza-chat-session rp-chat)) (equal? rp-settings (eliza-response-policy-settings rp-session)) (equal? rp-history (eliza-chat-history rp-chat)) (= rp-calls 2)) (error "warm policy image types/state"))');
    await h.line('(eliza-response-chat-resume! rp-chat #t)',h.rawReady);
    assert.match(h.screen(),/You> kept draft/u);
    await h.key('u',{ctrlKey:true});await h.send('I feel awful');await h.send('/response why');
    assert.match(h.screen(),/explicit-intent/u,'restored stronger intent applies once');
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= rp-calls 3) (eq? (car (cdr (assq \'metadata (eliza-response-policy-settings rp-session)))) \'unspecified)) (error "warm resume repeated scoring"))');
    // Other profiles detach the ORIGINAL policy and keep canonical choice routes.
    await h.line('(require "/home/nlp/eliza/profiles/wdos-lisp.lisp")');
    await h.line('(begin (eliza-chat-new! rp-chat \'wdos-lisp) (unless (not (%eliza-response-selector rp-session)) (error "policy leaked to teacher")) (for-each (lambda (c) (eliza-chat-edit! rp-chat \'insert c)) (string->list "choice draft")) (eliza-chat-edit! rp-chat \'left))');
    await h.line('(eliza-response-chat-resume! rp-chat #t)',h.rawReady);
    await h.key('ArrowDown');await h.key('Tab');await h.key('Enter');
    assert.match(h.screen(),/You> choice draft/u,'canonical choice keeps draft');
    await h.key('Escape',{},()=>h.rawReady()||h.lineReady());
    if(h.text.consoleInput.selection===2)await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= rp-calls 4) (string=? (eliza-chat-draft rp-chat) "choice draft") (= (%eliza-chat-cursor rp-chat) 11)) (error "canonical choice repeated score/lost caret"))');
    assert.equal(h.text.consoleScreenActive,false);
    assert.deepEqual(h.scopes,['take','release','take','release']);
  } finally {h.close();}
  const cold=await typeLines([
    '(require "/home/nlp/eliza/integrations/response-policy.lisp")',
    '(require "/home/nlp/eliza/app/chat-model.lisp")',
    '(define cold-rp (make-eliza-chat)) (define cold-session (eliza-chat-session cold-rp))',
    '(eliza-chat-set-sentiment-detail! cold-rp #t) (eliza-enable-response-policy! cold-session)',
    '(for-each (lambda (c) (eliza-chat-edit! cold-rp \'insert c)) (string->list "I feel awful")) (eliza-chat-submit! cold-rp)',
    '(define cold-selection (eliza-response-selection cold-session))',
    '(unless (guard (e ((error-object? e) #t)) eliza-chat-resume! #f) (error "cold policy imported UI"))',
    '(save "/home/response-cold.wdimg")',
  ],{compiled:true,vfs});
  assert.ok(!cold.includes('error:'),cold);assert.match(cold,/saved \/home\/response-cold/u);
  h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(restore "/home/response-cold.wdimg")');
    await h.line('(require "/home/nlp/eliza/integrations/response-chat.lisp")');
    await h.line('(unless (and (eliza-chat? cold-rp) (eliza-session? cold-session) (eq? cold-session (eliza-chat-session cold-rp)) (equal? cold-selection (eliza-response-selection cold-session))) (error "first UI import replaced cold policy graph"))');
    await h.line('(eliza-response-chat-resume! cold-rp)',h.rawReady);
    await h.send('/response why');assert.match(h.screen(),/feel-negative-1/u);
    await h.send('I feel awful');assert.match(h.screen(),/What would you like to explore about feeling awful/u);
    await h.key('Escape',{},h.lineReady);
    await h.line('(unless (and (= 2 (cdr (assq \'turns (eliza-sentiment-stats cold-session)))) (eq? (cdr (assq \'template-id (eliza-response-selection cold-session))) \'feel-negative-2)) (error "cold image lost bank sequencing or rescored"))');
  } finally {h.close();}
  console.log('Phase28 compiled console: default ORIGINAL reply changes, legacy switch/menu, Ctrl+E/D/source IDs, exactly-once scoring, USER evaluation, resize/recovery, Continue/Abort, profile/choice isolation and warm/cold fresh-worker images pass (synthetic evidence).');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runResponseChecks();

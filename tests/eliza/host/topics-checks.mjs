/** Phase27 compiled production Chat, fresh memory only. Synthetic native input. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
export async function runTopicsChecks() {
  const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf},{typeLines}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs','tools/cog-transcripts.mjs',
  ].map(load));
  const vfs=createRoot(),files=[];
  function collect(dir,virtual) {
    for(const entry of readdirSync(dir,{withFileTypes:true})) {
      if(entry.isDirectory())collect(resolve(dir,entry.name),`${virtual}/${entry.name}`);
      else if(/\.(lisp|kb)$/u.test(entry.name))files.push([`${virtual}/${entry.name}`,readFileSync(resolve(dir,entry.name),'utf8')]);
    }
  }
  collect(resolve(project,'nlp/eliza'),'/home/nlp/eliza');
  collect(resolve(project,'nlp/expert'),'/home/nlp/expert');
  seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')]),...files,
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'].map(p=>
      ['/home/nlp/vader/'+p,readFileSync(resolve(project,'nlp/vader',p),'utf8')])]);
  const config=readFileSync(resolve(project,'nlp/eliza/init.lisp'),'utf8')
    .replace('(define eliza-app-topics? #f)','(define eliza-app-topics? #t)')
    .replace('(define eliza-app-loading? #t)','(define eliza-app-loading? #f)')
    .replace('(define eliza-app-summary? #t)','(define eliza-app-summary? #f)');
  assert.match(config,/\(define eliza-app-topics\? #t\)/u);
  seedRoot(vfs,[['/home/nlp/eliza/init-parry.lisp',
    config.replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'parry)")]]);
  seedRoot(vfs,[['/home/nlp/eliza/init-topics.lisp',config]]);
  const open=()=>{
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],scopes=[];
    manager.registerType(1,o=>new SolidColorDisplay(o));
    manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,420));
    const text=manager.display(3);
    const take=text.saveConsoleScreen.bind(text),release=text.restoreConsoleScreen.bind(text);
    text.saveConsoleScreen=(...args)=>{
      assert.equal(text.consoleScreenActive,false,'no nested screen ownership');
      const receipt=take(...args);scopes.push('take');return receipt;
    };
    text.restoreConsoleScreen=(...args)=>{const r=release(...args);scopes.push('release');return r;};
    const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
    });
    const machine=new Machine({terminal:text,kernel,vfs});
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const lineReady=()=>text.inputActive&&text.consoleInput.line!==null;
    const rawReady=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
    const wait=async predicate=>{
      const deadline=Date.now()+60000;
      do {machine.tick();await new Promise(r=>setImmediate(r));if(predicate())return;}while(Date.now()<deadline);
      throw new Error('topics readiness:\n'+screen());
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
    const close=()=>{for(const p of ports)p.terminate();if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);};
    return {keyboard,manager,text,machine,scopes,row,screen,lineReady,rawReady,wait,line,key,type,send,close};
  };
  let h=open();
  try {
    h.machine.boot();await h.wait(h.lineReady);
    await h.line('(run-file "/home/nlp/eliza/init-topics.lisp")',h.rawReady);
    assert.equal(h.text.consoleInput.line,null,'one general reader, not another prompt');
    assert.match(h.row(3),/Turns: 0/u);
    assert.match(h.row(4),/Bot emotion/u,'bot directly under cumulative VADER');
    assert.match(h.row(5),/Mode: calm/u);
    assert.match(h.row(6),/C:10 I:5 G:10 \/100/u);
    await h.send('/emotion status');await h.send('/emotion why');await h.send('/emotion reset');
    assert.match(h.row(3),/Turns: 0/u,'inspection and reset do not score');
    await h.send('/emotion context quotation');await h.send('/emotion context reviewed');
    assert.match(h.row(3),/Turns: 0/u,'context commands do not score');
    await h.send('no pressure');assert.match(h.screen(),/at your pace/u,'reassurance beats broad no');
    await h.send("Let's talk about burgers.");
    assert.match(h.screen(),/burgers. Which part interests you/u,'explicit topic in compiled Chat');
    await h.send('The bread. I love bread.');
    assert.match(h.screen(),/The bread-got it/u,'exact screenshot advances instead of cycling');
    assert.match(h.row(3),/Turns: 3/u,'exact transcript scored once');
    await h.send('I like its crunch.');
    assert.match(h.screen(),/clearer picture/u,'answer closes actual question');
    await h.send('/profile baseline');assert.match(h.row(3),/Turns: 0/u,'independent reset before existing fixture');
    await h.send('My garden has roses');await h.send('clouds');await h.send('flowers');
    assert.match(h.screen(),/Earlier you said/u);
    assert.match(h.screen(),/Turns: 3/u,'exactly-once configured scoring');
    await h.send('/topics why');assert.match(h.screen(),/related-topic/u);
    await h.key('e',{ctrlKey:true});assert.match(h.screen(),/Structured topics/u);
    await h.key('d',{ctrlKey:true});assert.match(h.screen(),/VADER message/u);
     await h.key('d',{ctrlKey:true});
     await h.send('/traits begin');assert.match(h.screen(),/Preview/u);
     await h.send('/traits curiosity 100');assert.match(h.screen(),/curiosity=100/u);
     await h.send('/traits cancel');assert.match(h.screen(),/curiosity=65/u);
     await h.send('no humor');await h.send('tell me a joke');
      assert.match(h.screen(),/leave jokes out/u,'BASELINE explicit humor preference');
      await h.send('How did you choose your favorite Bible verse?');
      assert.match(h.screen(),/command-based dialog model/u,'authored verse introspection in real Chat');
      await h.send('be concise');await h.send('Why is that your favorite Bible verse?');
      assert.match(h.screen(),/love YHWH wholeheartedly/u,'concise introspection keeps its rationale');
      await h.send('How do you feel?');
      assert.match(h.screen(),/fictional response mode/u,'BASELINE emotion introspection');
      await h.send('/profile parry');await h.send('who are you?');
      assert.match(h.screen(),/PARRY-inspired/u,'profile switch attaches the independent character');
       await h.send('You are lying');await h.send('How do you feel?');
       assert.match(h.screen(),/guardedness=52/u,'PARRY challenge drifts and persists into next reply');
       assert.match(h.row(4),/Bot emotion/u);
       assert.ok(!h.screen().includes('Bot emotion (fictional)'),'unqualified bot label');
       assert.ok(!h.screen().includes('not a therapist'),'header and composer omit tagline');
       assert.match(h.row(5),/Mode: guarded/u,'PARRY latched mode display');
       await h.send('why are you being cautious?');
       assert.match(h.screen(),/You challenged me/u,'ordinary why uses retained challenge');
       assert.ok(!h.screen().includes('Fictional mode:'),'ordinary why is not a diagnostic dump');
       await h.send('/emotion why');assert.match(h.screen(),/Last transition/u);
       assert.match(h.row(3),/Turns: 4/u,'PARRY inspection does not score');
       h.manager.layout(pageOf(320,216));await h.wait(h.rawReady);
       assert.ok(!h.screen().includes('Bot emotion'),'compact panel hidden without overlap');
       h.manager.layout(pageOf(640,420));await h.wait(h.rawReady);
       assert.match(h.row(5),/Mode: guarded/u,'resize preserves mode');
       assert.match(h.row(3),/Turns: 4/u,'resize never rescored');
       await h.send('/emotion reset');assert.match(h.row(5),/Mode: calm/u);
       assert.match(h.row(3),/Turns: 4/u,'reset display independent of cumulative wording');
       await h.send('I want to sort books');await h.send('next');
       assert.match(h.screen(),/One option/u,'PARRY optional workflow');
       await h.send('that did not help');assert.match(h.screen(),/one example/u);
      await h.send('/profile baseline');await h.send('/traits status');
      assert.match(h.screen(),/curiosity=65/u,'return attaches BASELINE without another input owner');
      await h.send('How do you feel?');
       assert.match(h.screen(),/guardedness=10/u,'switch rebuilds independent BASELINE drift');
       await h.send('I want to sort books');await h.send('next');await h.send('that worked');
       assert.match(h.screen(),/mark that suggestion complete/u,'BASELINE actual workflow');
      await h.key('Escape',{},h.lineReady);
      for(const profile of ['baseline','parry']){
        await h.line(`(define bp-session (make-eliza '${profile})) (eliza-enable-sentiment! bp-session)`);
        await h.line(profile==='baseline'
          ? '(eliza-enable-response-policy! bp-session)' : '(eliza-enable-parry! bp-session)');
        await h.line('(define bp-panel (make-eliza-panel bp-session)) (eliza-panel-update! bp-panel bp-session)');
        assert.match(h.row(4),/Bot emotion/u,'standalone owned header bot rows');
        assert.match(h.row(5),/Mode: calm/u);
        await h.line('(unless (= 8 (console-reserved-top)) (error "bot header height"))');
        await h.line('(eliza-panel-close! bp-panel) (unless (= 0 (console-reserved-top)) (error "bot header cleanup"))');
      }
    assert.equal(h.text.consoleScreenActive,false);
     await h.line('(unless (and (not (%eliza-chat-reply-handler)) (not (%eliza-chat-topic-menu)) (not (%eliza-reply-extension))) (error "startup topic scope leaked"))');
     await h.line('(run-file "/home/nlp/eliza/init-parry.lisp")',h.rawReady);
     await h.send('How do you feel?');assert.match(h.screen(),/guardedness=35/u,'explicit PARRY startup resting vector');
     await h.send('/profile baseline');await h.send('/traits status');
     assert.match(h.screen(),/curiosity=65/u,'PARRY startup can switch to fully attached BASELINE');
     await h.send('How do you feel?');assert.match(h.screen(),/guardedness=10/u);
     await h.key('Escape',{},h.lineReady);
    await h.line('(define tp-session (make-eliza)) (eliza-enable-sentiment! tp-session) (eliza-enable-response-policy! tp-session)');
    await h.line('(define tp (make-eliza-topics tp-session)) (eliza-topics-enable! tp) (define tp-chat (make-eliza-chat tp-session))');
    await h.line('(eliza-chat-set-tracing! tp-chat #t) (eliza-chat-set-sentiment-detail! tp-chat #t)');
    await h.line('(begin (console-clear!) (console-write-at! 0 0 "TOPICS PRIOR") (set-console-position! 0 10) (eliza-topics-chat-resume! tp tp-chat #t))',h.rawReady);
    await h.send('My garden has roses');await h.send('clouds');await h.send('flowers');
    await h.send('/topics list');assert.match(h.screen(),/t1:gardening/u);
    await h.send('/topics show t1');assert.match(h.screen(),/Topics \(inspection\)/u);
    assert.match(h.screen(),/Origin: chat:/u);
    await h.type('kept draft');await h.key('ArrowLeft');
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);
    await h.line('continue',h.rawReady);assert.match(h.screen(),/You> kept draft/u);
    h.manager.layout(pageOf(320,216));await h.wait(h.rawReady);assert.match(h.screen(),/You> kept draft/u);
    h.keyboard.blur();await h.wait(h.rawReady);assert.match(h.screen(),/Input recovered/u);
    h.manager.layout(pageOf(640,420));await h.wait(h.rawReady);
    await h.key('t',{altKey:true});for(let i=0;i<3;i++)await h.key('ArrowDown');await h.key('Enter');
    assert.match(h.screen(),/Structured topics off/u,'real menu toggles selected policy');
    assert.match(h.screen(),/You> kept draft/u);
    await h.key('t',{altKey:true});for(let i=0;i<3;i++)await h.key('ArrowDown');await h.key('Enter');
    assert.match(h.screen(),/Structured topics on/u);
    assert.equal(h.machine.interrupt(),true);await h.wait(h.lineReady);await h.line('abort');
    assert.equal(h.row(0).slice(0,12),'TOPICS PRIOR');
    assert.equal(h.text.consoleInput.selection,0);
    await h.line('(unless (and (= 3 (cdr (assq \'turns (eliza-sentiment-stats tp-session)))) (null? (eliza-topics-inspect tp)) (string=? (eliza-chat-draft tp-chat) "kept draft") (= (%eliza-chat-cursor tp-chat) 9) (not (%eliza-chat-reply-handler)) (not (%eliza-chat-topic-menu))) (error "Continue/Abort/menu/scoring/draft"))');
    await h.line('(eliza-topics-release! tp)');
    assert.deepEqual(h.scopes,['take','release','take','release','take','release']);
  } finally {h.close();}
  // Portable data snapshots, not live backend/Chat handles or private images.
  const saved=await typeLines([
    '(require "/home/nlp/eliza/integrations/topics.lisp")',
    '(require "/home/nlp/eliza/integrations/sentiment.lisp")',
    '(require "/home/nlp/eliza/integrations/response-policy.lisp")',
    '(define sa (make-eliza)) (define sb (make-eliza)) (eliza-enable-sentiment! sa) (eliza-enable-sentiment! sb)',
    '(eliza-enable-response-policy! sa) (eliza-enable-response-policy! sb)',
    '(define ta (make-eliza-topics sa)) (define tb (make-eliza-topics sb)) (eliza-topics-enable! ta) (eliza-topics-enable! tb)',
    '(eliza-topics-reply ta "My garden has roses" 1) (eliza-topics-reply tb "My garden has weeds" 1)',
    '(eliza-topics-reply ta "clouds") (eliza-topics-reply tb "clouds") (eliza-topics-reply ta "flowers")',
    '(define snap-a (eliza-topics-snapshot ta)) (define snap-b (eliza-topics-snapshot tb))',
    '(eliza-topics-release! ta) (eliza-topics-release! tb) (set! ta #f) (set! tb #f)',
    '(save "/home/topics-image.wdimg")',
  ],{compiled:true,vfs});
  assert.ok(!saved.includes('error:'),saved);assert.match(saved,/saved \/home\/topics-image\.wdimg/u);
  const restored=await typeLines([
    '(restore "/home/topics-image.wdimg")',
    '(require "/home/nlp/eliza/integrations/topics.lisp")',
    '(define ra (eliza-topics-restore sa snap-a)) (define rb (eliza-topics-restore sb snap-b))',
    '(unless (and (not (eliza-topics-decision ra)) (equal? (eliza-topics-inspect ra) (list-ref snap-a 6))) (error "image record/version/state"))',
    '(unless (string-search (eliza-topics-reply rb "flowers") "weeds") (error "independent image recall"))',
    '(eliza-topics-reply ra "flowers") (unless (eq? (cdr (assq \'reason (eliza-topics-decision ra))) \'cooldown) (error "image recall state/cooldown"))',
    '(eliza-topics-resume-topic! ra "t1") (unless (string-search (eliza-topics-reply ra "continue") "roses") (error "image explicit resume"))',
    '(unless (and (= 5 (cdr (assq \'turns (eliza-sentiment-stats sa)))) (= 3 (cdr (assq \'turns (eliza-sentiment-stats sb))))) (error "image exactly-once scorer"))',
    '(require "/home/nlp/eliza/integrations/topics-chat.lisp") (define new-chat (make-eliza-chat sa))',
    '(unless (not (cdr (assq \'source-available? (car (eliza-topics-chat-inspect ra new-chat))))) (error "image rebound old source"))',
    '(eliza-topics-release! ra) (eliza-topics-release! rb) (display "TOPICS_FRESH_IMAGE_OK") (newline)',
  ],{compiled:true,vfs});
  assert.ok(!restored.includes('error:'),restored);assert.match(restored,/TOPICS_FRESH_IMAGE_OK/u);
  console.log('Phase27 compiled console: enabled startup, actual recall/controls, Ctrl+E/D, exactly-once scoring, draft/resize/recovery, menu, Continue/Abort and portable independent fresh-worker images pass (synthetic evidence).');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runTopicsChecks();

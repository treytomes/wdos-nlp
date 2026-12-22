/** Actual-console fixtures: finite both-VM rendering and compiled single-owner chat.
 * Recording contexts are not physical/native acceptance. No personal app launch.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readElizaSources} from './files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);

export async function runChatChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createCogKernel,COG_LIBRARY},{createReplWorkerKernel},{spawnNodeWorker},
    {createRoot},{seedRoot},{APP_CONFIG},{ATLAS,makeKeyboard,pageOf,makeContext}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js',
    'src/os/index.js','src/cog/kernel.js','src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
    'src/fs/root.js','src/fs/seed.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  for(const compiled of [false,true]) {
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[];
    manager.registerType(1,options=>new SolidColorDisplay(options));
    manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1}); manager.layout(pageOf(640,300));
    const text=manager.display(3),vfs=createRoot();
    let paintedCells=0,clears=0;
    const drawCell=text.setConsoleCell.bind(text),clear=text.clear.bind(text);
    text.setConsoleCell=(...args)=>{paintedCells++;return drawCell(...args);};
    text.clear=(...args)=>{clears++;return clear(...args);};
    seedRoot(vfs,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
    seedRoot(vfs,Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
    seedRoot(vfs,['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]));
    const source=readFileSync(resolve(PROJECT,'nlp/eliza/init.lisp'),'utf8')
      .replace(/\(define eliza-app-response-policy\? #[tf]\)/u,'(define eliza-app-response-policy? #f)')
      .replace(/\(define eliza-app-topics\? #[tf]\)/u,'(define eliza-app-topics? #f)')
      .replace(/\(define eliza-app-personality\? #[tf]\)/u,'(define eliza-app-personality? #f)')
      .replace(/\(define eliza-app-chat\? #[tf]\)/u,'(define eliza-app-chat? #t)')
      .replace(/\(define eliza-app-vader\? #[tf]\)/u,'(define eliza-app-vader? #t)')
      .replace(/\(define eliza-app-panel\? #[tf]\)/u,'(define eliza-app-panel? #t)')
      .replace(/\(define eliza-app-summary\? #[tf]\)/u,'(define eliza-app-summary? #f)')
      .replace(/\(define eliza-app-trace\? #[tf]\)/u,'(define eliza-app-trace? #f)')
      .replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'original)");
    seedRoot(vfs,[['/home/nlp/eliza/init-chat.lisp',source]]);
    seedRoot(vfs,[['/home/nlp/eliza/init-chat-trace.lisp',
      source.replace('(define eliza-app-trace? #f)','(define eliza-app-trace? #t)')]]);
    const kernel=compiled?createReplWorkerKernel({
      config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
    }):createCogKernel({config:APP_CONFIG,init:null,readLib:path=>readFileSync(resolve(WDOS,path),'utf8')});
    const machine=new Machine({terminal:text,kernel,vfs});
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const lineReady=()=>text.inputActive && text.consoleInput.line!==null;
    const rawReady=()=>text.consoleInput.selection===2 && text.consoleInput.pending?.kind==='general' &&
      text.consoleInput.general.length===0 && text.consoleInput.recovery===null;
    const wait=async predicate=>{
      for(const start=Date.now();Date.now()-start<30000;) {
        machine.tick();
        await new Promise(resolve=>setTimeout(resolve,2));
        if(predicate()) {
          await new Promise(resolve=>setTimeout(resolve,5));
          if(predicate()) return;
        }
      }
      throw new Error('chat fixture did not settle:\n'+screen());
    };
    const line=async(source,raw=false)=>{
      await wait(lineReady);
      for(const key of source) {keyboard.key(key);keyboard.release(key);}
      keyboard.key('Enter');keyboard.release('Enter');
      await Promise.resolve();await wait(raw?rawReady:lineReady);
      assert.ok(!screen().includes('error:'),screen());
    };
    const key=async(name,options={},ending=false)=>{
      await wait(rawReady);
      keyboard.key(name,options); keyboard.release(name,options);
      await Promise.resolve();await wait(ending?lineReady:rawReady);
    };
    const type=async value=>{for(const c of value) await key(c);};
    const device=async event=>{
      await wait(rawReady);
      text.consoleInput.admitDevice(event);
      await Promise.resolve();await wait(rawReady);
    };
    try {
      machine.boot();await wait(lineReady);
      await line('(require "/home/nlp/eliza/app/chat.lisp")');
      await line('(begin (console-clear!) (console-write-at! 0 0 "PRIOR SCREEN") (set-console-position! 0 10) (set-display-mode! 0 \'text) (display-write-at! (display-layer 0) 0 0 "OTHER LAYER") (define chat (make-eliza-chat)) (define screen-token (console-save-screen!)) (if #f #f))');
      await line('(begin (for-each (lambda (c) (eliza-chat-edit! chat \'insert c)) (string->list "I feel sad")) (eliza-chat-submit! chat) (eliza-chat-render! chat #f))');
      assert.ok(text.consoleScreenActive);
      assert.match(row(0),/ELIZA/u);
      assert.match(screen(),/Why do you feel sad\?/u);
      assert.match(screen(),/You/u);
      assert.equal(row(21).charCodeAt(4),196,'CP437 composer separator');
      let otherRenders=0;
      const other=manager.display(0),render=other.render.bind(other);
      other.render=(...args)=>{otherRenders++;render(...args);};
      manager.render(makeContext(),pageOf(640,300));
      assert.equal(otherRenders,0,'explicit console screen suppresses unrelated program presentation only');
      await line('(console-restore-screen! screen-token)');
      assert.equal(text.consoleScreenActive,false);
      assert.equal(row(0).slice(0,12),'PRIOR SCREEN');
      assert.equal(other.cell(0,0),'O','program content was not reset');
      await line('(set-display-mode! 0 \'off)');
      if(compiled) {
        await line('(run-file "/home/nlp/eliza/examples/chat.lisp")');
        assert.equal(row(0).slice(0,12),'PRIOR SCREEN','finite example restores old console');
        await line('(run-file "/home/nlp/eliza/init-chat.lisp")',true);
        assert.ok(text.consoleScreenActive);
        assert.equal(text.consoleInput.line,null,'one general owner, no competing line editor');
        assert.match(row(2),/Mean compound: n\/a/u);
        await type('The book was good.');await key('Enter');
        assert.match(row(2),/Mean compound: \+0.4404/u);
        assert.match(row(3),/Turns: 1/u);
        assert.match(screen(),/VADER \[\+\] positive \| compound \+0\.4404/u,'per-user badge');
        assert.match(screen(),/49%/u,'per-user proportion meter');
        const positiveRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('VADER [+]'));
        const positiveX=row(positiveRow).indexOf('VADER');
        const positiveColor=text.getCellColor(positiveX,positiveRow).fg;
        assert.deepEqual([positiveColor.r,positiveColor.g,positiveColor.b],[85,255,85],'positive badge color');
        // Same build full-render vs composer-only baseline, exact unchanged RGB/glyphs.
        const cells=()=>Array.from({length:text.rows-3},(_,y)=>
          Array.from({length:text.cols},(_,x)=>[text.cell(x,y),text.getCellColor(x,y)]));
        const beforeCells=cells(),beforePaint=paintedCells,beforeClears=clears;
        const started=performance.now();await key('x');
        assert.deepEqual(cells(),beforeCells,'composer edit has exact history/header/separator cell/color parity');
        assert.equal(clears,beforeClears,'composer edit never full-clears');
        console.log(`Phase26 compiled Node console 80x25: composer edit ${paintedCells-beforePaint} cell writes, ${clears-beforeClears} full clears, fixture key-to-ready ${(performance.now()-started).toFixed(1)}ms (includes readiness overhead, not physical latency)`);
        await key('Backspace');
        const idlePaint=paintedCells,idleClears=clears;
        await device({kind:'pointer',id:1,pointerType:1,action:1,x:1,y:1,buttons:0,modifiers:0});
        assert.equal(paintedCells,idlePaint,'irrelevant pointer motion paints nothing');
        assert.equal(clears,idleClears,'irrelevant pointer motion clears nothing');
        const point={x:positiveX*8+1,y:positiveRow*12+1};
        await device({kind:'pointer',id:1,pointerType:1,action:2,button:1,buttons:1,modifiers:0,...point});
        await device({kind:'pointer',id:1,pointerType:1,action:3,button:1,buttons:0,modifiers:0,...point});
        assert.match(screen(),/VADER message #1/u,'actual compiled pointer reviews stable retained ID');
        assert.match(screen(),/Original: "The book was good."/u,'pointer uses retained original evidence');
        assert.match(row(3),/Turns: 1/u,'pointer does not score');
        await key('d',{ctrlKey:true});
        await key('Enter',{repeat:true});
        assert.match(row(3),/Turns: 1/u,'repeat never resubmits');
        await type('kept draft');
        await key('d',{ctrlKey:true});
        assert.match(screen(),/VADER wording analysis/u,'single-owner VADER detail view');
        assert.match(screen(),/Original: "The book was good."/u,'selected message original evidence');
        assert.match(screen(),/compound \+0.4404/u,'stored score not latest reconstruction');
        const headingRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('LEXICON EVIDENCE'));
        assert.ok(headingRow>=0,'section heading visible near the summary');
        const headingColor=text.getCellColor(row(headingRow).indexOf('LEXICON'),headingRow).fg;
        assert.deepEqual([headingColor.r,headingColor.g,headingColor.b],[255,255,85],'detail headings use yellow');
        const termRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('"good":'));
        assert.ok(termRow>=0,'relevant lexical evidence visible without token-offset clutter');
        const termColor=text.getCellColor(row(termRow).indexOf('"good"'),termRow).fg;
        assert.deepEqual([termColor.r,termColor.g,termColor.b],[85,255,85],'positive evidence uses green');
        assert.ok(!screen().includes('original origins'),'raw token provenance is not the default view');
        assert.match(row(3),/Turns: 1/u,'expansion has no scoring effect');
        await key('d',{ctrlKey:true,repeat:true});
        assert.match(screen(),/VADER wording analysis/u,'repeat does not toggle detail');
        manager.layout(pageOf(320,216));await wait(rawReady);
        assert.match(row(15),/You> kept draft/u,'resize preserves draft in reanchored bottom composer');
        assert.match(row(1),/Turns: 1/u,'compact stats keeps mean/count');
        keyboard.blur();await wait(rawReady);
        assert.match(row(15),/kept draft/u,'focus recovery retains draft');
        assert.match(row(16),/Input recovered/u);
        await key('d',{ctrlKey:true});
        assert.match(row(2),/Latest/u,'collapse returns to prior conversation review');
        await key('u',{ctrlKey:true});
        for(let i=0;i<8;i++) {await type('I feel sad');await key('Enter');}
        await device({kind:'wheel',x:40,y:60,dx:0,dy:-3,unit:2,modifiers:0});
        assert.match(row(2),/Reviewing history/u,'line wheel reviews history');
        await device({kind:'wheel',x:40,y:60,dx:0,dy:99,unit:3,modifiers:0});
        assert.match(row(2),/Latest/u,'bounded page wheel follows latest at zero offset');
        assert.match(row(1),/Turns: 9/u,'wheel never scores');
        await key('PageUp');
        assert.match(row(2),/Reviewing history/u);
        await type('unsent');
        assert.match(row(15),/unsent/u,'review retains composer');
        await key('d',{ctrlKey:true,altKey:true});
        assert.match(row(2),/VADER message #3/u,'newer analyzed selection uses stable message IDs');
        await key('d',{ctrlKey:true,shiftKey:true});
        assert.match(row(2),/VADER message #1/u,'older retained message selection');
        assert.match(screen(),/POSITIVE wording \| compound/u,'old positive score remains attached after negative turns');
        assert.match(row(1),/Turns: 9/u,'old-message review does not score');
        assert.match(row(15),/unsent/u,'selection preserves draft');
        await key('d',{ctrlKey:true});
        assert.match(row(2),/Reviewing history/u,'detail close restores previous review');
        await key('End',{ctrlKey:true});
        assert.match(row(2),/Latest/u);
        await key('l',{ctrlKey:true});
        assert.match(row(2),/messages 0\/64/u,'view clear is explicit');
        assert.match(row(1),/Turns: 9/u,'view clear does not reset sentiment');
        assert.match(row(15),/unsent/u,'view clear keeps draft');
        await key('n',{ctrlKey:true});
        assert.match(row(1),/Turns: 0/u,'new conversation explicitly resets statistics');
        assert.ok(!row(15).includes('unsent'),'new clears draft');
        await type('Today SUX!');await key('Enter');
        assert.match(screen(),/VADER \[-\] negative/u,'negative bubble badge in compact view');
        assert.match(screen(),/-0\.5461/u,'compact badge preserves score');
        keyboard.key('Escape');keyboard.release('Escape');await wait(lineReady);
        assert.equal(text.consoleScreenActive,false);
        assert.equal(text.consoleInput.selection,0,'exit restores normal line ownership');
        manager.layout(pageOf(640,300));await wait(lineReady);
        assert.equal(row(0).slice(0,12),'PRIOR SCREEN','exit restores clipped backing after resize');
        await line('(begin (guard (e ((error-object? e) #f)) (with-console-screen (lambda () (console-clear!) (error "fixture")))) (if #f #f))');
        assert.equal(row(0).slice(0,12),'PRIOR SCREEN','ordinary unwind restores screen');
        await line('(run-file "/home/nlp/eliza/init-chat.lisp")',true);
        await type('before break');
        assert.equal(machine.interrupt(),true);
        await wait(lineReady);
        assert.ok(text.consoleScreenActive,'debugger suspension has not unwound the screen scope');
        await line('continue',true);
        assert.match(screen(),/You> before break/u,'continue restores the same draft and general owner');
        assert.equal(machine.interrupt(),true);await wait(lineReady);
        await line('abort');
        assert.equal(text.consoleScreenActive,false,'abort unwinds screen ownership');
        assert.equal(text.consoleInput.selection,0);
        assert.equal(row(0).slice(0,12),'PRIOR SCREEN','abort restores original screen');
        await line('(run-file "/home/nlp/eliza/init-chat-trace.lisp")',true);
        await key('e',{ctrlKey:true});
        assert.match(row(23),/No trace/u,'why does not invent a trace before a reply');
        await type('I feel sad');await key('Enter');
        assert.match(row(3),/Turns: 1/u);
        await key('e',{ctrlKey:true});
        assert.match(row(5),/Why this reply/u);
        assert.match(screen(),/Actual ELIZA rule trace/u);
        assert.match(screen(),/Decision: rule feel, priority 55/u);
        assert.match(screen(),/MATCHED RULE/u,'sectioned trace heading');
        const priorityRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('(priority 55)'));
        assert.ok(priorityRow>=0,'pretty priority form is visible');
        const numberColor=text.getCellColor(row(priorityRow).indexOf('55'),priorityRow).fg;
        assert.deepEqual([numberColor.r,numberColor.g,numberColor.b],[255,85,255],'numeric syntax color');
        const stringRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('"i"'));
        assert.ok(stringRow>=0,'normalized Lisp strings are visible');
        const stringColor=text.getCellColor(row(stringRow).indexOf('"i"'),stringRow).fg;
        assert.deepEqual([stringColor.r,stringColor.g,stringColor.b],[85,255,85],'string syntax color');
        await type('unsent');
        assert.match(row(22),/unsent/u,'why preserves the draft');
        await key('PageDown');
        assert.match(row(3),/Turns: 1/u,'why/review never rescores');
        await key('e',{ctrlKey:true});
        await key('u',{ctrlKey:true});
        await type('I feel sad');await key('Enter');
        assert.match(screen(),/When do you feel sad\?/u,'tracing rotates only once');
        assert.match(row(3),/Turns: 2/u);
        await type('/why');await key('Enter');
        assert.match(row(5),/Why this reply/u,'why command is presentation only');
        assert.match(row(3),/Turns: 2/u);
        await key('e',{ctrlKey:true});
        await type('/profile workshop');await key('Enter');
        assert.match(row(0),/ELIZA \/ workshop v2/u,'explicit UI profile selection');
        assert.match(row(3),/Turns: 0/u,'switch explicitly resets sentiment');
        await type('Hello');await key('Enter');
        assert.match(screen(),/Choose a project you would like to move forward\./u);
        assert.match(row(3),/Turns: 1/u);
        await type('/new');await key('Enter');
        assert.match(row(0),/workshop v2/u,'new retains selected profile');
        assert.match(row(3),/Turns: 0/u);
        await type('done');await key('Enter',{},true);
        assert.equal(row(0).slice(0,12),'PRIOR SCREEN','traced UI exit restores screen');
        // Save only at the REPL, with every screen/input/header scope closed.
        // The separate image fixture proves fresh-VM identity; this one proves
        // actual-console reattachment rather than saved screen ownership.
        await line('(begin (define kept-session (make-eliza \'doctor)) (eliza-enable-sentiment! kept-session) (define kept-chat (make-eliza-chat kept-session)) (eliza-chat-set-sentiment-detail! kept-chat #t) (eliza-chat-set-tracing! kept-chat #t) (for-each (lambda (c) (eliza-chat-edit! kept-chat \'insert c)) (string->list "my cat")) (eliza-chat-submit! kept-chat) (for-each (lambda (c) (eliza-chat-edit! kept-chat \'insert c)) (string->list "saved draft")) (eliza-chat-toggle-explanation! kept-chat) (if #f #f))');
        await line('(save "/home/chat-reattach.wdimg")');
        await line('(restore "/home/chat-reattach.wdimg")');
        assert.equal(text.consoleScreenActive,false,'image does not restore an active screen');
        assert.equal(text.consoleReservedTop,0,'image does not restore header ownership');
        assert.equal(text.consoleInput.selection,0,'image returns to the line owner');
        // An image does not carry the old screen. Give the NEW caller a marker
        // and verify resume restores that, not the pre-image presentation.
        await line('(begin (console-clear!) (console-write-at! 0 0 "RESTORED REPL") (set-console-position! 0 10) (if #f #f))');
        await line('(eliza-chat-resume! kept-chat #t)',true);
        assert.match(row(0),/doctor v1/u,'restored profile reattaches');
        assert.match(screen(),/saved draft/u,'restored draft reattaches');
        assert.match(screen(),/Why this reply/u,'restored why view reattaches');
        assert.match(row(3),/Turns: 1/u,'reattachment does not rescore');
        await key('e',{ctrlKey:true});
        assert.match(screen(),/Your cat\./u,'restored history reattaches');
        await key('d',{ctrlKey:true});
        assert.match(screen(),/VADER wording analysis/u,'restored per-message detail reattaches');
        assert.match(screen(),/Original: "my cat"/u,'image retains exact message evidence');
        assert.equal(machine.interrupt(),true);await wait(lineReady);
        await line('continue',true);
        assert.match(screen(),/VADER wording analysis/u,'debugger continue preserves selected detail');
        assert.match(screen(),/saved draft/u,'detail continue preserves draft');
        assert.match(row(3),/Turns: 1/u,'detail continue does not rescore');
        manager.layout(pageOf(320,216));await wait(rawReady);
        assert.match(screen(),/saved draft/u,'reattached draft survives resize');
        assert.match(row(1),/Turns: 1/u,'resize does not rescore');
        await key('Escape',{},true);
        assert.equal(text.consoleScreenActive,false,'reattached exit closes new screen scope');
        assert.equal(text.consoleInput.selection,0,'reattached exit releases new input owner');
        manager.layout(pageOf(640,300));await wait(lineReady);
        assert.equal(row(0).slice(0,13),'RESTORED REPL','reattached exit restores current caller backing');
        await line('(eliza-chat-resume! kept-chat #t)',true);
        assert.match(row(3),/Turns: 1/u,'repeated reattachment is presentation-only');
        assert.equal(machine.interrupt(),true);await wait(lineReady);
        await line('abort');
        assert.equal(text.consoleScreenActive,false,'detail abort closes screen scope');
        assert.equal(text.consoleInput.selection,0,'detail abort closes input owner');
        assert.equal(row(0).slice(0,13),'RESTORED REPL','detail abort restores current caller');
        await line('(begin (unless (guard (e ((error-object? e) (if (string-search (error-object-message e) "Boolean") #t #f))) (eliza-chat-resume! kept-chat 1) #f) (error "bad resume flag accepted")) (if #f #f))');
        assert.equal(text.consoleScreenActive,false,'resume validation precedes ownership');
        await line('(begin (define closed-panel (make-eliza-panel)) (eliza-panel-update! closed-panel kept-session) (eliza-panel-close! closed-panel) (save "/home/panel-closed.wdimg"))');
        assert.equal(text.consoleReservedTop,0,'panel closed before image');
        await line('(restore "/home/panel-closed.wdimg")');
        await line('(begin (unless (and (eliza-panel? closed-panel) (not (%eliza-panel-active closed-panel)) (not (%eliza-panel-token closed-panel))) (error "closed panel retained authority")) (if #f #f))');
        assert.equal(text.consoleReservedTop,0,'closed panel image does not restore reservation');
        await line('(begin (define fresh-panel (make-eliza-panel)) (eliza-panel-update! fresh-panel kept-session) (if #f #f))');
        assert.equal(text.consoleReservedTop,5,'fresh panel explicitly reattaches after restore');
        assert.match(row(3),/Turns: 1/u,'new panel does not rescore');
        await line('(eliza-panel-close! fresh-panel)');
        assert.equal(text.consoleReservedTop,0,'new panel releases after image reattachment');
        await line('(run-file "/home/nlp/eliza/init-chat.lisp")',true);
        await type("It's the season. December. Christmas. It's right for the world to be cold right now.");
        await key('Enter');
        await key('d',{ctrlKey:true});
        assert.match(screen(),/NEUTRAL wording \| compound \+0\.0000/u,'neutral screenshot case has a prominent result');
        assert.match(screen(),/No lexicon hits in the retained detail/u,'neutral wording explains missing evidence');
        assert.ok(!screen().includes('original origins'),'neutral detail does not dump raw token coordinates');
        assert.match(row(3),/Turns: 1/u,'neutral detail renders without rescoring');
        const neutralRow=Array.from({length:text.rows},(_,y)=>row(y)).findIndex(line=>line.includes('NEUTRAL wording'));
        const neutralColor=text.getCellColor(row(neutralRow).indexOf('NEUTRAL'),neutralRow).fg;
        assert.deepEqual([neutralColor.r,neutralColor.g,neutralColor.b],[85,255,255],'neutral result uses cyan rather than gray');
        await key('Escape',{},true);
      }
      console.log(`${compiled?'Compiled':'Reference'}: chat model/rendering, CP437 composer and screen restoration pass (headless)${compiled?'; configured input, resize, recovery, review, reset, debugger, single-pass why and image reattachment pass':''}`);
    } finally {
      for(const port of ports) port.terminate();
      if(!machine.host.halted) machine.host.syscall(SYSCALL.exit,0);
    }
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runChatChecks();

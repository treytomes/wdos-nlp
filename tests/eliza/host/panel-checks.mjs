/** Finite headless actual-console/VM checks, not OS/browser certification. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readElizaSources} from './files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);

export async function runPanelChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createCogKernel,COG_LIBRARY},{createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf,makeContext}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js',
    'src/os/index.js','src/cog/kernel.js','src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
    'src/fs/root.js','src/fs/seed.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  for(const compiled of [false,true]) {
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[];
    manager.registerType(1,options=>new SolidColorDisplay(options));
    manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,300));
    const text=manager.display(3);
    let printed='';
    const print=text.print.bind(text);
    text.print=value=>{printed+=value;print(value);};
    const vfs=createRoot();
    seedRoot(vfs,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
    seedRoot(vfs,Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
    seedRoot(vfs,['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]));
    seedRoot(vfs,[['/home/nlp/eliza/init-vader.lisp',
      readFileSync(resolve(PROJECT,'nlp/eliza/init.lisp'),'utf8')
        .replace(/\(define eliza-app-response-policy\? #[tf]\)/u,'(define eliza-app-response-policy? #f)')
        .replace(/\(define eliza-app-topics\? #[tf]\)/u,'(define eliza-app-topics? #f)')
        .replace(/\(define eliza-app-personality\? #[tf]\)/u,'(define eliza-app-personality? #f)')
        .replace(/\(define eliza-app-vader\? #[tf]\)/u,'(define eliza-app-vader? #t)')
        .replace(/\(define eliza-app-panel\? #[tf]\)/u,'(define eliza-app-panel? #t)')
        .replace(/\(define eliza-app-chat\? #[tf]\)/u,'(define eliza-app-chat? #f)')
        .replace(/\(define eliza-app-profile '[^)]+\)/u,"(define eliza-app-profile 'original)")]]);
    const kernel=compiled?createReplWorkerKernel({
      config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
    }):createCogKernel({
      config:APP_CONFIG,init:null,readLib:path=>readFileSync(resolve(WDOS,path),'utf8'),
    });
    const machine=new Machine({terminal:text,kernel,vfs});
    const wait=async()=>{
      for(const start=Date.now();Date.now()-start<30000;) {
        machine.tick();
        await new Promise(resolve=>setTimeout(resolve,2));
        if(text.inputActive && text.consoleInput.line!==null) {
          // Prompt marker alone is not readiness; let accepted reads settle.
          await new Promise(resolve=>setTimeout(resolve,5));
          if(text.inputActive && text.consoleInput.line!==null) return;
        }
      }
      throw new Error('ELIZA panel console did not become input-ready: '+printed);
    };
    const type=async line=>{
      await wait();
      assert.ok(text.inputActive,'one line owner ready');
      for(const key of line) {keyboard.key(key);keyboard.release(key);}
      keyboard.key('Enter');keyboard.release('Enter');
      await Promise.resolve();
      await wait();
      assert.ok(!printed.includes('error:'),printed);
    };
    const row=(layer,y)=>Array.from({length:layer.cols},(_,x)=>layer.cell(x,y)).join('');
    // CP437 glyph indices, not Unicode U+2500 box-drawing characters.
    const topBorder=String.fromCharCode(218)+String.fromCharCode(196).repeat(26)+String.fromCharCode(191);
    const bottomBorder=String.fromCharCode(192)+String.fromCharCode(196).repeat(26)+String.fromCharCode(217);
    try {
      machine.boot();await wait();
      await type('(require "/home/nlp/eliza/app/panel.lisp")');
      // Explicit fixture clearing, NOT production renderer/transcript behavior.
      await type('(begin (console-clear!) (console-write-at! 51 1 "PRIOR") (set-console-position! 0 10) (define s (make-eliza)) (eliza-enable-sentiment! s) (define p (make-eliza-panel)) (eliza-panel-update! p s) (if #f #f))');
      const layer=text;
      assert.equal(row(layer,1).slice(51,79),topBorder);
      assert.equal(row(layer,4).slice(51,79),bottomBorder);
      assert.equal(layer.cell(51,2).charCodeAt(0),179,'left vertical atlas tile');
      assert.equal(layer.cell(78,2).charCodeAt(0),179,'right vertical atlas tile');
      assert.match(row(layer,2),/Mean compound: n\/a/u);
      assert.match(row(layer,3),/Turns: 0/u);
      assert.equal(manager.display(0).mode,0,'panel never borrows a program layer');
      assert.equal(text.consoleReservedTop,5);
      assert.equal(text.consoleInput.mode,'line');
      let renders=0;
      const render=layer.render.bind(layer);
      layer.render=(...args)=>{renders++;render(...args);};
      manager.render(makeContext(),pageOf(640,300));
      assert.ok(renders>0,'actual line ownership renders the console panel');
      assert.match(row(text,2),/Mean compound: n\/a/u,'panel remains drawn while input is active');
      await type('(begin (eliza-panel-hide! p) (eliza-reply s "good") (eliza-panel-update! p s) (if #f #f))');
      assert.match(row(layer,2),/Mean compound: \+0.4404/u);
      assert.match(row(layer,3),/Turns: 1/u);
      await type('(begin (eliza-reset! s) (eliza-panel-update! p s) (if #f #f))');
      assert.match(row(layer,2),/Mean compound: n\/a {7}/u,'shorter field padded');
      // Actual Lisp state comparison surrounds only renderer calls.
      await type('(begin (set-console-colors! color:yellow color:blue) (set-console-inverse! #t) (set-console-cursor-visible! #f) (set-console-cursor-blink! #f) (let ((pos (console-position)) (colors (console-colors)) (inverse (console-inverse?)) (visible (console-cursor-visible?)) (blink (console-cursor-blink?))) (eliza-panel-update! p s) (unless (and (equal? pos (console-position)) (color=? (car colors) (car (console-colors))) (color=? (cadr colors) (cadr (console-colors))) (eq? inverse (console-inverse?)) (eq? visible (console-cursor-visible?)) (eq? blink (console-cursor-blink?))) (error "panel changed console state"))) (if #f #f))');
      manager.layout(pageOf(320,180));
      await type('(begin (eliza-panel-update! p s) (if #f #f))');
      assert.equal(row(layer,1).slice(11,39),topBorder,'resize reanchor');
      // Keep enough input capacity for the fixture command; a one-row editor
      // would truncate this Lisp datum and leave the reader in continuation.
      manager.layout(pageOf(29*8,10*12));
      await type('(begin (eliza-panel-update! p s) (if #f #f))');
      assert.ok(Array.from({length:text.consoleReservedTop},(_,y)=>row(layer,y)).every(line=>!line.includes('Mean compound')),'small panel hidden without clearing stream row');
      manager.layout(pageOf(640,300));
      await type('(begin (console-clear!) (set-console-position! 0 10) (eliza-panel-update! p s) (if #f #f))');
      assert.equal(row(layer,1).slice(51,79),topBorder,'growth redraw erases stale backing');
      // Stream scrolling and clear preserve the reserved header, including while
      // the normal editor is active. No transcript is saved in the Lisp session.
      await type('(begin (do ((i 0 (+ i 1))) ((= i 35)) (display "transcript row") (newline)) (if #f #f))');
      assert.ok(Array.from({length: text.rows - 5}, (_, y) => row(text, y + 5))
        .some(line => line.includes('transcript row')),'transcript remains below header');
      assert.equal(row(layer,1).slice(51,79),topBorder,'stream output cannot scroll panel away');
      assert.ok(text.row>=5,'line input stays below header');
      await type('(begin (eliza-disable-sentiment! s) (eliza-panel-update! p s) (if #f #f))');
      assert.ok(Array.from({length:text.consoleReservedTop},(_,y)=>row(layer,y)).every(line=>line.trim()===''),
        'disable clears only header: '+JSON.stringify(Array.from({length:text.rows},(_,y)=>row(layer,y))));
      await type('(begin (eliza-panel-close! p) (eliza-panel-close! p))');
      assert.equal(text.consoleReservedTop,0,'idempotent close');
      assert.equal(row(text,1).slice(51,56),'PRIOR','close restores original covered header');
      await type('(begin (with-console-reserved-top 2 (lambda () (unless (guard (e ((error-object? e) (if (string-search (error-object-message e) "already reserved") #t #f))) (make-eliza-panel) #f) (error "panel stole reserved header")))) (if #f #f))');
      assert.equal(text.consoleReservedTop,0,'occupied-header refusal and scope restoration');
      await type('(guard (e ((error-object? e) (if #f #f))) (let ((temporary (make-eliza-panel))) (dynamic-wind (lambda () (if #f #f)) (lambda () (error "fixture unwind")) (lambda () (eliza-panel-close! temporary)))))');
      assert.equal(text.consoleReservedTop,0,'ordinary condition unwind releases header');
      if(compiled) {
        await type('(begin (console-clear!) (set-console-position! 0 10) (run-file "/home/nlp/eliza/examples/panel.lisp") (if #f #f))');
        assert.equal(text.consoleReservedTop,0,'finite frame demo cleans up');
        await type('(begin (console-clear!) (set-console-position! 0 10) (eliza-panel-run s))');
        assert.match(row(text,2),/Mean compound:/u,'initial dialogue input has persistent panel');
        await type('The book was good.');
        assert.match(row(text,2),/Mean compound: \+0.4404/u,'updated dialogue input has persistent stats');
        assert.match(row(text,3),/Turns: 1/u);
        for(const key of 'still typing') {keyboard.key(key);keyboard.release(key);}
        assert.match(row(text,2),/Mean compound: \+0.4404/u,'typing does not suppress panel');
        for(let i=0;i<12;i++) {keyboard.key('Backspace');keyboard.release('Backspace');}
        await type('bye');
        assert.equal(text.consoleReservedTop,0,'actual line dialogue exit cleanup');
        assert.ok(printed.includes('ELIZA> Goodbye.'),printed);
        await type('(run-file "/home/nlp/eliza/init-vader.lisp")');
        assert.match(row(text,2),/Mean compound: n\/a/u,'configured app enables the panel with a fresh session');
        await type('The book was good.');
        assert.match(row(text,2),/Mean compound: \+0.4404/u,'configured app tracks original input');
        assert.match(row(text,3),/Turns: 1/u);
        await type('bye');
        assert.equal(text.consoleReservedTop,0,'configured app exit releases the panel');
      }
      assert.equal(text.consoleInput.mode,'line');
      console.log(`${compiled?'Compiled':'Reference'}: actual-console persistent panel, resize, style, scrolling and header restoration pass (headless)${compiled?'; finite frame demo and live line dialogue/typing pass':''}`);
    } finally {
      for(const port of ports) port.terminate();
      if(!machine.host.halted) machine.host.syscall(SYSCALL.exit,0);
    }
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runPanelChecks();

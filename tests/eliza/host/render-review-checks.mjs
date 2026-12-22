/** Deterministic Phase26 cells/transport/projection and stale-hit qualification.
 * Actual VMs with Node console recorders; not physical timing/certification.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function runRenderReviewChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createCogKernel,COG_LIBRARY},{createReplWorkerKernel},{spawnNodeWorker},
    {createRoot},{seedRoot},{APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/cog/kernel.js','src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
    'src/fs/root.js','src/fs/seed.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  const artifact=mkdtempSync('/tmp/opencode/eliza-phase26-cells-'),evidence=[];
  for(const compiled of [false,true]) {
    const sources=readElizaSources(),runtime=readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm')),
      compiler=readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'));
    // Snapshot sources BEFORE creating the measured VM, not an assumed git head.
    const libraries=COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]);
    const libraryText=new Map(libraries.map(([name,text])=>[name.slice(1),text]));
    const vader=['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]);
    const build={host:process.platform,node:process.version,compiled,runtime:sha(runtime),compiler:sha(compiler),
      probe:sha(readFileSync(fileURLToPath(import.meta.url))),
      hostSources:Object.fromEntries(['src/input/console.js','src/os/host.js','src/os/terminal-control.js',
        'src/wasm/repl-worker-kernel.js','src/display/text.js'].map(name=>[name,sha(readFileSync(resolve(WDOS,name)))])),
      cellFormat:'glyph integer, FG RGBA, native BG RGBA/null; public cell ABI maps null BG to transparent 0/0/0/0',
      libraries:Object.fromEntries(libraries.map(([name,text])=>[name,sha(text)])),
      vader:Object.fromEntries(vader.map(([name,text])=>[name,sha(text)])),
      sources:Object.fromEntries(Object.entries(sources).map(([name,text])=>[name,sha(text)]))};
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],vfs=createRoot();
    manager.registerType(1,options=>new SolidColorDisplay(options));
    manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,300));const text=manager.display(3);
    seedRoot(vfs,libraries);
    seedRoot(vfs,Object.entries(sources).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
    seedRoot(vfs,vader);
    const counts={cells:0,clears:0,fullClearVisibleCells:0,batches:0,batchBytes:0,controls:0};
    const timings=[];let activeTiming=null;
    const draw=text.setConsoleCell.bind(text),clear=text.clear.bind(text);
    text.setConsoleCell=(...args)=>{
      counts.cells++;const result=draw(...args);
      if(activeTiming&&activeTiming.firstCellMs===null)activeTiming.firstCellMs=performance.now()-activeTiming.started;
      return result;
    };
    text.clear=(...args)=>{
      counts.clears++;counts.fullClearVisibleCells+=text.cols*text.rows;return clear(...args);
    };
    const kernel=compiled?createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(runtime),compiler:new Uint8Array(compiler),
      spawn:()=>{
        const port=spawnNodeWorker();ports.push(port);
        return {...port,listen:handler=>port.listen(message=>{
          if(message.type==='console-batch') {
            counts.batches++;counts.batchBytes+=message.bytes?.byteLength??0;
          }
          if(message.type==='call'&&message.number===SYSCALL.control)counts.controls++;
          handler(message);
        })};
      },
    }):createCogKernel({config:APP_CONFIG,init:null,
      readLib:path=>libraryText.get(path.replace(/^\//u,''))??readFileSync(resolve(WDOS,path),'utf8')});
    const machine=new Machine({terminal:text,kernel,vfs});
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const ready=()=>text.inputActive&&text.consoleInput.line!==null;
    const raw=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
    const wait=async predicate=>{
      const deadline=Date.now()+30000; // failure limit only
      do {machine.tick();await new Promise(resolve=>setImmediate(resolve));if(predicate())return;}
      while(Date.now()<deadline);
      throw new Error('render/review fixture input owner did not settle:\n'+screen());
    };
    const line=async(source,toRaw=false)=>{
      await wait(ready);for(const c of source){keyboard.key(c);keyboard.release(c);}
      keyboard.key('Enter');keyboard.release('Enter');await wait(toRaw?raw:ready);
      assert.ok(!screen().includes('error:'),screen());
    };
    const key=async(name,options={})=>{
      await wait(raw);
      const before={...counts},timing={key:name,options,started:performance.now(),firstCellMs:null};
      activeTiming=timing;
      keyboard.key(name,options);keyboard.release(name,options);await wait(raw);
      timings.push({key:name,options,firstCellMs:timing.firstCellMs,ownerReadyMs:performance.now()-timing.started,
        counts:Object.fromEntries(Object.entries(counts).map(([key,value])=>[key,value-before[key]]))});
      activeTiming=null;
    };
    const type=async value=>{for(const c of value)await key(c);};
    const device=async event=>{
      await wait(raw);text.consoleInput.admitDevice(event);await wait(raw);
    };
    const pointer=async(action,x,y,button=0,buttons=0)=>device({
      kind:'pointer',id:1,pointerType:1,action,x:x*8+1,y:y*12+1,button,buttons,modifiers:0});
    const cell=(x,y)=>{
      const c=text.getCellColor(x,y),rgba=c=>c&&[c.r,c.g,c.b,c.a];
      return [text.cell(x,y).charCodeAt(0),rgba(c.fg),rgba(c.bg)];
    };
    const cells=()=>Array.from({length:text.rows},(_,y)=>Array.from({length:text.cols},(_,x)=>cell(x,y)));
    // The public console cell ABI maps a native null background to color:transparent.
    // Preserve every explicit RGBA channel; normalize only that documented alias.
    const publicCells=()=>cells().map(row=>row.map(([glyph,fg,bg])=>[glyph,fg,bg??[0,0,0,0]]));
    const find=literal=>{
      for(let y=0;y<text.rows;y++){const x=row(y).indexOf(literal);if(x>=0)return{x,y};}
      assert.fail('missing literal '+literal+'\n'+screen());
    };
    const color=(literal,fg,bg,atRow)=>{
      const {x,y}=atRow===undefined?find(literal):{x:row(atRow).indexOf(literal),y:atRow};
      assert.ok(x>=0,literal+' at row '+atRow);
      const c=cell(x,y);
      assert.deepEqual(c[1].slice(0,3),fg,literal+' foreground');
      if(bg)assert.deepEqual(c[2].slice(0,3),bg,literal+' background');
    };
    const mark=()=>({...counts});
    const delta=before=>Object.fromEntries(Object.entries(counts).map(([key,value])=>[key,value-before[key]]));
    const frames=[];
    const capture=(label,before)=>{
      const frame={label,cols:text.cols,rows:text.rows,counts:before?delta(before):null,cells:cells(),
        publicCellHash:sha(JSON.stringify(publicCells()))};
      frames.push(frame);return frame;
    };
    const close=async()=>{await wait(raw);keyboard.key('Escape');keyboard.release('Escape');await wait(ready);};
    try {
      machine.boot();await wait(ready);
      await line('(require "/home/nlp/eliza/app/chat-model.lisp")');
      await line('(require "/home/nlp/eliza/app/chat.lisp")');
      await line('(require "/home/nlp/eliza/app/panel.lisp")');
      await line('(require "/home/nlp/eliza/diagnostics/trace.lisp")');
      await line('(define measured (make-eliza-chat))');
      await line('(begin (eliza-chat-set-tracing! measured #t) (eliza-chat-set-sentiment-detail! measured #t))');
      await line('(begin (define projections 0) (define generations 0) (define scores 0) (define saved-entry-lines %eliza-chat-entry-lines) (define saved-reply eliza-reply/trace) (define saved-scorer (%eliza-scorer (eliza-chat-session measured))))');
      await line('(set! %eliza-chat-entry-lines (lambda (entry width) (set! projections (+ projections 1)) (saved-entry-lines entry width)))');
      await line('(set! eliza-reply/trace (lambda (session text) (set! generations (+ generations 1)) (saved-reply session text)))');
      await line('(%eliza-set-scorer! (eliza-chat-session measured) (lambda (text old) (set! scores (+ scores 1)) (saved-scorer text old)))');
      if(!compiled) {
        await line('(begin (for-each (lambda (c) (eliza-chat-edit! measured \'insert c)) (string->list "The book was good.")) (eliza-chat-submit! measured) (for-each (lambda (c) (eliza-chat-edit! measured \'insert c)) (string->list "kept")) (define lease (console-save-screen!)))');
        const paint=async label=>{
          const before=mark();await line('(begin (eliza-chat-render! measured #t) (set-console-position! 0 (- (cadr (console-size)) 1)))');
          return capture(label,before);
        };
        await paint('reference ordinary');
        color('ELIZA',[255,255,255],undefined,1);color('Mean compound: +0.4404',[255,255,255],[0,0,170]);
        color('VADER [+]',[85,255,85]);assert.equal(cell(4,21)[0],196);
        assert.match(row(22),/You> kept/u);
        manager.layout(pageOf(320,216));await paint('reference compact');
        color('Turns: 1',[170,170,170]);assert.equal(cell(2,14)[0],196);assert.match(row(15),/You> kept/u);
        manager.layout(pageOf(640,300));await line('(eliza-chat-toggle-explanation! measured)');
        await paint('reference explanation');color('Actual ELIZA rule trace',[255,255,255]);
        await line('(eliza-chat-toggle-explanation! measured)');await line('(eliza-chat-toggle-sentiment! measured)');
        await paint('reference VADER explanation');color('LEXICON EVIDENCE',[255,255,85]);
        await line('(console-restore-screen! lease)');
        await line('(unless (and (= generations 1) (= scores 1) (= (%eliza-turns (eliza-chat-session measured)) 1) (string=? (eliza-chat-draft measured) "kept")) (error "finite rendering regenerated/rescored"))');
      } else {
        await line('(eliza-chat-resume! measured #t)',true);
        await type('The book was good.');let before=mark();await key('Enter');
        const full=capture('compiled ordinary positive',before);
        color('Mean compound: +0.4404',[255,255,255],[0,0,170]);color('VADER [+]',[85,255,85]);
        assert.equal(cell(4,21)[0],196);assert.ok(screen().includes(String.fromCharCode(219)));
        const old=cells();before=mark();await key('x');const edit=capture('compiled composer only',before);
        // The removed safety tagline shortened the idle notice by29 cells.
        // Keep an exact baseline for this approved wording, not the former202.
        assert.equal(edit.counts.cells,173);assert.equal(edit.counts.clears,0);
        assert.ok(edit.counts.cells<full.counts.cells,'composer writes fewer cells than full repair');
        const edited=cells();for(let y=0;y<22;y++)assert.deepEqual(edited[y],old[y],'composer preserves header/body/strip/separator');
        await key('Backspace');await type('Today SUX!');await key('Enter',{ctrlKey:true});
        assert.match(row(2),/Mean compound: -0.0529/u);assert.match(row(3),/Turns: 2/u);
        await type('kept');await close();
        await line('(set! projections 0)');
        await line('(eliza-chat-resume! measured #t)',true);before=mark();
        for(let i=0;i<12;i++)await pointer(1,1,1);
        await device({kind:'wheel',x:40,y:100,dx:20,dy:0,unit:1,modifiers:0});
        await device({kind:'wheel',x:40,y:100,dx:0,dy:3,unit:2,modifiers:2});
        await device({kind:'wheel',x:0,y:0,dx:0,dy:3,unit:3,modifiers:0});
        const ignored=capture('ignored events',before);
        assert.equal(ignored.counts.cells,0);assert.equal(ignored.counts.clears,0);
        assert.equal(ignored.counts.batches,0);assert.equal(ignored.counts.batchBytes,0);
        await close();
        await line('(unless (and (= projections 4) (= generations 2) (= scores 2) (= (%eliza-turns (eliza-chat-session measured)) 2)) (error "ignored events wrapped/generated/scored"))');
        await line('(set! projections 0)');
        await line('(eliza-chat-resume! measured #t)',true);
        await device({kind:'wheel',x:40,y:100,dx:0,dy:-1e308,unit:3,modifiers:0});
        assert.match(row(5),/Reviewing history/u,'huge finite page delta safely clamps older');
        await device({kind:'wheel',x:40,y:100,dx:0,dy:1e308,unit:3,modifiers:0});
        assert.match(row(5),/Latest/u,'huge finite page delta safely follows latest');
        await key('Home',{ctrlKey:true});before=mark();await key('Home',{ctrlKey:true});
        const boundary=capture('bounded keyboard no-op',before);
        assert.equal(boundary.counts.cells,0);assert.equal(boundary.counts.clears,0);assert.equal(boundary.counts.batches,0);
        before=mark();await key('PageDown');
        const reviewed=capture('cached keyboard review',before);
        assert.equal(reviewed.counts.clears,0,'read-only page review never full-clears');
        before=mark();manager.layout(pageOf(320,216));await wait(raw);capture('compiled compact',before);
        color('Turns: 2',[170,170,170]);assert.equal(cell(2,14)[0],196);assert.match(row(15),/You> kept/u);
        before=mark();manager.layout(pageOf(160,96));await wait(raw);capture('compiled tiny',before);
        assert.match(row(5),/You> kept/u,'supported tiny layout retains the draft');
        before=mark();manager.layout(pageOf(80,60));await wait(raw);capture('compiled undersized',before);
        assert.equal(text.cursorVisible,false,'undersized layout hides an unusable composer');
        before=mark();manager.layout(pageOf(0,0));await wait(raw);capture('compiled zero',before);
        assert.deepEqual([text.cols,text.rows],[1,1],'zero page retains the native minimum logical text backing');
        assert.equal(text.cursorVisible,false,'zero page has no usable composer');
        manager.layout(pageOf(640,300));await wait(raw);
        assert.match(row(22),/You> kept/u,'return from tiny/zero repairs the retained composer');
        before=mark();await key('e',{ctrlKey:true});capture('compiled explanation',before);color('Actual ELIZA rule trace',[255,255,255]);
        await key('e',{ctrlKey:true});before=mark();await key('d',{ctrlKey:true});
        const partial=capture('compiled VADER explanation',before),partialCells=publicCells();
        const caret=[text.column,text.row,text.cursorVisible,text.cursorBlink];
        assert.equal(partial.counts.clears,0,'VADER review never full-clears');
        color('LEXICON EVIDENCE',[255,255,85]);
        before=mark();keyboard.blur();await wait(raw);
        const forced=capture('full repair same review',before),fullCells=publicCells();
        // Only the explicit recovery notice differs; every other public cell
        // glyph/FG/BG channel agrees with the retained full-painter fallback.
        for(let y=0;y<text.rows;y++)if(y!==23)assert.deepEqual(fullCells[y],partialCells[y],'partial/full public cell parity row '+y);
        assert.deepEqual([text.column,text.row,text.cursorVisible,text.cursorBlink],caret,'review keeps composer caret presentation');
        assert.equal(forced.counts.clears,1);
        assert.ok(partial.counts.cells<forced.counts.cells+forced.counts.fullClearVisibleCells,
          'bounded review visits fewer visible cells than a full clear plus writes');
        assert.ok(partial.counts.batches<forced.counts.batches,'bounded review reduces drawing batch posts');
        keyboard.focus();await wait(raw);await key('d',{ctrlKey:true});
        await key('Home',{ctrlKey:true});
        const older=find('The book was good.');
        before=mark();await pointer(2,older.x,older.y,1,1);await pointer(3,older.x,older.y,1,0);
        assert.match(screen(),/VADER message #1/u);assert.match(screen(),/Original: "The book was good."/u);
        assert.match(screen(),/compound \+0.4404/u);assert.match(row(2),/Mean compound: -0.0529/u);
        assert.match(row(3),/Turns: 2/u);assert.match(row(22),/You> kept/u);
        capture('older retained positive detail',before);await key('d',{ctrlKey:true});
        for(const boundary of ['drag-out','cancel','recovery','resize']) {
          const hit=find('The book was good.');
          await pointer(2,hit.x,hit.y,1,1);
          if(boundary==='drag-out')await pointer(1,0,0,0,1);
          if(boundary==='cancel')await pointer(4,hit.x,hit.y);
          if(boundary==='recovery'){keyboard.blur();await wait(raw);keyboard.focus();await wait(raw);}
          if(boundary==='resize'){manager.layout(pageOf(640,312));await wait(raw);}
          await pointer(3,hit.x,hit.y,1,0);
          assert.ok(!screen().includes('VADER message #'),'stale '+boundary+' release must not open detail');
          if(boundary==='resize'){manager.layout(pageOf(640,300));await wait(raw);}
        }
        await close();
        // The added tiny/undersized/zero round trip projects four additional
        // retained entries; the original ordinary/compact path totaled24.
        await line('(unless (and (= projections 28) (= generations 2) (= scores 2) (= (%eliza-turns (eliza-chat-session measured)) 2) (= (eliza-memory-count (eliza-chat-session measured)) 0) (string=? (eliza-chat-draft measured) "kept")) (error (string-append "review counters: projections=" (number->string projections) " generation=" (number->string generations) " scores=" (number->string scores))))');
        // Finite test-only model changes between native down/up: stale hit maps
        // must refuse without repaint, even before a subsequent layout repair.
        for(const kind of ['reflow','eviction']) {
          const mutation=kind==='reflow'?'(%eliza-chat-set-offset! measured 0)'
            :'(do ((i 0 (+ i 1))) ((= i 64)) (%eliza-chat-add! measured \'eliza "fixture eviction"))';
          seedRoot(vfs,[['/home/'+kind+'.lisp',`(begin
            (set! projections 0) (%eliza-chat-set-offset! measured 2147483647)
            (with-console-screen (lambda () (with-input-events '(key pointer resize wheel) (lambda ()
              (parameterize ((%eliza-chat-view-cache (vector #f #f '() '() #f)))
                (define (read-pointer edge)
                  (let ((event (input-read-event)))
                    (cond
                      ((eq? (input-event-kind event) 'recovery)
                       (%eliza-chat-event! measured event #t) (read-pointer edge))
                      ((and (eq? (input-event-kind event) 'pointer)
                            (eq? (input-event-pointer-action event) edge)
                            (eq? (input-event-pointer-button event) 'primary)) event)
                      (else (error "unexpected staged pointer event")))))
                (eliza-chat-render! measured #t)
                (%eliza-chat-review-event! measured (read-pointer 'down) #t)
                ${mutation}
                (%eliza-chat-review-event! measured (read-pointer 'up) #t)
                (when (%eliza-chat-sentiment-open? measured) (error "stale ${kind} hit selected"))
                (unless (= projections 4) (error "stale ${kind} hit reprojected")))))))
            (display "${kind.toUpperCase()}_HIT_REFUSED") (newline))`]]);
          await line('(run-file "/home/'+kind+'.lisp")',true);
          assert.match(row(6),/You/u,'oldest analyzed heading is visible before staged '+kind);
          await pointer(2,4,6,1,1);
          await wait(raw);text.consoleInput.admitDevice({kind:'pointer',id:1,pointerType:1,action:3,
            x:33,y:73,button:1,buttons:0,modifiers:0});await wait(ready);
          assert.ok(!screen().includes('error:'),screen());
          assert.match(screen(),new RegExp(kind.toUpperCase()+'_HIT_REFUSED','u'));
        }
        await line('(unless (and (= (eliza-chat-history-count measured) 64) (= (eliza-chat-dropped-count measured) 4) (= (eliza-chat-message-id measured 0) 5) (= generations 2) (= scores 2) (not (%eliza-chat-selected measured))) (error "eviction identity/counters"))');
        await line('(set! projections 0)');await line('(eliza-chat-resume! measured #t)',true);
        await pointer(2,4,6,1,1);await pointer(3,4,6,1,0);
        assert.ok(!screen().includes('VADER message #'),'evicted evidence never falls back to newest session score');
        await close();await line('(unless (= projections 64) (error "evicted history idle reflow"))');
        // Retained legacy must be deliberate, not changed expectations.
        await line('(require "/home/nlp/eliza/app/teacher.lisp")');
        await line('(begin (set! eliza-chat-standard-radio? #f) (define legacy (make-wdos-lisp-teacher)))');
        await line('(wdos-lisp-teacher legacy)',true);await key('ArrowDown');
        assert.ok(!screen().includes('(*)'),'explicit legacy opt-out retains focus-only arrows');
        await key('Enter');assert.match(screen(),/\(\*\) Values/u);await key('Tab');await key('Enter');
        assert.match(screen(),/ACTIVITY \(values\)/u);await close();
        await line('(unless (and (= (eliza-chat-history-count legacy) 2) (string=? (cadr (car (eliza-chat-history legacy))) "activity values")) (error "legacy canonical input"))');
        await line('(set! eliza-chat-standard-radio? #t)');
      }
      evidence.push({build,frames,timings,finalCounts:{...counts}});
      console.log(`${compiled?'Compiled':'Reference'} render/review: literal ordinary/compact/composer/strip/panel/explanation cells and semantic counters pass${compiled?'; ignored events, cached review, stale reflow/eviction, drag/cancel/recovery/resize and explicit legacy opt-out pass':''}`);
      if(compiled)for(const frame of frames.filter(f=>['compiled ordinary positive','compiled composer only','ignored events','cached keyboard review','compiled VADER explanation','full repair same review'].includes(f.label)))
        console.log('Phase26 '+frame.label+': '+JSON.stringify(frame.counts)+' (controls include input/queries, not just painting)');
      if(compiled){
        const drawn=timings.filter(t=>t.firstCellMs!==null).map(t=>t.firstCellMs).sort((a,b)=>a-b);
        console.log('Phase26 Node key-to-first-cell mutation: '+JSON.stringify({samples:drawn.length,
          minMs:drawn[0],medianMs:drawn[Math.floor(drawn.length/2)],p95Ms:drawn[Math.floor((drawn.length-1)*0.95)]})+
          ' (host mutation only, not compositor presentation, CPU paint time or physical latency)');
      }
    } finally {
      for(const port of ports)port.terminate();
      if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
    }
  }
  writeFileSync(resolve(artifact,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log('Phase26 source/host/count/cell capture: '+resolve(artifact,'evidence.json'));
  return {artifact,evaluators:evidence.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runRenderReviewChecks();

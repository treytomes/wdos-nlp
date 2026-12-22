/** Reason-specific actual compiled-console regression; no timing/physical oracle. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);

export async function runChoiceFocusChecks() {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],vfs=createRoot();
  manager.registerType(1,options=>new SolidColorDisplay(options));
  manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
  manager.reset({3:2,7:1});manager.layout(pageOf(640,300));
  const text=manager.display(3),writes=[];
  let clears=0;
  const draw=text.setConsoleCell.bind(text),clear=text.clear.bind(text);
  text.setConsoleCell=(...args)=>{writes.push(args.slice(0,2));return draw(...args);};
  text.clear=(...args)=>{clears++;return clear(...args);};
  seedRoot(vfs,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
  seedRoot(vfs,Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
  const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
    runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
    compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
    spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
  });
  const machine=new Machine({terminal:text,kernel,vfs});
  const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
  const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
  const lineReady=()=>text.inputActive&&text.consoleInput.line!==null;
  const rawReady=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
    text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
  const wait=async predicate=>{
    const deadline=Date.now()+30000; // failure deadline only, never a readiness oracle
    do {
      machine.tick();await new Promise(resolve=>setImmediate(resolve));
      if(predicate()) return;
    } while(Date.now()<deadline);
    throw new Error('choice focus fixture did not acquire expected input owner:\n'+screen());
  };
  const line=async(source,raw=false)=>{
    await wait(lineReady);
    for(const c of source){keyboard.key(c);keyboard.release(c);}
    keyboard.key('Enter');keyboard.release('Enter');await wait(raw?rawReady:lineReady);
    assert.ok(!screen().includes('error:'),screen());
  };
  const key=async(name,options={})=>{
    await wait(rawReady);keyboard.key(name,options);keyboard.release(name,options);await wait(rawReady);
  };
  const pointer=async(action,x,y,button=0,buttons=0)=>{
    await wait(rawReady);
    text.consoleInput.admitDevice({kind:'pointer',id:1,pointerType:1,action,
      x:x*8+1,y:y*12+1,button,buttons,modifiers:0});
    await wait(rawReady);
  };
  const findRow=label=>{
    const y=Array.from({length:text.rows},(_,i)=>i).find(i=>row(i).includes(label));
    assert.notEqual(y,undefined,'missing fixture label: '+label);return y;
  };
  const rgb=c=>[c.r,c.g,c.b,c.a];
  const cells=()=>Array.from({length:text.rows},(_,y)=>Array.from({length:text.cols},(_,x)=>{
    const c=text.getCellColor(x,y);return [text.cell(x,y),rgb(c.fg),c.bg&&rgb(c.bg)];
  }));
  const assertRadioColors=(y,foreground,background,reason)=>{
    for(let x=6;x<74;x++) {
      const c=text.getCellColor(x,y);
      assert.deepEqual(rgb(c.fg).slice(0,3),foreground,`${reason}: foreground at ${x},${y}`);
      assert.deepEqual(rgb(c.bg).slice(0,3),background,`${reason}: background at ${x},${y}`);
    }
  };
  const failures=[];
  const check=(label,run)=>{
    try {run();console.log('PASS '+label);}
    catch(error){failures.push(error);console.log('FAIL '+label+': '+error.message);}
  };
  try {
    machine.boot();await wait(lineReady);
    await line('(require "/home/nlp/eliza/app/teacher.lisp")');
    await line('(begin (unless eliza-chat-standard-radio? (error "standard radio must be default")) (define focus-chat (make-wdos-lisp-teacher)) (for-each (lambda (c) (eliza-chat-edit! focus-chat \'insert c)) (string->list "kept")))');
    await line('(wdos-lisp-teacher focus-chat)',true);
    assert.ok(!screen().includes('(*)'),'fresh offer has no selected value');
    await key('Tab');await key('Enter');
    check('disabled Choose refuses without selection or a turn',()=>{
      assert.match(screen(),/messages 0\/64/u);assert.ok(!screen().includes('ACTIVITY ('));
      assert.ok(!screen().includes('(*)'));
    });
    await key('Tab',{shiftKey:true});
    await key('ArrowDown'); // selected/focused Values, no submission
    const selected=findRow('(*) Values'),first=findRow('( ) Expressions'),third=findRow('( ) Quoting');
    const top=first-2,bottom=findRow('Arrows/Space select')+1;
    assertRadioColors(selected,[255,255,255],[0,0,0],'initial group focus');
    await pointer(1,10,first); // hover damage excludes selected/focused Values
    const before=cells(),clearBefore=clears,writeBefore=writes.length;
    await key('Tab');
    check('Tab after unrelated hover erases old group focus',
      ()=>assertRadioColors(selected,[0,0,0],[170,170,170],'Tab focus repair'));
    check('Tab repairs overlay only, with no full history clear',()=>{
      assert.equal(clears,clearBefore);
      assert.ok(writes.slice(writeBefore).every(([x,y])=>x>=4&&x<76&&y>=top&&y<bottom));
      const after=cells();
      for(let y=0;y<text.rows;y++)for(let x=0;x<text.cols;x++)
        if(x<4||x>=76||y<top||y>=bottom) assert.deepEqual(after[y][x],before[y][x]);
    });
    // Establish independently correct unfocused pixels via existing full-overlay
    // button-down path, without choosing/cancelling the offer.
    const buttons=findRow('[Choose]'),chooseX=row(buttons).indexOf('[Choose]');
    await pointer(2,chooseX,buttons,1,1);
    await pointer(4,chooseX,buttons);
    assertRadioColors(selected,[0,0,0],[170,170,170],'button-established unfocused baseline');
    await pointer(1,10,third); // restrict damage elsewhere before reverse focus
    const reverseBefore=cells(),reverseClear=clears,reverseWrites=writes.length;
    await key('Tab',{shiftKey:true});
    check('ShiftTab after unrelated hover restores group focus',
      ()=>assertRadioColors(selected,[255,255,255],[0,0,0],'ShiftTab focus repair'));
    check('ShiftTab repairs overlay only, with no full history clear',()=>{
      assert.equal(clears,reverseClear);
      assert.ok(writes.slice(reverseWrites).every(([x,y])=>x>=4&&x<76&&y>=top&&y<bottom));
      const after=cells();
      for(let y=0;y<text.rows;y++)for(let x=0;x<text.cols;x++)
        if(x<4||x>=76||y<top||y>=bottom) assert.deepEqual(after[y][x],reverseBefore[y][x]);
    });
    assert.match(row(selected),/\(\*\) Values/u,'focus transitions retain selection');
    assert.match(screen(),/messages 0\/64/u,'focus transitions never submit');
    await key('ArrowDown',{repeat:true});
    check('repeated arrows select without submitting',()=>{
      assert.match(screen(),/\(\*\) Quoting/u);assert.match(screen(),/messages 0\/64/u);
    });
    await key('End');
    const lastSelection=screen().split('\n').find(row=>row.includes('(*)'))?.trim();
    assert.ok(lastSelection,'End selects the final option');
    manager.layout(pageOf(320,144));await wait(rawReady);
    check('compact viewport keeps the selected final option visible',()=>{
      assert.ok(screen().split('\n').some(row=>row.trim()===lastSelection));
      // The overlay owns the compact status row. Final model assertions below
      // verify zero messages/trace rather than requiring hidden status pixels.
      assert.match(screen(),/\[Choose\]/u);
    });
    manager.layout(pageOf(640,300));await wait(rawReady);
    assert.ok(screen().split('\n').some(row=>row.trim()===lastSelection),'grow keeps the exact selected option');
    await key('Home');await key('ArrowDown');
    const candidate=findRow('( ) Quoting');
    await pointer(2,10,candidate,1,1);await pointer(3,0,0,1,0);
    check('drag-out primary release does not select or Choose',()=>{
      assert.match(screen(),/\(\*\) Values/u);assert.match(screen(),/messages 0\/64/u);
    });
    await key('Escape'); // explicit offer Cancel, not a pointer activation
    await wait(rawReady);keyboard.key('Escape');keyboard.release('Escape');await wait(lineReady);
    await line('(unless (and (= (eliza-chat-history-count focus-chat) 0) (string=? (eliza-chat-draft focus-chat) "kept") (= (%eliza-chat-cursor focus-chat) 4) (not (eliza-chat-trace focus-chat))) (error "focus repaint changed chat"))');
    assert.equal(text.consoleScreenActive,false,'normal exit releases screen');
    if(failures.length) throw new AggregateError(failures,'choice outer-focus damage regressions');
    console.log('Compiled Node 80x25: both outer-focus RGB repairs, overlay-only writes, preserved selection/draft/cursor and zero messages/trace pass; no timing oracle');
  } finally {
    for(const port of ports)port.terminate();
    if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runChoiceFocusChecks();

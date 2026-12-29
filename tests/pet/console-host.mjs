/** Headless compiled console with a synthetic keyboard; no personal home. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function checkLab(runtime,files,suite='console') {
 const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
 const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
   {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
   {APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
   'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
   'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
   'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs'].map(load));
 const vfs=createRoot();assert.equal(seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(runtime,p),'utf8')]),...Object.entries(files)]).failed,0);
 const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],scopes=[];
 manager.registerType(1,o=>new SolidColorDisplay(o));
 manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
 manager.reset({3:2,7:1});const size=(w,h)=>manager.layout(pageOf(w*8,h*12));size(80,25);
 const text=manager.display(3),take=text.saveConsoleScreen.bind(text),release=text.restoreConsoleScreen.bind(text);
 text.saveConsoleScreen=(...args)=>{assert.equal(text.consoleScreenActive,false);const r=take(...args);scopes.push('take');return r;};
 text.restoreConsoleScreen=(...args)=>{const r=release(...args);scopes.push('release');return r;};
 const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
   runtime:new Uint8Array(readFileSync(resolve(runtime,'assets/wasm/wdos-runtime.wasm'))),
   compiler:new Uint8Array(readFileSync(resolve(runtime,'assets/wasm/wdos-compiler.wasm'))),
   spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;}});
 const removed=[];
 if(suite==='console-break'||suite==='console-fault'){
   const view=vfs.userView.bind(vfs);
   vfs.userView=opts=>{
     const fs=view(opts),remove=fs.remove.bind(fs);
     fs.remove=path=>{removed.push(path);return remove(path);};return fs;
   };
 }
 const machine=new Machine({terminal:text,kernel,vfs});
 const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
 const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
 const line=()=>text.inputActive&&text.consoleInput.line!==null;
 const raw=()=>text.consoleScreenActive&&text.consoleInput.selection===2;
 const wait=async pred=>{const deadline=Date.now()+60000;do{machine.tick();await new Promise(r=>setTimeout(r,1));if(pred())return;}while(Date.now()<deadline);throw Error(screen());};
 const key=k=>{keyboard.key(k);keyboard.release(k);};
 async function command(s,until=line){await wait(line);for(const c of s)key(c);key('Enter');await wait(until);}
 const snapshot=()=>JSON.stringify(Array.from({length:text.rows},(_,y)=>Array.from({length:text.cols},(_,x)=>[text.cell(x,y),text.getCellColor(x,y)])));
 try {
  machine.boot();await wait(line);
  await command('(require "/home/pet/console.lisp")');assert.deepEqual(scopes,[]);assert.doesNotMatch(screen(),/error:/u);
  await command('(load "/home/tests/pet/test-survival.lisp")');
  const launch='(begin (console-clear!) (console-write-at! 0 0 "PRIOR") (set-console-position! 0 8) (define result (pet-lab-run 42 survival-config)))';
  const paused=()=>raw()&&row(0).includes('PAUSED')&&row(24).includes('Quit');
  if(suite==='console-input'){
    await command('(load "/home/tests/pet/test-console-replay.lisp")');
    await command('(load "/home/tests/pet/console-noise.lisp")');
    // Keep cursor output separate from the cell surface during scripted input.
    for(const expr of ['(replay-begin 80 25 #t)','(noise-start)','(noise-finish)']){
      await command(`(begin (with-output-to-string (lambda () ${expr})) (display "TURN-OK"))`);
      assert.ok(screen().includes('TURN-OK')&&!screen().includes('error:'),screen());
    }
    await command('(define noisy-state (car (replay-status)))');
    await command('(unless (pet-simulation-close! replay-sim) (error "noise close"))');
    await command('(define comparison (call-with-pet-simulation 42 survival-config (lambda (s) (pet-simulation-step! s 1) (pet-simulation-state s))))');
    await command('(write (list (quote NOISE) (equal? comparison noisy-state) (ui-done? replay-app) (null? (directory-list "/tmp"))))');
    assert.match(screen(),/\(NOISE #t #t #t\)/u);
    console.log('PET_CONSOLE noise: real pointer menu Run/Step, recovery/resize/Q priority, deadline cancel, modal and redraw state matched');
    return;
  }
  if(suite==='console-break'){
    await command('(load "/home/tests/pet/test-console-break.lisp")');
    await command('(define uninterrupted (break-control))');
    assert.doesNotMatch(screen(),/error:/u);
    let frames=0;
    const dispatch=machine.host.syscall.bind(machine.host);
    machine.host.syscall=(op,...args)=>{if(op===SYSCALL.wait_frame)frames++;return dispatch(op,...args);};
    const input=text.consoleInput;
    const ready=t=>paused()&&row(0).includes('READY')&&row(1).includes(`Tick ${t} `);
    const dirs=()=>removed.filter(p=>/^\/tmp\/pet-m2-\d+$/u.test(p)).length;
    assert.equal(dirs(),1);
    let control;
    for(const mode of ['control','continue','abort']){
      const prior=dirs();
      await command(`(break-launch ${mode==='control'?'#f':'#t'})`,()=>ready(0));
      const epoch=input.epoch;
      key('s');
      if(mode!=='control'){
        await wait(()=>row(23).startsWith('IN-PHYSIOLOGY')||line());
        assert.ok(raw());assert.match(row(1),/Tick 0\b/u);
        assert.ok(machine.interrupt());await wait(line);
        assert.match(screen(),/continue .*abort/u);
        if(mode==='continue'){
          const old=input.line;size(40,18);size(80,25);
          await wait(()=>line()&&input.line!==old&&input.selection===0&&text.cols===80&&text.rows===25&&screen().includes('continue'));
          await command('continue',()=>raw()&&input.epoch!==epoch);
        }else await command('abort');
      }
      if(mode!=='abort'){
        await wait(()=>ready(1)&&text.cell(18,7)==='@'&&!row(23).includes('IN-PHYSIOLOGY'));
        // Compare only a completed grid after the toolkit drawing barrier.
        const n=frames;await wait(()=>frames>n);
        assert.ok(ready(1));
        if(mode==='control')control=snapshot();else assert.equal(snapshot(),control);
        key('q');await wait(line);
      }
      assert.equal(input.selection,0);assert.equal(text.consoleScreenActive,false);
      assert.ok(row(0).startsWith('PRIOR'),screen());assert.equal(dirs(),prior+1);
      const result=mode==='abort'?'(not break-result)':'(equal? break-result uninterrupted)';
      await command(`(write (list (quote VERIFIED) break-hits break-published ${result} (null? (directory-list "/tmp"))))`);
      assert.ok(screen().includes(`(VERIFIED 1 ${mode==='abort'?1:2} #t #t)`),screen());
      console.log(`PET_CONSOLE debugger ${mode}: one physiology entry, ${mode==='abort'?'no returned state':'exact headless state'}, one owned directory released`);
    }
    assert.deepEqual(scopes,Array(3).fill(['take','release']).flat());return;
  }
  if(suite==='console-fault'){
    const dirs=()=>removed.filter(p=>/^\/tmp\/pet-m2-\d+$/u.test(p)).length;
    const mark=label=>console.log('PET_CONSOLE fault stage',label,Math.round(performance.now()));
    mark('loaded');
    const diagnostic=()=>raw()&&screen().includes('Q Quit')&&screen().includes('LOCKED');
    let presents=0;
    const dispatch=machine.host.syscall.bind(machine.host);
    machine.host.syscall=(op,...args)=>{if(op===SYSCALL.wait_frame)presents++;return dispatch(op,...args);};
    const painted=async()=>{const n=presents;await wait(()=>presents>n||line());assert.ok(diagnostic(),screen());};
    const expectFault=async()=>{await wait(()=>diagnostic()||line());await painted();};
    const checkExit=async (name,ack='q')=>{
      // Esc is ordinary input, unlike priority Q. Let the initial recovery
      // batch finish before testing a fresh acknowledgment.
      if(ack==='Escape'){
        const owner=text.consoleInput;
        mark('pending recovery '+Boolean(owner.recovery));
        await wait(()=>raw()&&owner.recovery===null&&owner.general.length===0);await painted();
      }
      mark('ack '+ack+' '+name);key(ack);await wait(line);mark('caller restored');assert.equal(text.consoleInput.selection,0);
      assert.ok(row(0).startsWith('PRIOR'));assert.match(screen(),new RegExp(name));
      await command('(unless (null? (directory-list "/tmp")) (error "fault residue"))');
      assert.doesNotMatch(screen(),/error:/u);
    };
    const start='(begin (console-clear!) (console-write-at! 0 0 "PRIOR") (set-console-position! 0 8) ';
    await command(start+'(guard (e (else (display (error-object-message e)))) (parameterize ((%pet-test-point (lambda (p) (when (eq? p (quote physiology)) (error "TICK-PRIMARY"))))) (pet-lab-run 42 survival-config))))',paused);
    key('s');await expectFault();
    assert.match(screen(),/Last verified UI tick: 0/);assert.match(screen(),/Attempted tick: 1/);
    assert.match(screen(),/Stage: physiology/);assert.match(screen(),/Pending: model-step/);
    key('s');key(' ');key('F10');key('Enter');size(40,12);
    await wait(()=>diagnostic()&&screen().includes('Pending: model-step'));
    assert.match(screen(),/Last verified UI tick: 0/);await checkExit('TICK-PRIMARY');assert.equal(dirs(),1);
    size(80,25);
    for(const ack of ['q','Escape']){
      mark('invalid open '+ack);
      await command(start+'(guard (e (else (display (error-object-message e)))) (pet-lab-run 42 #f)))',()=>diagnostic()||line());
      await painted();assert.match(screen(),/Acquisition failed/);assert.doesNotMatch(screen(),/tick 0/i);
      await checkExit('pet: invalid world configuration keys',ack);assert.equal(dirs(),1);
    }
    mark('load lost fixture');await command('(load "/home/tests/pet/test-console-fault.lisp")');
    await command(start+'(guard (e (else (display (error-object-message e)))) (lab-test-lost survival-config)))',paused);
    key('s');await expectFault();
    assert.match(screen(),/Interrupted - completion uncertain/);
    assert.match(screen(),/Last verified UI tick: 0/);assert.match(screen(),/Partial model tick: 1/);
    for(const label of ['Attempted tick','Stage','Applied','Pending'])assert.ok(screen().includes(label+': unknown'));
    mark('lost receipt');
    const locked=snapshot();
    for(const k of ['s',' ','F10','Enter','Escape']){key(k);await painted();assert.equal(snapshot(),locked);}
    keyboard.blur();keyboard.focus();await painted();await painted();assert.equal(snapshot(),locked);
    size(40,12);await wait(()=>diagnostic()&&row(2).includes('Interrupted'));await painted();
    // Resize and ordinary input in one batch discard the ordinary command.
    // The previous full-size frame has the same heading. Require delivery,
    // then a later paint barrier and the compact body before fresh input.
    await wait(()=>raw()&&text.cols===40&&text.rows===12&&text.consoleInput.recovery===null&&text.consoleInput.general.length===0);
    await painted();assert.match(row(2),/Interrupted/u);assert.match(row(10),/Partial hunger/u);
    const narrow=snapshot();key('ArrowDown');await wait(()=>row(2).includes('Last verified'));await painted();
    const scrolled=snapshot();assert.ok(scrolled!==narrow);
    size(39,11);await wait(()=>row(0).includes('Resize'));
    size(40,12);await wait(()=>diagnostic()&&row(2).includes('Last verified'));await painted();assert.ok(snapshot()===scrolled);
    size(80,25);await wait(()=>diagnostic()&&row(2).includes('Interrupted'));await painted();assert.ok(snapshot()===locked);
    key('s');await painted();await checkExit('LOST-RECEIPT');assert.equal(dirs(),2);
    console.log('PET_CONSOLE fault: lost receipt, live M2, one step, unknown fields, no replay after recovery');
    await command(launch,paused);assert.match(row(1),/Tick 0\b/);key('q');await wait(line);
    assert.equal(dirs(),3);
    // One actual rejected display batch. WDOS turns a failed cell into a
    // refused draw at its next barrier. Do not fake a VM error or press Q.
    for(const duringFault of [false,true]){
      mark('paint '+duringFault);
      const before=dirs();
      const body=duringFault?'(parameterize ((%pet-test-point (lambda (p) (when (eq? p (quote physiology)) (error "PAINT-PRIMARY"))))) (pet-lab-run 42 survival-config))':'(pet-lab-run 42 survival-config)';
      await command(start+'(guard (e (else (display "PROPAGATED:") (display (error-object-message e)))) '+body+'))',paused);
      const frame=presents;await wait(()=>presents>frame);
      const cell=text.setConsoleCell.bind(text);let rejected=0;
      text.setConsoleCell=(...args)=>{
        if(raw()&&!rejected){rejected++;throw Error('fixture rejected one display cell');}
        return cell(...args);
      };
      try {
        if(duringFault)key('s');else {keyboard.blur();keyboard.focus();key('s');}
        await wait(line);
      } finally {text.setConsoleCell=cell;}
      assert.equal(rejected,1);assert.equal(dirs(),before+1);
      assert.ok(row(0).startsWith('PRIOR'));assert.equal(text.consoleInput.selection,0);
      assert.match(screen(),duringFault?/PROPAGATED:PAINT-PRIMARY/u:/PROPAGATED:.*console/iu);
      await command('(write (list (quote PAINT-CLEAN) (null? (directory-list "/tmp"))))');
      assert.match(screen(),/\(PAINT-CLEAN #t\)/u);
    }
    console.log('PET_CONSOLE fault: rejected recovery draw unwound; rejected diagnostic draw preserved primary');
    const beforeCombined=dirs();
    await command(start+'(lab-test-combined survival-config))',paused);
    key('s');await expectFault();
    assert.match(screen(),/Stage: receipt/);assert.match(screen(),/Partial model tick: 1/);
    assert.match(screen(),/Last verified UI tick: 0/);assert.equal(dirs(),beforeCombined);
    key('q');await wait(line);assert.equal(text.consoleInput.selection,0);
    assert.ok(row(0).startsWith('PRIOR'));assert.match(screen(),/BOTH-RETAINED/u);
    assert.equal(dirs(),beforeCombined+1);assert.ok(!removed.includes('/tmp/pet-m2-0/keep'));
    assert.deepEqual(scopes,Array(8).fill(['take','release']).flat());
    console.log('PET_CONSOLE fault: receipt plus cleanup errors retained, one directory attempt per acquisition, foreign file preserved');
    console.log('PET_CONSOLE fault: partial physiology, compact lock, primary propagation, failed open and clean reopen passed');
    return;
  }
  await command(launch,paused);assert.match(row(1),/Tick 0\b/);assert.match(screen(),/BELIEFS/);
  assert.equal(text.cell(0,2).charCodeAt(0),201);assert.equal(text.cell(18,8),'@');
  assert.equal(text.cell(16,8),'%');assert.equal(text.cell(20,8),'=');
  assert.equal(text.cell(12,6).charCodeAt(0),178);assert.match(screen(),/Hunger.*200/);
  const before=snapshot();key('v');await wait(()=>paused()&&screen().includes('WORLD TRUTH'));
  key('v');await wait(()=>paused()&&snapshot()===before);
  key('a');await wait(()=>paused()&&text.cell(12,6)==='#');key('a');await wait(()=>paused()&&snapshot()===before);
  assert.ok(machine.interrupt());await wait(line);assert.match(screen(),/continue .*abort/u);
  await command('continue',()=>paused()&&snapshot()===before);
  // Measure completed input turns, not arbitrary worker wait syscalls.
  {
    const inp=text.consoleInput,read=inp.readGeneral.bind(inp),dispatch=machine.host.syscall.bind(machine.host);
    let reads=0,turns=0;
    inp.readGeneral=(...args)=>{reads++;return read(...args);};
    machine.host.syscall=(op,...args)=>{if(op===SYSCALL.wait_frame&&reads){turns++;reads=0;}return dispatch(op,...args);};
    const settle=async()=>{const n=turns;await wait(()=>turns>=n+3&&inp.general.length===0&&inp.recovery===null);};
    const bg=(x,y)=>text.getCellColor(x,y).bg;
    const blue=bg(1,1),gray=bg(1,24);assert.notDeepEqual(blue,gray);
    for(const [w,h,l,u] of [[120,40,58,24],[100,31,48,18],[95,32,46,19],[79,25,38,14],[80,24,39,14],[40,12,19,8]]){
      size(w,h);await settle();
      assert.match(row(0),/BELIEFS/);assert.match(row(1),/Seed 42.*Tick 0|S42.*T0/);
      assert.match(row(h-1),/Q Quit/);assert.match(screen(),/Hunger +[^\n]*200/);
      for(let x=0;x<w;x++){assert.deepEqual(bg(x,1),blue);assert.deepEqual(bg(x,h-1),gray);}
      if(w>=80){assert.equal(text.cell(l-1,2).charCodeAt(0),187);assert.equal(text.cell(l,2).charCodeAt(0),201);
        assert.equal(text.cell(w-1,u+1).charCodeAt(0),188);}
      if(h-3-u>=8){assert.match(row(2+u),/EVIDENCE/);assert.equal(text.cell(w-1,h-2).charCodeAt(0),188);}
      else assert.match(row(2+u),/Decision/);
    }
    key(' ');await settle();assert.match(row(0),/RUNNING/);
    key('F10');await settle();assert.match(screen(),/Step once/);assert.match(row(0),/PAUSED/);
    key('Escape');await settle();
    key('i');await settle();assert.match(screen(),/Organism/);const top=snapshot();
    key('ArrowDown');await settle();const scrolled=snapshot();assert.notEqual(scrolled,top);
    size(39,11);await settle();assert.match(row(0),/Resize/);
    size(40,12);await settle();assert.equal(snapshot(),scrolled);
    size(100,48);await settle();assert.match(row(2),/Position/);
    size(40,12);await settle();assert.equal(snapshot(),top);
    key('Escape');await settle();size(80,25);await settle();assert.equal(snapshot(),before);
    inp.readGeneral=read;machine.host.syscall=dispatch;
    console.log('PET_CONSOLE dock: six grids, full-width bars, pane edges and frozen inspector scroll passed');
  }
  size(40,12);await wait(()=>raw()&&row(11).includes('Quit')&&row(0).includes('BELIEFS'));
  size(39,11);await wait(()=>raw()&&row(0).includes('Resize'));key('s');
  size(80,25);await wait(()=>paused()&&snapshot()===before);
  await wait(()=>raw()&&text.consoleInput.general.length===0&&text.consoleInput.recovery===null&&row(0).includes('READY'));
  key('s');await wait(()=>paused()&&row(1).includes('Tick 1 ')&&text.cell(18,7)==='@');
  assert.notEqual(text.cell(18,8),'@');key('q');await wait(line);
  assert.ok(row(0).startsWith('PRIOR'));assert.equal(text.consoleInput.selection,0);
  await command(`(unless (and (= (cdr (assq 'tick (cdr (assq 'model result)))) 1) (null? (directory-list "/tmp"))) (error "lab state or cleanup"))`);
  assert.doesNotMatch(screen(),/error:/u);
  await command(launch,paused);assert.ok(machine.interrupt());await wait(line);await command('abort');
  assert.ok(row(0).startsWith('PRIOR'));assert.equal(text.consoleInput.selection,0);
  await command('(unless (null? (directory-list "/tmp")) (error "abort residue"))');assert.doesNotMatch(screen(),/error:/u);
  assert.deepEqual(scopes,['take','release','take','release']);
  // A fresh launch exercises the live keyboard path, not a host simulation.
  await command(launch,paused);
  const tick=()=>Number(row(1).match(/Tick (\d+) /u)?.[1]??-1);
  // Observe completed turns, not partial paints or wall-clock delays.
  const syscall=machine.host.syscall.bind(machine.host),input=text.consoleInput;
  const read=input.readGeneral.bind(input);
  let reads=0;
  input.readGeneral=(...args)=>{reads++;return read(...args);};
  const frames=[],backlog=()=>{
    keyboard.blur();keyboard.focus();
    for(let j=0;j<37;j++)key('s');
  };
  // Drain the first tail normally. Restart recovery during the second tail.
  const actions=[backlog,()=>{},backlog];
  for(const k of ['s',' ','Enter']) actions.push(()=>{
    if(k==='s'){keyboard.blur();keyboard.focus();}
    keyboard.key(k);
  },()=>{},()=>keyboard.key(k,{repeat:true}),()=>keyboard.release(k));
  // Inject synchronously at the wait boundary, before the worker resumes.
  machine.host.syscall=(op,...args)=>{
    if(op===SYSCALL.wait_frame&&reads>0&&frames.length<=actions.length+1){
      const frame={reads,left:input.general.length,label:row(0),tick:tick()};
      reads=0;actions[frames.length]?.();frame.queued=input.general.length;frames.push(frame);
    }
    return syscall(op,...args);
  };
  await wait(()=>frames.length===actions.length+2);
  machine.host.syscall=syscall;input.readGeneral=read;
  console.log('PET_CONSOLE fence',JSON.stringify(frames.map(f=>[f.reads,f.left,f.queued,f.label.includes('RECOVERING'),f.tick])));
  for(const index of [0,2]){
    assert.equal(frames[index].queued,74);
    assert.equal(frames[index+1].left,11);assert.equal(frames[index+1].reads,64);
  }
  assert.equal(frames[2].reads,12); // eleven stale events and the empty read
  for(const index of [5,9,13])assert.equal(frames[index].reads,1); // empty while held
  for(const [i,frame] of frames.entries()){
    assert.equal(frame.tick,0);
    if(i!==1&&i!==3)assert.equal(frame.left,0);
    if(i>0&&i<=actions.length)assert.match(frame.label,/RECOVERING/);
  }
  assert.match(frames.at(-1).label,/PAUSED.*READY/);assert.equal(snapshot(),before);
  console.log('PET_CONSOLE recovery: two 74-event queues, focus loss during drain, held S/Space/Enter, repeats and releases stayed at zero');
  key('F10');await wait(()=>screen().includes('Step once'));assert.equal(tick(),0);
  key('ArrowDown');key('Enter');await wait(()=>paused()&&tick()===1&&!screen().includes('Step once'));
  key('i');await wait(()=>screen().includes('Organism / traits'));
  key('ArrowRight');await wait(()=>screen().includes('Observations'));
  key('Escape');await wait(()=>paused()&&tick()===1);
  key('f');await wait(()=>paused()&&row(1).includes('Fast'));
  key(' ');await wait(()=>row(0).includes('RUNNING')&&tick()>=2);
  key(' ');await wait(()=>paused());const held=tick();assert.ok(held>=2);
  key('F1');await wait(()=>screen().includes('Lab help'));key('Escape');
  await wait(()=>paused()&&!screen().includes('Lab help'));assert.equal(tick(),held);
  key('i');await wait(()=>screen().includes('Organism / traits'));key('q');await wait(line);
  assert.equal(text.consoleInput.selection,0);assert.ok(row(0).startsWith('PRIOR'));
  assert.deepEqual(scopes,['take','release','take','release','take','release']);
  console.log('PET_CONSOLE clock: menu Step, inspector, speed, Run/Pause, help, overlay Quit passed');
  console.log('PET_CONSOLE: compiled quiet import, glyphs, perspectives, recovery, resize, step, Quit and Abort passed');
 } finally {for(const p of ports)p.terminate();if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);}
}

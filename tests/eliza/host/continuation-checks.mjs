/** Phase26 raw-wait diagnosis. Real compiled VM; copied bounded host receipts only.
 * No FD reset, swallowed busy reply, altered VM budget or personal filesystem.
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

export async function runContinuationChecks({rounds=6}={}) {
  assert.ok(Number.isInteger(rounds)&&rounds>=1&&rounds<=24,'bounded rounds');
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{COG_LIBRARY},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  const artifact=mkdtempSync('/tmp/opencode/eliza-phase26-continuation-');
  const runtime=readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'));
  const compiler=readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'));
  const sources=readElizaSources();
  const libraries=COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]);
  const evidence={host:process.platform,node:process.version,runtime:sha(runtime),compiler:sha(compiler),
    probe:sha(readFileSync(fileURLToPath(import.meta.url))),
    hostSources:Object.fromEntries(['src/input/console.js','src/os/host.js','src/os/terminal-control.js',
      'src/wasm/repl-worker-kernel.js','src/display/text.js'].map(name=>[name,sha(readFileSync(resolve(WDOS,name)))])),
    sources:Object.fromEntries(Object.entries(sources).map(([name,text])=>[name,sha(text)])),
    libraries:Object.fromEntries(libraries.map(([name,text])=>[name,sha(text)])),
    rounds:[],trace:[],failure:null};
  const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],vfs=createRoot();
  manager.registerType(1,options=>new SolidColorDisplay(options));
  manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
  manager.reset({3:2,7:1});manager.layout(pageOf(640,300));
  const text=manager.display(3),owner=text.consoleInput;
  seedRoot(vfs,[...libraries,...Object.entries(sources).map(([name,value])=>['/home/nlp/eliza/'+name,value]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'].map(name=>
      ['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')])]);
  let lifecycle='',lineEpoch=0,eventEpoch=0,control=null,phase='boot';
  const snapshot=()=>({phase,lifecycle,lineEpoch,eventEpoch,selection:owner.selection,
    pending:owner.pending?.kind??null,queued:owner.general.length,recovery:owner.recovery?.reason??null,
    screenActive:text.consoleScreenActive,control:control&&Array.from(control)});
  const note=(kind,detail={})=>{
    evidence.trace.push({kind,...snapshot(),...detail});
    if(evidence.trace.length>1600)evidence.trace.shift();
  };
  const read=owner.readGeneral.bind(owner);
  owner.readGeneral=(...args)=>{
    eventEpoch++;note('event-read',{timeout:args[0],capacity:args[1]});
    try {
      const result=read(...args);
      if(result instanceof Promise)result.then(()=>note('event-resolved'),error=>note('event-rejected',{error:String(error)}));
      return result;
    } catch(error) {note('event-threw',{error:String(error)});throw error;}
  };
  const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,runtime:new Uint8Array(runtime),
    compiler:new Uint8Array(compiler),onReplState:state=>{lifecycle=state;note('lifecycle');},
    spawn:()=>{
      const port=spawnNodeWorker();ports.push(port);
      return {terminate:()=>port.terminate(),post:message=>{
        if(message.type==='start')control=message.control;port.post(message);
      },listen:handler=>port.listen(message=>{
        if(message.type==='call'&&message.number===SYSCALL.read_line){lineEpoch++;note('line-read',{args:message.args});}
        if(message.type==='call'&&message.number===SYSCALL.control&&message.args?.[1]===30)
          note('worker-event-call',{args:message.args,prefix:Array.from(message.payload?.slice(0,32)??[])});
        handler(message);
      })};
    }});
  const machine=new Machine({terminal:text,kernel,vfs});
  const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
  const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
  const lineReady=()=>text.inputActive&&owner.line!==null;
  const rawReady=()=>owner.selection===2&&owner.pending?.kind==='general'&&owner.general.length===0&&owner.recovery===null;
  const wait=async predicate=>{
    const deadline=performance.now()+30000;
    do {machine.tick();await new Promise(resolve=>setImmediate(resolve));if(predicate())return;}
    while(performance.now()<deadline);
    throw new Error('continuation fixture did not settle: '+JSON.stringify(snapshot())+'\n'+screen());
  };
  const line=async(source,toRaw=false)=>{
    await wait(lineReady);const before=lineEpoch,events=eventEpoch;note('submit-line',{source});
    for(const c of source){keyboard.key(c);keyboard.release(c);}
    keyboard.key('Enter');keyboard.release('Enter');
    await wait(()=>toRaw?eventEpoch>events&&rawReady():lineEpoch>before&&lineReady());
    assert.ok(!/error: (?!interrupted)/u.test(screen()),screen());
  };
  const key=async(name)=>{
    await wait(rawReady);const before=eventEpoch;
    keyboard.key(name);keyboard.release(name);
    await wait(()=>eventEpoch>before&&rawReady());
  };
  const interrupt=async()=>{
    const before=lineEpoch;note('interrupt-before');assert.equal(machine.interrupt(),true);note('interrupt-after');
    await wait(()=>lineEpoch>before&&lineReady()&&lifecycle==='debugger-input');
    assert.ok(text.consoleScreenActive,'debugger suspends, not unwinds, the screen');
  };
  try {
    machine.boot();await wait(lineReady);
    await line('(require "/home/nlp/eliza/app/teacher.lisp")');
    await line('(require "/home/nlp/eliza/integrations/sentiment.lisp")');
    await line('(begin (console-clear!) (console-write-at! 0 0 "DIAGNOSIS PRIOR") (set-console-position! 0 10) (define diagnosis-teacher (make-wdos-lisp-teacher)) (%eliza-chat-submit-source! diagnosis-teacher "demo expressions") (for-each (lambda (c) (eliza-chat-edit! diagnosis-teacher \'insert c)) (string->list "kept draft")))');
    for(let i=0;i<rounds;i++) {
      phase='round '+i;
      await line('(begin (console-clear!) (console-write-at! 0 0 "DIAGNOSIS PRIOR") (set-console-position! 0 10))');
      await line('(wdos-lisp-teacher diagnosis-teacher)',true);
      assert.match(screen(),/kept draft/u);
      const boundary=['idle','queued-release','queued-recovery'][i%3];
      if(boundary==='queued-release'){keyboard.key('ArrowLeft');keyboard.release('ArrowLeft');}
      if(boundary==='queued-recovery'){keyboard.blur();keyboard.focus();}
      await interrupt();
      await line(`(define diagnosis-result-${i} (+ 2 (* 3 4)))`);
      await line('continue',true);
      assert.match(screen(),/kept draft/u,'continue retains the document');
      await key('ArrowRight');
      await interrupt();await line('abort');
      assert.equal(owner.selection,0);assert.equal(text.consoleScreenActive,false);
      assert.equal(row(0).slice(0,15),'DIAGNOSIS PRIOR','abort restores caller');
      await line(`(unless (and (= diagnosis-result-${i} 14) (= (eliza-chat-history-count diagnosis-teacher) 2) (string=? (eliza-chat-draft diagnosis-teacher) "kept draft") (= (cdr (assq 'turns (eliza-sentiment-stats (eliza-chat-session diagnosis-teacher)))) 0)) (error "diagnosis model changed"))`);
      evidence.rounds.push({index:i,boundary,after:snapshot()});
    }
    phase='fresh attach/exit';await line('(wdos-lisp-teacher diagnosis-teacher)',true);
    const before=lineEpoch;keyboard.key('Escape');keyboard.release('Escape');
    await wait(()=>lineEpoch>before&&lineReady());
    assert.equal(owner.selection,0);assert.equal(text.consoleScreenActive,false);
    assert.equal(evidence.trace.filter(e=>e.kind==='event-threw').length,0,'no second raw reader');
    console.log(`Phase26 continuation: ${rounds} compiled teacher arithmetic/Continue/Abort cycles; idle, queued-release and queued-recovery boundaries; retained history/draft/score and caller/input restoration pass. Not a historical root-cause proof.`);
  } catch(error) {
    evidence.failure={message:String(error),snapshot:snapshot(),screen:screen()};throw error;
  } finally {
    writeFileSync(resolve(artifact,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');
    console.log('Phase26 continuation receipts: '+resolve(artifact,'evidence.json'));
    for(const port of ports)port.terminate();
    if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
  }
  return {artifact,rounds:evidence.rounds.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runContinuationChecks();

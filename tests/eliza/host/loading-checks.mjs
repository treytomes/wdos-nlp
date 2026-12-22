/** Production cold startup log, before imports; isolated memory, no personal UI. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
function expertFiles(directory=resolve(PROJECT,'nlp/expert'),virtual='/home/nlp/expert'){
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const path=resolve(directory,entry.name),name=virtual+'/'+entry.name;
    return entry.isDirectory()?expertFiles(path,name):
      /\.(?:lisp|kb)$/u.test(entry.name)?[[name,readFileSync(path,'utf8')]]:[];
  });
}
export async function runLoadingChecks(){
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},{MemoryProvider},
    {COG_LIBRARY},{APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
    'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
    'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','src/fs/root.js','src/fs/seed.js',
    'src/fs/providers/memory.js','src/cog/kernel.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
  ].map(load));
  for(const cancel of [false,true]){
    const keyboard=makeKeyboard(),manager=new DisplayManager(),home=new MemoryProvider(),ports=[];
    const vfs=createRoot({home});
    manager.registerType(1,o=>new SolidColorDisplay(o));
    manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,300));
    const text=manager.display(3);
    seedRoot(vfs,[
      ...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')]),
      ...Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,s]),
      ...expertFiles(),
      ...expertFiles(resolve(PROJECT,'nlp/eliza/domains'),'/home/nlp/eliza/domains'),
      ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
        .map(p=>['/home/nlp/vader/'+p,readFileSync(resolve(PROJECT,'nlp/vader',p),'utf8')]),
    ]);
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const opens=[],scopes=[];let armed=false,blocked=false,release;
    const open=home.open.bind(home),take=text.saveConsoleScreen.bind(text),restore=text.restoreConsoleScreen.bind(text);
    text.saveConsoleScreen=(...args)=>{const r=take(...args);scopes.push('take');return r;};
    text.restoreConsoleScreen=(...args)=>{const r=restore(...args);scopes.push('release');return r;};
    home.open=(path,...args)=>{
      if(armed&&path==='/nlp/eliza/core/eliza.lisp'){
        assert.ok(text.consoleScreenActive,'progress owns presentation BEFORE core import');
        assert.equal(text.consoleInput.selection,2);
        assert.ok(screen().includes('Loading ELIZA core'),'real log delivered BEFORE module open');
        opens.push('core-before-import');
      }
      if(armed&&path==='/nlp/vader/vader.lisp'){
        assert.ok(screen().includes('Loading VADER library'),'log delivered BEFORE lexicon work');
        opens.push('vader-before-import');
        if(cancel&&!blocked){
          blocked=true;
          return new Promise(resolve=>{release=()=>{release=undefined;resolve(open(path,...args));};});
        }
      }
      return open(path,...args);
    };
    const kernel=createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
    });
    const machine=new Machine({terminal:text,kernel,vfs});
    const ready=()=>text.inputActive&&text.consoleInput.line!==null;
    const raw=()=>text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null&&screen().includes('F10 menu');
    const wait=async predicate=>{
      const end=Date.now()+60000;
      do{machine.tick();await new Promise(r=>setImmediate(r));if(predicate())return;}while(Date.now()<end);
      throw new Error('loading fixture did not settle:\n'+screen());
    };
    const enter=source=>{
      for(const c of source){keyboard.key(c);keyboard.release(c);}
      keyboard.key('Enter');keyboard.release('Enter');
    };
    try{
      machine.boot();await wait(ready);
      enter('(begin (console-clear!) (console-write-at! 0 0 "BOOT PRIOR") (set-console-position! 0 8))');
      await wait(ready);armed=true;
      enter('(run-file "/home/nlp/eliza")');
      if(cancel){
        await wait(()=>blocked);
        assert.equal(text.consoleScreenActive,true);assert.equal(text.consoleInput.selection,2);
        keyboard.key('Escape');keyboard.release('Escape');
        release();await wait(ready);
        assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
        assert.equal(row(0).slice(0,10),'BOOT PRIOR');
        assert.deepEqual(scopes,['take','release'],'Cancel closes prep and never launches Chat');
        assert.ok(!screen().includes('Goodbye.'),'Cancel is not a scored/chat farewell');
      }else{
        await wait(raw);
        assert.ok(screen().includes('messages 0/64'),'loading is not chat history');
        assert.ok(screen().includes('Turns: 0'),'loading is not sentiment input');
        assert.ok(!screen().includes('ELIZA - preparing'),'normal chat replaces loading screen');
        assert.deepEqual(scopes.slice(0,3),['take','release','take'],'prep closes BEFORE Chat starts');
        keyboard.key('Escape');keyboard.release('Escape');await wait(ready);
        assert.deepEqual(scopes,['take','release','take','release']);
        assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
        assert.equal(row(0).slice(0,10),'BOOT PRIOR');
      }
      assert.deepEqual(opens,['core-before-import','vader-before-import']);
      assert.ok(!screen().includes('error:'),screen());
      console.log(`Compiled cold startup: visible core/VADER stages, ${cancel?'Escape cancellation':'sequential loading/Chat scopes and zero history/scoring'}, caller/input restoration pass`);
      const count=scopes.length;
      enter('(begin (define loading-calls 0) (unless (= 42 (eliza-with-loading (lambda (log) (set! loading-calls (+ loading-calls 1)) (log "Disabled") 42) #f)) (error "disabled return")) (unless (= loading-calls 1) (error "disabled repeats")) (display "LOADING DISABLED OK"))');
      await wait(()=>ready()&&screen().includes('LOADING DISABLED OK'));
      assert.equal(scopes.length,count,'disabled preparation acquires no screen');
      enter('(begin (set! loading-calls 0) (unless (guard (e ((error-object? e) #t)) (eliza-with-loading (lambda (log) (set! loading-calls (+ loading-calls 1)) (log "Failure fixture") (error "expected preparation failure")) #t) #f) (error "failure swallowed")) (unless (= loading-calls 1) (error "failure replayed")) (display "LOADING FAILURE OK"))');
      await wait(()=>ready()&&screen().includes('LOADING FAILURE OK'));
      assert.deepEqual(scopes.slice(count),['take','release'],'failure releases screen without retry');
      assert.equal(text.consoleScreenActive,false);assert.equal(text.consoleInput.selection,0);
      console.log('Compiled loading: disabled single-call return and preparation-error cleanup/no replay pass');
    }finally{
      if(release&&blocked)release();
      for(const p of ports)p.terminate();
      if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
    }
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runLoadingChecks();

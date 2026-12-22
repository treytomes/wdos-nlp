/** Isolated Chromium fixture, not the personal app or an OS certification card. */
import {createDisplaySystem,loadFontAtlas} from '/src/display/index.js';
import {Machine,SYSCALL} from '/src/os/index.js';
import {createReplWorkerKernel} from '/src/wasm/repl-worker-kernel.js';
import {createRoot} from '/src/fs/root.js';
import {seedRoot} from '/src/fs/seed.js';

async function main() {
  if(!crossOriginIsolated)throw new Error('Fixture must be served with COOP/COEP');
  const data=await(await fetch('/phase26-files.json')).json();
  const [atlas,runtime,compiler]=await Promise.all([loadFontAtlas(),
    fetch('/assets/wasm/wdos-runtime.wasm').then(r=>r.arrayBuffer()),
    fetch('/assets/wasm/wdos-compiler.wasm').then(r=>r.arrayBuffer())]);
  const screen=createDisplaySystem({atlas}),text=screen.text;
  if(!text)throw new Error('Missing native text display');
  text.consoleInput.pointer.bind(screen.page.canvas);
  const owner=text.consoleInput,vfs=createRoot(),workers=[];
  seedRoot(vfs,data.files);
  const counts={cells:0,clears:0,paints:0},paintSamples=[];
  const draw=text.setConsoleCell.bind(text),clear=text.clear.bind(text),render=text.render.bind(text);
  text.setConsoleCell=(...args)=>{counts.cells++;return draw(...args);};
  text.clear=(...args)=>{counts.clears++;return clear(...args);};
  text.render=(...args)=>{
    const started=performance.now();counts.paints++;const result=render(...args);
    paintSamples.push(performance.now()-started);if(paintSamples.length>256)paintSamples.shift();return result;
  };
  let state='',frame=0,disposed=false,eventEpoch=0;
  const read=owner.readGeneral.bind(owner);
  owner.readGeneral=(...args)=>{eventEpoch++;return read(...args);};
  const kernel=createReplWorkerKernel({config:{name:'phase26-fixture',version:'1'},init:null,
    runtime:new Uint8Array(runtime),compiler:new Uint8Array(compiler),onReplState:value=>{state=value;},
    spawn:()=>{
      const worker=new Worker('/src/wasm/repl-worker.js',{type:'module'});workers.push(worker);
      return {post:message=>worker.postMessage(message),listen:handler=>{
        worker.onmessage=event=>handler(event.data);
        worker.onerror=event=>handler({type:'fault',message:event.message});
      },terminate:()=>worker.terminate()};
    }});
  const machine=new Machine({terminal:text,kernel,vfs,page:screen.page});
  const raw=()=>owner.selection===2&&owner.pending?.kind==='general'&&owner.general.length===0&&owner.recovery===null;
  const ready=()=>state==='prompt'&&text.inputActive&&owner.line!==null;
  const rows=()=>Array.from({length:Math.min(text.rows,100)},(_,y)=>
    Array.from({length:Math.min(text.cols,120)},(_,x)=>text.cell(x,y)).join('').trimEnd());
  const wait=async predicate=>{
    const end=performance.now()+30000;
    do {await new Promise(resolve=>requestAnimationFrame(resolve));if(predicate())return;}
    while(!disposed&&performance.now()<end);
    throw new Error('Fixture owner did not settle: '+JSON.stringify({state,selection:owner.selection,pending:owner.pending?.kind,rows:rows()}));
  };
  const command=async(source,mode='prompt')=>{
    if(typeof source!=='string'||source.length>3000)throw new Error('Bounded explicit source only');
    if(!ready()&&!(state==='debugger-input'&&text.inputActive))throw new Error('No trusted line reader');
    state='executing';
    text.submitHostLine(source);
    await wait(mode==='raw'?raw:ready);
    if(/error: (?!interrupted)/u.test(rows().join('\n')))throw new Error(rows().join('\n'));
    return snapshot();
  };
  // Synthetic DOM events exercise the real Chromium owner/rendering path, not
  // physical keyboard/chord delivery. Native tool press/click can be used too.
  const key=async(key,options={})=>{
    await wait(raw);const before=eventEpoch;
    window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,...options}));
    window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true,...options}));
    await wait(()=>eventEpoch>before&&raw());
    return snapshot();
  };
  const type=async value=>{if(value.length>256)throw new Error('Bounded fixture input');for(const c of value)await key(c);};
  const snapshot=()=>({engine:navigator.userAgent,isolated:crossOriginIsolated,state,ready:ready(),raw:raw(),
    selection:owner.selection,pending:owner.pending?.kind??null,screenActive:text.consoleScreenActive,
    page:[screen.page.width,screen.page.height],grid:[text.cols,text.rows],dpr:devicePixelRatio,
    counts:{...counts},lastFrameMs:screen.lastFrameMs,overBudgetFrames:screen.overBudgetFrames,
    paintSamples:paintSamples.slice(),
    callerFiles:vfs.openHandles,rows:rows(),sourceBuild:data.build});
  function dispose(){
    if(disposed)return;disposed=true;cancelAnimationFrame(frame);clearTimeout(expiry);
    for(const worker of workers)worker.terminate();
    if(!machine.host.halted)machine.host.syscall(SYSCALL.exit,0);
    owner.dispose();screen.dispose();
  }
  function tick(){if(disposed)return;machine.tick();frame=requestAnimationFrame(tick);}
  const status=document.getElementById('status');
  window.phase26={snapshot,command,key,type,waitRaw:()=>wait(raw),waitPrompt:()=>wait(ready),dispose,
    async start(){
      await command('(require "/home/nlp/eliza/app/chat.lisp")');
      await command('(require "/home/nlp/eliza/app/panel.lisp")');
      await command('(require "/home/nlp/eliza/diagnostics/trace.lisp")');
      await command('(require "/home/nlp/eliza/profiles/baseline.lisp")');
      await command('(require "/home/nlp/eliza/integrations/response-policy.lisp")');
      await command('(begin (console-clear!) (console-write-at! 0 0 "BROWSER CALLER") (set-console-position! 0 10) (define native-chat (make-eliza-chat (make-eliza \'baseline))) (eliza-enable-response-policy! (eliza-chat-session native-chat)) (eliza-chat-set-tracing! native-chat #t) (eliza-chat-set-sentiment-detail! native-chat #t))');
      await command('(eliza-chat-resume! native-chat #t)','raw');
      document.getElementById('screen').focus();status.textContent='Phase26: isolated BASELINE; synthetic/native tool input; no personal storage';
      return snapshot();
    },
    async submit(value){await type(value);await key('Enter');return snapshot();},
    async interrupt(){
      if(!machine.interrupt())throw new Error('Interrupt refused');
      await wait(()=>state==='debugger-input'&&text.inputActive);return snapshot();
    },
    async close(){
      await wait(raw);window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'Escape',bubbles:true}));
      await wait(ready);return snapshot();
    },
  };
  const expiry=setTimeout(dispose,15*60*1000);
  window.addEventListener('pagehide',dispose,{once:true});
  machine.boot();screen.start();tick();await wait(ready);
  status.textContent='Phase26: fresh memory prompt ready; no personal storage';
}
main().catch(error=>{window.phase26Error=String(error);document.getElementById('status').textContent=String(error);});

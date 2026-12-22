/** Real browser canvas/compiled worker, never personal home or native bridges. */
import {createDisplaySystem,loadFontAtlas} from './wdos/src/display/index.js';
import {createRoot} from './wdos/src/fs/root.js';
import {readAppConfig} from './wdos/src/config.js';
import {createConsole,isInterruptKey} from './wdos/src/os/console.js';
import {createReplWorkerKernel} from './wdos/src/wasm/repl-worker-kernel.js';
import {createPromptCommand} from './wdos/src/os/prompt-command.js';

async function main() {
  const resource=async path=>{
    const response=await fetch(new URL(path,import.meta.url));
    if(!response.ok)throw new Error(`${path}: ${response.status}`);
    return response;
  };
  const [bundle,config,atlas,runtime,compiler]=await Promise.all([
    resource('bundle.json').then(r=>r.json()),
    resource('wdos/package.json').then(async r=>readAppConfig(await r.json())),
    loadFontAtlas(),
    resource('wdos/assets/wasm/wdos-runtime.wasm').then(async r=>new Uint8Array(await r.arrayBuffer())),
    resource('wdos/assets/wasm/wdos-compiler.wasm').then(async r=>new Uint8Array(await r.arrayBuffer())),
  ]);
  const status=document.getElementById('status');
  const canvas=document.getElementById('screen');
  // A fixed test surface uses its REAL CSS extent. Window events/RAF/input still
  // come from the browser; this is not OS-window/DPR hardware certification.
  const surfaceWindow=new Proxy(window,{get(target,key){
    if(key==='visualViewport')return null;
    if(key==='innerWidth')return canvas.getBoundingClientRect().width||target.innerWidth;
    if(key==='innerHeight')return (canvas.getBoundingClientRect().height||target.innerHeight-70)+70;
    const value=Reflect.get(target,key,target);
    return typeof value==='function'?value.bind(target):value;
  }});
  const screen=createDisplaySystem({atlas,insetBottom:70,window:surfaceWindow});
  if(!screen.text)throw new Error('No text display');
  const text=screen.text;
  text.consoleInput.pointer.bind(screen.page.canvas);
  const vfs=createRoot({seed:bundle});
  const workers=[];
  let state='starting',failures=0,disposed=false,frame=0,lastError=null;
  const kernel=createReplWorkerKernel({
    runtime,compiler,config,init:null,homeSource:'ELIZA author isolated memory',
    onReplState:next=>{state=next;if(next==='debugger-input'||next==='failed')failures++;},
    spawn:()=>{
      const worker=new Worker(new URL('./wdos/src/wasm/repl-worker.js',import.meta.url),{type:'module'});
      workers.push(worker);
      return {post:message=>worker.postMessage(message),listen:handler=>{
        worker.onmessage=event=>handler(event.data);
        worker.onerror=event=>{event.preventDefault();handler({type:'fault',message:event.message});};
      },terminate:()=>worker.terminate()};
    },
  });
  const terminal=createConsole({text,page:screen.page,kernel,vfs});
  const machine=terminal.machine;
  const command=createPromptCommand({
    state:()=>state,status:()=>disposed?'halted':machine.status,typing:()=>text.typing,
    supported:()=>!disposed,failureVersion:()=>failures,
    submit:source=>{text.submitHostLine(source);state='executing';},
  });
  const snapshot=()=>{
    const rows=Array.from({length:Math.min(80,text.rows)},(_,y)=>
      Array.from({length:Math.min(180,text.cols)},(_,x)=>text.cell(x,y)).join('').trimEnd());
    return {state,ready:state==='prompt'&&text.inputActive&&text.typing==='',
      isolated:crossOriginIsolated,engine:navigator.userAgent,
      dpr:devicePixelRatio,page:[screen.page.width,screen.page.height],
      cells:[text.cols,text.rows],lineOwned:text.inputActive&&text.consoleInput.line!==null,
      selection:text.consoleInput.selection,screenActive:text.consoleScreenActive,
      reservedTop:text.consoleReservedTop,framePending:machine.host.waitingForFrame,
      failures,lastError,disposed,rows,text:rows.join('\n')};
  };
  const interrupt=event=>{
    if(isInterruptKey(event)){event.preventDefault();machine.interrupt();}
  };
  window.addEventListener('keydown',interrupt);
  let expiry;
  const dispose=()=>{
    if(disposed)return;
    disposed=true;cancelAnimationFrame(frame);clearTimeout(expiry);
    workers.forEach(worker=>worker.terminate());machine.host.closeFiles();
    text.consoleInput.dispose();screen.dispose();window.removeEventListener('keydown',interrupt);
    status.textContent='Disposed isolated fixture.';
  };
  const start=source=>{
    if(!snapshot().ready)throw new Error('Not an empty top-level prompt');
    // Long-running UI has the fixture lifetime, not the finite command deadline.
    lastError=null;text.submitHostLine(source);state='executing';
    return true;
  };
  const waitFor=async(needle,absent=false)=>{
    const deadline=performance.now()+10000;
    while(performance.now()<deadline){
      const value=snapshot();
      if(absent?!value.text.includes(needle):value.text.includes(needle))return value;
      if(disposed||lastError)throw new Error(JSON.stringify(value));
      await new Promise(resolve=>setTimeout(resolve,4));
    }
    throw new Error(`Fixture did not show ${needle}: ${snapshot().text}`);
  };
  const waitFrame=async()=>{
    const deadline=performance.now()+10000;
    while(performance.now()<deadline){
      const value=snapshot();
      if(value.screenActive&&value.selection===2&&value.framePending)return value;
      if(disposed||lastError)throw new Error(JSON.stringify(value));
      await new Promise(resolve=>setTimeout(resolve,4));
    }
    throw new Error('No flushed frame boundary');
  };
  const waitReady=async()=>{
    const deadline=performance.now()+10000;
    while(performance.now()<deadline){
      const value=snapshot();
      if(value.ready)return value;
      if(disposed||value.screenActive||state!=='prompt')
        throw new Error('Not a top-level fixture prompt');
      await new Promise(resolve=>setTimeout(resolve,4));
    }
    throw new Error('No stable line ownership after resize');
  };
  Object.assign(globalThis,{elizaAuthorBrowser:{
    snapshot,dispose,waitFor,waitFrame,waitReady,
    command:async source=>{
      await waitReady();
      const success=await command(source);
      if(!success)throw new Error(`Command failed: ${snapshot().text}`);
      return snapshot();
    },
    // Start a real trusted REPL submission; application keys are browser input.
    launch:()=>start('(eliza-author-run stage)'),
    interrupt:()=>machine.interrupt(),
    debugger:choice=>{
      if(!['continue','abort'].includes(choice)||state!=='debugger-input'||!text.inputActive)
        throw new Error('Debugger reader is not ready');
      text.submitHostLine(choice);state='executing';return true;
    },
    // Actual CSS canvas size changes, not a fake Lisp resize event.
    resize:(width,height)=>{
      if(!Number.isInteger(width)||!Number.isInteger(height)||width<192||height<144)
        throw new Error('Invalid fixture extent');
      screen.page.canvas.style.width=`${width}px`;
      screen.page.canvas.style.height=`${height}px`;
      window.dispatchEvent(new Event('resize'));return true;
    },
  }});
  function tick(){
    if(disposed)return;
    terminal.tick();
    status.textContent=`ISOLATED MEMORY ONLY • ${state} • ${text.cols}×${text.rows} cells\n`
      +'No personal init/home/image, native bridges or automatic export. Fixture expires in 15 minutes.';
    frame=requestAnimationFrame(tick);
  }
  screen.start();tick();expiry=setTimeout(dispose,15*60*1000);
  window.addEventListener('pagehide',dispose,{once:true});
}
main().catch(error=>{
  globalThis.elizaAuthorBrowserError=String(error);
  document.getElementById('status').textContent=String(error);
});

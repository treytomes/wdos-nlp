/** Browser DOM acceptance: actual worker/canvas; isolated copied diagnostics only. */
import {createDisplaySystem,loadFontAtlas} from './wdos/src/display/index.js';
import {createRoot} from './wdos/src/fs/root.js';
import {readAppConfig} from './wdos/src/config.js';
import {createConsole} from './wdos/src/os/console.js';
import {createReplWorkerKernel} from './wdos/src/wasm/repl-worker-kernel.js';
import {createPromptCommand} from './wdos/src/os/prompt-command.js';

const resource=async path=>{
  const response=await fetch(new URL(path,import.meta.url));
  if(!response.ok)throw new Error(`${path}: ${response.status}`);return response;
};
const status=document.getElementById('status'),canvas=document.getElementById('screen');
let realm,resources,report,expiry,running=false,extent=[640,420];
const wait=async(predicate,label)=>{
  const deadline=performance.now()+30000;
  while(performance.now()<deadline) {
    if(predicate())return;
    if(realm?.error)throw new Error(realm.error);
    await new Promise(resolve=>setTimeout(resolve,8));
  }
  throw new Error(`${label}: ${JSON.stringify(snapshot())}`);
};
function createRealm(vfs) {
  let state='starting',failures=0,error=null,frame=0,ticks=0,disposed=false;
  const surfaceWindow=new Proxy(window,{get(target,key){
    if(key==='visualViewport')return null;
    if(key==='innerWidth')return canvas.getBoundingClientRect().width;
    if(key==='innerHeight')return canvas.getBoundingClientRect().height+70;
    const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
  }});
  const screen=createDisplaySystem({atlas:resources.atlas,insetBottom:70,window:surfaceWindow});
  // mountCanvas deliberately fills a real viewport; restore the fixture's
  // explicit CSS extent after mounting, then let production resize polling run.
  canvas.style.width=`${extent[0]}px`;canvas.style.height=`${extent[1]}px`;
  window.dispatchEvent(new Event('resize'));
  const text=screen.text,workers=[];
  text.consoleInput.pointer.bind(screen.page.canvas);
  const kernel=createReplWorkerKernel({
    ...resources.wasm,config:resources.config,init:null,homeSource:'Phase25 isolated memory',
    onReplState:next=>{state=next;if(next==='failed')failures++;},
    spawn:()=>{
      const worker=new Worker(new URL('./wdos/src/wasm/repl-worker.js',import.meta.url),{type:'module'});
      workers.push(worker);
      return {post:message=>worker.postMessage(message),listen:handler=>{
        worker.onmessage=event=>handler(event.data);
        worker.onerror=event=>{event.preventDefault();error=event.message;handler({type:'fault',message:error});};
      },terminate:()=>worker.terminate()};
    },
  });
  const terminal=createConsole({text,page:screen.page,kernel,vfs}),machine=terminal.machine;
  const command=createPromptCommand({
    state:()=>state,status:()=>disposed?'halted':machine.status,typing:()=>text.typing,
    supported:()=>!disposed,failureVersion:()=>failures,
    submit:source=>{text.submitHostLine(source);state='executing';},
  });
  const probe=()=>{
    let handle;
    try {
      handle=vfs.open('/home/p25-probe.json',1);
      if(typeof handle!=='number'||handle<0)return null;
      const bytes=new Uint8Array(65536),count=vfs.read(handle,bytes);
      if(typeof count!=='number'||count<=0||count===bytes.length)return null;
      return JSON.parse(new TextDecoder().decode(bytes.subarray(0,count)));
    } catch {return null;} finally {if(typeof handle==='number'&&handle>=0)vfs.close(handle);}
  };
  const dispose=()=>{
    if(disposed)return;disposed=true;cancelAnimationFrame(frame);
    workers.forEach(worker=>worker.terminate());machine.host.closeFiles();
    text.consoleInput.dispose();screen.dispose();
  };
  const result={screen,text,machine,vfs,command,probe,dispose,
    get state(){return state;},get error(){return error;},get ticks(){return ticks;}};
  const tick=()=>{
    if(disposed)return;terminal.tick();ticks++;
    if(!running&&!report)status.textContent=`ISOLATED MEMORY • ${state} • ${text.cols}×${text.rows}\n`
      +'DOM automation only; no personal home/image, clipboard, native bridges or physical Tauri certification.';
    frame=requestAnimationFrame(tick);
  };
  screen.start();tick();return result;
}
function snapshot() {
  if(!realm)return {state:'starting'};
  const {text,screen}=realm;
  const rows=Array.from({length:Math.min(80,text.rows)},(_,y)=>
    Array.from({length:Math.min(180,text.cols)},(_,x)=>text.cell(x,y)).join('').trimEnd());
  return {state:realm.state,ready:realm.state==='prompt'&&text.inputActive&&text.typing==='',
    raw:text.consoleInput.selection===2&&text.consoleInput.pending?.kind==='general'
      &&text.consoleInput.general.length===0&&text.consoleInput.recovery===null,
    lineOwned:text.inputActive&&text.consoleInput.line!==null,screenActive:text.consoleScreenActive,
    cells:[text.cols,text.rows],page:[screen.page.width,screen.page.height],ticks:realm.ticks,
    userAgent:navigator.userAgent,dpr:devicePixelRatio,isolated:crossOriginIsolated,
    probe:realm.probe(),rows,text:rows.join('\n')};
}
async function command(source) {
  await wait(()=>snapshot().ready,'top-level line ownership');
  if(!await realm.command(source))throw new Error(`Fixture command refused: ${source}`);
  await wait(()=>snapshot().ready,'command completion');
}
async function launch() {
  await wait(()=>snapshot().ready,'launch readiness');
  realm.text.submitHostLine('(eliza-chat-resume! p25-chat #t)');
  await wait(()=>snapshot().raw&&snapshot().screenActive,'chat ownership');
  canvas.focus();
}
async function settled(paint=true) {
  await wait(()=>snapshot().raw,'settled application input');
  if(!paint)return snapshot();
  const frame=realm.ticks;await wait(()=>realm.ticks>=frame+2,'native paint frames');return snapshot();
}
async function key(name,modifiers={},repeat=false,ending=false,paint=true) {
  await settled(false);canvas.focus();
  const code=name.length===1&&/[a-z]/iu.test(name)?`Key${name.toUpperCase()}`:name;
  for(const type of ['keydown','keyup']) canvas.dispatchEvent(new KeyboardEvent(type,{
    key:name,code,bubbles:true,cancelable:true,...modifiers,repeat:type==='keydown'&&repeat,
  }));
  if(ending) {
    await wait(()=>snapshot().ready,'closed-view line ownership');
    return snapshot();
  }
  return settled(paint);
}
async function type(text) {for(const c of text)await key(c,{},false,false,false);}
async function submit(text) {await type(text);await key('Enter');}
function resize(width,height) {
  extent=[width,height];
  canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;
  window.dispatchEvent(new Event('resize'));
}
async function checkpoint(name) {
  // No second reader or VM query while Chat owns general input. Close, copy the
  // model through a trusted REPL command, then reattach that same retained model.
  await key('Escape',{},false,true);
  await command('(%p25-probe!)');
  await command('(begin (console-write-at! 0 0 "P25 PRIOR SCREEN") (set-console-position! 0 10))');
  await launch();await settled();
  const s=snapshot();report.observations.push({name,modelRead:'closed-view boundary; same model reattached',...s});
  report.captures.push({name,png:canvas.toDataURL('image/png')});
  return s;
}
async function run() {
  if(running||report)throw new Error('Reload for a fresh acceptance run');
  running=true;
  document.getElementById('run').disabled=true;
  report={version:1,startedAt:new Date().toISOString(),scope:'automated browser DOM acceptance, not physical Tauri/human legibility',
    metadata:resources.metadata,observations:[],captures:[],checks:[],status:'running'};
  const check=(value,label)=>{if(!value)throw new Error(label);report.checks.push(label);};
  const stable=(a,b,label)=>check(JSON.stringify([a.turns,a.messages,a.rotation])
    ===JSON.stringify([b.turns,b.messages,b.rotation]),label);
  try {
    check(crossOriginIsolated,'isolated worker origin');
    check(document.hasFocus(),'real page focus required; click Run or focus the canvas before automation');
    await command('(load "/home/p25-probe.lisp")');
    await command('(begin (console-clear!) (console-write-at! 0 0 "P25 PRIOR SCREEN") (set-console-position! 0 10))');
    await launch();
    const inputs=['The book was good.','Today SUX!','good but bad','table chair'];
    for(const input of inputs)await submit(input);
    let s=await checkpoint('four wording cases');
    check(s.probe.turns===4&&s.probe.historyCount===8,'four inputs produce four scored turns and eight history entries');
    const users=s.probe.messages.filter(m=>m[1]==='you');
    check(users.length===4&&users.every((m,i)=>m[2]===inputs[i]&&m[4]===inputs[i]),'each analysis owns original message');
    check(users[0][3][3]===0.4404&&users[1][3][3]===-0.5461&&users[3][3][3]===0,'positive negative no-hit scores');
    await type('kept draft');await key('ArrowLeft');await key('ArrowLeft');
    await key('PageUp');
    const before=(await checkpoint('draft and review baseline')).probe;
    await key('d',{ctrlKey:true});
    s=await checkpoint('latest no-hit detail');
    check(s.text.includes('VADER wording analysis')&&s.probe.detailOpen,'Ctrl+D opens latest detail');
    check(s.text.toLowerCase().includes('no retained')||s.text.toLowerCase().includes('no lexicon'),'no-hit explanation is explicit');
    stable(before,s.probe,'detail open does not rescore/respond/rotate');
    check(s.probe.draft===before.draft&&s.probe.cursor===before.cursor,'draft/caret preserved');
    await key('d',{ctrlKey:true},true);
    check((await checkpoint('repeat ignored')).probe.detailOpen,'repeat does not collapse');
    for(let i=0;i<3;i++)await key('d',{ctrlKey:true,shiftKey:true});
    s=await checkpoint('older positive detail');
    check(s.probe.selected===users[0][0]&&s.text.includes('The book was good.'),'older selection uses stable ID/original');
    const colorAt=needle=>{
      const y=s.rows.findIndex(row=>row.includes(needle)),x=y<0?-1:s.rows[y].indexOf(needle);
      if(y<0||x<0)return null;const color=realm.text.getCellColor(x,y).fg;
      return [color.r,color.g,color.b];
    };
    check(JSON.stringify(colorAt('LEXICON EVIDENCE'))==='[255,255,85]','native canvas backing heading RGB');
    check(JSON.stringify(colorAt('"good"'))==='[85,255,85]','positive lexical RGB');
    stable(before,s.probe,'older detail has no semantic effects');
    await key('d',{ctrlKey:true,altKey:true});
    s=await checkpoint('newer negative detail');
    check(s.probe.selected===users[1][0]&&s.text.includes('Today SUX!'),'newer negative retains own evidence');
    const negativeRow=s.rows.findIndex(row=>row.toLowerCase().includes('"sux"'));
    check(negativeRow>=0,'negative lexical row visible');
    if(negativeRow>=0) {
      const x=s.rows[negativeRow].toLowerCase().indexOf('"sux"'),c=realm.text.getCellColor(x,negativeRow).fg;
      check(c.r===255&&c.g===85&&c.b===85,'negative lexical RGB');
    }
    await key('d',{ctrlKey:true});
    s=await checkpoint('collapsed review');
    check(!s.probe.detailOpen&&s.probe.offset===before.offset,'collapse restores review offset');
    await key('d',{ctrlKey:true});
    resize(320,216);await settled();
    s=await checkpoint('narrow detail');
    check(s.cells[0]===40&&s.cells[1]===18,'actual CSS resize changes text geometry');
    check(s.probe.draft===before.draft&&s.probe.cursor===before.cursor,'narrow draft/caret preserved');
    stable(before,s.probe,'narrow reflow does not score/respond');
    document.getElementById('focus-probe').focus();canvas.focus();await settled();
    s=await checkpoint('focus recovery');
    check(s.probe.draft===before.draft&&s.probe.cursor===before.cursor,'focus recovery keeps draft/caret');
    resize(640,420);await settled();
    s=await checkpoint('wide detail repair');
    stable(before,s.probe,'wide repair no extra semantic work');
    for(const choice of ['continue','abort']) {
      check(realm.machine.interrupt()===true,`fixture Host interrupt accepted (${choice})`);
      await wait(()=>realm.state==='debugger-input'&&snapshot().lineOwned,'debugger line ownership');
      report.observations.push({name:`debugger ${choice}`,modelRead:'not queried while debugger owns input',...snapshot()});
      report.captures.push({name:`debugger ${choice}`,png:canvas.toDataURL('image/png')});
      realm.text.submitHostLine(choice);
      await wait(()=>choice==='continue'?snapshot().raw:snapshot().ready,`debugger ${choice}`);
      if(choice==='continue') {await settled();stable(before,(await checkpoint('continued detail')).probe,'Continue no extra committed turn');}
      else {
        check(!snapshot().screenActive,'Abort releases screen ownership');
        await command('(%p25-probe!)');
        stable(before,snapshot().probe,'Abort does not score/respond');
        await launch();await settled();
      }
    }
    await key('Escape',{},false,true);
    check(!snapshot().screenActive&&snapshot().text.includes('P25 PRIOR SCREEN'),'exit restores caller backing');
    await command('(%p25-probe!)');
    const saved=snapshot().probe;
    await command('(save "/home/p25-image.wdimg")');
    const vfs=realm.vfs;realm.dispose();realm=createRealm(vfs);
    await wait(()=>snapshot().ready,'fresh worker prompt');
    await command('(restore "/home/p25-image.wdimg")');
    await command('(%p25-probe!)');
    stable(saved,snapshot().probe,'fresh-VM restore preserves evidence/counters');
    await launch();await settled();
    s=await checkpoint('fresh-VM retained detail');
    stable(saved,s.probe,'reattachment does not score/respond');
    check(s.probe.draft===saved.draft&&s.probe.cursor===saved.cursor&&s.probe.selected===saved.selected,'restored draft/caret/selection');
    await key('Escape',{},false,true);
    check(!snapshot().screenActive&&snapshot().lineOwned,'final input/screen cleanup');
    // Also cover a model saved before the workbench has ever been imported.
    // This takes the cold dependency path rather than relying on warm methods.
    realm.dispose();realm=createRealm(createRoot({seed:resources.bundle}));
    await wait(()=>snapshot().ready,'cold model worker');
    await command('(load "/home/p25-probe-cold.lisp")');
    await command('(save "/home/p25-cold-image.wdimg")');
    const coldVfs=realm.vfs;realm.dispose();realm=createRealm(coldVfs);
    await wait(()=>snapshot().ready,'cold restore worker');
    await command('(restore "/home/p25-cold-image.wdimg")');
    await command('(%p25-probe!)');
    await command('(require "/home/nlp/eliza/app/chat.lisp")');
    await launch();await settled();
    s=await checkpoint('model saved before first UI attachment');
    check(s.probe.turns===0&&s.probe.historyCount===0,'cold image reattachment preserves canonical chat type without scoring');
    await key('Escape',{},false,true);
    check(!snapshot().screenActive&&snapshot().lineOwned,'cold image cleanup');
    report.status='passed';report.finishedAt=new Date().toISOString();status.textContent=`PASS: ${report.checks.length} browser DOM checks.\nPhysical Tauri/key delivery and human legibility remain separate.`;
  } catch(error) {
    report.status='failed';report.error=String(error);report.failure=snapshot();
    status.textContent=`FAIL: ${error}`;throw error;
  } finally {running=false;}
  return {...report,captures:report.captures.map(({name,png})=>({name,bytes:png.length}))};
}
async function main() {
  const [bundle,metadata,config,atlas,runtime,compiler]=await Promise.all([
    resource('bundle.json').then(r=>r.json()),resource('metadata.json').then(r=>r.json()),
    resource('wdos/package.json').then(r=>r.json()).then(readAppConfig),loadFontAtlas(),
    resource('wdos/assets/wasm/wdos-runtime.wasm').then(async r=>new Uint8Array(await r.arrayBuffer())),
    resource('wdos/assets/wasm/wdos-compiler.wasm').then(async r=>new Uint8Array(await r.arrayBuffer())),
  ]);
  resources={bundle,metadata,config,atlas,wasm:{runtime,compiler}};
  realm=createRealm(createRoot({seed:bundle}));
  globalThis.p25Browser={snapshot,run,report:()=>report,
    dispose:()=>{clearTimeout(expiry);realm.dispose();}};
  document.getElementById('run').onclick=()=>void run().catch(()=>{});
  expiry=setTimeout(()=>realm.dispose(),15*60*1000);
  window.addEventListener('pagehide',()=>realm.dispose(),{once:true});
}
main().catch(error=>{globalThis.p25BrowserError=String(error);status.textContent=String(error);});

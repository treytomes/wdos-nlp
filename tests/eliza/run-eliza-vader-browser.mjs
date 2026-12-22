/** Repeatable isolated Chromium/CDP automation; explicit executable, fresh profile. */
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {isAbsolute,join} from 'node:path';
import {startVaderBrowserServer} from './host/serve-vader-browser.mjs';

const args=process.argv.slice(2);
if(args.length!==2||args[0]!=='--browser'||!isAbsolute(args[1]))
  throw new Error('Usage: node tests/eliza/run-eliza-vader-browser.mjs --browser /absolute/path/to/chromium');
const executable=args[1];
const version=spawnSync(executable,['--version'],{encoding:'utf8',timeout:10000});
assert.equal(version.status,0,version.stderr);
const output=mkdtempSync('/tmp/opencode/eliza-p25-browser-evidence-');
const profile=mkdtempSync('/tmp/opencode/eliza-p25-browser-profile-');
const server=await startVaderBrowserServer();
const child=spawn(executable,['--headless=new','--no-first-run','--disable-background-networking',
  '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',
  `--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
let socket,evaluate,stderr='';
const watchdog=setTimeout(()=>child.kill('SIGKILL'),240000);
try {
  const endpoint=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error(`CDP startup deadline: ${stderr}`)),20000);
    child.on('error',error=>{clearTimeout(timer);reject(error);});
    child.on('exit',code=>{clearTimeout(timer);reject(new Error(`Browser exited ${code}: ${stderr}`));});
    child.stderr.on('data',bytes=>{
      stderr=(stderr+String(bytes)).slice(-8000);
      const match=/DevTools listening on (ws:\/\/127\.0\.0\.1:[0-9]+\/\S+)/u.exec(stderr);
      if(match){clearTimeout(timer);resolve(match[1]);}
    });
  });
  const port=new URL(String(endpoint)).port;
  const response=await fetch(`http://127.0.0.1:${port}/json/list`);
  assert.ok(response.ok);
  const target=(await response.json()).find(t=>t.type==='page');
  assert.ok(target?.webSocketDebuggerUrl);
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  let id=0;
  const pending=new Map();
  socket.onmessage=event=>{
    const message=JSON.parse(String(event.data)),entry=pending.get(message.id);
    if(entry){pending.delete(message.id);message.error?entry.reject(new Error(JSON.stringify(message.error))):entry.resolve(message.result);}
  };
  socket.onclose=()=>{for(const p of pending.values())p.reject(new Error('CDP closed'));pending.clear();};
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const mine=++id,timer=setTimeout(()=>{pending.delete(mine);reject(new Error(`CDP deadline: ${method}`));},180000);
    pending.set(mine,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});
    socket.send(JSON.stringify({id:mine,method,params}));
  });
  evaluate=async expression=>{
    const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result?.value;
  };
  await call('Page.navigate',{url:`${server.url}/vader-browser.html`});
  await call('Page.bringToFront');
  await evaluate(`(async()=>{const end=performance.now()+30000;while(performance.now()<end){
    if(globalThis.p25Browser?.snapshot().ready)return true;
    if(globalThis.p25BrowserError)throw Error(p25BrowserError);
    await new Promise(r=>setTimeout(r,10));
  }throw Error("Fixture boot deadline")})()`);
  // Real browser focus, not a patched document.hasFocus or fabricated input owner.
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:20,y:20,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:20,y:20,button:'left',clickCount:1});
  await evaluate('p25Browser.run()');
  const report=await evaluate('p25Browser.report()');
  assert.equal(report.status,'passed');
  for(const capture of report.captures) {
    assert.ok(/^data:image\/png;base64,/u.test(capture.png));
    const name=capture.name.replace(/[^a-z0-9]+/giu,'-').toLowerCase();
    writeFileSync(join(output,`${name}.png`),Buffer.from(capture.png.split(',')[1],'base64'));
  }
  report.captures=report.captures.map(({name,png})=>({name,encodedBytes:png.length}));
  report.driver={executable,version:version.stdout.trim(),profile,protocol:await call('Browser.getVersion')};
  writeFileSync(join(output,'evidence.json'),JSON.stringify(report,null,2));
  console.log(`PASS ${report.checks.length} Phase25 browser DOM checks: ${output}`);
} catch(error) {
  let report;
  try {report=await evaluate?.('globalThis.p25Browser?.report()');} catch {}
  writeFileSync(join(output,'failure.json'),JSON.stringify({error:String(error),stderr,report},null,2));
  console.error(`FAIL Phase25 browser automation: ${output}`);throw error;
} finally {
  try {await evaluate?.('globalThis.p25Browser?.dispose()');} catch {}
  socket?.close();clearTimeout(watchdog);child.kill('SIGTERM');await server.close();
}

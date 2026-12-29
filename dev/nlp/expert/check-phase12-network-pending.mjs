/** Actual host-interrupted compiled worker + real loopback faults; Node bridge, not physical Tauri. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {createNetworkFixture} from './network-fixture.mjs';
import {fixtureVm} from './fixture-vm.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-network-pending-');
const fixture=await createNetworkFixture({ttlMs:120000});
const {vfs,net,load}=await fixtureVm(wdos,project);
const [{TextDisplay},{ATLAS,pageOf,makeKeyboard},{Machine,SYSCALL},{APP_CONFIG},
  {createReplWorkerKernel},{spawnNodeWorker}]=await Promise.all([
  'src/display/text.js','tools/paces-fixtures.mjs','src/os/index.js','tools/app-config.mjs',
  'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
].map(load));
const keyboard=makeKeyboard(),terminal=new TextDisplay({atlas:ATLAS,window:keyboard.window});
terminal.layout(pageOf(80*8,25*12));
let transcript='';
const print=terminal.print.bind(terminal);
terminal.print=s=>{transcript+=s;assert.ok(Buffer.byteLength(transcript)<=1048576);print(s);};
const ports=[];
const kernel=createReplWorkerKernel({
  runtime:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-runtime.wasm'))),
  compiler:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-compiler.wasm'))),
  config:APP_CONFIG,init:null,interactive:true,
  spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
});
const machine=new Machine({terminal,kernel,vfs});
async function wait(done) {
  for(const start=Date.now();Date.now()-start<20000;){
    machine.tick();await new Promise(resolve=>setTimeout(resolve,2));
    if(done())return;
    assert.equal(machine.status,'running',transcript);
  }
  throw new Error('pending fixture deadline: '+transcript);
}
const ready=()=>terminal.inputActive&&terminal.typing==='';
function blockedNetworkCall(phase) {
  // A remote request can be pending before the worker has posted its next
  // syscall. Interrupt only after the Host has an actual unsettled open/read,
  // never by sleeping or treating printed "waiting" text as readiness.
  return [...machine.host._inFlight].some(([key,entry])=>{
    if(entry.settled)return false;
    if(phase==='head')return key.startsWith(`${SYSCALL.open}:/dev/net/`)&&key.includes('/body:');
    const fd=Number(key.split(':')[1]);
    return key.startsWith(`${SYSCALL.read}:`)&&machine.host._fds.get(fd)?.path.startsWith('/dev/net/')
      &&machine.host._fds.get(fd)?.path.endsWith('/body');
  });
}
async function send(line,settle=true) {
  for(const c of line){keyboard.key(c);keyboard.release(c);}
  keyboard.key('Enter');keyboard.release('Enter');
  await Promise.resolve();machine.tick();
  if(settle)await wait(ready);
}
try {
  machine.boot();await wait(ready);
  await send('(require "/home/tests/expert/examples/provider-network-pending.lisp")');
  for(const phase of ['head','body'])for(const choice of ['continue','abort']){
    const before=transcript.length;
    await send(`(expert-provider-network-pending! #t ${JSON.stringify(fixture.base)} "2026-12-20" "${phase}" "${choice}" (current-output-port))`,false);
    await wait(()=>fixture.active().some(s=>s.phase===phase&&s.active===1)
      &&(phase==='head'||transcript.slice(before).includes('Pending body: headers accepted'))
      &&!terminal.inputActive&&blockedNetworkCall(phase));
    assert.equal(machine.interrupt(),true,'the genuinely pending provider datum must be interruptible');
    await wait(()=>ready()&&transcript.slice(before).includes('error: interrupted'));
    await send(`(expert-provider-fixture-${choice}!)`);
    assert.ok(transcript.slice(before).includes(`Native pending ${phase} ${choice}: 23 checks passed; loopback only.`),transcript);
    await send('(list %expert-session-owner (expert-base-claims) %provider-pending-context)');
    assert.ok(transcript.slice(before).includes('(#f () #f)'),transcript);
    assert.equal(fixture.active().length,0);
    assert.equal(net.openConnections,0);assert.equal(net.openHandles,0);
  }
  writeFileSync(resolve(out,'compiled.txt'),transcript);
  assert.equal((transcript.match(/error: interrupted/gu)??[]).length,4,transcript);
  assert.equal((transcript.match(/23 checks passed; loopback only\./gu)??[]).length,4,transcript);
  assert.ok(!/FAILED:|cleanup refused|unbound|file not found/u.test(transcript),transcript);
  console.log(`compiled: all four genuinely pending head/body host-interrupt Continue/Abort cases, 92 checks, pass; ${out}`);
  console.log('Injected Node bridge + real loopback requests; not physical Host+C or native Tauri evidence.');
} finally {
  machine.host.closeFiles();terminal.consoleInput.dispose();
  await Promise.all(ports.map(p=>p.terminate()));
  await fixture.close();
}
console.log('phase12 pending network model: 92/92 counted checks pass; host-interrupted compiled worker, not physical Tauri');

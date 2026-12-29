/** Actual compiled nested debugger choices with injected body files; no live HTTP or Tauri. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdtempSync,writeFileSync,readFileSync,readdirSync} from 'node:fs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),out=mkdtempSync('/tmp/opencode/expert-native-debugger-model-');
const entry='/home/tests/expert/examples/provider-native-debugger.lisp';
const json={results:[{id:2988507,name:'Paris',country:'France',latitude:48.85341,longitude:2.3488}]};
const opener='(lambda (url timeout) (vector 200 (open-binary-input-file "/home/debugger-response.json")))';
const lines=[`(require "${entry}")`,'(display "QUIET_DEBUGGER_IMPORT_END") (newline)'];
for(const choice of ['continue','abort','continue','abort']) {
  lines.push(`(expert-provider-native-debugger! #t "2026-12-19" "${choice}" (current-output-port) ${opener})`,
    choice,'(list %expert-session-owner (expert-base-claims))');
}
lines.push('(define debugger-caller (expert-session-open))',
  '(expert-session-assert! debugger-caller "keep(a,b)")',
  `(guard (e ((error-object? e) (display "EXPECTED_DEBUGGER_OWNER_REFUSAL") (newline)))
    (expert-provider-native-debugger! #t "2026-12-19" "continue" (current-output-port) ${opener}))`,
  '(list (eq? debugger-caller %expert-session-owner) (expert-session-history-count debugger-caller) (map car (expert-base-claims)))',
  '(expert-session-close! debugger-caller)',
  '(expert-provider-native-debugger! #t "2026-12-19" "continue" (current-output-port) (lambda (url timeout) (vector 200 (open-binary-input-file "/home/debugger-bad.json"))))',
  'continue','abort',
  '(list (%svc-get %provider-native-debugger-receipt "closed") (%svc-get %provider-native-debugger-receipt "close-attempts") (%svc-get %provider-native-debugger-receipt "session-closed") %expert-session-owner (expert-base-claims))');
// Transcript kernels deliberately set interactive:false and cannot certify
// debugger choices. Use an actual interactive compiled worker instead.
const load=p=>import(pathToFileURL(resolve(wdos,p)).href);
const [{createRoot},{seedRoot},{SEED_FILES},{COG_LIBRARY},{Machine},
  {createReplWorkerKernel},{spawnNodeWorker},{APP_CONFIG},{TextDisplay},
  {ATLAS,pageOf,makeKeyboard}]=await Promise.all([
  'src/fs/root.js','src/fs/seed.js','src/cog/programs.js','src/cog/kernel.js','src/os/index.js',
  'src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs','tools/app-config.mjs',
  'src/display/text.js','tools/paces-fixtures.mjs',
].map(load));
let machine;
const vfs=createRoot({sink:bytes=>machine.host.printCells(bytes)});
const sources=[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')])];
function tree(dir,path) {
  for(const e of readdirSync(dir,{withFileTypes:true})) {
    if(e.isDirectory())tree(resolve(dir,e.name),path+'/'+e.name);
    else if(e.isFile())sources.push([path+'/'+e.name,readFileSync(resolve(dir,e.name),'utf8')]);
  }
}
tree(resolve(project,'nlp/expert'),'/home/nlp/expert');
tree(resolve(project,'tests/expert'),'/home/tests/expert');
sources.push(['/home/debugger-response.json',JSON.stringify(json)]);
sources.push(['/home/debugger-bad.json','not JSON']);
assert.equal(seedRoot(vfs,sources).failed,0);
let text='';
const ports=[];
const keyboard=makeKeyboard(),terminal=new TextDisplay({atlas:ATLAS,window:keyboard.window});
terminal.layout(pageOf(80*8,25*12));
const originalPrint=terminal.print.bind(terminal);
terminal.print=s=>{text+=s;assert.ok(Buffer.byteLength(text)<=1048576);originalPrint(s);};
const kernel=createReplWorkerKernel({
  runtime:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-runtime.wasm'))),
  compiler:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-compiler.wasm'))),
  config:APP_CONFIG,init:null,interactive:true,
  spawn:()=>{const p=spawnNodeWorker();ports.push(p);return p;},
});
machine=new Machine({terminal,kernel,vfs});
async function ready() {
  for(const start=Date.now();Date.now()-start<60000;) {
    machine.tick();
    if(terminal.inputActive&&terminal.typing==='')return;
    assert.equal(machine.status,'running',text);
    await new Promise(resolve=>setTimeout(resolve,1));
  }
  throw new Error('interactive debugger prompt deadline: '+text);
}
try {
  machine.boot();await ready();
  for(const line of lines) {
    for(const c of line){keyboard.key(c);keyboard.release(c);}
    keyboard.key('Enter');keyboard.release('Enter');
    await Promise.resolve();machine.tick();
    await ready();
  }
} finally {
  machine.host.closeFiles();
  terminal.consoleInput.dispose();
  for(const p of ports)p.terminate();
}
writeFileSync(resolve(out,'compiled.txt'),text);
assert.ok(!text.split('QUIET_DEBUGGER_IMPORT_END')[0].includes('checkpoint'),text);
assert.equal((text.match(/error: Intentional provider response-body checkpoint/gu)??[]).length,5,text);
assert.equal((text.match(/Native debugger continue: 17 checks passed; injected body, not live evidence\./gu)??[]).length,2,text);
assert.equal((text.match(/Native debugger abort: 17 checks passed; injected body, not live evidence\./gu)??[]).length,2,text);
assert.equal((text.match(/\(#f \(\)\)/gu)??[]).length,4,text);
assert.ok(text.includes('EXPECTED_DEBUGGER_OWNER_REFUSAL'),text);
assert.ok(text.includes('(#t 1 (("a" keep "b")))'),text);
assert.equal((text.match(/Native debugger continue: FAILED:/gu)??[]).length,1,text);
assert.ok(text.includes('(#t 1 #t #f ())'),text);
assert.equal((text.match(/error: json-read: unexpected character at offset 0/gu)??[]).length,1,text);
assert.ok(!/cleanup refused|unexpected|unbound|file not found/iu.test(
  text.replace('error: json-read: unexpected character at offset 0','EXPECTED_JSON_REFUSAL')),text);
assert.match(text,/restarts: \[0\] continue \[1\] abort/u);
console.log(`compiled: four actual nested-debugger Continue/Abort runs, 68 cleanup checks, repeatability pass; ${out}`);
console.log('Foreign owner/data preserved; malformed continued body closes once and does not claim success.');
console.log('Injected response bodies only; no real HTTP, physical Host+C or Tauri launch.');
console.log('phase12 debugger model: 68/68 counted cleanup checks pass; ancillary failure/ownership checks pass');

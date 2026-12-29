/** Real Machine + TextDisplay + production terminal controls, never a personal UI. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const argv=process.argv.slice(2);
assert.ok(argv.length===0 || (argv.length===2 && argv[0]==='--vm' && ['reference','compiled'].includes(argv[1])),
  'usage: check-phase5-console.mjs [--vm reference|compiled]');
if(process.env.EXPERT_CONSOLE_CHILD!=='1') {
  for(const vm of argv.length?[argv[1]]:['reference','compiled']) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos,EXPERT_CONSOLE_CHILD:'1'},
    });
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');process.stdout.write(result.stdout);
  }
} else {
  // The upstream fixture module parses pacing flags on import, not our --vm.
  process.argv=process.argv.slice(0,2);
  const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
  const [{TextDisplay},{createRoot},{SEED_FILES},{COG_LIBRARY,createCogKernel},{Machine},
    {ATLAS,pageOf,makeKeyboard},{APP_CONFIG},{createReplWorkerKernel},{spawnNodeWorker}]=await Promise.all([
    'src/display/text.js','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js','src/os/index.js',
    'tools/paces-fixtures.mjs','tools/app-config.mjs','src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
  ].map(load));
  let checks=0;
  for(const width of [1,8,80]) {
    const keyboard=makeKeyboard(),text=new TextDisplay({atlas:ATLAS,window:keyboard.window});
    text.layout(pageOf(width*8,12*12));
    let transcript='';
    const originalPrint=text.print.bind(text);
    text.print=value=>{
      transcript+=value;assert.ok(Buffer.byteLength(transcript)<=1048576,'console output budget');
      originalPrint(value);
    };
    let machine;
    const root=createRoot({
      sink:bytes=>machine.host.printCells(bytes),
      seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')])],
    });
    root.mkdir('/home/nlp');
    function write(path,source) {
      const fd=root.open(path,2|4|8);assert.ok(fd>=0,path);
      const bytes=new TextEncoder().encode(source);assert.equal(root.write(fd,bytes),bytes.length);root.close(fd);
    }
    function stage(dir,path) {
      root.mkdir(path);
      for(const entry of readdirSync(dir,{withFileTypes:true})) {
        if(entry.isDirectory())stage(resolve(dir,entry.name),path+'/'+entry.name);
        else if(entry.isFile()&&/\.(lisp|kb)$/u.test(entry.name))write(path+'/'+entry.name,readFileSync(resolve(dir,entry.name),'utf8'));
      }
    }
    stage(resolve(project,'nlp/expert'),'/home/nlp/expert');
    // Renderer returns with exact state. No input during drawing; the following
    // REPL owns the actual line editor again (checked separately below).
    write('/home/fixture.lisp',`(require 'display)
(require "/home/nlp/expert/app/console.lisp")
(console-clear!)
(set-console-position! 0 10)
(set-console-inverse! #t)
(set-console-cursor-visible! #f)
(set-console-cursor-blink! #f)
(define %expert-console-before (list (console-position)
  (console-inverse?) (console-cursor-visible?) (console-cursor-blink?)))
(define %expert-console-colors (console-colors))
(expert-console-report! "ABCDEFGHI\\t\\nEND")
(unless (and (equal? %expert-console-before (list (console-position)
  (console-inverse?) (console-cursor-visible?) (console-cursor-blink?)))
  (color=? (car %expert-console-colors) (car (console-colors)))
  (color=? (cadr %expert-console-colors) (cadr (console-colors)))) (error "style not restored"))
(call-with-output-file "/tmp/console-result" (lambda (p) (display "PASS style/caret" p)))
`);
    const ports=[];
    const kernel=argv[1]==='compiled'?createReplWorkerKernel({
      runtime:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(wdos,'assets/wasm/wdos-compiler.wasm'))),
      config:APP_CONFIG,init:'/home/fixture.lisp',
      spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
    }):createCogKernel({init:'/home/fixture.lisp',config:APP_CONFIG,
      readLib:path=>readFileSync(resolve(wdos,path),'utf8')});
    machine=new Machine({terminal:text,kernel,vfs:root});
    async function wait(done) {
      for(const start=Date.now();Date.now()-start<15000;) {
        machine.tick();await new Promise(r=>setTimeout(r,2));if(done())return;
      }
      assert.fail('console readiness/result deadline: active='+text.inputActive+' '+transcript+'\n'+Array.from({length:text.rows},(_,y)=>
        Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('')).join('\n'));
    }
    try {
      machine.boot();
      await wait(()=>{
        const fd=root.open('/tmp/console-result',1);
        if(fd<0)return false;
        // Creation can become visible before the worker writes the completion
        // marker, particularly at width1 where no line-owner readiness is claimed.
        const bytes=new Uint8Array(64),n=root.read(fd,bytes);
        root.close(fd);
        return new TextDecoder().decode(bytes.subarray(0,n))==='PASS style/caret'
          && (width===1 || text.inputActive);
      });
      const fd=root.open('/tmp/console-result',1),bytes=new Uint8Array(64);
      const n=root.read(fd,bytes);root.close(fd);
      assert.equal(new TextDecoder().decode(bytes.subarray(0,n)),'PASS style/caret');checks++;
      const rows=Array.from({length:10},(_,y)=>Array.from({length:width},(_,x)=>text.cell(x,y)).join(''));
      if(width===1)assert.equal(rows.join(''),'ABCDEFGHI?');
      if(width===8)assert.deepEqual(rows.slice(0,3),['ABCDEFGH','I?      ','END     ']);
      if(width===80)assert.deepEqual(rows.slice(0,2).map(s=>s.trimEnd()),['ABCDEFGHI?','END']);
      checks++;
      assert.equal(text.consoleInput.selection,0);checks++;
      // An actual key/Enter reaches the same restored line editor; no app raw owner.
      if(width>1) {
        keyboard.key('1');keyboard.release('1');keyboard.key('Enter');keyboard.release('Enter');
        await Promise.resolve();machine.tick();
        await wait(()=>text.inputActive && text.typing==='');checks++;
      }
      if(width===80) {
        async function send(line,marker) {
          const before=transcript.length;
          for(const key of line) {keyboard.key(key);keyboard.release(key);}
          keyboard.key('Enter');keyboard.release('Enter');
          await Promise.resolve();machine.tick();
          await wait(()=>transcript.slice(before).includes(marker) && text.inputActive && text.typing==='');
          assert.equal(text.consoleInput.selection,0);checks++;
        }
        await send('(run-file "/home/nlp/expert/app")','Expert: one KB per VM');
        await send('/summary','Summary: base=0 derived=0 rules=0 claims=0');
        await send('/ask','Fact (.kb), blank or /cancel to stop:');
        await send('/cancel','');
        await send('/quit','Bye.');
      }
    } finally {
      machine.host.closeFiles();for(const port of ports)await port.terminate();
    }
  }
  assert.equal(checks,16,'exact positive console check count');
  console.log(`${argv[1]} console: ${checks}/${checks} real display/state/line-owner checks pass (1/8/80 columns; app/ask/cancel/quit at 80)`);
}

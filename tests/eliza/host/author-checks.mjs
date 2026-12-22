/** Phase11 pure authoring, CLI and actual compiled console; isolated homes only. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,stageElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
export async function runAuthorChecks({pure=true}={}) {
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  const sources=()=>[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([name,text])=>['/home/nlp/eliza/'+name,text]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]),
  ];
  if(pure) for(const compiled of [false,true]) {
    const vfs=createRoot();seedRoot(vfs,sources());
    const text=await typeLines(['(run-file "/home/nlp/eliza/tests/authoring.lisp")',
      '(run-file "/home/nlp/eliza/tests/author-workbench.lisp")'],{compiled,vfs});
    assert.ok(!text.includes('error:'),text);
    assert.match(text,/ELIZA author: \d+ checks passed\./u);
    assert.match(text,/ELIZA author workbench: \d+ checks passed\./u);
    console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA author: [^\n]+/u)[0]} ${text.match(/ELIZA author workbench: [^\n]+/u)[0]}`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-author-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  mkdirSync(resolve(directory,'nlp/vader'),{recursive:true});
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    writeFileSync(resolve(directory,'nlp/vader',name),readFileSync(resolve(PROJECT,'nlp/vader',name)));
  writeFileSync(resolve(directory,'init.lisp'),
    '(run-file "nlp/eliza/tests/authoring.lisp")\n(run-file "nlp/eliza/tests/author-workbench.lisp")\n(run-file "nlp/eliza/examples/author.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),directory],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA author: \d+ checks passed\./u);
  assert.match(cli.stdout,/ELIZA author workbench: \d+ checks passed\./u);
  assert.ok(cli.stdout.includes('Authored: your worry.'),cli.stdout);
  assert.ok(cli.stdout.includes('Practice: your worry.'),cli.stdout);
  assert.ok(cli.stdout.includes('Rotation (id used next count template)'),cli.stdout);
  console.log('Compiled CLI: pure staging suite and actual detached two-turn authoring trace pass');
  const root=createRoot();seedRoot(root,sources());
  const image=await typeLines([
    '(require "/home/nlp/eliza/authoring/model.lisp")',
    '(define author-stage (make-eliza-author (eliza-profile \'original)))',
    '(eliza-author-set! author-stage \'id \'image-author) (eliza-author-set! author-stage \'version 3)',
    '(define author-shared (vector author-stage author-stage))',
    '(save "/home/author-stage.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!image.includes('error:'),image);
  const restored=await typeLines([
    '(restore "/home/author-stage.wdimg")',
    '(unless (and (eliza-author? author-stage) (eq? author-stage (vector-ref author-shared 0)) (eq? author-stage (vector-ref author-shared 1))) (error "author model identity"))',
    '(unless (and (eq? (eliza-author-field author-stage \'id) \'image-author) (= (eliza-author-field author-stage \'version) 3)) (error "author draft image"))',
    '(unless (not (memq \'image-author (eliza-profile-ids))) (error "image installed draft"))',
    '(unless (string=? (cdr (assq \'reply (car (eliza-author-preview author-stage "I feel sad")))) "Why do you feel sad?") (error "restored isolated preview"))',
    '(eliza-author-cancel! author-stage)',
    '(unless (eq? (eliza-author-field author-stage \'id) \'original) (error "restored baseline"))',
    '(display "AUTHOR_IMAGE_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!restored.includes('error:'),restored);assert.ok(restored.includes('AUTHOR_IMAGE_OK'),restored);
  console.log('Compiled: fresh-VM staging image preserves identity, draft/baseline and unregistered preview');
  await runAuthorConsoleChecks(sources);
}

async function runAuthorConsoleChecks(sources) {
  const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{Machine,SYSCALL},
    {createCogKernel},{createReplWorkerKernel},{spawnNodeWorker},{createRoot},{seedRoot},
    {APP_CONFIG},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
      'src/display/manager.js','src/display/text.js','src/display/solid-color.js','src/os/index.js',
      'src/cog/kernel.js','src/wasm/repl-worker-kernel.js','tools/repl-worker-node.mjs',
      'src/fs/root.js','src/fs/seed.js','tools/app-config.mjs','tools/paces-fixtures.mjs',
    ].map(load));
  for(const compiled of [false,true]) {
    const keyboard=makeKeyboard(),manager=new DisplayManager(),ports=[],vfs=createRoot();
    manager.registerType(1,options=>new SolidColorDisplay(options));
    manager.registerType(2,options=>new TextDisplay({...options,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(640,300));
    const text=manager.display(3);seedRoot(vfs,sources());
    const kernel=compiled?createReplWorkerKernel({config:APP_CONFIG,init:null,
      runtime:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
      compiler:new Uint8Array(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
      spawn:()=>{const port=spawnNodeWorker();ports.push(port);return port;},
    }):createCogKernel({config:APP_CONFIG,init:null,readLib:path=>readFileSync(resolve(WDOS,path),'utf8')});
    const machine=new Machine({terminal:text,kernel,vfs});
    const row=y=>Array.from({length:text.cols},(_,x)=>text.cell(x,y)).join('');
    const screen=()=>Array.from({length:text.rows},(_,y)=>row(y)).join('\n');
    const ready=()=>text.inputActive&&text.consoleInput.line!==null;
    const raw=()=>text.consoleInput.selection===2&&text.consoleInput.line===null;
    const frameReady=()=>raw()&&machine.host.waitingForFrame&&
      text.consoleInput.general.length===0&&text.consoleInput.recovery===null;
    const wait=async predicate=>{
      for(const start=Date.now();Date.now()-start<30000;) {
        machine.tick();await new Promise(resolve=>setImmediate(resolve));
        if(predicate()) return;
      }
      throw new Error('author fixture did not settle:\n'+screen());
    };
    const line=async(source,toRaw=false)=>{
      await wait(ready);
      for(const key of source) {keyboard.key(key);keyboard.release(key);}
      keyboard.key('Enter');keyboard.release('Enter');
      await Promise.resolve();await wait(toRaw?frameReady:ready);
      assert.ok(!screen().includes('error:'),screen());
    };
    const key=async(name,options={},ending=false)=>{
      keyboard.key(name,options);keyboard.release(name,options);
      await Promise.resolve();
      await wait(ending?ready:frameReady);
    };
    const type=async value=>{for(const char of value) await key(char);};
    try {
      machine.boot();await wait(ready);
      await line('(require "/home/nlp/eliza/app/author.lisp")');
      await line('(begin (console-clear!) (console-write-at! 0 0 "AUTHOR PRIOR") (set-console-position! 0 10) (define stage (make-eliza-author (eliza-profile \'original))) (eliza-author-set! stage \'id \'author-console) (define app (eliza-author-application stage)) (define prior (console-save-screen!)) (if #f #f))');
      await line('(begin (ui-layout! app \'(80 25)) (ui-render! app) (set-console-position! 0 24))');
      assert.match(row(0),/ELIZA Profile Author/u,'finite both-VM actual painter');
      assert.match(screen(),/field/u);
      await line('(console-restore-screen! prior)');
      assert.equal(row(0).slice(0,12),'AUTHOR PRIOR','finite screen restoration');
      if(compiled) {
        await line('(eliza-author-run stage)',true);
        assert.ok(text.consoleScreenActive);assert.equal(text.consoleInput.line,null,'one toolkit owner');
        await key('F5');await wait(()=>screen().includes('Valid detached profile'));
        await key('F2');await wait(()=>screen().includes('Profile field'));
        await key('Escape');await wait(()=>screen().includes('Field selection cancelled'));
        await key('F2');await wait(()=>screen().includes('Profile field'));
        await key('Tab');await key('Enter');await wait(()=>screen().includes('Edit field'));
        await type(' edited');await key('Enter');await wait(()=>screen().includes('Field staged only'));
        assert.equal(text.consoleInput.line,null,'dialog uses same owner');
        await key('F4');await wait(()=>screen().includes('Preview wording'));
        await key('Enter');await wait(()=>screen().includes('Isolated two-turn preview')&&screen().includes('When do you feel sad?'));
        assert.match(screen(),/When do you feel sad\?/u,'preview rotates in its new session');
        await key('F4');await wait(()=>screen().includes('Preview wording'));
        await type(' draft');
        manager.layout(pageOf(320,216));await wait(()=>frameReady()&&screen().includes('Preview wording'));
        assert.match(screen(),/I feel sad draft/u,'resize retains pending literal preview text');
        keyboard.blur();await wait(()=>frameReady()&&screen().includes('Input recovered'));
        assert.ok(!screen().includes('Preview wording'),'recovery cancels pending dialog');
        manager.layout(pageOf(640,300));await wait(()=>frameReady()&&screen().includes('ELIZA Profile Author'));
        await key('F6');await wait(()=>screen().includes('Install profile'));
        await key('Escape');await wait(()=>screen().includes('Install cancelled'));
        await key('F6');await wait(()=>screen().includes('Install profile'));
        await key('Enter');await wait(()=>screen().includes('Installed.'));
        await key('F6');await wait(()=>screen().includes('Install profile'));
        await key('Enter');await wait(()=>screen().includes('version must increase'));
        await key('F7');await wait(()=>screen().includes('Discard staged edits'));
        await key('Escape');await wait(()=>screen().includes('Revert cancelled'));
        // Interrupt only after the toolkit's flush-before-frame boundary, not
        // midway through a private modal-uncover painting transaction.
        await wait(()=>frameReady()&&!screen().includes('Discard staged edits'));
        assert.equal(machine.interrupt(),true);await wait(ready);
        await line('continue',true);
        await wait(frameReady);
        assert.match(screen(),/ELIZA Profile Author/u,'continue resumes same toolkit owner');
        assert.equal(machine.interrupt(),true);await wait(ready);
        await line('abort');
        assert.equal(text.consoleScreenActive,false,'abort restores screen scope');
        assert.equal(text.consoleInput.selection,0,'abort releases input owner');
        manager.layout(pageOf(640,300));await wait(ready);
        assert.equal(row(0).slice(0,12),'AUTHOR PRIOR','abort restores clipped prior backing');
        await line('(unless (and (string-search (eliza-author-field stage \'description) " edited") (= (eliza-profile-version (eliza-profile \'author-console)) 1)) (error "author accept/install state"))');
        await line('(eliza-author-run stage)',true);
        await key('F7');await wait(()=>screen().includes('Discard staged edits'));
        await key('Enter');await wait(()=>screen().includes('Stage reverted only'));
        await key('Escape',{},true);await wait(ready);
        assert.equal(text.consoleScreenActive,false,'ordinary exit restores screen');
        assert.equal(text.consoleInput.selection,0,'ordinary exit releases toolkit owner');
        assert.equal(row(0).slice(0,12),'AUTHOR PRIOR','exit restores current caller');
        await line('(unless (and (eq? (eliza-author-field stage \'id) \'original) (= (eliza-profile-version (eliza-profile \'author-console)) 1)) (error "revert touched registry"))');
      }
      console.log(`${compiled?'Compiled':'Reference'}: author workbench finite console painting/screen restoration pass${compiled?' (single toolkit owner)':''}`);
    } finally {
      for(const port of ports) port.terminate();
      if(!machine.host.halted) machine.host.syscall(SYSCALL.exit,0);
    }
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runAuthorChecks();

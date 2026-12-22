/** Actual wdos VMs, source-local layout, no personal home or physical audio. */
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {TTS_FILES} from './files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const userArgs=process.argv.slice(2);
if(userArgs.length && !(userArgs.length===2 && userArgs[0]==='--dictionary'))
  throw Error('Usage: node tests/tts/run-tts-tests.mjs [--dictionary PREPARED-DIRECTORY]');
const [{typeLines},{RecordingAudioBackend},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/os/audio-backend.js','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
const files=Object.fromEntries(TTS_FILES);
const root='/home/nlp/tts/';
const testRoot='/home/tests/tts/';
const exampleRoot=root+'examples/';
const sources=JSON.parse(readFileSync(resolve(PROJECT,'nlp/tts/sources.json'),'utf8'));
for(const file of sources.cmudict.files){
  const bytes=readFileSync(resolve(PROJECT,'nlp/tts',file.local));
  assert.equal(bytes.length,file.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);
}
const inventory=readFileSync(resolve(PROJECT,'tests/tts/fixtures/cmudict.phones'),'utf8')
  .trim().split('\n').map(line=>line.split('\t'));
assert.equal(inventory.length,39);
console.log(`Pinned CMUdict ${sources.cmudict.revision}: inventory/license bytes verified`);
function makeVfs(audio){
  const vfs=createRoot(audio?{audio}:{});
  seedRoot(vfs,[...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(files)]);
  return vfs;
}
for(const compiled of [false,true]){
  let backendCalls=0;
  const output=await typeLines([
    `(load "${root}init.lisp")`,
    '(define identity tts-probe-clip)','77',
    `(require "${root}init.lisp")`,
    '(unless (and (= _ 77) (eq? identity tts-probe-clip)) (error "quiet identity"))',
    `(run-file "${testRoot}tests.lisp")`,
    `(run-file "${testRoot}render-tests.lisp")`,
    `(run-file "${testRoot}sequence-tests.lisp")`,
    `(run-file "${testRoot}pronounce-tests.lisp")`,
    `(run-file "${exampleRoot}demo.lisp")`,
  ],{compiled,vfs:makeVfs(()=>{backendCalls++;throw new Error('pure TTS touched device');})});
  assert.doesNotMatch(output,/error:|restarts:/u);
  const report=output.match(/TTS phase1: (\d+) checks passed/u);
  assert.ok(report,output);assert.ok(Number(report[1])>250,output);
  assert.equal(backendCalls,0);
  const renderReport=output.match(/TTS phase2: (\d+) checks passed/u);
  assert.ok(renderReport,output);assert.ok(Number(renderReport[1])>=700,output);
  const sequenceReport=output.match(/TTS phase3: (\d+) checks passed/u);
  assert.ok(sequenceReport,output);assert.ok(Number(sequenceReport[1])>=450,output);
  const pronunciationReport=output.match(/TTS phase4: (\d+) checks passed/u);
  assert.ok(pronunciationReport,output);assert.ok(Number(pronunciationReport[1])>=140,output);
  for(const symbol of ['AA','IY','UW','SIL'])assert.ok(output.includes(`(${symbol} 16000 3200 1/5)`),output);
  console.log(`${compiled?'Compiled':'Reference'}: ${report[0]}; ${renderReport[0]}; ${sequenceReport[0]}; ${pronunciationReport[0]}; quiet/device-free demo passed`);
  const names=await typeLines([
    `(load "${root}init.lisp")`,
    "(map (lambda (symbol) (list symbol (tts-ref (tts-phoneme symbol) 'kind))) (tts-phoneme-symbols))",
  ],{compiled,vfs:makeVfs()});
  assert.doesNotMatch(names,/error:/u);
  const actual=[...names.matchAll(/\(([A-Z]+) ([a-z]+)\)/gu)].map(match=>[match[1],match[2]]);
  assert.deepEqual(actual,inventory);
}
/** Compare actual VM outputs and an independently evaluated coefficient formula. */
const expressions=[
  '(tts-resonator-coefficients 16000 1000 100)',
  "(tts-probe-samples 'AA 1/1000 42)",
  "(tts-probe-samples 'IY 1/1000 42)",
  "(tts-probe-samples 'UW 1/1000 42)",
  "(audio-clip-samples (tts-probe-clip 'AA 1/1000 42))",
  ...[...inventory.map(row=>row[0]),'SIL'].map(symbol=>`(tts-render-samples '${symbol} 1/1000 42)`),
  ...[...inventory.map(row=>row[0]),'SIL'].map(symbol=>`(audio-clip-samples (tts-render-clip '${symbol} 1/1000 42))`),
  '(tts-notch-coefficients 16000 1000 180)',
  ...[
    "((AA 0.002 100) (IY 0.002 200))",
    "((HH 0.002) (UW 0.002))",
    "((P 0.003) (AE 0.003))",
    "((M 0.002) (N 0.002) (NG 0.002))",
    "((AY 0.004) (SIL 0.002) (AW 0.004))",
  ].flatMap(events=>[
    `(tts-sequence-samples '${events} 42)`,
    `(audio-clip-samples (tts-sequence-clip '${events} 42))`,
  ]),
];
const outputs=await Promise.all([false,true].map(compiled=>typeLines([
  `(load "${root}init.lisp")`,...expressions.map(expr=>`(begin (write ${expr}) (newline))`),
],{compiled,vfs:makeVfs()})));
const rows=outputs.map(output=>{
  assert.doesNotMatch(output,/error:/u);
  return [...output.matchAll(/#\(([^()]*)\)/gu)].map(match=>match[1].trim().split(/\s+/u).map(Number));
});
assert.equal(rows[0].length,expressions.length);assert.equal(rows[1].length,expressions.length);
for(let i=0;i<expressions.length;i++){
  assert.equal(rows[0][i].length,rows[1][i].length);
  for(let j=0;j<rows[0][i].length;j++)
    assert.ok(Math.abs(rows[0][i][j]-rows[1][i][j])<=(expressions[i].startsWith('(audio-clip-samples')?1:1e-8),`VM tolerance ${i}/${j}`);
}
const theta=2*Math.PI*1000/16000,r=Math.exp(-Math.PI*100/16000);
const want=[(1-r)*Math.sqrt(1+r*r-2*r*Math.cos(2*theta)),2*r*Math.cos(theta),-r*r];
for(const values of rows)for(let i=0;i<3;i++)assert.ok(Math.abs(values[0][i]-want[i])<1e-9);
const notchR=Math.exp(-Math.PI*180/16000),notchC=Math.cos(theta);
const notchGain=(1+notchR*notchR-2*notchR*notchC)/(2-2*notchC);
const wantNotch=[notchGain,-2*notchGain*notchC,notchGain,2*notchR*notchC,-notchR*notchR];
for(const values of rows)for(let i=0;i<5;i++)assert.ok(Math.abs(values[85][i]-wantNotch[i])<1e-9);
console.log('Cross-VM floats/PCM for all 40 phones, contextual sequences and independent coefficients passed');
const image=await typeLines([
  `(load "${root}init.lisp")`,
  "(define voice (tts-voice '()))","(define phone (tts-phone \"AA1\"))",
  "(define state (tts-source-state 42))","(define clip (tts-probe-clip 'AA 1/100 42))",
  "(define rendered (tts-render-clip 'SH 1/100 42))",
  "(define cursor (tts-sequence-state '((HH 0.01) (AH 0.01) (OW 0.01)) 42))",
  "(define partial (tts-sequence-chunk cursor 37))",
  "(define saved-next (tts-sequence-chunk (vector-ref partial 1) 31))",
  '(define alias clip)','(save "/tmp/tts.image")','(set! clip #f)','(set! partial #f)',
  '(restore "/tmp/tts.image")',
  '(unless (and (eq? clip alias) (equal? phone \'#(AA 1)) (equal? state (tts-source-state 42)) (= (tts-ref voice \'pitch) 120) (equal? (audio-clip-samples rendered) (audio-clip-samples (tts-render-clip \'SH 1/100 42)))) (error "TTS image"))',
  '(display "TTS_IMAGE_OK")',
  '(unless (equal? (tts-sequence-chunk (vector-ref partial 1) 31) saved-next) (error "sequence cursor image"))',
],{compiled:true,vfs:makeVfs()});
assert.doesNotMatch(image,/error:/u);assert.match(image,/TTS_IMAGE_OK/u);
console.log('Compiled pure-data image round trip passed');
for(const compiled of [false,true]){
  const backend=new RecordingAudioBackend();backend.status='blocked';
  const output=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,"(tts-audition 'AA)",
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/\(not-ready blocked\)/u);
  assert.equal(backend.events.length,0);
}
console.log('Both VMs: audition quiet load/blocked refusal passed (no physical audio)');
class CompletingBackend extends RecordingAudioBackend{
  state(){if(this.voices.size)this.advance(1);return super.state();}
}
class RefusingBackend extends RecordingAudioBackend{
  attempts=0;
  start(){this.attempts++;throw new Error('injected backend start refusal');}
}
class CancellingBackend extends RecordingAudioBackend{
  cancelled=false;
  state(){
    if(this.voices.size && !this.cancelled){this.cancelled=true;this.setState('suspended');}
    return super.state();
  }
}
class SelectiveCompletingBackend extends RecordingAudioBackend{
  completedLocal=false;
  seconds=0.4;
  state(){
    if(this.voices.size===2 && !this.completedLocal){
      this.completedLocal=true;this.advance(this.seconds);
    }
    return super.state();
  }
}
for(const compiled of [false,true]){
  const backend=new CompletingBackend();
  const output=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,"(tts-audition 'AA)",
    "(unless (= (cdr (assq 'active-voices (audio-capabilities))) 0) (error \"audition leaked voice\"))",
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/\(observed completed\)/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,1);
  assert.equal(backend.voices.size,0);
  const refused=new RefusingBackend();
  const refusal=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,
    "(guard (e (#t (display \"TTS_REFUSED\"))) (tts-audition 'IY))",
    "(unless (= (cdr (assq 'active-voices (audio-capabilities))) 0) (error \"refused voice leaked\"))",
  ],{compiled,vfs:makeVfs(()=>refused)});
  assert.doesNotMatch(refusal,/error:/u);assert.match(refusal,/TTS_REFUSED/u);
  assert.equal(refused.voices.size,0);assert.equal(refused.events.length,0);
}
console.log('Both VMs: explicit audition completion/refusal and owned cleanup passed (recording only)');
for(const compiled of [false,true]){
  const backend=new CompletingBackend();
  const output=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,"(tts-audition-phone 'M)","(tts-audition-pair 'S 'SH)",
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/\(\(observed completed\) \(observed completed\)\)/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,3);
  assert.equal(backend.voices.size,0);
  const refused=new RefusingBackend();
  const failure=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,
    "(guard (e (#t (display \"PAIR_REFUSED\"))) (tts-audition-pair 'P 'B))",
  ],{compiled,vfs:makeVfs(()=>refused)});
  assert.doesNotMatch(failure,/error:/u);assert.match(failure,/PAIR_REFUSED/u);
  assert.equal(refused.events.length,0);assert.equal(refused.voices.size,0);
  assert.equal(refused.attempts,1);
  const blocked=new RecordingAudioBackend();blocked.status='blocked';
  const denied=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,"(tts-audition-pair 'IY 'IH)",
  ],{compiled,vfs:makeVfs(()=>blocked)});
  assert.doesNotMatch(denied,/error:/u);assert.match(denied,/second-not-started/u);
  assert.equal(blocked.events.length,0);
  const cancelled=new CancellingBackend();
  const cancellation=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,"(tts-audition-pair 'M 'N)",
  ],{compiled,vfs:makeVfs(()=>cancelled)});
  assert.doesNotMatch(cancellation,/error:/u);assert.match(cancellation,/observed cancelled/u);
  assert.match(cancellation,/second-not-started/u);
  assert.equal(cancelled.events.filter(event=>event.kind==='start').length,1);
  assert.equal(cancelled.voices.size,0);
}
console.log('Both VMs: Phase2 phone/pair audition completion, refusal and no queued second voice passed');
for(const compiled of [false,true])for(const entry of ['audition.lisp','audition-render.lisp']){
  const backend=new CompletingBackend();
  const output=await typeLines([`(run-file "${exampleRoot}${entry}")`],
    {compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,1);
  assert.equal(backend.voices.size,0);
  assert.equal(output.includes('Phone: AA'),entry==='audition-render.lisp');
}
console.log('Both VMs: legacy and new guarded audition entry points each play once');
for(const compiled of [false,true]){
  const backend=new SelectiveCompletingBackend();
  const output=await typeLines([
    `(load "${exampleRoot}audition.lisp")`,
    "(define caller (audio-play-voice! (audio-clip (make-vector 48000 0) 8000) 0))",
    "(tts-audition-phone 'AA)",
    "(unless (eq? (audio-voice-state caller) 'playing) (error \"caller voice stopped\"))",
    '(audio-stop! caller)',
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,2);
  assert.equal(backend.events.filter(event=>event.kind==='stop').length,1);
  assert.equal(backend.voices.size,0);
}
console.log('Both VMs: phone audition preserves an independently tracked caller voice');
for(const compiled of [false,true]){
  const backend=new CompletingBackend();
  const output=await typeLines([
    `(load "${exampleRoot}sequence-audition.lisp")`,
    "(tts-audition-example 'hello)","(tts-audition-example 'cat)",
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,2);
  assert.equal(backend.voices.size,0);
  const cancelled=new CancellingBackend();
  const result=await typeLines([
    `(load "${exampleRoot}sequence-audition.lisp")`,"(tts-audition-example 'hello-world)",
  ],{compiled,vfs:makeVfs(()=>cancelled)});
  assert.doesNotMatch(result,/error:/u);assert.match(result,/observed cancelled/u);
  assert.equal(cancelled.events.filter(event=>event.kind==='start').length,1);
  assert.equal(cancelled.voices.size,0);
  const blocked=new RecordingAudioBackend();blocked.status='blocked';
  const denied=await typeLines([
    `(load "${exampleRoot}sequence-audition.lisp")`,"(tts-audition-example 'hello)",
  ],{compiled,vfs:makeVfs(()=>blocked)});
  assert.doesNotMatch(denied,/error:/u);assert.match(denied,/not-ready blocked/u);
  assert.equal(blocked.events.length,0);
}
console.log('Both VMs: authored word/phrase auditions use one owned buffer and do not replay cancellation');
for(const compiled of [false,true]){
  const backend=new SelectiveCompletingBackend();backend.seconds=2;
  const result=await typeLines([
    `(load "${exampleRoot}sequence-audition.lisp")`,
    "(define caller (audio-play-voice! (audio-clip (make-vector 48000 0) 8000) 0))",
    "(tts-audition-example 'hello)",
    "(unless (eq? (audio-voice-state caller) 'playing) (error \"sequence stopped caller\"))",
    "(audio-stop! caller)",
  ],{compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(result,/error:/u);assert.match(result,/observed completed/u);
  assert.equal(backend.events.filter(event=>event.kind==='start').length,2);
  assert.equal(backend.events.filter(event=>event.kind==='stop').length,1);
  assert.equal(backend.voices.size,0);
}
console.log('Both VMs: one-buffer sequence audition preserves the caller voice');
const long=await typeLines([
  `(load "${root}init.lisp")`,
  "(define long (tts-render-clip 'AA 6 42 (tts-voice '((rate . 8000)))))",
  '(unless (and (= (audio-clip-duration long) 6) (= (audio-clip-sample-count long) 48000)) (error "long render"))',
  '(display "LONG_RENDER_OK")',
],{compiled:true,vfs:makeVfs()});
assert.doesNotMatch(long,/error:/u);assert.match(long,/LONG_RENDER_OK/u);
console.log('Compiled six-second render passed without a device or five-second ceiling');
const longSequence=await typeLines([
  `(load "${root}init.lisp")`,
  "(define long (tts-sequence-clip '((AA 2) (IY 2) (UW 2)) 42 '((rate . 8000))))",
  '(unless (and (= (audio-clip-duration long) 6) (= (audio-clip-sample-count long) 48000)) (error "long sequence"))',
  '(display "LONG_SEQUENCE_OK")',
],{compiled:true,vfs:makeVfs()});
assert.doesNotMatch(longSequence,/error:/u);assert.match(longSequence,/LONG_SEQUENCE_OK/u);
console.log('Compiled continuous six-second sequence passed without a duration ceiling');
const dense=await typeLines([
  `(load "${root}init.lisp")`,
  "(define dense (tts-sequence-clip (vector->list (make-vector 256 '(AA 1/1000))) 42 '((rate . 8000))))",
  '(unless (and (= (audio-clip-sample-count dense) 2048) (= (audio-clip-duration dense) 32/125)) (error "dense sequence"))',
  '(display "DENSE_SEQUENCE_OK")',
],{compiled:true,vfs:makeVfs()});
assert.doesNotMatch(dense,/error:/u);assert.match(dense,/DENSE_SEQUENCE_OK/u);
console.log('Compiled maximum 256-entry sequence passed');
for(const compiled of [false,true]){
  const result=await typeLines([
    `(load "${root}init.lisp")`,
    "(define events '((HH 0.01) (IY 0.01)))",
    "(begin (let* ((state (tts-sequence-state events 42)) (prefix (tts-sequence-chunk state 37))) (wait-frame) (let ((tail (tts-sequence-chunk (vector-ref prefix 1) 65536))) (unless (equal? (vector-append (vector-ref prefix 0) (vector-ref tail 0)) (tts-sequence-samples events 42)) (error \"sequence replay\")))) (display \"SEQ_FRAME_OK\"))",
  ],{compiled,vfs:makeVfs()});
  assert.doesNotMatch(result,/error:/u);
  assert.equal(result.match(/SEQ_FRAME_OK/gu)?.length,1,result);
}
console.log('Both VMs: frame suspension/replay preserves chunk data and prints once');
// The shared pace fixture parses argv on import; our dictionary option belongs
// to this runner, not that harness.
const runnerArgv=process.argv;
let audioTestSession;
try{
  process.argv=runnerArgv.slice(0,2);
  ({audioTestSession}=await import(pathToFileURL(resolve(WDOS,'tools/audio-test-session.mjs')).href));
}finally{process.argv=runnerArgv;}
for(const restart of ['abort','continue']){
  let effects=0;
  const p=audioTestSession({audio:()=>{effects++;throw new Error('pure sequence acquired audio');}});
  try{
    seedRoot(p.vfs,Object.entries(files));
    await p.until(p.idle);await p.type(`(load "${root}init.lisp")`);
    await p.type("(define events '((HH 0.01) (IY 0.01)))");
    await p.type('(define final #f)');
    await p.type("(begin (define prefix (tts-sequence-chunk (tts-sequence-state events 42) 37)) (wait-frame) (set! final (tts-sequence-chunk (vector-ref prefix 1) 65536)) (display \"SEQ_RESTART_OK\"))",false);
    await p.until(()=>p.machine.host.waitingForFrame);
    assert.equal(p.machine.interrupt(),true);
    await p.until(()=>p.text.inputActive && p.output().includes('restarts:'));
    await p.type(restart);
    await p.type(restart==='continue'
      ? '(unless (equal? (vector-append (vector-ref prefix 0) (vector-ref final 0)) (tts-sequence-samples events 42)) (error "sequence continue"))'
      : '(unless (eq? final #f) (error "sequence abort"))');
    assert.doesNotMatch(p.output().replace('error: interrupted','expected interruption'),/error:/u);
    assert.equal(/(?:^|\n)SEQ_RESTART_OK/u.test(p.output()),restart==='continue');
    assert.equal(effects,0);
  }finally{p.close();}
}
console.log('Compiled debugger Abort/Continue preserves pure sequence cursors without audio effects');
const cli=spawnSync(process.execPath,[resolve(PROJECT,'tests/tts/cli.mjs'),'nlp/tts/examples/demo.lisp'],
  {cwd:PROJECT,encoding:'utf8',timeout:60000});
assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
assert.equal(cli.stdout,'(AA 16000 3200 1/5)\n(IY 16000 3200 1/5)\n(UW 16000 3200 1/5)\n(SIL 16000 3200 1/5)\n');
console.log('Compiled CLI exact device-free demo passed');
const renderCli=spawnSync(process.execPath,[resolve(PROJECT,'tests/tts/cli.mjs'),'nlp/tts/examples/demo-render.lisp'],
  {cwd:PROJECT,encoding:'utf8',timeout:60000});
assert.equal(renderCli.status,0,renderCli.stderr);assert.equal(renderCli.stderr,'');
assert.equal(renderCli.stdout,[...inventory.map(row=>row[0]),'SIL']
  .map(symbol=>`(${symbol} 16000 160 1/100)\n`).join(''));
console.log('Compiled CLI exact 40-phone render demo passed');
const sequenceCli=spawnSync(process.execPath,[resolve(PROJECT,'tests/tts/cli.mjs'),'nlp/tts/examples/sequence-examples.lisp'],
  {cwd:PROJECT,encoding:'utf8',timeout:60000});
assert.equal(sequenceCli.status,0,sequenceCli.stderr);assert.equal(sequenceCli.stderr,'');
assert.equal(sequenceCli.stdout,'(hello 16000 7680 12/25)\n(cat 16000 5440 17/50)\n(sip 16000 5120 8/25)\n(ship 16000 5120 8/25)\n');
console.log('Compiled CLI exact authored sequence demo passed');
const heldout=JSON.parse(readFileSync(resolve(PROJECT,'tests/tts/fixtures/g2p-heldout.json'),'utf8'));
const evaluations=await Promise.all([false,true].map(compiled=>typeLines([
  `(load "${root}init.lisp")`,
  ...heldout.words.map(row=>`(begin (write (vector-ref (tts-spell-word ${JSON.stringify(row.word)}) 0)) (newline))`),
],{compiled,vfs:makeVfs()})));
let heldoutCorrect;
for(const output of evaluations){
  assert.doesNotMatch(output,/error:/u);
  const phones=[...output.matchAll(/\((?:"[A-Z0-9]+"(?: )?)+\)/gu)]
    .map(match=>[...match[0].matchAll(/"([^"]+)"/gu)].map(m=>m[1]));
  assert.equal(phones.length,heldout.words.length,output);
  const correct=phones.filter((p,i)=>heldout.words[i].variants.some(v=>JSON.stringify(v)===JSON.stringify(p))).length;
  if(heldoutCorrect===undefined)heldoutCorrect=correct;else assert.equal(correct,heldoutCorrect);
}
console.log(`Heldout original spelling rules: ${heldoutCorrect}/${heldout.words.length} exact word matches (not general accuracy)`);
const shard=readFileSync(resolve(PROJECT,'tests/tts/fixtures/cmudict-shard.txt'),'utf8');
for(const compiled of [false,true]){
  const vfs=makeVfs();seedRoot(vfs,[['/home/dict/ed.txt',shard]]);
  const output=await typeLines([
    `(load "${root}init.lisp")`,
    "(define disk (tts-disk-dictionary \"/home/dict\"))",
    "(define word (tts-pronounce-word \"quasar\" (list (cons 'dictionary disk))))",
    "(unless (and (eq? (tts-ref word 'source) 'cmudict-disk) (equal? (tts-ref word 'phones) '(\"K\" \"W\" \"EY1\" \"Z\" \"AA0\" \"R\"))) (error \"disk pronunciation\"))",
    "(tts-pronounce-word \"quasar\" (list (cons 'dictionary (tts-disk-dictionary \"/home/missing\")) '(overrides . ((\"quasar\" (\"K\" \"W\" \"AA1\"))))))",
    "(guard (e (#t (display \"DISK_REFUSED\"))) (tts-pronounce-word \"quasar\" (list (cons 'dictionary (tts-disk-dictionary \"/home/missing\")))))",
    '(display "DISK_OK")',
  ],{compiled,vfs});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/DISK_REFUSED/u);assert.match(output,/DISK_OK/u);
  for(const bad of ["TTS-CMUDICT-1\taa\nquasar\tK W EY1 Z AA0 R\n","TTS-CMUDICT-1\ted\nquasar\t(exit)\n"]){
    const broken=makeVfs();seedRoot(broken,[['/home/dict/ed.txt',bad]]);
    const result=await typeLines([`(load "${root}init.lisp")`,
      "(guard (e (#t (display \"BAD_SHARD_REFUSED\"))) (tts-pronounce-word \"quasar\" (list (cons 'dictionary (tts-disk-dictionary \"/home/dict\")))))"],
      {compiled,vfs:broken});
    assert.doesNotMatch(result,/error:/u);assert.match(result,/BAD_SHARD_REFUSED/u);
  }
}
console.log('Both VMs: bounded binary shard lookup, override-before-I/O and malformed/missing refusal passed');
for(const compiled of [false,true]){
  const backend=new CompletingBackend();
  const output=await typeLines([`(load "${exampleRoot}text-audition.lisp")`,
    compiled?'(tts-say "Hello, world!")':'(tts-say "Hello")','(display "TEXT_SAY_OK")'],
    {compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);assert.match(output,/TEXT_SAY_OK/u);
  assert.equal(backend.events.filter(e=>e.kind==='start').length,1);
  assert.equal(backend.voices.size,0);
  const cancel=new CancellingBackend();
  const canceled=await typeLines([`(load "${exampleRoot}text-audition.lisp")`,'(tts-say "Hello")'],
    {compiled,vfs:makeVfs(()=>cancel)});
  assert.doesNotMatch(canceled,/error:/u);assert.match(canceled,/observed cancelled/u);
  assert.equal(cancel.events.filter(e=>e.kind==='start').length,1);
  assert.equal(cancel.voices.size,0);
  const blocked=new RecordingAudioBackend();blocked.status='blocked';
  const denied=await typeLines([`(load "${exampleRoot}text-audition.lisp")`,'(tts-say "Hello")'],
    {compiled,vfs:makeVfs(()=>blocked)});
  assert.doesNotMatch(denied,/error:/u);assert.match(denied,/not-ready blocked/u);
  assert.equal(blocked.events.length,0);
}
console.log('Both VMs: text audition completion/cancellation/readiness passed (recording only)');
for(const compiled of [false,true]){
  const backend=new SelectiveCompletingBackend();backend.seconds=2;
  const output=await typeLines([`(load "${exampleRoot}text-audition.lisp")`,
    "(define caller (audio-play-voice! (audio-clip (make-vector 48000 0) 8000) 0))",
    '(tts-say "Hello")',
    "(unless (eq? (audio-voice-state caller) 'playing) (error \"text stopped caller\"))",
    '(audio-stop! caller)'],
    {compiled,vfs:makeVfs(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);
  assert.equal(backend.events.filter(e=>e.kind==='start').length,2);
  assert.equal(backend.events.filter(e=>e.kind==='stop').length,1);
  assert.equal(backend.voices.size,0);
}
console.log('Both VMs: text audition preserves the caller voice');
const textImage=await typeLines([`(load "${root}init.lisp")`,
  '(define text-plan (tts-pronounce "Hello, world!"))',
  "(define overrides (tts-dictionary '((\"special\" (\"S\" \"P\" \"EH1\" \"SH\" \"AH0\" \"L\")))))",
  '(save "/tmp/text.image")','(set! text-plan #f)','(restore "/tmp/text.image")',
  '(unless (equal? text-plan (tts-pronounce "Hello, world!")) (error "text image"))',
  '(display "TEXT_IMAGE_OK")'],
  {compiled:true,vfs:makeVfs()});
assert.doesNotMatch(textImage,/error:/u);assert.match(textImage,/TEXT_IMAGE_OK/u);
const textCli=spawnSync(process.execPath,[resolve(PROJECT,'tests/tts/cli.mjs'),'nlp/tts/examples/text-demo.lisp'],
  {cwd:PROJECT,encoding:'utf8',timeout:60000});
assert.equal(textCli.status,0,textCli.stderr);assert.equal(textCli.stderr,'');
assert.match(textCli.stdout,/"hello" cmudict \("HH" "AH0" "L" "OW1"\)/u);
assert.match(textCli.stdout,/"world" cmudict \("W" "ER1" "L" "D"\)/u);
console.log('Compiled text-plan image and headless CLI pronunciation trace passed');
if(process.argv.includes('--dictionary')){
  const at=process.argv.indexOf('--dictionary');assert.ok(process.argv[at+1]);
  const directory=resolve(process.argv[at+1]),manifest=JSON.parse(readFileSync(resolve(directory,'manifest.json'),'utf8'));
  const {PIN}=await import(pathToFileURL(resolve(PROJECT,'dev/nlp/prepare-tts-dictionary.mjs')).href);
  assert.deepEqual(manifest.pin,PIN);assert.equal(manifest.files.length,256);assert.equal(manifest.words,124101);
  assert.equal(manifest.skippedRows,2093);
  assert.equal(new Set(manifest.files.map(file=>file.name)).size,256);
  assert.deepEqual(readFileSync(resolve(directory,'LICENSE.txt')),readFileSync(resolve(PROJECT,'nlp/tts/CMUDICT-LICENSE.txt')));
  const vfs=makeVfs();
  for(const file of manifest.files){
    assert.match(file.name,/^[a-f0-9]{2}\.txt$/u);
    assert.ok(Number.isInteger(file.bytes)&&file.bytes>=1&&file.bytes<=65536);
    assert.equal(statSync(resolve(directory,file.name)).size,file.bytes);
    const bytes=readFileSync(resolve(directory,file.name));
    assert.equal(bytes.length,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);
    seedRoot(vfs,[['/home/full-dict/'+file.name,bytes.toString('ascii')]]);
  }
  const result=await typeLines([`(load "${root}init.lisp")`,
    "(define full (tts-disk-dictionary \"/home/full-dict\"))",
    ...heldout.words.map(row=>`(unless (eq? (tts-ref (tts-pronounce-word ${JSON.stringify(row.word)} (list (cons 'dictionary full))) 'source) 'cmudict-disk) (error "full dictionary lookup"))`),
    '(display "FULL_DICTIONARY_OK")'],
    {compiled:true,vfs});
  assert.doesNotMatch(result,/error:/u);assert.match(result,/FULL_DICTIONARY_OK/u);
  console.log('Optional full supported CMUdict pack: 256 hashes and heldout disk lookups passed');
}

/** Phase6 isolated actual-VM and lifecycle checks; no physical audio/home. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TTS_FILES} from './files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{RecordingAudioBackend},{audioTestSession},{SYSCALL}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js','src/os/audio-backend.js','tools/audio-test-session.mjs','src/os/abi.js',
].map(p=>import(pathToFileURL(resolve(WDOS,p)).href)));
const files=TTS_FILES;
function filesystem(audio){const vfs=createRoot({audio});seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')]),...files]);return vfs;}
class Completing extends RecordingAudioBackend{state(){if(this.voices.size)this.advance(5);return super.state();}}
class Selective extends RecordingAudioBackend{done=false;state(){if(this.voices.size===2&&!this.done){this.done=true;this.advance(2);}return super.state();}}
const compiledOnly=process.env.TTS_COMPILED_ONLY==='1';
if(compiledOnly)console.log('Explicit compiled-only API run: reference checks NOT RUN (tracked separately in #5)');
for(const compiled of compiledOnly?[true]:[false,true]){
  const pure=await typeLines(['(run-file "/home/tests/tts/api-tests.lisp")'],{compiled,vfs:filesystem(()=>{throw Error('pure prepare acquired audio');})});
  assert.doesNotMatch(pure,/error:/u);assert.match(pure,/phase6 API: checks passed/u);
  const backend=new Completing();
  const play=await typeLines(['(load "/home/nlp/tts/api.lisp")','(define prepared (tts-prepare "Hello."))',
    '(tts-play-prepared prepared)','(tts-play-prepared prepared)','(tts-speak "Hello?" \'((prosody . ())))'],
    {compiled,vfs:filesystem(()=>backend)});
  assert.doesNotMatch(play,/error:/u);assert.equal(backend.events.filter(e=>e.kind==='start').length,3);assert.equal(backend.voices.size,0);
  const blocked=new RecordingAudioBackend();blocked.status='blocked';
  const output=await typeLines(['(load "/home/nlp/tts/examples/application.lisp")','(run-file "/home/nlp/tts/examples/application.lisp")'],
    {compiled,vfs:filesystem(()=>blocked)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/not-ready blocked/u);assert.equal(blocked.events.length,0);
  console.log(`${compiled?'Compiled':'Reference'} API preparation/reuse, opt-in prosody and guarded refusal passed`);
  const fault=new RecordingAudioBackend();
  const failure=await typeLines(['(load "/home/nlp/tts/api.lisp")',
    '(set! audio-voice-state (lambda (voice) (error "injected state getter")))',
    '(guard (e (#t (display "API_FAULT_CAUGHT"))) (tts-speak "Hello."))'],
    {compiled,vfs:filesystem(()=>fault)});
  assert.match(failure,/API_FAULT_CAUGHT/u);assert.equal(fault.voices.size,0);
  assert.equal(fault.events.filter(e=>e.kind==='start').length,1);assert.equal(fault.events.filter(e=>e.kind==='stop').length,1);
  console.log(`${compiled?'Compiled':'Reference'} user state-getter fault still stops the owned voice`);
  const isolated=new Selective();
  const caller=await typeLines(['(load "/home/nlp/tts/api.lisp")',
    '(define caller (audio-play-voice! (audio-clip (make-vector 48000 0) 8000) 0))',
    '(tts-speak "Hello.")',
    '(unless (eq? (audio-voice-state caller) \'playing) (error "API stopped caller"))','(audio-stop! caller)'],
    {compiled,vfs:filesystem(()=>isolated)});
  assert.doesNotMatch(caller,/error:/u);assert.equal(isolated.events.filter(e=>e.kind==='start').length,2);
  assert.equal(isolated.events.filter(e=>e.kind==='stop').length,1);assert.equal(isolated.voices.size,0);
  console.log(`${compiled?'Compiled':'Reference'} API preserves the caller's independent voice`);
}
for(const restart of ['abort','continue']){
  const backend=new RecordingAudioBackend(),p=audioTestSession({audio:()=>backend});
  try{
    seedRoot(p.vfs,files);await p.until(p.idle);await p.type('(load "/home/nlp/tts/api.lisp")');
    await p.type('(tts-speak "Hello.")',false);await p.until(()=>backend.voices.size===1&&p.machine.host.waitingForFrame);
    assert.equal(p.machine.interrupt(),true);await p.until(()=>p.text.inputActive&&p.output().includes('restarts:'));
    if(restart==='continue')backend.advance(5);
    await p.type(restart);assert.equal(backend.voices.size,0);assert.equal(backend.events.filter(e=>e.kind==='start').length,1);
    assert.doesNotMatch(p.output().replace('error: interrupted','expected interruption'),/error:/u);
  }finally{p.close();}
  console.log(`Compiled API debugger ${restart}: owned cleanup/no replay passed`);
}
const image=await typeLines(['(load "/home/nlp/tts/api.lisp")','(define prepared (tts-prepare "Hello."))',
  '(save "/tmp/api.image")','(set! prepared #f)','(restore "/tmp/api.image")',
  '(unless (audio-clip? (tts-ref prepared \'clip)) (error "prepared image"))','(display "API_IMAGE_OK")'],
  {compiled:true,vfs:filesystem()});
assert.doesNotMatch(image,/error:/u);assert.match(image,/API_IMAGE_OK/u);console.log('Prepared image round trip passed');
const long=await typeLines(['(load "/home/nlp/tts/api.lisp")',
  '(define prepared (tts-prepare (string-join (vector->list (make-vector 10 "hello")) " ")))',
  '(unless (= (audio-clip-duration (tts-ref prepared \'clip)) 53/10) (error "API long duration"))',
  '(display "API_LONG_OK")'],{compiled:true,vfs:filesystem(()=>{throw Error('long prepare acquired audio');})});
assert.doesNotMatch(long,/error:/u);assert.match(long,/API_LONG_OK/u);console.log('Compiled 5.3-second prepared text is complete and device-free');
for(const action of [SYSCALL.exit,SYSCALL.reboot]){
  const backend=new RecordingAudioBackend(),p=audioTestSession({audio:()=>backend});
  try{
    seedRoot(p.vfs,files);await p.until(p.idle);await p.type('(load "/home/nlp/tts/api.lisp")');
    await p.type('(tts-speak "Hello.")',false);await p.until(()=>backend.voices.size===1&&p.machine.host.waitingForFrame);
    const late=[...backend.voices][0].ended;
    p.machine.host.syscall(action,0);assert.equal(backend.voices.size,0);late();assert.equal(backend.voices.size,0);
  }finally{p.close();}
}
console.log('Active API voice halt/reboot and late completion cleanup passed');
{
  const backend=new RecordingAudioBackend(),p=audioTestSession({audio:()=>backend});
  try{
    seedRoot(p.vfs,[...files,['/home/bad.image','not an image']]);await p.until(p.idle);
    await p.type('(load "/home/nlp/tts/api.lisp")');await p.type('(save "/tmp/api.image")');
    await p.type('(tts-speak "Hello.")',false);await p.until(()=>backend.voices.size===1&&p.machine.host.waitingForFrame);
    assert.equal(p.machine.interrupt(),true);await p.until(()=>p.text.inputActive&&p.output().includes('restarts:'));
    await p.type('(guard (e (#t (display "RESTORE_REFUSED"))) (restore "/home/bad.image"))',false);
    await p.until(()=>p.text.inputActive&&p.output().includes('RESTORE_REFUSED'));assert.equal(backend.voices.size,1);
    await p.type('(restore "/tmp/api.image")',false);
    await p.until(()=>p.text.inputActive&&p.output().includes('restored /tmp/api.image'));assert.equal(backend.voices.size,0);
    await p.type('abort');
    await p.type('(tts-speak "Hello.")',false);await p.until(()=>backend.voices.size===1&&p.machine.host.waitingForFrame);
    backend.advance(5);await p.until(p.idle);assert.equal(backend.voices.size,0);
  }finally{p.close();}
}
console.log('Compiled refused/accepted debugger restore preserves/resets API audio and permits fresh playback');

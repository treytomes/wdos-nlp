/** Focused Phase5 checks, isolated VMs; never physical playback or personal home. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TTS_FILES} from './files.mjs';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{RecordingAudioBackend}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js','src/os/audio-backend.js',
].map(p=>import(pathToFileURL(resolve(WDOS,p)).href)));
function filesystem(audio){const vfs=createRoot({audio});seedRoot(vfs,[
  ...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')]),
  ...TTS_FILES,
]);return vfs;}
class Completing extends RecordingAudioBackend{state(){if(this.voices.size)this.advance(5);return super.state();}}
for(const compiled of [false,true]){
  const pure=await typeLines(['(run-file "/home/tests/tts/prosody-tests.lisp")'],
    {compiled,vfs:filesystem(()=>{throw Error('pure prosody acquired audio');})});
  assert.doesNotMatch(pure,/error:/u);assert.match(pure,/initial planner: checks passed/u);
  const backend=new Completing();
  const output=await typeLines(['(load "/home/nlp/tts/examples/prosody-audition.lisp")',
    '(tts-say-prosody "Hello.")'],{compiled,vfs:filesystem(()=>backend)});
  assert.doesNotMatch(output,/error:/u);assert.match(output,/observed completed/u);
  assert.equal(backend.events.filter(e=>e.kind==='start').length,1);assert.equal(backend.voices.size,0);
  const blocked=new RecordingAudioBackend();blocked.status='blocked';
  const denied=await typeLines(['(load "/home/nlp/tts/examples/prosody-audition.lisp")',
    '(tts-say-prosody "Hello.")'],{compiled,vfs:filesystem(()=>blocked)});
  assert.doesNotMatch(denied,/error:/u);assert.match(denied,/not-ready blocked/u);assert.equal(blocked.events.length,0);
  console.log(`${compiled?'Compiled':'Reference'}: prosody/reduction, pure PCM and owned audition checks passed`);
}
const expressions=['(tts-ref (tts-prosody-plan "Hello world.") \'events)',
  '(audio-clip-samples (tts-prosody-clip "Hi." 42 \'((voice . ((rate . 8000))))))'];
const output=await Promise.all([false,true].map(compiled=>typeLines([
  '(load "/home/nlp/tts/prosody/prosody.lisp")',...expressions.map(x=>`(begin (write ${x}) (newline))`)],
  {compiled,vfs:filesystem(()=>{throw Error('pure comparison acquired audio');})})));
for(const text of output)assert.doesNotMatch(text,/error:/u);
const pcm=output.map(text=>[...text.matchAll(/#\(([^()]*)\)/gu)].map(m=>m[1].trim().split(/\s+/u).map(Number))[0]);
assert.ok(pcm[0]?.length);assert.equal(pcm[0].length,pcm[1].length);
for(let i=0;i<pcm[0].length;i++)assert.ok(Math.abs(pcm[0][i]-pcm[1][i])<=1);
const image=await typeLines(['(load "/home/nlp/tts/prosody/prosody.lisp")',
  '(define plan (tts-prosody-plan "The cat and the dog?"))',
  '(save "/tmp/prosody.image")','(set! plan #f)','(restore "/tmp/prosody.image")',
  '(unless (equal? plan (tts-prosody-plan "The cat and the dog?")) (error "prosody image"))',
  '(display "PROSODY_IMAGE_OK")'],{compiled:true,vfs:filesystem()});
assert.doesNotMatch(image,/error:/u);assert.match(image,/PROSODY_IMAGE_OK/u);
console.log('Cross-VM PCM tolerance and pure prosody image round trip passed');

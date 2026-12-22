/** treytomes/wdos-nlp#1: pinned exported baseline and actual-VM checks. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TTS_FILES} from './files.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const baseline='d155db3fe3cb8935f56db254898996c7e2697533';
const baselineHashes={
  'render.lisp':'e8ac0f73eaa38e254e28bd3f1fe554aa6a0317b65cd4483c6c0d7f9d56156d7c',
  'sequence.lisp':'c2dfb3406ea035139be848dc071b84ce893d5b2ef057c7fd564e51155b3526b7',
};
const frozen=Object.fromEntries(['render.lisp','sequence.lisp'].map(name=>[name,
  readFileSync(resolve(project,'tests/tts/fixtures/noise-baseline',name+'.txt'),'utf8')]));
for(const [name,text] of Object.entries(frozen))
  assert.equal(createHash('sha256').update(text).digest('hex'),baselineHashes[name]);
const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all(
  ['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js']
    .map(p=>import(pathToFileURL(resolve(wdos,p)).href)));
function filesystem(old){
  const vfs=createRoot({audio:()=>{throw Error('pure noise test acquired audio');}});
  seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')]),
    ...TTS_FILES.map(([path,text])=>{
      if(!old)return [path,text];
      if(path==='/home/nlp/tts/render/render.lisp')return [path,frozen['render.lisp']
        .replace('(require "phonemes.lisp")','(require "../core/phonemes.lisp")')
        .replace('(require "voice.lisp")','(require "../core/voice.lisp")')
        .replace('(require "acoustics.lisp")','(require "../core/acoustics.lisp")')];
      if(path==='/home/nlp/tts/render/sequence.lisp')return [path,frozen['sequence.lisp']];
      return [path,text];
    })]);
  return vfs;
}
const phones=['K','P','Z','DH','V','ZH','IH','AH','S','SH','CH','JH'];
const statistics=`(define (noise-summary phone single?)
 (let* ((a (if single? (tts-render-samples phone 0.1 42)
                      (tts-sequence-samples (list (list phone 0.1)) 42)))
        (n (vector-length a)))
  (let loop ((i 0) (sum 0.0) (peak 0.0))
   (if (= i n) (begin (write (vector n (sqrt (/ sum n)) peak)) (newline))
    (let ((x (vector-ref a i))) (loop (+ i 1) (+ sum (* x x)) (max peak (abs x))))))))`;
const results=[];
for(const compiled of [false,true]){
  const output=await typeLines(['(run-file "/home/tests/tts/noise-tests.lisp")'],{compiled,vfs:filesystem(false)});
  assert.doesNotMatch(output,/error:|restarts:/u);
  assert.match(output,/NOISE_CHECKS_OK/u);
  const summaries=[];
  for(const old of [true,false]){
    const out=await typeLines(['(load "/home/nlp/tts/api.lisp")',statistics,
      ...phones.flatMap(p=>[`(noise-summary '${p} #t)`,`(noise-summary '${p} #f)`])],
      {compiled,vfs:filesystem(old)});
    assert.doesNotMatch(out,/error:/u);
    const rows=[...out.matchAll(/#\(([^()]*)\)/gu)].map(m=>m[1].trim().split(/\s+/u).map(Number));
    assert.equal(rows.length,phones.length*2,out);
    for(const row of rows){assert.equal(row[0],1600);assert.ok(row[1]>0&&row[2]>0&&row[2]<=1);}
    summaries.push(rows);
  }
  for(let i=0;i<phones.length;i++)for(let single=0;single<2;single++){
    const a=summaries[0][2*i+single],b=summaries[1][2*i+single];
    if(i<6)assert.ok(b[1]<a[1],`${phones[i]} RMS must decrease, not become silence`);
    else assert.deepEqual(b,a,`${phones[i]} control RMS/peak unchanged`);
    results.push({vm:compiled?'compiled':'reference',phone:phones[i],renderer:single?'sequence':'single',
      baselineRms:a[1],candidateRms:b[1],baselinePeak:a[2],candidatePeak:b[2]});
  }
  // Every trace remains byte-identical against the old acoustic sources.
  const traces=[];
  for(const old of [true,false]){
    const out=await typeLines(['(load "/home/nlp/tts/api.lisp")',
      ...['cup','is','the','The blue cup is near the window.'].map(text=>
        `(begin (display "TRACE:") (write (tts-pronounce ${JSON.stringify(text)})) (newline))`),
      `(begin (display "TRACE:") (write (tts-pronounce "cup" '((overrides . (("cup" ("K" "AH1" "P"))))))) (newline))`],
      {compiled,vfs:filesystem(old)});
    assert.doesNotMatch(out,/error:/u);
    traces.push([...out.matchAll(/TRACE:([^\n]*)/gu)].map(m=>m[1]));
  }
  assert.equal(traces[0].length,5);assert.deepEqual(traces[1],traces[0]);
  console.log(`${compiled?'Compiled':'Reference'} stop tails/bursts, controls, traces, chunks and pure ownership passed`);
}
const pcm=[];
for(const compiled of [false,true]){
  const out=await typeLines(['(load "/home/nlp/tts/api.lisp")',
    ...phones.map(p=>`(begin (write (audio-clip-samples (tts-sequence-clip '((${p} 0.003)) 42))) (newline))`)],
    {compiled,vfs:filesystem(false)});
  assert.doesNotMatch(out,/error:/u);
  pcm.push([...out.matchAll(/#\(([^()]*)\)/gu)].map(m=>m[1].trim().split(/\s+/u).map(Number)));
}
assert.equal(pcm[0].length,phones.length);assert.equal(pcm[1].length,phones.length);
for(let i=0;i<phones.length;i++){
  assert.equal(pcm[0][i].length,48);assert.equal(pcm[1][i].length,48);
  for(let j=0;j<48;j++)assert.ok(Math.abs(pcm[0][i][j]-pcm[1][i][j])<=1);
}
console.log(JSON.stringify({baseline,baselineSha256:Object.fromEntries(Object.entries(frozen)
  .map(([name,text])=>[name,createHash('sha256').update(text).digest('hex')])),results},null,2));
console.log('Cross-VM PCM tolerance passed; physical recognition remains UNVERIFIED');
if(process.argv.includes('--all')){
  for(const script of ['run-tts-tests.mjs','run-tts-prosody-tests.mjs','run-tts-api-tests.mjs'])
    execFileSync(process.execPath,[resolve(project,'tests/tts',script)],{cwd:project,stdio:'inherit'});
}

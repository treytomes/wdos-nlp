/** Evaluation-only compiled measurements, no physical audio or personal home. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TTS_FILES} from './files.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all(
  ['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js']
    .map(p=>import(pathToFileURL(resolve(wdos,p)).href)));
const vfs=createRoot({audio:()=>{throw Error('evaluation acquired audio');}});
seedRoot(vfs,[...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')]),
  ...TTS_FILES]);
const ids=['w1','w2','w3','p1','p2','p3','s1','s2','s3','s4','s5','long'];
const profiles=[
  ['neutral',"'()"],['prosody',"'((prosody . ()))"],
  ['higher',"'((prosody . ((pitch . 150))) (voice . ((formant-scale . 1.1))))"],
];
let output='';
// Alternate profiles in each repetition; every row is reported. Sessions are
// isolated below, so repetition zero is not a guaranteed warmup of later VMs.
for(const id of ids){
const lines=['(load "/home/tests/tts/evaluation.lisp")',
  `(define (evaluation-row id profile repeat options)
  (let* ((start (get-internal-real-time))
    (prepared (tts-evaluation-prepare id options))
    (elapsed (- (get-internal-real-time) start))
    (clip (tts-ref prepared 'clip)) (samples (audio-clip-samples clip))
    (n (audio-clip-sample-count clip))
    (peak (let loop ((i 0) (p 0)) (if (= i n) p (loop (+ i 1) (max p (abs (vector-ref samples i))))))))
    (write (list 'EVAL (symbol->string id) profile repeat elapsed n
      (audio-clip-sample-rate clip) peak)) (newline)))`];
for(let repeat=0;repeat<3;repeat++)for(const [profile,options] of profiles){
  lines.push(`(evaluation-row '${id} "${profile}" ${repeat} ${options})`);
}
// typeLines has a fixed 60-second session deadline. Long renders must not
// share that deadline with eight other renders; capture each measured row in
// its own session. Short items use three rows per session.
const setup=lines.slice(0,2), calls=lines.slice(2);
const batchSize=id==='long'?1:3;
for(let start=0;start<calls.length;start+=batchSize){
  const captured=await typeLines([...setup,...calls.slice(start,start+batchSize)],{compiled:true,vfs});
  assert.doesNotMatch(captured,/error:/u);
  assert.equal([...captured.matchAll(/\(EVAL "/gu)].length,
    Math.min(batchSize,calls.length-start),`incomplete compiled session for ${id}: ${captured}`);
  output+=captured;
}
}
assert.doesNotMatch(output,/error:/u);
const rows=[...output.matchAll(/\(EVAL "([^"]+)" "([^"]+)" (\d+) (\d+) (\d+) (\d+) (\d+)\)/gu)]
  .map(m=>({id:m[1],profile:m[2],repeat:Number(m[3]),elapsedMs:Number(m[4]),
    samples:Number(m[5]),rate:Number(m[6]),peak:Number(m[7])}));
assert.equal(rows.length,ids.length*profiles.length*3);
for(const row of rows){
  assert.ok(row.samples>0&&row.samples<=1179647);
  assert.ok(row.peak>0&&row.peak<=32768);
}
for(const id of ids)for(const [profile] of profiles){
  const group=rows.filter(r=>r.id===id&&r.profile===profile);
  assert.equal(new Set(group.map(r=>r.samples)).size,1);
  assert.equal(new Set(group.map(r=>r.peak)).size,1);
}
assert.ok(rows.find(r=>r.id==='long').samples/16000>5);
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,
  clock:'compiled frame-sampled elapsed milliseconds; includes scheduling, not CPU time',
  memory:'pcmBytes = signed16 payload only; not Lisp heap/RSS/native backing',
  rows:rows.map(r=>({...r,seconds:r.samples/r.rate,pcmBytes:r.samples*2,
    realTimeFactor:r.elapsedMs/(1000*r.samples/r.rate)}))},null,2));

/** Refactor-only structure/import/pinned-byte checks; no VM or audio device. */
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {PROJECT,TTS_FILES} from './files.mjs';
const virtual=new Set(TTS_FILES.map(([path])=>path));
for(const [path,text] of TTS_FILES){
  for(const match of text.matchAll(/\(require "([^"]+\.lisp)"\)/gu)){
    const dependency=resolve(dirname(path),match[1]);
    assert.ok(virtual.has(dependency),`missing relative import ${path}: ${match[1]}`);
    if(path.startsWith('/home/nlp/tts/'))
      assert.ok(dependency.startsWith('/home/nlp/tts/'),`runtime imports test code: ${path}`);
  }
}
const sources=JSON.parse(readFileSync(resolve(PROJECT,'nlp/tts/sources.json'),'utf8'));
for(const file of sources.cmudict.files){
  const bytes=readFileSync(resolve(PROJECT,'nlp/tts',file.local));
  assert.equal(bytes.length,file.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);
}
assert.deepEqual(readdirSync(resolve(PROJECT,'nlp/tts')).filter(n=>n.endsWith('.lisp')).sort(),
  ['api.lisp','init.lisp']);
for(const category of ['core','render','pronunciation','prosody','examples'])
  assert.ok(existsSync(resolve(PROJECT,'nlp/tts',category)));
for(const name of ['tests.lisp','render-tests.lisp','sequence-tests.lisp','pronounce-tests.lisp',
  'prosody-tests.lisp','api-tests.lisp','noise-tests.lisp','evaluation.lisp'])
  assert.ok(virtual.has('/home/tests/tts/'+name));
for(const name of ['run-tts-tests.mjs','run-tts-prosody-tests.mjs','run-tts-api-tests.mjs',
  'run-tts-noise-tests.mjs','run-tts-evaluation.mjs'])
  assert.ok(!existsSync(resolve(PROJECT,'dev/nlp',name)),`old test runner remains: ${name}`);
console.log(`TTS layout: ${TTS_FILES.length} source/test Lisp files, imports and5 pinned artifacts passed`);

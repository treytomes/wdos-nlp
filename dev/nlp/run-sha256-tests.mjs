/** Host-only quota/fallback/oracle checks; not needed by Lisp setup. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const PROJECT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WDOS = resolve(process.env.WDOS_ROOT ?? resolve(PROJECT, '../wdos'));
const load = path => import(pathToFileURL(resolve(WDOS, path)).href);
const [{createRoot}, {HashProvider}, {compiledKernel}, {Machine}, {createCogKernel}, {APP_CONFIG}] = await Promise.all([
  'src/fs/root.js', 'src/fs/providers/hash.js', 'tools/cog-transcripts.mjs',
  'src/os/index.js', 'src/cog/kernel.js', 'tools/app-config.mjs',
].map(load));
const source = readFileSync(resolve(PROJECT, 'nlp/delivery/sha256.lisp'), 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');
for (const compiled of [false,true]) for (const mode of ['host','portable','refusal']) {
  const root = createRoot({hash:mode !== 'portable'});
  if (mode !== 'portable') root.remount('/dev/hash', new HashProvider({limit: mode === 'refusal' ? 3 : 2147483647}));
  const tests = mode === 'refusal' ? [
    '(unless (guard (e ((file-error? e) #t)) (sha256-ascii "abcd") #f) (error "host refusal silently fell back"))',
    '(unless (guard (e ((file-error? e) #t)) (sha256-file "/home/four.bin") #f) (error "file host refusal silently fell back"))',
    `(unless (string=? (sha256-ascii "abc") "${hash('abc')}") (error "refusal polluted next session"))`,
    '(let ((clones \'())) (dynamic-wind (lambda () #f) (lambda () (do ((i 0 (+ i 1))) ((= i 16)) (set! clones (cons (open-binary-input-file "/dev/hash/sha256/clone") clones))) (unless (guard (e ((file-error? e) #t)) (sha256-ascii "abc") #f) (error "session exhaustion silently fell back"))) (lambda () (for-each close-port clones))))',
  ] : [
    ...['', 'abc', ...[55,56,63,64,65,129,1025].map(n => 'a'.repeat(n))].map(text =>
      `(unless (string=? (sha256-ascii ${JSON.stringify(text)}) "${hash(text)}") (error "ASCII oracle"))`),
    '(unless (guard (e (#t #t)) (sha256-ascii "café") #f) (error "non-ASCII accepted"))',
    `(unless (string=? (sha256-file "/home/four.bin" 4) "${hash('abcd')}") (error "file oracle"))`,
    '(unless (guard (e (#t #t)) (sha256-file "/home/four.bin" 3) #f) (error "file cap ignored"))',
    `(let ((state (sha256-begin))) (sha256-update! state "abc") (unless (string=? (sha256-finish! state) "${hash('abc')}") (error "portable state")))`,
  ];
  const queue = [
    '(load "/home/sha256.lisp")',
    ...tests,
    ...(compiled && mode === 'host' ? [
      '(define image-sha (sha256-begin))',
      '(sha256-update! image-sha "a")',
      '(save "/home/sha.wdimg")',
      '(sha256-update! image-sha "wrong")',
      '(restore "/home/sha.wdimg")',
      '(sha256-update! image-sha "bc")',
      `(unless (string=? (sha256-finish! image-sha) "${hash('abc')}") (error "portable image state"))`,
    ] : []),
    `(begin
      (when (file-exists? "/dev/hash/sha256/clone")
        (unless (equal? (directory-list "/dev/hash/sha256") '("clone")) (error "session leaked")))
      (display "SHA_SCOPES_OK") (newline))`,
  ];
  for (const [path,text] of Object.entries({'/home/sha256.lisp':source,'/home/four.bin':'abcd'})) {
    const fd = root.open(path,14); assert.ok(fd >= 0);
    root.write(fd, new TextEncoder().encode(text)); root.close(fd);
  }
  let output = '', drained = false;
  const ports = [];
  const terminal = {canInput:true,column:0,row:0,clear(){},print(text){output+=text;},
    input(){ const line=queue.shift(); if (line !== undefined) return Promise.resolve(line);
      drained=true; return new Promise(()=>{}); }};
  const machine = new Machine({terminal,vfs:root,kernel:compiled ? compiledKernel(false,ports) :
    createCogKernel({init:null,config:APP_CONFIG,timeBudgetMs:60000,
      readLib:path=>readFileSync(resolve(WDOS,path),'utf8')})});
  machine.boot();
  try {
    for (const start=Date.now(); !drained && Date.now()-start < 180000;) {
      machine.tick(); await new Promise(resolve=>setTimeout(resolve,1));
    }
    assert.ok(drained,output);
  } finally { machine.host.closeFiles(); await Promise.all(ports.map(port=>port.terminate())); }
  assert.ok(!output.includes('error:'), output);
  assert.ok(output.includes('SHA_SCOPES_OK'), output);
  console.log(`${compiled ? 'Compiled' : 'Reference'} ${mode}: scoped digest checks pass`);
}

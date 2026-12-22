/** Canonical-size qualification through public writers and the actual VMs.
 * Compiled verifies inclusive admission; reference verifies oversized preflight
 * refusal. Reference near-limit installation remains unverified. No widened budgets.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function checkCanonicalSize(runtime, vm, files) {
  if(vm==='reference') {
    return checkReferenceSizeRefusal(runtime,files);
  }
  assert.equal(vm,'compiled');
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}]=
    await Promise.all(['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js',
      'src/cog/kernel.js','src/cog/programs.js'].map(load));
  const vfs=createRoot();
  assert.equal(seedRoot(vfs,[...SEED_FILES,
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(runtime,path),'utf8')]),
    ...Object.entries(files)]).failed,0);
  let outputs=0;
  const makeView=vfs.userView.bind(vfs);
  vfs.userView=options=>{
    const view=makeView(options),open=view.open.bind(view);
    view.open=(path,flags)=>{
      const fd=open(path,flags);
      if(typeof fd==='number'&&fd>=0&&path.startsWith('/tmp/pet-instance-')&&(flags&2))
        outputs++;
      return fd;
    };
    return view;
  };
  const lines=[
    '(require "/home/pet/instance.lisp")',
    '(define i (pet-instance-open 42))',
    '(define p (pet-instance-domain i))',
    '(define schema (string-append (file-read-utf8 (string-append p "/schema.kb") 16384) "\\nlabel(text,text)"))',
    '(define facts (file-read-utf8 (string-append p "/facts.kb") 16384))',
    '(pet-instance-replace-component! i \'schema schema)',
    // Canonical numeric writing expands integral exponents; every fixture has
    // exactly128 rules, fits the input byte/scalar bound and is otherwise valid.
    `(define (size-rules padding)
      (string-join (map (lambda (n) (string-append "label(?p,note"
        (if (= n 0) (make-string padding #\\x) "")
        ") => energy(?p,?n),equal(1e99,1e99),equal(1e99,1e99)"
        (if (< n 33) ",equal(1e99,1e99)" ""))) (iota 128)) "\\n"))`,
    '(define base (+ (string-length (expert-domain-write-schema (expert-domain-read-schema "schema" schema))) (string-length (expert-domain-write-facts (expert-domain-read-facts "facts" facts)))))',
    // Measure each complete canonical candidate independently before admission.
    ...[14,15,16].map(padding=>`(write (list 'measured
      (+ base (string-length (expert-domain-write-rules
        (expert-domain-read-rules "rules" (size-rules ${padding})))))
      (string-length (size-rules ${padding})))) (newline)`),
    `(write (list 'admitted 65535
      (pet-instance-replace-component! i 'rules (size-rules 14)))) (newline)`,
    `(write (list 'admitted 65536
      (pet-instance-replace-component! i 'rules (size-rules 15)))) (newline)`,
    `(write (guard (e (else (list 'refused (error-object-message e))))
      (pet-instance-replace-component! i 'rules (size-rules 16))
      'unexpected-success)) (newline)`,
    // The refused edit must leave disk/model/accepted reasoning status unchanged,
    // and must not quarantine the instance or add fact Undo.
    `(write (list 'preserved
      (string=? (file-read-utf8 (string-append p "/rules.kb") 16384) (size-rules 15))
      (equal? (pet-instance-model i) (pet-model-state (pet-generate 42))))) (newline)`,
    `(write (list 'status
      (guard (e (else (error-object-message e))) (pet-instance-reasoning i))
      (expert-session-history-count (%pet-instance-session i)))) (newline)`,
    '(write (pet-instance-close! i)) (newline)',
    '(write (null? (directory-list "/tmp"))) (newline)',
  ];
  const text=await typeLines(lines,{compiled:true,vfs});
  assert.doesNotMatch(text,/error:|unexpected-success|warning:/u,text);
  const measured=[...text.matchAll(/\(measured (\d+) (\d+)\)/gu)];
  assert.deepEqual(measured.map(match=>Number(match[1])),[65535,65536,65537],text);
  assert.ok(measured.every(match=>Number(match[2])<=16384),'positive input-bound control');
  assert.match(text,/\(admitted 65535 "\/tmp\/pet-instance-1\/rules.kb"\)/u,text);
  assert.match(text,/\(admitted 65536 "\/tmp\/pet-instance-1\/rules.kb"\)/u,text);
  assert.match(text,/\(refused "pet instance canonical state limit"\)/u,text);
  assert.match(text,/\(preserved #t #t\)/u,text);
  assert.match(text,/\(status "pet instance requires reconciliation" 0\)/u,text);
  assert.equal(outputs,6,'three initial components, schema, two accepted rules; refusal opens no output');
  console.log('PET_CANONICAL_SIZE compiled: 65535/65536 admitted; 65537 refused with zero writes');
  return 1;
}

async function checkReferenceSizeRefusal(runtime,files) {
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}]=
    await Promise.all(['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js',
      'src/cog/kernel.js','src/cog/programs.js'].map(load));
  const vfs=createRoot();
  assert.equal(seedRoot(vfs,[...SEED_FILES,
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(runtime,path),'utf8')]),
    ...Object.entries(files)]).failed,0);
  let outputs=0;
  const makeView=vfs.userView.bind(vfs);
  vfs.userView=options=>{
    const view=makeView(options),open=view.open.bind(view);
    view.open=(path,flags)=>{
      const fd=open(path,flags);
      if(typeof fd==='number'&&fd>=0&&path.startsWith('/tmp/pet-instance-')&&(flags&2))outputs++;
      return fd;
    };
    return view;
  };
  const lines=[
    '(require "/home/pet/instance.lisp")','(define i (pet-instance-open 42))',
    '(define p (pet-instance-domain i))',
    '(define schema (string-append (file-read-utf8 (string-append p "/schema.kb") 16384) "\\nlabel(text,text)"))',
    '(define facts (file-read-utf8 (string-append p "/facts.kb") 16384))',
    '(define old-rules (file-read-utf8 (string-append p "/rules.kb") 16384))',
    '(pet-instance-replace-component! i \'schema schema)',
    `(define rules (string-join (map (lambda (n) (string-append "label(?p,note"
      (if (= n 0) (make-string 16 #\\x) "")
      ") => energy(?p,?n),equal(1e99,1e99),equal(1e99,1e99)"
      (if (< n 33) ",equal(1e99,1e99)" ""))) (iota 128)) "\\n"))`,
    '(define document (expert-domain-read-rules "rules" rules))',
    `(define (one-size index) (string-length (expert-domain-write-rules
      (list 'rules "one" (list (list-ref (caddr document) index))))))`,
    // Independent oracle: one padded rule,32 three-comparison rules and95
    // two-comparison rules. Public singleton writers avoid a65Ki reparse here.
    `(write (list 'measured (+ (string-length (expert-domain-write-schema
      (expert-domain-read-schema "schema" schema)))
      (string-length (expert-domain-write-facts (expert-domain-read-facts "facts" facts)))
      (one-size 0) (* 32 (one-size 1)) (* 95 (one-size 33))))) (newline)`,
    `(write (guard (e (else (list 'refused (error-object-message e))))
      (pet-instance-replace-component! i 'rules rules) 'unexpected-success)) (newline)`,
    `(write (list 'preserved (string=? (file-read-utf8
      (string-append p "/rules.kb") 16384) old-rules)
      (equal? (pet-instance-model i) (pet-model-state (pet-generate 42))))) (newline)`,
    `(write (list 'complete (pet-instance-close! i) (null? (directory-list "/tmp")))) (newline)`,
  ];
  const text=await typeLines(lines,{vfs});
  assert.doesNotMatch(text,/error:|unexpected-success|warning:/u,text);
  assert.match(text,/\(measured 65537\)/u,text);
  assert.match(text,/\(refused "pet instance canonical state limit"\)/u,text);
  assert.match(text,/\(preserved #t #t\)/u,text);
  assert.match(text,/\(complete #t #t\)/u,text);
  assert.equal(outputs,4,'three initial components and schema; oversized refusal opens no output');
  console.log('PET_CANONICAL_SIZE reference: 65537 refused with zero writes; near-limit admission UNVERIFIED');
  return 1;
}

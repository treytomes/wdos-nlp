/** Actual VM/production VFS boundaries. No physical devices or personal source tree. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function checkInstanceBoundaries(runtime, vm, files) {
  const load = path => import(pathToFileURL(resolve(runtime, path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}] =
    await Promise.all(['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js',
      'src/cog/kernel.js','src/cog/programs.js'].map(load));
  const sources = [...SEED_FILES,
    ...COG_LIBRARY.map(path => ['/'+path,readFileSync(resolve(runtime,path),'utf8')]),
    ...Object.entries(files)];
  const initial = '(require "/home/pet/instance.lisp")';
  const refused = expression => `(write (guard (e (else (list 'refused (error-object-message e))))
    ${expression} 'unexpected-success)) (newline)`;
  let scenarios = 0;
  for (const mode of ['template-read','template-close','write','close','reread','install']) {
    const vfs=createRoot();
    assert.equal(seedRoot(vfs,sources).failed,0);
    const makeView=vfs.userView.bind(vfs);
    let writes=0,triggered=false,closeAttempts=0,schemaOutputs=0,editing=false;
    vfs.userView=options=>{
      const view=makeView(options),open=view.open.bind(view),read=view.read.bind(view),
        write=view.write.bind(view),close=view.close.bind(view);
      const handles=new Map();
      view.open=(path,flags)=>{
        const fd=open(path,flags);
        if(typeof fd==='number' && fd>=0) {
          if(path.startsWith('/tmp/pet-instance-') && path.endsWith('/schema.kb') && (flags&2)) {
            schemaOutputs++; if(schemaOutputs===2) editing=true;
          }
          handles.set(fd,{path,flags});
        }
        return fd;
      };
      view.read=(fd,bytes)=>{
        const entry=handles.get(fd);
        if (!triggered && entry && (
          (mode==='template-read' && entry.path==='/home/pet/domain/v1/schema.kb') ||
          (mode==='reread' && entry.path.startsWith('/tmp/pet-instance-') &&
            entry.path.endsWith('/schema.kb') && editing))) {
          triggered=true;return -7;
        }
        return read(fd,bytes);
      };
      view.write=(fd,bytes)=>{
        const entry=handles.get(fd);
        if(entry?.path.startsWith('/tmp/pet-instance-')) {
          writes++;
          if(mode==='write' && !triggered && editing) {
            triggered=true;return -7;
          }
        }
        return write(fd,bytes);
      };
      view.close=fd=>{
        const entry=handles.get(fd);
        const target=entry && ((mode==='template-close' &&
          entry.path==='/home/pet/domain/v1/schema.kb') ||
          (mode==='close' && entry.path.startsWith('/tmp/pet-instance-') &&
           entry.path.endsWith('/schema.kb') && (entry.flags&2) && editing));
        if(target) {
          closeAttempts++;
          if(!triggered) {triggered=true;return -7;}
        }
        return close(fd);
      };
      return view;
    };
    let lines=[initial];
    if(mode.startsWith('template-')) {
      lines.push(refused('(pet-instance-open 42)'),
        '(write (list (null? (expert-base-claims)) (null? (directory-list "/tmp")))) (newline)');
    } else {
      lines.push('(define i (pet-instance-open 42))',
        '(define p (pet-instance-domain i))',
        '(define schema (file-read-utf8 (string-append p "/schema.kb") 16384))');
      if(mode==='install') {
        lines.push('(define armed #t)',
          `(expert-on-kb-event 'fact-dirty (lambda (triple)
            (when armed (set! armed #f) (error "injected install refusal"))))`,
          refused('(pet-instance-replace-component! i \'facts (file-read-utf8 (string-append p "/facts.kb") 16384))'));
      } else {
        lines.push(refused('(pet-instance-replace-component! i \'schema schema)'));
      }
      lines.push(refused('(pet-instance-reasoning i)'),
        '(write (cdr (assq \'identity (pet-instance-model i)))) (newline)',
        refused('(pet-instance-replace-component! i \'rules "")'),
        mode==='install' ? refused('(pet-instance-close! i)') :
          '(write (pet-instance-close! i)) (newline)',
        '(write (list (pet-instance-close! i) (directory? p))) (newline)');
    }
    const text=await typeLines(lines,{compiled:vm==='compiled',vfs});
    assert.doesNotMatch(text,/error:|unexpected-success/u,`${mode}: ${text}`);
    assert.match(text,/\(refused /u,`${mode}: ${text}`);
    if(mode==='install') {
      assert.match(text,/injected install refusal/u,text);
      assert.match(text,/cleanup refused/u,text);
    } else {
      assert.ok(triggered,`${mode}: fault boundary not reached`);
      if(mode==='template-close') assert.ok(closeAttempts>=1);
    }
    if(mode.startsWith('template-')) {
      assert.equal(writes,0,'acquisition refusal must not write a private domain');
      assert.match(text,/\(#t #t\)/u,text);
    } else {
      assert.match(text,/pet instance quarantined/u,text);
      assert.match(text,/"pet-v1-43"/u,text);
      assert.match(text,/\(#f #f\)/u,text);
    }
    scenarios++;
  }

  // Prove policy/type/count refusal before actual private-domain write calls.
  const vfs=createRoot();
  assert.equal(seedRoot(vfs,sources).failed,0);
  const makeView=vfs.userView.bind(vfs);
  let privateWrites=0,privateOutputs=0;
  vfs.userView=options=>{
    const view=makeView(options),open=view.open.bind(view),write=view.write.bind(view);
    const handles=new Map();
    view.open=(path,flags)=>{const fd=open(path,flags);
      if(typeof fd==='number'&&fd>=0) {
        handles.set(fd,path);
        if(path.startsWith('/tmp/pet-instance-')&&(flags&2))privateOutputs++;
      }
      return fd;};
    view.write=(fd,bytes)=>{if(handles.get(fd)?.startsWith('/tmp/pet-instance-'))privateWrites++;
      return write(fd,bytes);};
    return view;
  };
  const excess=Array.from({length:121},(_,i)=>`label(other${i},text)`).join('\n');
  const badSuffixes=['goal(pet-v1-43,feed)','hungry(pet-v1-43,true)',
    'hunger(pet-v1-43,999)','prior-hungry(other,false)',
    'label(other,note) ~ 50%','label(other,note) @ 2026-12-22',
    'has-unit(other,m)\nhas-unit(other,s)',excess];
  const lines=[initial,'(define i (pet-instance-open 42))',
    '(define p (pet-instance-domain i))',
    '(define facts (file-read-utf8 (string-append p "/facts.kb") 16384))',
    '(define schema (file-read-utf8 (string-append p "/schema.kb") 16384))',
    // Positive schema controls make the following inputs well-typed, so they
    // exercise policy/count refusal rather than an undeclared predicate.
    '(pet-instance-replace-component! i \'schema (string-append schema "\\nlabel(text,text)\\nhas-unit(text,text)"))',
    `(write (list 'positive-rules (pet-instance-replace-component! i 'rules
      (string-join (map (lambda (n) (string-append "label(?p,rule"
        (number->string n) ") => energy(?p,?n)")) (iota 128)) "\\n")))) (newline)`,
    `(write (list 'positive-facts (pet-instance-replace-component! i 'facts
      (string-append facts "\\n" (string-join (map (lambda (n)
        (string-append "label(other" (number->string n) ",text)"))
        (iota 120)) "\\n"))))) (newline)`,
    ...badSuffixes.map(s=>refused(`(pet-instance-replace-component! i 'facts
      (string-append facts ${JSON.stringify('\n'+s)}))`)),
    refused(`(pet-instance-replace-component! i 'rules
      (string-join (map (lambda (n) (string-append "label(?p,rule"
        (number->string n) ") => energy(?p,?n)")) (iota 129)) "\\n"))`),
    refused('(pet-instance-replace-component! i \'schema (string-append schema "\\nhunger(text,text)"))'),
    refused('(pet-instance-replace-component! i \'rules "hunger(?p,999) => energy(?p,?n)")'),
    refused('(pet-instance-replace-component! i \'schema "energy(text,unique(number))")'),
    // Less than16384 scalars, more than16384 UTF8 bytes, valid schema comments.
    refused('(pet-instance-replace-component! i \'schema (string-append schema "\\n//" (make-string 6000 #\\中)))'),
    '(write (pet-instance-close! i)) (newline)'];
  const text=await typeLines(lines,{compiled:vm==='compiled',vfs});
  assert.doesNotMatch(text,/error:|unexpected-success/u,text);
  assert.equal((text.match(/\(refused /gu)||[]).length,13,text);
  assert.equal((text.match(/claim\/rule count limit/gu)||[]).length,2,text);
  assert.match(text,/timeless source-free policy/u,text);
  assert.match(text,/\(positive-rules "\/tmp\/pet-instance-1\/rules.kb"\)/u,text);
  assert.match(text,/\(positive-facts "\/tmp\/pet-instance-1\/facts.kb"\)/u,text);
  assert.match(text,/component text limit/u,text);
  assert.equal(privateOutputs,6,'initial three outputs plus schema/facts/rules positive controls, no refused-edit writes');
  assert.ok(privateWrites>0,'positive initial-write control');
  scenarios++;
  return scenarios;
}

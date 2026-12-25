/** Actual VM/production VFS boundaries. No physical devices or personal source tree. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export const faultModes=['foreign','open','read','write','close','install','reread'];
export async function checkSimulationBoundary(runtime,vm,files,mode) {
  const load=p=>import(pathToFileURL(resolve(runtime,p)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}]=await Promise.all(
    ['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js','src/cog/programs.js'].map(load));
  const root=createRoot(), make=root.userView.bind(root);
  assert.equal(seedRoot(root,[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(runtime,p),'utf8')]),...Object.entries(files)]).failed,0);
  let outputs=0,templates=0,facts=0,hits=0;
  root.userView=options=>{
    const v=make(options),handles=new Map();
    const [open,read,write,close]=['open','read','write','close'].map(k=>v[k].bind(v));
    v.open=(path,flags)=>{
      const owned=path.startsWith('/tmp/pet-m2-'),out=!!(flags&2);
      if(path.startsWith('/home/pet/domain/v2/'))templates++;
      if(owned&&out)outputs++;
      if(owned&&out&&path.endsWith('/facts.kb'))facts++;
      if(mode==='open'&&owned&&out&&!hits){hits++;return -7;}
      const fd=open(path,flags);if(fd>=0)handles.set(fd,{path,owned,out});return fd;
    };
    v.read=(fd,b)=>{
      const e=handles.get(fd);
      if(!hits&&e&&((mode==='read'&&e.path==='/home/pet/domain/v2/schema.kb')||
          (mode==='reread'&&facts===2&&e.owned&&!e.out&&e.path.endsWith('/facts.kb')))){hits++;return -7;}
      return read(fd,b);
    };
    v.write=(fd,b)=>{if(mode==='write'&&facts===2&&handles.get(fd)?.owned&&!hits){hits++;return -7;}return write(fd,b);};
    v.close=fd=>{const e=handles.get(fd);handles.delete(fd);
      if(mode==='close'&&facts===2&&e?.owned&&e.out&&!hits){hits++;return -7;}return close(fd);};
    return v;
  };
  const lines=['(load "/home/tests/pet/test-simulation-fault.lisp")'];
  if(mode==='foreign')lines.push('(define owner (expert-session-open))');
  if(['foreign','open','read'].includes(mode)){
    lines.push(`(write (list 'acquisition (tf-refuses? tf-open) (directory-list "/tmp") (expert-base-claims)))`);
    if(mode==='foreign')lines.push('(expert-session-close! owner)');
  } else {
    lines.push('(define sim (tf-open))','(define before (pet-simulation-state sim))');
    if(mode==='install')lines.push('(define armed #t)',`(expert-on-kb-event 'fact-dirty (lambda (x) (when armed (set! armed #f) (error "install failure"))))`);
    lines.push(`(write (guard (e (else (list 'failed (error-object-message e)))) (pet-simulation-step! sim 1) 'unexpected))`,
      `(define s (pet-simulation-state sim))`,`(define f (%pet-get s 'fault))`,
      `(write (list 'partial (%pet-get s 'status) (%pet-get f 'failed-stage) (%pet-get f 'current-model-tick)
        (tf-has f 'applied 'model-step) (tf-has f 'applied 'KB-publication) (tf-kinds f 'pending)
        (equal? (%pet-get before 'last-receipt) (%pet-get s 'last-receipt))
        (tf-refuses? (lambda () (pet-simulation-step! sim 0)))))`,
      `(write (list 'cleanup (guard (e (else 'refused)) (pet-simulation-close! sim)) (pet-simulation-close! sim) (directory-list "/tmp")))`);
  }
  const text=await typeLines(lines,{compiled:vm==='compiled',vfs:root});
  assert.doesNotMatch(text,/error:|unexpected/u,text);
  if(mode==='foreign'){assert.equal(outputs,0);assert.equal(templates,0);}
  else if(mode!=='install')assert.equal(hits,1,mode+': injection not reached');
  if(['foreign','open','read'].includes(mode)){
    assert.match(text,/\(acquisition #t \(\) \(\)\)/u,text);
    if(mode==='read')assert.equal(outputs,0);
  } else {
    assert.equal(facts,2);assert.match(text,/\(failed /u,text);
    assert.match(text,/\(partial quarantined publication 1 #t #f \(KB-publication\) #t #t\)/u,text);
    if(mode==='install'){assert.match(text,/install failure/u,text);assert.match(text,/\(cleanup refused #f \(\)\)/u,text);}
    else assert.match(text,/\(cleanup #t #f \(\)\)/u,text);
  }
  console.log(`PET_SIM_BOUNDARY ${vm}: ${mode} passed; outputs=${outputs} injections=${hits}`);
}

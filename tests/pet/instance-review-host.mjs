/** Regression boundaries identified by independent M1 implementation review. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function checkReviewBoundaries(runtime, vm, files,
  modes=['temporal','write-close','enumeration']) {
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}]=
    await Promise.all(['tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js',
      'src/cog/kernel.js','src/cog/programs.js'].map(load));
  let scenarios=0;
  for(const mode of modes) {
    const vfs=createRoot();
    assert.equal(seedRoot(vfs,[...SEED_FILES,
      ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(runtime,path),'utf8')]),
      ...Object.entries(files)]).failed,0);
    const makeView=vfs.userView.bind(vfs);
    let outputs=0,writeFault=false,closeFault=false,listFault=false;
    const removals=[];
    vfs.userView=options=>{
      const view=makeView(options),open=view.open.bind(view),write=view.write.bind(view),
        close=view.close.bind(view),scan=view.scan.bind(view),remove=view.remove.bind(view);
      const handles=new Map();
      view.open=(path,flags)=>{const fd=open(path,flags);
        if(typeof fd==='number'&&fd>=0) {
          handles.set(fd,{path,flags});
          if(path.startsWith('/tmp/pet-instance-')&&(flags&2))outputs++;
        }
        return fd;};
      view.write=(fd,bytes)=>{
        if(mode==='write-close'&&!writeFault&&outputs===4&&
          handles.get(fd)?.path.endsWith('/schema.kb')) {writeFault=true;return -7;}
        return write(fd,bytes);};
      view.close=fd=>{
        if(mode==='write-close'&&writeFault&&!closeFault&&
          handles.get(fd)?.path.endsWith('/schema.kb')) {closeFault=true;return -7;}
        return close(fd);};
      view.scan=(fd,index,bytes)=>{
        if(mode==='enumeration'&&!listFault&&
          handles.get(fd)?.path.startsWith('/tmp/pet-instance-')) {listFault=true;return -7;}
        return scan(fd,index,bytes);};
      view.remove=path=>{if(path.startsWith('/tmp/pet-instance-'))removals.push(path);
        return remove(path);};
      return view;
    };
    const refusal=expr=>`(write (guard (e (else
      (list 'refused (error-object-message e)
        (map (lambda (x) (if (error-object? x) (error-object-message x) x))
          (error-object-irritants e))))) ${expr} 'unexpected-success)) (newline)`;
    const lines=['(require "/home/pet/instance.lisp")',
      '(define i (pet-instance-open 42))','(define p (pet-instance-domain i))'];
    if(mode==='temporal') {
      for(const rule of [
        'goal(?p,feed) => energy(?p,?n),years-since("2000-01-01",?y)',
        'goal(?p,feed) => and(energy(?p,?n),or(years-since("2000-01-01",?y),equal(1,1)))']) {
        lines.push(refusal(`(pet-instance-replace-component! i 'rules ${JSON.stringify(rule)})`));
      }
      lines.push('(write (pet-instance-close! i)) (newline)');
    } else if(mode==='write-close') {
      lines.push(refusal(`(pet-instance-replace-component! i 'schema
        (file-read-utf8 (string-append p "/schema.kb") 16384))`),
        '(write (pet-instance-close! i)) (newline)');
    } else {
      lines.push(refusal('(pet-instance-close! i)'),
        '(write (list (pet-instance-close! i) (directory? p))) (newline)');
    }
    const text=await typeLines(lines,{compiled:vm==='compiled',vfs});
    assert.doesNotMatch(text,/error:|unexpected-success/u,`${mode}: ${text}`);
    if(mode==='temporal') {
      assert.equal((text.match(/reserved\/clock\/annotated rule/gu)||[]).length,2,text);
      assert.equal(outputs,3,'temporal refusals cannot create an output handle');
    } else if(mode==='write-close') {
      assert.ok(writeFault&&closeFault,'both fault boundaries must fire');
      assert.match(text,/pet instance write and close failures/u,text);
      assert.match(text,/write|display/u,text);
      assert.match(text,/close-port/u,text);
      assert.match(text,/\(refused "[^"]+" \("[^"]+" "[^"]+"\)\)/u,text);
    } else {
      assert.ok(listFault,'enumeration fault must fire');
      assert.deepEqual(removals.filter(path=>path.endsWith('.kb')).sort(),
        ['facts','rules','schema'].map(kind=>`/tmp/pet-instance-1/${kind}.kb`));
      assert.match(text,/\(#f #f\)/u,text);
    }
    scenarios++;
  }
  return scenarios;
}

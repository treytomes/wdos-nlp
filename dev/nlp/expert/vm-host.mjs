/** Memory-only actual transcript host. No home init, model refresh or source sibling. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function runTranscript(wdos,project,vm,lines,peers=false,extra={}) {
  const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')])]});
  const files={...extra};
  function stage(dir,path) {
    root.mkdir(path);
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if(entry.isDirectory())stage(resolve(dir,entry.name),path+'/'+entry.name);
      else if(entry.isFile()&&!/\.(?:wdimg|wasm|zip|png)$/u.test(entry.name))
        files[path+'/'+entry.name]=readFileSync(resolve(dir,entry.name),'utf8');
    }
  }
  root.mkdir('/home/nlp');
  stage(resolve(project,'nlp/expert'),'/home/nlp/expert');
  root.mkdir('/home/tests');
  stage(resolve(project,'tests/expert'),'/home/tests/expert');
  if(peers)for(const name of ['eliza','vader','lemma','delivery'])
    stage(resolve(project,'nlp',name),'/home/nlp/'+name);
  // Explicit maintainer overlays affect this fresh memory VM only, never disk.
  Object.assign(files,extra);
  const text=await typeLines(lines,{compiled:vm==='compiled',vfs:root,files,lib:true});
  assert.ok(Buffer.byteLength(text)<=1048576,'output budget');
  return text;
}

/** Memory-only VM with a trusted, redirect-aware Node loopback transport. Not native Tauri evidence. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function fixtureVm(wdos,project) {
  const load=p=>import(pathToFileURL(resolve(wdos,p)).href);
  const [{createRoot},{seedRoot},{NetProvider},{SEED_FILES},{COG_LIBRARY},{httpFailure}]=await Promise.all([
    'src/fs/root.js','src/fs/seed.js','src/fs/providers/net.js','src/cog/programs.js','src/cog/kernel.js',
    'src/os/native.js',
  ].map(load));
  const sources=[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')])];
  function tree(dir,path) {
    for(const e of readdirSync(dir,{withFileTypes:true})) {
      if(e.name.startsWith('.'))continue;
      assert.ok(!e.isSymbolicLink());
      if(e.isDirectory())tree(resolve(dir,e.name),path+'/'+e.name);
      else if(e.isFile()&&/\.(?:lisp|grfon|json|kb)$/u.test(e.name))
        sources.push([path+'/'+e.name,readFileSync(resolve(dir,e.name),'utf8')]);
    }
  }
  tree(resolve(project,'nlp/expert'),'/home/nlp/expert');
  tree(resolve(project,'tests/expert'),'/home/tests/expert');
  const stream=Object.assign(request=>{
    const url=new URL(request.url);
    if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')throw new Error('fixture bridge refuses non-loopback HTTP');
    const controller=new AbortController();
    let reader;
    async function deadline(promise,ms) {
      let timer;
      try {
        return await Promise.race([promise,new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            const error=httpFailure({timed_out:true,message:'canned native-like timeout'});
            reject(error);controller.abort();
          },ms);
        })]);
      } finally {clearTimeout(timer);}
    }
    const head=deadline((async()=>{
      const response=await fetch(request.url,{method:request.method,headers:request.headers,
        body:request.body,redirect:request.redirect??'follow',signal:controller.signal});
      reader=response.body?.getReader();
      return {status:response.status,ok:response.ok,headers:[...response.headers]};
    })(),request.timeout_ms??10000);
    head.catch(()=>{});
    return {head,next:async()=>{await head;if(!reader)return null;
      const r=await deadline(reader.read(),request.idle_ms??300000);return r.done?null:r.value;},
      cancel:()=>{controller.abort();void reader?.cancel().catch(()=>{});}};
  },{redirectError:true});
  const net=new NetProvider({stream}),vfs=createRoot();
  assert.equal(seedRoot(vfs,sources).failed,0);vfs.mount('/dev/net',net);
  return {vfs,net,load};
}

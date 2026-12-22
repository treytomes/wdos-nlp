/** Exact loopback resource map, immutable working-source snapshot, no native/home bridge. */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';

export async function startVaderBrowserServer() {
  const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
  const [{startDevServer},{COG_LIBRARY}]=await Promise.all([
    'tools/dev-server.mjs','src/cog/kernel.js',
  ].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
  const extra={};
  const add=(url,path)=>{extra[url]=new Uint8Array(readFileSync(path));};
  for(const name of ['vader-browser.html','vader-browser.mjs','vader-browser-probe.lisp'])
    add(name,resolve(PROJECT,'tests/eliza/host',name));
  const scripts=directory=>{
    for(const entry of readdirSync(directory,{withFileTypes:true})) {
      if(entry.name.startsWith('.'))continue;
      const path=join(directory,entry.name);
      if(entry.isDirectory())scripts(path);
      else if(entry.isFile()&&entry.name.endsWith('.js'))
        add('wdos/'+path.slice(WDOS.length+1),path);
    }
  };
  scripts(resolve(WDOS,'src'));
  for(const path of ['package.json','assets/fonts/cp437-8x12.atlas.json',
    'assets/fonts/cp437-8x12.atlas.png','assets/wasm/wdos-runtime.wasm',
    'assets/wasm/wdos-compiler.wasm'])add('wdos/'+path,resolve(WDOS,path));
  const bundle=[
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]),
    ...Object.entries(readElizaSources()).map(([path,source])=>['/home/nlp/eliza/'+path,source]),
    ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
      .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]),
    ['/home/p25-probe.lisp',readFileSync(resolve(PROJECT,'tests/eliza/host/vader-browser-probe.lisp'),'utf8')],
    ['/home/p25-probe-cold.lisp',readFileSync(resolve(PROJECT,'tests/eliza/host/vader-browser-probe.lisp'),'utf8')
      .replace('"/home/nlp/eliza/app/chat.lisp"','"/home/nlp/eliza/app/chat-model.lisp"')],
  ];
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  extra['bundle.json']=new TextEncoder().encode(JSON.stringify(bundle));
  extra['metadata.json']=new TextEncoder().encode(JSON.stringify({
    scope:'actual compiled worker and native browser canvas; not physical Tauri/hardware acceptance',
    source:'snapshot of current working files, including uncommitted changes',
    bundleSHA256:hash(extra['bundle.json']),
    fixtureSHA256:hash(new TextEncoder().encode(['vader-browser.html','vader-browser.mjs','vader-browser-probe.lisp']
      .map(name=>name+'\n'+new TextDecoder().decode(extra[name])).join('\n'))),
    hostScriptsSHA256:hash(new TextEncoder().encode(Object.keys(extra).filter(name=>name.startsWith('wdos/src/')).sort()
      .map(name=>name+'\n'+hash(extra[name])).join('\n'))),
    runtimeSHA256:hash(extra['wdos/assets/wasm/wdos-runtime.wasm']),
    compilerSHA256:hash(extra['wdos/assets/wasm/wdos-compiler.wasm']),
    input:'injected DOM keyboard events through production ConsoleInput',
    modelInspection:'closed-view REPL boundaries; the same retained model is reattached between checkpoints',
    home:'fresh memory only; no personal init, native bridges or persistence',
  }));
  const empty=mkdtempSync('/tmp/opencode/eliza-p25-http-');
  return startDevServer({dir:empty,extra,port:0});
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const server=await startVaderBrowserServer();
  console.log(`${server.url}/vader-browser.html`);
  console.log('Isolated Phase25 automation. Fresh memory only; server expires in20 minutes.');
  let closing=false;
  const close=async()=>{if(closing)return;closing=true;clearTimeout(timer);await server.close();};
  const timer=setTimeout(()=>void close(),20*60*1000);
  process.once('SIGINT',()=>void close());process.once('SIGTERM',()=>void close());
}

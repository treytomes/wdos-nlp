/** Fresh loopback origin, exact resource map, no personal filesystem/home bridge. */
import {readFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const [{startDevServer},{COG_LIBRARY}]=await Promise.all([
  'tools/dev-server.mjs','src/cog/kernel.js',
].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
const extra={};
const add=(url,path)=>{extra[url]=new Uint8Array(readFileSync(path));};
for(const name of ['author-browser.html','author-browser.mjs'])
  add(name,resolve(PROJECT,'tests/eliza/host',name));
// Static runtime JS only. Never serve a checkout root or arbitrary native path.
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
];
extra['bundle.json']=new TextEncoder().encode(JSON.stringify(bundle));
const empty=mkdtempSync('/tmp/opencode/eliza-author-http-');
const server=await startDevServer({dir:empty,extra,port:0});
console.log(`${server.url}/author-browser.html`);
console.log('Fresh memory home; exact runtime/source map; closes in 20 minutes.');
const timer=setTimeout(()=>void close(),20*60*1000);
let closing=false;
async function close(){
  if(closing)return;
  closing=true;clearTimeout(timer);await server.close();
}
process.once('SIGINT',()=>void close());process.once('SIGTERM',()=>void close());

/** Random loopback origin, finite lifetime, copied runtime/fixture sources only. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './host/files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const [{startDevServer},{COG_LIBRARY}]=await Promise.all([
  'tools/dev-server.mjs','src/cog/kernel.js',
].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
const sources=Object.entries(readElizaSources());
const libraries=COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]);
const sha=value=>createHash('sha256').update(value).digest('hex');
const build={node:process.version,host:process.platform,
  fixture:sha(readFileSync(resolve(PROJECT,'tests/eliza/host/browser-phase26.js'))),
  runtime:sha(readFileSync(resolve(WDOS,'assets/wasm/wdos-runtime.wasm'))),
  compiler:sha(readFileSync(resolve(WDOS,'assets/wasm/wdos-compiler.wasm'))),
  sources:Object.fromEntries(sources.map(([name,value])=>[name,sha(value)]))};
const files=[...libraries,...sources.map(([name,value])=>['/home/nlp/eliza/'+name,value]),
  ...['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'].map(name=>
    ['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')])];
const server=await startDevServer({dir:WDOS,port:0,extra:{
  'phase26.html':readFileSync(resolve(PROJECT,'tests/eliza/host/browser-phase26.html')),
  'phase26.js':readFileSync(resolve(PROJECT,'tests/eliza/host/browser-phase26.js')),
  'phase26-files.json':Buffer.from(JSON.stringify({build,files})),
}});
console.log(server.url+'/phase26.html');
console.log('Isolated memory VM; no home/config/native/clipboard backend. Server expires in20min.');
const timer=setTimeout(()=>void close(),20*60*1000);let closing=false;
async function close(){if(closing)return;closing=true;clearTimeout(timer);await server.close();}
process.once('SIGINT',()=>void close());process.once('SIGTERM',()=>void close());

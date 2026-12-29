/** The actual Expert opener opts in; incapable transports refuse before HTTP. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),load=p=>import(pathToFileURL(resolve(wdos,p)).href);
const [{typeLines},{createRoot},{NetProvider},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/providers/net.js','src/cog/programs.js','src/cog/kernel.js',
].map(load));
const sources=[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(wdos,p),'utf8')])];
function tree(dir,path) {
  for(const e of readdirSync(dir,{withFileTypes:true})) {
    if(e.isDirectory())tree(resolve(dir,e.name),path+'/'+e.name);
    else if(e.isFile())sources.push([path+'/'+e.name,readFileSync(resolve(dir,e.name),'utf8')]);
  }
}
tree(resolve(project,'nlp/expert'),'/home/nlp/expert');
let cases=0;
for(const compiled of [false,true]) {
  for(const mode of ['capable','incapable','redirect']) {
    const asked=[];
    const request=async r=>{
      asked.push(r);
      return {status:mode==='redirect'?302:200,body:'{"value":4}'};
    };
    if(mode!=='incapable')request.redirectError=true;
    const net=new NetProvider({request}),vfs=createRoot({seed:sources});
    vfs.mount('/dev/net',net);
    const text=await typeLines([
      '(require "/home/nlp/expert/services/net-transport.lisp")',
      '(define redirect-transport (expert-provider-net-transport #t #f))',
      '(define redirect-result (redirect-transport (%svc-map "ok" #t "method" "GET" "url" "https://geocoding-api.open-meteo.com/v1/search?name=Paris" "request" (%svc-map "url" "https://geocoding-api.open-meteo.com/v1/search?name=Paris" "params" (%svc-map "name" "Paris"))) 10))',
      mode==='capable'?
        '(unless (and (%svc-get redirect-result "ok") (= (%svc-get (%svc-get redirect-result "json") "value") 4)) (error "redirect policy did not accept direct JSON"))':
        '(when (%svc-get redirect-result "ok") (error "redirect policy did not refuse"))',
      '(display "REDIRECT_PROVIDER_VERIFIED") (newline)',
    ],{compiled,vfs,lib:true});
    assert.ok(!text.includes('error:'),text);assert.ok(text.includes('REDIRECT_PROVIDER_VERIFIED'),text);
    assert.equal(asked.length,mode==='incapable'?0:1);
    for(const r of asked)assert.equal(r.redirect,'error');
    assert.equal(net.openHandles,0);assert.equal(net.openConnections,0);
    cases++;
  }
}
console.log(`Expert redirect opt-in: ${cases}/${cases} actual-VM capable/refusal/redirect cases pass; no live HTTP.`);

/** Disposable loopback real-DOM renderer checks; run only with an explicit browser driver. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {project,hash} from './phase7-common.mjs';
import {NotebookSession} from '../../../nlp/expert/notebook/host.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2);
const evidence=mkdtempSync('/tmp/opencode/expert-real-dom-'),token=randomBytes(16).toString('hex');
const renderer=readFileSync(resolve(project,'vscode-ext/expert/renderer.js')),before=runtimeInputs(process.env.WDOS_ROOT);
let forbidden=0,received=false,origin;
const cases=[
  ['same-document marker',`<svg xmlns="http://www.w3.org/2000/svg"><defs><marker id="arrow"><path d="M0 0L1 1"/></marker></defs><line marker-end="url(#arrow)"/></svg>`,true],
  ['escaped metadata is text',`<svg xmlns="http://www.w3.org/2000/svg"><metadata id="expert-metadata">&lt;script&gt;plain data&lt;/script&gt;</metadata><rect width="20" height="20"/></svg>`,true]
];
for(const [name,contents] of [
  ['script','<script>window.__unsafeExecuted++</script>'],
  ['foreignObject','<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">bad</div></foreignObject>'],
  ['image','<image href="/forbidden"/>'],['style','<style>text{fill:red}</style>'],
  ['link','<a href="/forbidden"><text>bad</text></a>'],['event','<rect onload="window.__unsafeExecuted++"/>'],
  ['inline style','<rect style="fill:red"/>'],['external paint','<rect fill="url(http://127.0.0.1/forbidden)"/>'],
  ['escaped paint','<rect fill="u\\72l(//127.0.0.1/forbidden)"/>'],
  ['nested SVG metadata','<metadata><g/></metadata>'],['nested script metadata','<metadata><script>window.__unsafeExecuted++</script></metadata>'],
  ['duplicate IDs','<g id="same"/><g id="same"/>'],['missing marker','<line marker-end="url(#missing)"/>'],
  ['foreign namespace','<g xmlns="urn:foreign"/>'],['invalid ID','<g id="bad id"/>'],
  ['unknown attribute','<rect mystery="1"/>'],['data resource','<rect fill="data:text/plain,bad"/>'],
  ['node bound','<g/>'.repeat(8192)],['attribute bound',`<rect width="${'1'.repeat(65537)}"/>`]
])cases.push([name,`<svg xmlns="http://www.w3.org/2000/svg">${contents}</svg>`,false]);
cases.push(['malformed XML','<svg xmlns="http://www.w3.org/2000/svg"><g></svg>',false],
  ['doctype','<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg"/>',false],
  ['entity','<!DOCTYPE svg [<!ENTITY x "bad">]><svg xmlns="http://www.w3.org/2000/svg">&x;</svg>',false],
  ['processing instruction','<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>',false]);
const generated=(async()=>{
  const session=new NotebookSession({runtimeRoot:process.env.WDOS_ROOT,expertRoot:resolve(project,'nlp/expert')});
  try {
    const setup=await session.run('p(a,b)\nq(?a,?b) => p(?a,?b)\n/network\n/forward q');
    assert.equal(setup.success,true);assert.equal(setup.failed,false);
    const diagram=await session.run('/mermaid all');assert.equal(diagram.success,true);assert.equal(diagram.draws.length,1);
    const draw=diagram.draws[0];writeFileSync(resolve(evidence,'generated-draw.json'),JSON.stringify(draw,null,2)+'\n');
    const text=draw.text??draw.data;assert.equal(typeof text,'string',JSON.stringify(draw));assert.ok(text.includes('<metadata'));
    cases.unshift(['actual compiled forward diagram',text,true]);return cases;
  } finally {await session.close();}
})();
// Keep failure handled while the page awaits fixture preparation.
generated.catch(error=>{writeFileSync(resolve(evidence,'preparation-error.txt'),error.stack+'\n');});
const page=`<!doctype html><meta charset="utf-8"><title>Expert real-DOM renderer checks</title>
<h1>Expert renderer: isolated local checks</h1><pre id="status">Preparing actual compiled SVG…</pre><div id="outputs"></div>
<script type="module" src="/${token}/test.js"></script>`;
const test=`import {activate} from './renderer.js';
const results=[],renderer=activate({postMessage(){throw new Error('Unexpected message');}});
window.__unsafeExecuted=0;
try {
 const cases=await (await fetch('./cases.json')).json();
 for(const [name,text,expected] of cases){
  const target=document.createElement('section');document.querySelector('#outputs').append(target);
  renderer.renderOutputItem({id:name,mime:'application/vnd.wdos.expert.svg+json',text:()=>JSON.stringify({text})},target);
  const accepted=target.firstElementChild?.localName==='svg';
  const pass=accepted===expected&&window.__unsafeExecuted===0&&(!expected?target.textContent.includes('Diagram refused'):true);
  results.push({name,expected,accepted,pass});
  if(!pass)throw new Error('Failed '+name+': '+target.textContent);
 }
 const report={results,userAgent:navigator.userAgent,unsafeExecuted:window.__unsafeExecuted};
 const response=await fetch('./complete',{method:'POST',body:JSON.stringify(report)});
 if(!response.ok)throw new Error(await response.text());
 document.querySelector('#status').textContent='PASS '+results.length+'/'+results.length+' real-DOM checks';
 window.expertRendererReport=report;
} catch(error){document.querySelector('#status').textContent='FAIL '+error.message;window.expertRendererError=String(error);}
`;
const server=createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'none'; img-src 'none'; font-src 'none'");
  res.setHeader('Cache-Control','no-store');
  try {
    if(req.url==='/forbidden'){forbidden++;res.writeHead(403);res.end('Forbidden');return;}
    if(req.url===`/${token}/`){res.setHeader('Content-Type','text/html');res.end(page);return;}
    if(req.url===`/${token}/renderer.js`){res.setHeader('Content-Type','text/javascript');res.end(renderer);return;}
    if(req.url===`/${token}/test.js`){res.setHeader('Content-Type','text/javascript');res.end(test);return;}
    if(req.url===`/${token}/cases.json`){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await generated));return;}
    if(req.url===`/${token}/complete`&&req.method==='POST'){
      assert.equal(received,false);let text='';for await(const chunk of req){text+=chunk;assert.ok(text.length<=32768);}
      const report=JSON.parse(text),expected=await generated;assert.equal(report.results.length,expected.length);
      for(let i=0;i<expected.length;i++){assert.equal(report.results[i].name,expected[i][0]);assert.equal(report.results[i].pass,true);assert.equal(report.results[i].accepted,expected[i][2]);}
      assert.equal(report.unsafeExecuted,0);assert.equal(forbidden,0);assert.deepEqual(runtimeInputs(process.env.WDOS_ROOT),before);
      assert.equal(hash(readFileSync(resolve(project,'vscode-ext/expert/renderer.js'))),hash(renderer));
      received=true;writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({report,forbiddenRequests:forbidden,
        rendererSha256:hash(renderer),runtimeUnchanged:true,scope:'Real Chromium DOMParser and production renderer, actual compiled diagram and hostile XML. Local CSP adds defense; refusals verified before presentation. Not physical VS Code/Tauri certification.'},null,2)+'\n');
      res.end('PASS');clearTimeout(deadline);server.close();
      console.log(`phase14 real-DOM renderer: ${expected.length}/${expected.length} checks pass; ${evidence}/manifest.json`);return;
    }
    res.writeHead(404);res.end('Not found');
  } catch(error){res.writeHead(500);res.end(String(error));writeFileSync(resolve(evidence,'failure.txt'),error.stack+'\n');process.exitCode=1;clearTimeout(deadline);server.close();}
});
const deadline=setTimeout(()=>{console.error('Browser acceptance deadline; no pass inferred');process.exitCode=1;server.close();},900000);
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${server.address().port}`;
console.log(`Browser fixture: ${origin}/${token}/`);
console.log(`Evidence: ${evidence}`);

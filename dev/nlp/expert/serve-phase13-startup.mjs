/** Local-browser diagnostics only; does not fake Tauri identity or launch a native app. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve,extname} from 'node:path';
assert.equal(process.argv.length,3);const root=resolve(process.argv[2],'site');
const evidence=mkdtempSync('/tmp/opencode/expert-native-startup-browser-');
const server=createServer(async(req,res)=>{
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'");
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/complete'&&req.method==='POST'){
    try {let text='';for await(const part of req){text+=part;assert.ok(text.length<=32768);}
      const report=JSON.parse(text);assert.equal(report.checks.length,4);assert.ok(report.checks.every(c=>c.pass));
      assert.equal(report.nativeInvoke,'undefined','Never fake native identity');
      writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({report,scope:'Real browser startup assets/error visibility and refused non-Tauri identity. No native execution/public request.'},null,2)+'\n');
      res.end('PASS');clearTimeout(deadline);server.close();console.log(`Native startup diagnostics: 4/4 browser checks pass; ${evidence}/manifest.json`);
    } catch(error){res.writeHead(500);res.end(String(error));process.exitCode=1;clearTimeout(deadline);server.close();}
    return;
  }
  try {
    const url=new URL(req.url,'http://127.0.0.1'),path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    assert.ok(path.startsWith(root+'/'));
    const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'};
    res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(readFileSync(path));
  } catch {res.writeHead(404);res.end('Not found');}
});
const deadline=setTimeout(()=>{console.error('No startup diagnostic result received');process.exitCode=1;server.close();},300000);
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
console.log(`Startup browser fixture: http://127.0.0.1:${server.address().port}/`);
console.log(`Evidence: ${evidence}`);

/** Authoritative retained upstream fixtures plus optional single-pass trace.
 * No Python, new oracle generation, personal home, network or native UI.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const [{typeLines},{createRoot},{seedRoot},{createCog,runFile}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/index.js',
].map(path=>import(pathToFileURL(resolve(WDOS,path)).href)));
for(const compiled of [false,true]) {
  let text;
  if(!compiled) {
    // The reference Machine's legacy readFile is byte-per-character. Use the
    // actual reference evaluator's UTF-8 source hook, as its pure library paces
    // do, rather than corrupting emoji fixtures or altering the VM.
    let printed='';
    const hostPath=path=>path.startsWith('/home/')?resolve(PROJECT,path.slice(6)):resolve(WDOS,path);
    const interp=createCog({readFile:path=>readFileSync(hostPath(path),'utf8'),
      fileExists:path=>existsSync(hostPath(path)),write:value=>{printed+=value;}});
    for(const name of ['tests.lisp','trace-tests.lisp']) {
      const result=runFile(interp,'/home/nlp/vader/'+name);
      assert.equal(result.error,null,result.error);
    }
    text=printed;
  } else {
  const vfs=createRoot();
  seedRoot(vfs,readdirSync(resolve(PROJECT,'nlp/vader')).filter(name=>/\.(?:lisp|txt|json)$/u.test(name))
    .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]));
  text=await typeLines([
    '(run-file "/home/nlp/vader/tests.lisp")',
    '(run-file "/home/nlp/vader/trace-tests.lisp")',
  ],{compiled,vfs,lib:true});
  }
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/VADER: 4703 checks passed \(1145 upstream fixtures\)\./u);
  assert.match(text,/VADER trace: \d+ checks passed\./u);
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/VADER: [^\n]+/u)[0]} ${text.match(/VADER trace: [^\n]+/u)[0]}`);
}

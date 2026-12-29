/** Optional real-VM backward-only suites. No source checkout or generated evaluator. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const BASE=resolve(PROJECT,'nlp/expert');
const counts={'knowledge-base':90,'inference-core':137,names:7,data:6,temporal:21,'backward-chaining':164,migration:44,'load-order':12,example:5};
const args=process.argv.slice(2);
const vm=args.includes('--vm')?args[args.indexOf('--vm')+1]:null;
const suite=args.includes('--suite')?args[args.indexOf('--suite')+1]:null;
assert.ok(!vm || ['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!suite || Object.hasOwn(counts,suite),'unknown suite');
assert.ok(args.every((a,i)=>['--vm','--suite'].includes(a)||['--vm','--suite'].includes(args[i-1])),'usage: run-phase2.mjs [--vm reference|compiled] [--suite NAME]');
if(!vm || !suite) {
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const name of suite?[suite]:Object.keys(counts)) {
      const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--suite',name],{
        cwd:PROJECT,encoding:'utf8',timeout:90000,maxBuffer:1024*1024,env:{...process.env,WDOS_ROOT:WDOS},
      });
      assert.ifError(result.error);
      assert.equal(result.status,0,`${evaluator}/${name}\n${result.stdout}\n${result.stderr}`);
      assert.equal(result.stderr,'',`${evaluator}/${name} stderr`);
      process.stdout.write(result.stdout);
    }
} else {
  const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  const files={};
  function stage(dir,path) {
    root.mkdir(path);
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if(entry.isDirectory())stage(resolve(dir,entry.name),path+'/'+entry.name);
      else if(entry.isFile() && entry.name.endsWith('.lisp'))files[path+'/'+entry.name]=readFileSync(resolve(dir,entry.name),'utf8');
    }
  }
  root.mkdir('/home/nlp');stage(BASE,'/home/nlp/expert');
  root.mkdir('/home/tests');stage(resolve(PROJECT,'tests/expert'),'/home/tests/expert');
  const lines=[`(run-file "/home/tests/expert/test/test-${suite}.lisp")`];
  if(suite==='example')lines.push('(run-file "/home/tests/expert/examples/backward-family.lisp")');
  const text=await typeLines(lines,{compiled:vm==='compiled',vfs:root,files,lib:true});
  assert.ok(Buffer.byteLength(text)<=1024*1024,'transcript output budget');
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error/gmu.test(text),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(Number(summaries[0][1]),counts[suite],text);
  assert.equal(Number(summaries[0][2]),counts[suite],text);
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,counts[suite],text);
  const warnings=text.match(/warning:[^\n]*/gu)??[];
  assert.deepEqual(warnings,suite==='backward-chaining'?['warning: depth limit exceeded','warning: depth limit exceeded']:[],text);
  if(suite==='example')assert.match(text,/> Children of Parent B: \("child-b1" "child-b2" "child-b3" "child-b4"\)\nBackward only: forward unloaded; derived facts 0; base unchanged\n/u,text);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass`);
}

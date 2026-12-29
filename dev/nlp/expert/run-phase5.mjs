/** Phase 5 only: actual VM tests; CLI and console are separate host checks. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const BASE=resolve(PROJECT,'nlp/expert');
const counts={phase5:57,'phase5-entry':12,'phase5-examples':12,'phase5-family':10,'phase5-family-forward':10};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i]) && i+1<args.length && !Object.hasOwn(options,args[i]),
    'usage: run-phase5.mjs [--vm reference|compiled] [--suite NAME]');
  options[args[i]]=args[i+1];
}
const vm=options['--vm']??null,suite=options['--suite']??null;
assert.ok(!vm || ['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!suite || Object.hasOwn(counts,suite),'unknown suite/no matches');
if(process.env.EXPERT_PHASE5_CHILD!=='1') {
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const name of suite?[suite]:Object.keys(counts)) {
      const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--suite',name],{
        cwd:PROJECT,encoding:'utf8',timeout:90000,maxBuffer:1024*1024,
        env:{...process.env,WDOS_ROOT:WDOS,EXPERT_PHASE5_CHILD:'1'},
      });
      assert.ifError(result.error);
      assert.equal(result.status,0,`${evaluator}/${name}\n${result.stdout}\n${result.stderr}`);
      assert.equal(result.stderr,'',`${evaluator}/${name} stderr`);
      process.stdout.write(result.stdout);
    }
} else {
  assert.ok(vm && suite,'internal worker requires exact VM and suite');
  const provenance=JSON.parse(readFileSync(resolve(BASE,'domains/family/provenance.json'),'utf8'));
  for(const [name,item] of Object.entries(provenance.files)) {
    const content=readFileSync(resolve(BASE,'domains/family',name));
    assert.equal(content.length,item.bytes,name);
    assert.equal(createHash('sha256').update(content).digest('hex'),item.sha256,name);
  }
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
      else if(entry.isFile() && /\.(lisp|kb)$/u.test(entry.name))files[path+'/'+entry.name]=readFileSync(resolve(dir,entry.name),'utf8');
    }
  }
  root.mkdir('/home/nlp');stage(BASE,'/home/nlp/expert');
  root.mkdir('/home/tests');stage(resolve(PROJECT,'tests/expert'),'/home/tests/expert');
  const text=await typeLines([`(run-file "/home/tests/expert/test/test-${suite}.lisp")`],{compiled:vm==='compiled',vfs:root,files,lib:true});
  assert.ok(Buffer.byteLength(text)<=1024*1024,'transcript output budget');
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error/gmu.test(text),text);
  assert.deepEqual(text.match(/warning:[^\n]*/gu)??[],[],text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(Number(summaries[0][1]),counts[suite],text);
  assert.equal(Number(summaries[0][2]),counts[suite],text);
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,counts[suite],text);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass`);
}

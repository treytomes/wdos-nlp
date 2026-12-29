/** New Phase8 suites, each isolated under the existing Phase5 budgets/staging. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const counts={phase8:81,'phase8-asking':30,'phase8-options':26,'phase8-bounds':13};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--vm','--suite'].includes(args[i]) && i+1<args.length && !Object.hasOwn(options,args[i]),'invalid selection');
  options[args[i]]=args[i+1];
}
const vm=options['--vm'],suite=options['--suite'];
assert.ok(!vm||['reference','compiled'].includes(vm),'unknown VM');
assert.ok(!suite||Object.hasOwn(counts,suite),'no matching suite');
if(process.env.EXPERT_PHASE8_CHILD!=='1') {
  for(const evaluator of vm?[vm]:['reference','compiled'])
    for(const name of suite?[suite]:Object.keys(counts)) {
      const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',evaluator,'--suite',name],{
        cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
        env:{...process.env,WDOS_ROOT:wdos,EXPERT_PHASE8_CHILD:'1'}});
      assert.ifError(result.error);
      assert.equal(result.status,0,`${evaluator}/${name}\n${result.stdout}\n${result.stderr}`);
      assert.equal(result.stderr,'');process.stdout.write(result.stdout);
    }
} else {
  assert.ok(vm&&suite);
  const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js'].map(load));
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')])]});
  const files={};
  function stage(dir,path) {
    root.mkdir(path);
    for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if(entry.isDirectory())stage(resolve(dir,entry.name),path+'/'+entry.name);
      else if(entry.isFile()&&/\.(lisp|kb)$/u.test(entry.name)) files[path+'/'+entry.name]=readFileSync(resolve(dir,entry.name),'utf8');
    }
  }
  root.mkdir('/home/nlp');stage(resolve(project,'nlp/expert'),'/home/nlp/expert');
  root.mkdir('/home/tests');stage(resolve(project,'tests/expert'),'/home/tests/expert');
  const path=`/home/tests/expert/test/test-${suite}.lisp`;
  const lines=suite==='phase8-bounds'
    ?[`(require "${path}")`,...Array.from({length:8},()=> '(%expert-test-p8-prepare 8)'),'(begin (newline) (run-tests/report))']
    :[`(run-file "${path}")`];
  const text=await typeLines(lines,{compiled:vm==='compiled',vfs:root,files,lib:true});
  assert.ok(Buffer.byteLength(text)<=1048576);
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL\s)|unexpected error/gmu.test(text),text);
  assert.deepEqual(text.match(/warning:[^\n]*/gu)??[],[],text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);
  assert.equal(+summaries[0][1],counts[suite],text);
  assert.equal(+summaries[0][2],counts[suite],text);
  assert.equal((text.match(/^(?:> )?\s*PASS\s/gmu)??[]).length,counts[suite],text);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass`);
}

/** Supplementary coverage on actual VMs using ephemeral instrumented copies.
 * Reports observed executable-expression lines, not JS coverage or branch coverage.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {instrumentCoverage} from './coverage-instrument.mjs';

export async function runCoverage(runtime, project, vm) {
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{readSource},{typeLines},{createRoot},{seedRoot},{COG_LIBRARY},{SEED_FILES}]=
    await Promise.all(['src/cog/reader.js','tools/cog-transcripts.mjs','src/fs/root.js',
      'src/fs/seed.js','src/cog/kernel.js','src/cog/programs.js'].map(load));
  const files={},points=[],exclusions=[];
  function stage(directory,path) {
    for(const entry of readdirSync(directory,{withFileTypes:true})) {
      assert.ok(!entry.isSymbolicLink(),'source symlink refused');
      if(entry.isDirectory())stage(resolve(directory,entry.name),path+'/'+entry.name);
      else if(/\.(lisp|kb)$/u.test(entry.name))
        files[path+'/'+entry.name]=readFileSync(resolve(directory,entry.name),'utf8');
    }
  }
  for(const path of ['pet','nlp/expert','tests/pet'])stage(resolve(project,path),'/home/'+path);
  const sourceHashes=Object.fromEntries(Object.entries(files).map(([path,source])=>
    [path,createHash('sha256').update(source).digest('hex')]));
  for(const path of ['src/cog/reader.js','src/cog/kernel.js','tools/cog-transcripts.mjs',
    'assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm'])
    sourceHashes['runtime/'+path]=createHash('sha256').update(readFileSync(resolve(runtime,path))).digest('hex');
  for(const name of ['coverage-instrument.mjs','coverage-host.mjs','run-coverage.mjs','test-coverage-instrument.mjs'])
    sourceHashes['tests/pet/'+name]=createHash('sha256')
      .update(readFileSync(resolve(project,'tests/pet',name))).digest('hex');
  const modules=[...['model','generation','physiology','world','actions','perception','reasoning','controller','effects','simulation','instance'],'console-layout','console-clock','console-inspect','console'];
  for(const module of modules) {
    const path=`/home/pet/${module}.lisp`,filename=`pet/${module}.lisp`;
    const result=instrumentCoverage(files[path],filename,readSource,points.length,{doLoops:module==='console'});
    files[path]=result.source;points.push(...result.points);
    exclusions.push(...result.excluded.map(exclusion=>({filename,...exclusion})));
  }
  const sources=[...SEED_FILES,
    ...COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(runtime,path),'utf8')]),
    ...Object.entries(files)];
  const covered=new Set(),runs=[];
  for(const [suite,expected] of [['generation',25],['physiology',30],['world',33],['actions',73],['perception',44],['reasoning',73],['controller',79],['simulation',73],['simulation-fault',64],['instance',47],['instance-fault',31],
    ['console-layout',49],['console-clock',16],['console-inspect',19],['console-evidence',39],
    ['console-memory',25],['console',12],['console-break',7],['console-fault',9],['console-input',8],['console-terminal',7]]) {
    const testPath=`/home/tests/pet/test-${suite}.lisp`,original=files[testPath];
    const parsed=readSource(original),chars=Array.from(original);
    assert.equal(parsed.error,null);
    const sourceText=node=>chars.slice(node.start,node.end).join('');
    const cases=parsed.nodes.filter(node=>node.children?.length&&sourceText(node.children[0])==='define-test');
    let suiteChecks=0;
    for(const selected of cases) {
    // Coverage overhead must not force an extended per-form deadline. Run each
    // original define-test body in a fresh VM, keeping all original helper
    // definitions and entry/reporting logic, without touching private test state.
    const retained=parsed.nodes.filter(node=>!cases.includes(node)||node===selected)
      .map(sourceText).join('\n');
    const caseExpected=(sourceText(selected).match(/\(check(?:-error|-true|-false|-written)?\s/gu)??[]).length;
    const vfs=createRoot();
    assert.equal(seedRoot(vfs,sources.map(([path,source])=>
      [path,path===testPath?retained:source])).failed,0);
    const lines=[
      `(define %pet-test-coverage-seen (make-vector ${points.length} #f))`,
      '(define (%pet-test-coverage-hit! index) (vector-set! %pet-test-coverage-seen index #t))',
      `(run-file "/home/tests/pet/test-${suite}.lisp")`,
      `(write (cons 'PET_COVERAGE (filter (lambda (index)
        (vector-ref %pet-test-coverage-seen index)) (iota ${points.length})))) (newline)`,
      '(write \'PET_COVERAGE_COMPLETE) (newline)',
    ];
    const text=await typeLines(lines,{compiled:vm==='compiled',vfs});
    assert.doesNotMatch(text,/error:|FAIL\s|unexpected error|warning:/u,text);
    const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
    assert.equal(summaries.length,1,text);
    assert.equal(Number(summaries[0][1]),caseExpected,text);
    assert.equal(Number(summaries[0][2]),caseExpected,text);
    assert.match(text,/PET_COVERAGE_COMPLETE/u,text);
    const result=text.match(/\(PET_COVERAGE((?: \d+)*)\)/u);
    assert.ok(result,text);
    const ids=result[1].trim()?result[1].trim().split(/\s+/u).map(Number):[];
    for(const id of ids) {assert.ok(id>=0&&id<points.length);covered.add(id);}
    suiteChecks+=caseExpected;
    runs.push({vm,suite,case:sourceText(selected.children[1]),checks:caseExpected,coveredLines:ids.length});
    }
    assert.equal(suiteChecks,expected,'all original suite assertions must be represented');
  }
  return {vm,metric:'instrumentable executable-expression lines',sourceHashes,
    limitations:['generated record declarations/accessors excluded',
      'supplementary instrumented-copy runs; original uninstrumented suites remain authoritative',
      'each original define-test body isolated in a fresh VM to retain per-form deadlines',
      'no branch coverage; no host JS coverage; unchanged VM limits'],
    covered:covered.size,total:points.length,
    percent:Math.round(10000*covered.size/points.length)/100,exclusions,runs,
    files:modules.map(module=>{
      const filename=`pet/${module}.lisp`,entries=points.filter(point=>point.filename===filename);
      return {filename,covered:entries.filter(point=>covered.has(point.id)).length,total:entries.length,
        uncovered:entries.filter(point=>!covered.has(point.id)).map(point=>point.line).sort((a,b)=>a-b)};
    }),points:points.map(point=>({...point,covered:covered.has(point.id)}))};
}

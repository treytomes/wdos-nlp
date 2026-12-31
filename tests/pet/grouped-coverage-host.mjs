import {coveragePlan} from './fixture-policy.mjs';
import {decodeHits, sequence} from './coverage-hits.mjs';
/** Supplementary coverage on actual VMs using ephemeral instrumented copies.
 * Reports observed executable-expression lines, not JS coverage or branch coverage.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {instrumentCoverage} from './coverage-instrument.mjs';

export async function runGroupedCoverage(runtime, project, vm, only) {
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
  for(const name of ['coverage-instrument.mjs','grouped-coverage-host.mjs','run-grouped-coverage.mjs','test-coverage-instrument.mjs','coverage-hits.mjs','fixture-policy.mjs'])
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
    if(only!==undefined && only!==suite)continue;
    const testPath=`/home/tests/pet/test-${suite}.lisp`,original=files[testPath];
    const parsed=readSource(original),chars=Array.from(original);
    assert.equal(parsed.error,null);
    const sourceText=node=>chars.slice(node.start,node.end).join('');
    const cases=parsed.nodes.filter(node=>node.children?.length&&sourceText(node.children[0])==='define-test');
    let suiteChecks=0;
    const byName=new Map(cases.map(c=>[sourceText(c.children[1]),c]));
    assert.equal(byName.size,cases.length);
    const plan=coveragePlan(suite,[...byName.keys()]);
    assert.deepEqual(plan.flat(),[...byName.keys()]);
    for(const names of plan){
      const subset=names.map(k=>byName.get(k));
      const singleVM=subset.length===1;
      const selected=subset[0];
      const count=c=>(sourceText(c).match(/\(check(?:-error|-true|-false|-written)?\s/gu)??[]).length;
      const caseExpected=subset.reduce((n,c)=>n+count(c),0);
      const expectedCases=subset.map(c=>({name:sourceText(c.children[1]), checks:count(c)}));
      assert.ok(expectedCases.every(c=>c.checks>0),'empty coverage fixture');
      // Capture import hits once; each unchanged test gets a fresh hit vector.
      // The checks themselves never call instrumented Pet functions.
      const reset=`(set! %pet-test-coverage-seen (make-vector ${points.length} #f))`;
      const hitList=`(filter (lambda (index) (vector-ref %pet-test-coverage-seen index)) (iota ${points.length}))`;
      const audit=suite==='reasoning'?`(unless (null? (expert-base-claims)) (error "base claims leak"))
        (let ((probe (expert-session-open))) (unless (zero? (expert-session-history-count probe)) (error "history leak")) (expert-session-close! probe))`:'';
      // Keep helpers in place, including those between fixture declarations.
      const retained=parsed.nodes.flatMap(node=>{
        if(!cases.includes(node))return [sourceText(node)];
        if(singleVM)return node===selected?[sourceText(node)]:[];
        const j=subset.indexOf(node);
        if(j<0)return [];
        const imports=`(define-test imports-only (write (cons 'IMPORTS ${hitList})) (newline) ${reset})`;
        const boundary=`(define-test boundary-${j}
          (unless (null? (directory-list "/tmp")) (error "scratch leak")) ${audit}
          (write (cons 'HITS${j} ${hitList})) (newline) ${reset})`;
        return [...(j===0?[imports]:[]),sourceText(node),boundary];
      }).join('\n');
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
      const linesOut=text.split(/\r?\n/u).map(line=>line.replace(/^(?:> )+/u,'').trim()).filter(Boolean);
      const {tags,labels}=sequence(linesOut,suite,expectedCases);
      const blocks=decodeHits(tags,subset.length,points.length);
      let cursor=0;
      for(const [j,{name,checks}] of expectedCases.entries()){
        const hits=blocks[j];
        const assertions=labels.slice(cursor,cursor+checks);cursor+=checks;
        for(const id of hits){assert.ok(id>=0&&id<points.length);covered.add(id);}
        runs.push({vm,suite,name:suite+'/'+name,checks,hits,assertions});
      }
      suiteChecks+=caseExpected;
    }
    assert.equal(suiteChecks,expected,'all original suite assertions must be represented');
  }
  assert.ok(runs.length,'unknown suite or no fixtures');
  if(only!==undefined)return {vm,focusedSuite:only,sourceHashes,points,exclusions,runs};
  return {vm,metric:'instrumentable executable-expression lines',sourceHashes,
    limitations:['generated record declarations/accessors excluded',
      'supplementary instrumented-copy runs; original uninstrumented suites remain authoritative',
      'diagnostic grouped coverage; immutable inputs, not authoritative',
      'no branch coverage; no host JS coverage; unchanged VM limits'],
    covered:covered.size,total:points.length,
    percent:Math.round(10000*covered.size/points.length)/100,exclusions,runs,
    files:modules.map(module=>{
      const filename=`pet/${module}.lisp`,entries=points.filter(point=>point.filename===filename);
      return {filename,covered:entries.filter(point=>covered.has(point.id)).length,total:entries.length,
        uncovered:entries.filter(point=>!covered.has(point.id)).map(point=>point.line).sort((a,b)=>a-b)};
    }),points:points.map(point=>({...point,covered:covered.has(point.id)}))};
}

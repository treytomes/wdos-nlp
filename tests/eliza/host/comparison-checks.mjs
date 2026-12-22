/** Phase13 evidence checks and modern VMs; never an emulator or historical oracle. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './files.mjs';

const REVISION='3af426b7da48224a55af682d0de1562c1af666ea';
const CORPUS=resolve(PROJECT,'tests/eliza/host/phase13-corpus.json');
const words=text=>text.toUpperCase().replace(/[.?]/gu,'').trim().replace(/\s+/gu,' ');
const text=value=>typeof value==='string' && value.length>0 && value.length<=4096;

export function validateComparisonCorpus(corpus) {
  assert.equal(corpus.api,1);
  assert.equal(corpus.historicalExecutionPerformed,false,'source review is not execution');
  assert.equal(corpus.reference.repository,'rupertl/eliza-ctss');
  assert.equal(corpus.reference.revision,REVISION);
  assert.equal(corpus.reference.script,'eliza/src/ELIZA/tape.100','script200 cannot certify script100');
  assert.ok(text(corpus.reviewDate) && text(corpus.reviewer) && text(corpus.reference.build));
  assert.ok(Array.isArray(corpus.sources) && corpus.sources.length===11);
  const sourceIDs=new Set();
  for(const source of corpus.sources) {
    assert.ok(text(source.id) && !sourceIDs.has(source.id),'duplicate source');
    sourceIDs.add(source.id);
    assert.match(source.path,/^[a-zA-Z0-9./-]+$/u);
    assert.ok(!source.path.split('/').includes('..') && !source.path.startsWith('/'));
    assert.ok(Number.isSafeInteger(source.bytes) && source.bytes>0 && source.bytes<=100000);
    assert.match(source.sha256,/^[a-f0-9]{64}$/u);
  }
  const evidence=value=>{
    assert.ok(Array.isArray(value) && value.length>0 && value.length<=8);
    for(const entry of value)
      assert.ok(Array.isArray(entry) && entry.length===2 && sourceIDs.has(entry[0]) && text(entry[1]),'invalid source locator');
  };
  assert.equal(corpus.mechanisms.length,14);
  const classifications=new Set(['difference','shared-mechanism','unsupported','reference-bug']);
  corpus.mechanisms.forEach((mechanism,i)=>{
    assert.equal(mechanism.id,`C${String(i+1).padStart(2,'0')}`);
    assert.ok(['engine','script','presentation'].includes(mechanism.layer));
    assert.ok(classifications.has(mechanism.classification));
    evidence(mechanism.evidence);
  });
  assert.ok(Array.isArray(corpus.cases) && corpus.cases.length===8);
  const kinds=new Set(['equal-words','difference-words','difference-state','unknown-words']);
  corpus.cases.forEach((item,i)=>{
    assert.equal(item.id,`H${String(i+1).padStart(2,'0')}`);
    assert.equal(item.profile,'doctor');
    assert.ok(kinds.has(item.classification) && text(item.state) && text(item.basis));
    assert.equal(item.historicalObserved,null,'predictions must not masquerade as observed replies');
    assert.ok(Array.isArray(item.inputs) && item.inputs.length>=1 && item.inputs.length<=8);
    assert.ok(item.inputs.every(value=>text(value) && value.length<=72),'historical manual input bound');
    assert.equal(item.modernExpected.length,item.inputs.length);
    assert.ok(item.modernExpected.every(text));
    assert.equal(item.historicalPredictedWords.length,item.inputs.length);
    assert.ok(item.historicalPredictedWords.every(value=>value===null || (text(value) && words(value)===value)));
    const differences=item.modernExpected.some((value,index)=>
      item.historicalPredictedWords[index]!==null && words(value)!==item.historicalPredictedWords[index]);
    const unknown=item.historicalPredictedWords.includes(null);
    if(item.classification==='equal-words' || item.classification==='difference-state')
      assert.ok(!differences && !unknown,'word equality requires a complete independent prediction');
    if(item.classification==='difference-words') assert.ok(differences && !unknown);
    if(item.classification==='unknown-words') assert.ok(unknown,'unknown must stay unknown');
    if(item.modernMemory!==undefined) {
      assert.equal(item.modernMemory.length,item.inputs.length);
      assert.ok(item.modernMemory.every(value=>Number.isInteger(value) && value>=0 && value<=8));
    }
    if(item.classification==='difference-state') assert.ok(item.modernMemory,'state comparison needs a modern state witness');
    evidence(item.evidence);
  });
  return corpus;
}

export async function verifyComparisonSources(corpus) {
  // Explicit, read-only opt-in. No source files are installed or executed.
  for(const source of corpus.sources) {
    const url=`https://raw.githubusercontent.com/${corpus.reference.repository}/${REVISION}/${source.path}`;
    const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
    assert.ok(response.ok,`${source.id}: HTTP ${response.status}`);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.length,source.bytes,`${source.id}: source size drift`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256,`${source.id}: source hash drift`);
  }
  console.log('Phase13: all11 pinned source sizes/hashes verified (read-only; no historical execution)');
}

function corpusProgram(corpus) {
  // Encode validated data only. JSON string escaping is compatible for this
  // finite ASCII corpus; reject anything needing another Lisp escape syntax.
  const string=value=>{
    assert.ok(/^[\x20-\x7e]+$/u.test(value),'non-ASCII/control in generated fixture');
    return JSON.stringify(value);
  };
  let checks=0;
  const cases=corpus.cases.map(item=>{
    const turns=item.inputs.map((input,i)=>{
      checks++;
      let code=`(unless (string=? (eliza-reply s ${string(input)}) ${string(item.modernExpected[i])}) (error ${string(`${item.id} reply ${i+1}`)}))`;
      if(item.modernMemory!==undefined) {
        checks++;
        code+=`\n(unless (= (eliza-memory-count s) ${item.modernMemory[i]}) (error ${string(`${item.id} memory ${i+1}`)}))`;
      }
      return code;
    }).join('\n');
    return `(let ((s (make-eliza 'doctor)))\n${turns}\n)`;
  }).join('\n');
  return {checks,source:`;;; Generated from validated, independently authored corpus data; no eval/read.\n(require "../core/eliza.lisp")\n(require "../profiles/doctor.lisp")\n${cases}\n(display "P13_CORPUS_PASS_${checks}") (newline)\n`};
}

export async function runComparisonChecks({verifySources=false}={}) {
  const corpus=validateComparisonCorpus(JSON.parse(readFileSync(CORPUS,'utf8')));
  // Fail closed on misleading evidence and fixture/schema drift.
  const refused=[
    value=>{value.reference.script='eliza/src/ELIZA/tape.200';},
    value=>{value.historicalExecutionPerformed=true;},
    value=>{value.cases[0].historicalObserved='invented observation';},
    value=>{value.cases[0].historicalPredictedWords[0]='DIFFERENT';},
    value=>{value.cases[7].historicalPredictedWords[2]='UNKNOWN';value.cases[7].historicalPredictedWords[3]='UNKNOWN';},
    value=>{value.mechanisms[0].evidence[0][0]='absent';},
  ];
  for(const mutate of refused) {
    const bad=structuredClone(corpus);mutate(bad);
    assert.throws(()=>validateComparisonCorpus(bad));
  }
  const suite=readFileSync(resolve(PROJECT,'tests/eliza/comparison.lisp'),'utf8');
  const matrix=readFileSync(resolve(PROJECT,'docs/eliza/COMPARISON.md'),'utf8');
  for(const mechanism of corpus.mechanisms) {
    assert.ok(suite.includes(mechanism.id),`missing modern witness ${mechanism.id}`);
    assert.ok(matrix.includes(mechanism.id),`missing matrix row ${mechanism.id}`);
  }
  console.log('Phase13: 14 mechanisms, 8 independently authored reference cases and6 refusal checks pass; all historical outputs are predictions');
  if(verifySources) await verifyComparisonSources(corpus);
  checkElizaBoundaries();
  const fixture=corpusProgram(corpus);
  const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
  const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js',
  ].map(load));
  for(const compiled of [false,true]) {
    const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
      ['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
    root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');
    createElizaDirectories(root);
    const files=Object.fromEntries(Object.entries(readElizaSources()).map(([name,source])=>
      ['/home/nlp/eliza/'+name,source]));
    files['/home/nlp/eliza/tests/p13-corpus.lisp']=fixture.source;
    const output=await typeLines([
      '(require "/home/nlp/eliza/tests/comparison.lisp")',
      '(display "P13_QUIET_END") (newline)',
      '(run-file "/home/nlp/eliza/tests/comparison.lisp")',
      '(run-file "/home/nlp/eliza/tests/p13-corpus.lisp")',
      '(run-file "/home/nlp/eliza/tests/profiles.lisp")',
    ],{compiled,vfs:root,files,lib:true});
    assert.ok(!output.includes('error:'),output);
    assert.ok(!output.split('P13_QUIET_END')[0].includes('checks passed.'),'comparison import ran tests');
    assert.match(output,/ELIZA comparison: 36 checks passed\./u);
    assert.ok(output.includes(`P13_CORPUS_PASS_${fixture.checks}`),output);
    assert.match(output,/ELIZA profiles: 85 checks passed\./u);
    console.log(`${compiled?'Compiled wdos':'Reference wdos'}: 36 mechanism + ${fixture.checks} corpus + 85 profile checks pass; historical reference not executed`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-comparison-');
  stageElizaSources(directory);
  writeFileSync(resolve(directory,'tests/p13-corpus.lisp'),fixture.source);
  writeFileSync(resolve(directory,'p13-run.lisp'),
    '(run-file "tests/comparison.lisp")\n(run-file "tests/p13-corpus.lisp")\n');
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(directory,'p13-run.lisp')],{
    encoding:'utf8',timeout:60000,
  });
  assert.equal(cli.status,0,cli.stderr);
  assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA comparison: 36 checks passed\./u);
  assert.ok(cli.stdout.includes(`P13_CORPUS_PASS_${fixture.checks}`),cli.stdout);
  console.log(`Compiled CLI: 36 mechanism + ${fixture.checks} corpus checks pass in a disposable package; no personal init/image`);
}

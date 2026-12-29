/** Host-only finite boundary witnesses, never an expert evaluator substitute. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const BASE=resolve(PROJECT,'nlp/expert');
const MAX_OUTPUT=256*1024;

if (!process.argv.includes('--vm')) {
  assert.equal(process.argv.length,2,'usage: run-phase1.mjs [--vm reference|compiled]');
  const expected=JSON.parse(readFileSync(resolve(PROJECT,'dev/nlp/expert/expected.json'),'utf8'));
  const inventory=JSON.parse(readFileSync(resolve(PROJECT,'dev/nlp/expert/source-inventory.json'),'utf8'));
  const suiteNames=inventory.suites.map(suite=>suite.path.split('/').at(-1).slice(5,-5)).sort();
  assert.deepEqual(expected.sourceSuiteWitnesses.map(witness=>witness.suite).sort(),suiteNames,'ten independent source witnesses');
  assert.equal(inventory.modules.length,10);
  assert.equal(inventory.suites.length,10);
  assert.equal(inventory.targetNamesUnique,true);
  assert.equal(inventory.targetNamesAbsentFromScannedPeers,true);
  const manifest=JSON.parse(readFileSync(resolve(BASE,'domains/family/provenance.json'),'utf8'));
  assert.deepEqual(Object.keys(manifest.files).sort(),['facts.kb','rules.kb','schema.kb']);
  for (const [name,expected] of Object.entries(manifest.files)) {
    const bytes=readFileSync(resolve(BASE,'domains/family',name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256,name);
    assert.equal(bytes.length,expected.bytes,name);
  }
  console.log('Frozen family: 3 byte-exact SHA-256 checks pass; ten independent source-suite witness records present');
  for (const vm of ['reference','compiled']) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm],{
      cwd:PROJECT,encoding:'utf8',timeout:90000,maxBuffer:MAX_OUTPUT,
      env:{...process.env,WDOS_ROOT:WDOS},
    });
    assert.ifError(result.error);
    assert.equal(result.status,0,`${vm}\n${result.stdout}\n${result.stderr}`);
    assert.equal(result.stderr,'',`${vm} stderr`);
    process.stdout.write(result.stdout);
  }
} else {
  const vm=process.argv[process.argv.indexOf('--vm')+1];
  assert.ok(['reference','compiled'].includes(vm),'unknown VM');
  const compiled=vm==='compiled';
  const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
  const [{typeLines},{createRoot},{SEED_FILES}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js',
  ].map(load));
  const root=createRoot({seed:SEED_FILES});
  for (const path of ['/home/tests','/home/tests/expert','/home/tests/expert/probes']) root.mkdir(path);
  const files={};
  for (const name of readdirSync(resolve(PROJECT,'tests/expert/probes')).sort())
    if (name.endsWith('.lisp')) files['/home/tests/expert/probes/'+name]=readFileSync(resolve(PROJECT,'tests/expert/probes',name),'utf8');
  const text=await typeLines(['(run-file "/home/tests/expert/probes/checks.lisp")'],{compiled,vfs:root,files,lib:true});
  assert.ok(Buffer.byteLength(text)<=MAX_OUTPUT,'probe output limit');
  assert.ok(!/error:|FAIL/u.test(text),text);
  assert.match(text,/EXPERT_PHASE1_RESULT 30\n/u,text);
  assert.equal((text.match(/^(?:> )?PASS /gmu) ?? []).length,30,text);
  // Separate fresh VM: the deliberately nonportable source import spelling.
  const selection=await typeLines([
    "(require 'cl 'only '(first))",
    '(display "SELECTION_RESULT ") (write (guard (e (#t \'missing)) (fourth \'(1 2 3 4)))) (newline)',
  ],{compiled,lib:true});
  if (compiled) {
    assert.match(selection,/error:/u,selection);
    assert.match(selection,/SELECTION_RESULT missing/u,selection);
  } else {
    assert.ok(!selection.includes('error:'),selection);
    assert.match(selection,/SELECTION_RESULT 4/u,selection);
  }
  console.log(`${vm}: 30/30 checks pass; selective require ${compiled?'refused (one-argument runtime)':'ignored (fourth also imported)'}`);
}

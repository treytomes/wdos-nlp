/** Explicit supplementary actual-VM line-attribution report. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runCoverage} from './coverage-host.mjs';
import './test-coverage-instrument.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const runtime=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===2&&args[0]==='--vm'&&
  ['reference','compiled'].includes(args[1])),'usage: node tests/pet/run-coverage.mjs [--vm reference|compiled]');
mkdirSync('/tmp/opencode',{recursive:true});
const evidence=mkdtempSync('/tmp/opencode/pet-coverage-'),results=[];
for(const vm of args.length?[args[1]]:['reference','compiled']) {
  const result=await runCoverage(runtime,project,vm);results.push(result);
  writeFileSync(resolve(evidence,vm+'.json'),JSON.stringify(result,null,2)+'\n');
  console.log(`${vm}: ${result.covered}/${result.total} instrumentable lines (${result.percent}%)`);
}
const merged=new Map();
for(const result of results)assert.deepEqual(result.sourceHashes,results[0].sourceHashes,
  'refuse to merge coverage from different source/runtime/tool revisions');
for(const result of results)assert.deepEqual(
  result.points.map(point=>[point.filename,point.line,point.id]),
  results[0].points.map(point=>[point.filename,point.line,point.id]),
  'refuse to merge mismatched executable-line denominators');
for(const result of results)for(const point of result.points) {
  const key=point.filename+':'+point.line;
  merged.set(key,(merged.get(key)??false)||point.covered);
}
const covered=[...merged.values()].filter(Boolean).length;
function group(ui){
  const subset=[...merged].filter(([key])=>key.startsWith('pet/console')===ui);
  const n=subset.filter(([,hit])=>hit).length;
  return {covered:n,total:subset.length,percent:Math.round(10000*n/subset.length)/100};
}
const groups={core:group(false),ui:group(true)};
assert.equal(groups.core.total+groups.ui.total,merged.size);
console.log('Merged attribution:',groups);
const report={groups,metric:'instrumentable executable-expression lines',
  targetPercent:80,covered,total:merged.size,percent:Math.round(10000*covered/merged.size)/100,
  generatedRecordCode:'excluded/unattributed',originalBaseline:'not instrumented; unmeasured',
  results:results.map(({points,...rest})=>rest)};
writeFileSync(resolve(evidence,'merged.json'),JSON.stringify(report,null,2)+'\n');
console.log(`Merged: ${covered}/${merged.size} (${report.percent}%), target80%; generated record code excluded`);
console.log('Evidence: '+evidence);

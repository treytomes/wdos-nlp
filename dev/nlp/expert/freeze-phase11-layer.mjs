/** Explicit current implementation audit generation. Never generates or changes oracle data. */
import assert from 'node:assert/strict';
assert.fail('Historical Phase11 layer is frozen; documentation relocation must not regenerate its pins.');
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
assert.equal(process.argv.length,2);
const p10=json('phase10-delta.json'),files={},currentInputs={};
const approved=['dev/nlp/expert/check-phase7.mjs','dev/nlp/expert/check-phase9-core-delta.mjs',
  'nlp/expert/docs/parity-matrix.json','nlp/expert/docs/parity-matrix.md','nlp/expert/TODO.md'];
for(const p of approved){
  const from=p10.files[p]?.to??p10.currentInputs[p];assert.match(from,/^[0-9a-f]{64}$/);
  const to=hash(readFileSync(resolve(project,p)));
  if(from!==to)files[p]={from,to,reason:p.includes('check-')?'Extend exact historical SHA chain with the new Phase11 layer; no oracle/count/budget changes.':'Current Phase11 witness/status documentation only; historical decisions/source ownership unchanged.'};
}
function tree(p){for(const e of readdirSync(resolve(project,p),{withFileTypes:true})){
  assert.ok(!e.isSymbolicLink());const child=p+'/'+e.name;
  if(e.isDirectory())tree(child);else if(e.isFile())currentInputs[child]=hash(readFileSync(resolve(project,child)));
}}
tree('nlp/expert/services');
currentInputs['nlp/expert/docs/phase-11.md']=hash(readFileSync(resolve(project,'nlp/expert/docs/phase-11.md')));
for(const e of readdirSync(resolve(project,'nlp/expert/test'),{withFileTypes:true})){
  if(e.name.includes('phase11')){if(e.isDirectory())tree('nlp/expert/test/'+e.name);
    else currentInputs['nlp/expert/test/'+e.name]=hash(readFileSync(resolve(project,'nlp/expert/test',e.name)));}
}
for(const e of readdirSync(resolve(project,'dev/nlp/expert'),{withFileTypes:true})){
  if(e.isFile()&&e.name.includes('phase11')&&e.name!=='phase11-delta.json')
    currentInputs['dev/nlp/expert/'+e.name]=hash(readFileSync(resolve(project,'dev/nlp/expert',e.name)));
}
const layer={schemaVersion:1,parentSnapshot:'438228b',previousDelta:'phase10-delta.json',
  scope:'Phase11 only; independent original oracles, quiet data services and unchanged existing provider group admission. No core/runtime/Phase12 changes.',
  contracts:{vmChecks:{documents:53,requests:35,replies:50,admission:47,uid:40},cli:10,uidCli:6,
    fullChecks:9092,fullRuns:113,stageChecks:2068,differentialCases:36,captureAudits:18},
  files,currentInputs};
writeFileSync(resolve(project,'dev/nlp/expert/phase11-delta.json'),JSON.stringify(layer,null,2)+'\n');
console.log('Wrote explicit Phase11 SHA layer; independent oracles unchanged.');

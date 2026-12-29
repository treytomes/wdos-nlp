/** Current source-free audit: original oracles/checkpoint and exact new implementation layer. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash,json,revision} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {evidencePath,documentationHash} from './documentation-paths.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const checkpoint={
 'dev/nlp/expert/capture-phase11-reference.mjs':'979c301791dd41d6aec1a7537e96985e97fb0b9a5bcfb1bf38658bc209f6dc54',
 'dev/nlp/expert/check-phase11-uid-cli.mjs':'a364931f6a8b1d1a4c83b3f1c9f5b6fc2ee6984715dbfac625d2eb179359a76b',
 'dev/nlp/expert/phase11-corpus.json':'990efddcceabecc953be6774019b74924a693760efefdd41570593ccf4d6884f',
 'dev/nlp/expert/phase11-pins.json':'1d6d5a0844bd4a8ec2c39dd9c500b21a8a7591043fdfb1be9f520f445bf90438',
 'dev/nlp/expert/run-phase11-uid.mjs':'891a5f8ca3fffabeddc500faf0b497138ceb3916acf036fd6017e8abe7fd12c1',
 'dev/nlp/expert/stage-phase11-uid.mjs':'2d8d4d24c6854714db3574e3fdd800b038849021ed8e8f5aeb4bfb0fa9aa452a',
 'nlp/expert/docs/phase-11-progress.md':'d1684239801223862519bc33eee5fb6eabe36f583f22eb05cdfb9eacddc21b34',
 'nlp/expert/services/LICENSE':'4cd7487405352968a68f29a9bb6570dfe598570b4c7d1c56d67e1296ed263259',
 'nlp/expert/services/uid.lisp':'370ed2c047955c521c1516a2c638c3a86c35373baec747ea6712b7a755ef27fa',
 'nlp/expert/test/test-phase11-uid.lisp':'724675aa17e672c53ee745c41677c8bd5c7f71c29c711ee59eda159e5ad9f0ef',
};
for(const [p,h]of Object.entries(checkpoint))assert.equal(hash(readFileSync(evidencePath(p))),h,p+' checkpoint drift');
const pins=json('phase11-pins.json'),oracles=json('phase11-oracles.json'),corpus=json('phase11-corpus.json');
assert.equal(hash(readFileSync(resolve(project,'dev/nlp/expert/phase11-oracles.json'))),'cdb81349b7c65d069ba2636c12ec732844f1db96a1297c21c6a2a1768fe61199');
assert.equal(oracles.referenceRevision,revision);assert.equal(oracles.captureSha256,'60dec22d5a1007a8abe07cf37fab349b22d691d3b35fdf35ae728dfd18f18acc');
for(const [name,count]of [['geocode',3],['ipwhois',1],['openmeteo',24]]){
  assert.equal(hash(readFileSync(resolve(project,'nlp/expert/services/documents',name+'.grfon'))),pins.files['services/'+name+'.grfon']);
  assert.equal(Object.keys(oracles.records[name+'/resolved'].endpoints).length,count);
  assert.deepEqual(oracles.records[name+'/roundtrip'],oracles.records[name+'/resolved']);
}
assert.equal(corpus.cases.reduce((n,c)=>n+c.expectedFacts.length,0),22);
for(const c of corpus.cases){assert.deepEqual(oracles.records[c.id].facts,c.expectedFacts);
  assert.equal(oracles.records[c.id].subject,c.subject);assert.equal(oracles.records[c.id].skipped.length,c.expectedSkippedCount);}
const layer=json('phase11-delta.json'),p10=json('phase10-delta.json');
assert.equal(layer.previousDelta,'phase10-delta.json');assert.equal(layer.parentSnapshot,'438228b');
for(const [p,x]of Object.entries(layer.files)){
  assert.equal(x.from,p10.files[p]?.to??p10.currentInputs[p],p+' broken historical chain');
  assert.equal(hash(readFileSync(evidencePath(p))),documentationHash(p,x.to),p+' current delta drift');assert.ok(x.reason);
}
for(const [p,h]of Object.entries(layer.currentInputs))assert.equal(hash(readFileSync(evidencePath(p))),documentationHash(p,h),p+' current input drift');
assert.equal(hash(readFileSync(resolve(process.env.WDOS_ROOT,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
assert.equal(Object.keys(runtimeInputs(resolve(process.env.WDOS_ROOT))).length,454);
console.log(`Phase11 source-free audit: checkpoint10 +3 exact declarations +22 original facts +13-level schema; ${Object.keys(layer.currentInputs).length} current hashes; historical manifests unmodified.`);

/** One-time freeze from already qualified original capture, never from the target implementation. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
assert.equal(process.argv.length,2);
const root='/tmp/opencode/expert-phase11-reference-JIuaQS',pins=json('phase11-pins.json');
const bytes=readFileSync(resolve(root,'capture.json'));
assert.equal(hash(bytes),'60dec22d5a1007a8abe07cf37fab349b22d691d3b35fdf35ae728dfd18f18acc');
const capture=JSON.parse(bytes),folder=resolve(project,'nlp/expert/services/documents');
const targets=['geocode','ipwhois','openmeteo'].map(name=>({
  path:resolve(folder,name+'.grfon'),bytes:readFileSync(resolve(root,'stage/services',name+'.grfon')),
  sha:pins.files['services/'+name+'.grfon'],
}));
const oracle=resolve(project,'dev/nlp/expert/phase11-oracles.json');
assert.ok(!existsSync(oracle));for(const t of targets){assert.ok(!existsSync(t.path));assert.equal(hash(t.bytes),t.sha);}
mkdirSync(folder,{recursive:true});
for(const t of targets)writeFileSync(t.path,t.bytes,{flag:'wx'});
// Retain all maps, schema, skipped names and raw facts verbatim as original data.
writeFileSync(oracle,JSON.stringify({referenceRevision:capture.referenceRevision,
  captureSha256:hash(bytes),records:capture.records},null,2)+'\n',{flag:'wx'});
console.log('Froze three byte-exact declarations and complete independent resolved/schema/mapping oracles.');

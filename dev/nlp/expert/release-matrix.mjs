/** Expand the additive current overlay without rewriting historical evidence. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
const root=resolve(project,'dev/nlp/expert/documentation/archive'),base=JSON.parse(readFileSync(resolve(root,'parity-matrix.json'),'utf8')),
  overlay=JSON.parse(readFileSync(resolve(root,'phase-15-matrix.json'),'utf8'));
assert.equal(overlay.referenceRevision,base.referenceRevision);
assert.equal(overlay.fullParity,false);
const ids=new Set(base.features.map(f=>f.id));
for(const id of Object.keys(overlay.updates))assert.ok(ids.has(id),'Unknown overlay feature');
const rows=base.features.map(f=>({...f,current:overlay.updates[f.id]||{implementation:f.status,target:f.target},
  acceptance:overlay.defaultAcceptance}));
assert.equal(rows.length,55);
if(process.argv.includes('--json'))console.log(JSON.stringify({referenceRevision:base.referenceRevision,rows,
  requiredPhysicalGates:overlay.requiredPhysicalGates,fullParity:false},null,2));
else {assert.equal(process.argv.length,2);console.log('phase15 matrix complete: 55 inherited capabilities; additive current implementation; acceptance pending');}

/** Old document audit keys resolve to exact archived bytes, never runtime fallbacks. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project,hash} from './phase7-common.mjs';
import {currentSourceKey} from './source-layout.mjs';

const inventory=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/documentation/inventory.json'),'utf8'));
const historical=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/documentation/historical-inputs.json'),'utf8'));
assert.equal(inventory.schemaVersion,1);
assert.equal(historical.schemaVersion,1);
export function evidencePath(path) {
  if(!inventory.files[path])return resolve(project,currentSourceKey(path));
  const entry=historical.files[path]??inventory.files[path];
  assert.ok([
    'dev/nlp/expert/documentation/archive/'+path.slice('nlp/expert/docs/'.length),
    'dev/nlp/expert/documentation/pinned/'+entry.sha256+'/'+path.slice('nlp/expert/docs/'.length),
  ].includes(entry.archive),path+' unexpected document archive path');
  const target=resolve(project,entry.archive),data=readFileSync(target);
  assert.equal(data.length,entry.bytes,path+' archive length drift');
  assert.equal(hash(data),entry.sha256,path+' archive byte drift');
  return target;
}

/** Tooling-only layer; historical manifests and expectations stay intact. */
export function documentationHash(path,expected) {
  const layer=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/documentation-relocation.json'),'utf8'));
  const change=layer.files[path];
  if(!change)return expected;
  assert.equal(change.from,expected,path+' broken documentation tooling chain');
  assert.ok(change.reason);
  return change.to;
}

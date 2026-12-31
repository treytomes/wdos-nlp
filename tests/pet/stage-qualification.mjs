/** Validate a completed or failed measurement before copying only reviewed files. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {verifyInventory} from './qualification-inventory.mjs';
import {readMeasurements} from './read-measurements.mjs';

const [dir,target,state,revision,base]=process.argv.slice(2);
assert.ok(['success','failure'].includes(state));
for(const sha of [revision,base]) assert.match(sha,/^[a-f0-9]{40}$/u);
const complete=state==='success';
const files=new Map();
for(const entry of readdirSync(dir,{withFileTypes:true})) {
  assert.ok(entry.isFile(),'only regular evidence files');
  files.set(entry.name,readFileSync(resolve(dir,entry.name)));
}
const read=name=>files.get(name).toString('utf8');
const sums=JSON.parse(read('checksums.json'));
const actual=Object.fromEntries([...files].filter(([name])=>name!=='checksums.json')
  .map(([name,data])=>[name,createHash('sha256').update(data).digest('hex')]));
const names=verifyInventory(actual,sums,complete);
const manifest=JSON.parse(read('manifest.json'));
assert.equal(manifest.scope,'full');assert.equal(manifest.dirty,false);
assert.equal(manifest.expected.revision,revision);
assert.equal(manifest.expected.runtime,'ada94ca2da7548049b071f3218b218fcb2996ddb');
if(complete) {
  const result=JSON.parse(read('result.json'));
  assert.equal(result.partial,false);
  assert.deepEqual(readMeasurements(read,manifest),result,'report does not reproduce from saved evidence');
} else assert.equal(JSON.parse(read('failure.json')).id,manifest.id);
mkdirSync(target,{mode:0o700});
for(const name of [...names,'checksums.json'])writeFileSync(resolve(target,name),files.get(name),{flag:'wx'});
const {GITHUB_RUN_ID:run,GITHUB_RUN_ATTEMPT:attempt}=process.env;
writeFileSync(resolve(target,'dispatch.json'),JSON.stringify({base,revision,state,run,attempt,id:manifest.id},null,2),{flag:'wx'});
console.log(`Validated ${names.length} ${state} evidence files`);

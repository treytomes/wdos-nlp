/** Private pinned pure reference capture. No main, .env import, provider, live transport or bootstrap. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {blob,command,hash,here,json,revision,stageReference} from './phase7-common.mjs';
import {referenceDriver} from './phase9-drivers.mjs';
assert.equal(process.argv.length,2,'capture-phase9-reference takes no options');
const corpus=json('phase9-corpus.json');
assert.equal(corpus.referenceRevision,revision);assert.equal(corpus.cases.length,12);
// Same audited pure modules as Phase7; verify top-level import boundaries against pinned blobs.
assert.deepEqual(blob('src/triples.ms').match(/^import .+$/gmu),['import "temporal"']);
assert.equal((blob('src/temporal.ms').match(/^import .+$/gmu)??[]).length,0);
assert.deepEqual(blob('src/knowledge.ms').match(/^import .+$/gmu),['import "temporal"']);
assert.equal((blob('src/rule.ms').match(/^import .+$/gmu)??[]).length,0);
const ref=stageReference('expert-phase9-reference'),records=[];
for(const c of corpus.cases) {
  const driver=referenceDriver(c),file=resolve(ref.stage,'phase9-case.ms');
  writeFileSync(file,driver);
  const stdout=command(ref.executable,[file],{cwd:ref.stage,env:ref.env,input:'',timeout:5000,maxBuffer:65536});
  writeFileSync(resolve(ref.output,c.id+'.stdout'),stdout);
  assert.equal((stdout.match(/^P9 END$/gmu)??[]).length,1,stdout);
  assert.equal(stdout.match(new RegExp(`^P9 ${c.id} (.*)$`,'mu'))?.[1],c.expected,stdout);
  records.push({id:c.id,expected:c.expected,stdout,stdoutSha256:hash(stdout),driverSha256:hash(driver)});
}
writeFileSync(resolve(ref.output,'results.json'),JSON.stringify({
  schemaVersion:1,referenceRevision:revision,binarySha256:hash(readFileSync(ref.executable)),
  corpusSha256:hash(readFileSync(resolve(here,'phase9-corpus.json'))),records},null,2)+'\n');
console.log(`original Phase9: 12/12 independent temporal/annotation cases pass; captures ${ref.output}`);

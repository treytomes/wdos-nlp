/** Run only from the trusted harness checkout. Never execute an arbitrary candidate. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const [root,base,revision]=process.argv.slice(2);
for(const sha of [base,revision]) assert.match(sha,/^[a-f0-9]{40}$/u);
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'});
assert.equal(git('rev-parse','HEAD').trim(),revision);
assert.equal(git('status','--porcelain','--untracked-files=all'),'');
git('merge-base','--is-ancestor',base,revision);
// #44 reviewed seven-file patch. Re-review rather than accepting a changed host.
const approved={
  'tests/pet/README.md': '7fe149e1364abc2c8fb9165ec1991a3e51ca6490038ff61684dea7fce12bf06d',
  'tests/pet/reasoning-groups.mjs': 'd6bed629d047024220c9f3be88ce3ae3ad5a9378be16844799b55cff15f2acb1',
  'tests/pet/coverage-hits.mjs': 'dce47ad45610fa35f3e4d4abaca1fa3e40cf7ee5b83842e2a5ddb8f8b2e8c724',
  'tests/pet/fixture-policy.mjs': '3f1aafd701d3c97318fa4263c0d906c42e40b62e735c7bee667e78b4345d341a',
  'tests/pet/grouped-coverage-host.mjs': '7b139dacbc281123f138f87defab526c5dfc27844ca9c939311e58a93f6d15be',
  'tests/pet/run-grouped-coverage.mjs': 'a9b8f4d1e61e8935b056b451d9331b2284ddc81215aaeae4f12091e3499e6ec7',
  'tests/pet/test-grouped-coverage.mjs': '7c3186a854d0f5017dcf0e3d5da6066b963811f91d672cd34fc27798b6e22415',
};
const paths=git('diff','--no-renames','--name-only','-z',base,revision,'--').split('\0').slice(0,-1);
assert.deepEqual(paths.sort(),Object.keys(approved).sort(),'unexpected candidate scope');
for(const [path,digest] of Object.entries(approved)) {
  const file=resolve(root,path);
  assert.ok(lstatSync(file).isFile() && !(lstatSync(file).mode & 0o111),path);
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),digest,path);
}
console.log('Reviewed candidate on the dispatched base:',revision);

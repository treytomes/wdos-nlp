/** One-time Phase 7 preservation manifest from the committed Phase 1-6 package. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {command, hash, here, project, save} from './phase7-common.mjs';

assert.deepEqual(process.argv.slice(2), ['--write'], 'usage: freeze-phase7-preserved.mjs --write');
const commit = '8cf736a';
const files = {};
const paths = command('git', ['ls-tree', '-r', '--name-only', commit,
  'nlp/expert', 'dev/nlp/expert', 'dev/nlp/run-expert-tests.mjs'], {cwd: project}).trim().split('\n');
for (const path of paths) {
  if (['nlp/expert/README.md', 'nlp/expert/TODO.md'].includes(path)) continue;
  const original = command('git', ['show', `${commit}:${path}`], {cwd: project, encoding: 'buffer'});
  const sha = hash(original);
  assert.equal(hash(readFileSync(resolve(project, path))), sha, `earlier input changed: ${path}`);
  files[path] = sha;
}
save(resolve(here, 'phase7-preserved.json'), {schemaVersion: 1,
  baselineCommit: command('git', ['rev-parse', commit], {cwd: project}).trim(),
  meaning: 'Every committed Phase1-6 expert file except the explicitly editable package README/TODO; includes source/tests/data/expected/Pharo/G4 and earlier tooling/docs. New Phase7 artifacts are not regenerated prior expectations.',
  files});
console.log(`Preserved ${Object.keys(files).length} earlier committed expert inputs`);

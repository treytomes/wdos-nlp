/** Opt-in reasoning feedback. Never used by the authoritative runner. */
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reasoningGroups, verifyGroup} from './reasoning-groups.mjs';

const project = resolve(import.meta.dirname, '../..');
const runtime = resolve(process.env.WDOS_ROOT ?? resolve(project, '../wdos'));
const load = path => import(pathToFileURL(resolve(runtime, path)).href);
const args = process.argv.slice(2);
const vms = ['reference', 'compiled'];
if (args.length && !(args.length === 2 && args[0] === '--vm' && vms.includes(args[1])))
  throw TypeError('usage: node tests/pet/run-grouped.mjs [--vm reference|compiled]');
console.warn('Pet reasoning feedback only; shared initialization is not isolated qualification.');
const [{typeLines}, {createRoot}, {SEED_FILES}, {COG_LIBRARY}, {readSource}] = await Promise.all([
  'tools/cog-transcripts.mjs', 'src/fs/root.js', 'src/cog/programs.js',
  'src/cog/kernel.js', 'src/cog/reader.js',
].map(load));
const path = '/home/tests/pet/test-reasoning.lisp';
const groups = reasoningGroups(readFileSync(resolve(project, 'tests/pet/test-reasoning.lisp'), 'utf8'), readSource);
const library = COG_LIBRARY.map(file => ['/' + file, readFileSync(resolve(runtime, file), 'utf8')]);
const files = {}, dirs = ['/home/nlp', '/home/tests'];
function stage(relative) {
  dirs.push('/home/' + relative);
  for (const entry of readdirSync(resolve(project, relative), {withFileTypes: true})) {
    assert.ok(!entry.isSymbolicLink(), 'source symlink refused');
    const file = relative + '/' + entry.name;
    if (entry.isDirectory()) stage(file);
    else if (entry.isFile() && /\.(lisp|kb)$/u.test(file))
      files['/home/' + file] = readFileSync(resolve(project, file), 'utf8');
  }
}
for (const folder of ['nlp/expert', 'pet', 'tests/pet']) stage(folder);
for (const vm of args.length ? [args[1]] : vms) {
  let total = 0;
  for (const {fixture, expected} of groups) {
    const vfs = createRoot({seed: [...SEED_FILES, ...library]});
    for (const dir of dirs) vfs.mkdir(dir);
    const output = await typeLines([`(run-file "${path}")`], {
      compiled: vm === 'compiled', vfs, files: {...files, [path]: fixture}, lib: true,
    });
    try {
      const passed = verifyGroup(output, expected);
      total += passed.length;
      console.log(passed.join('\n'));
    } catch (error) {
      console.error(output);
      throw error;
    }
  }
  assert.equal(total, 73);
  console.log(`${vm}/reasoning: ${total}/73 checks pass (${groups.length} fresh VMs)`);
}

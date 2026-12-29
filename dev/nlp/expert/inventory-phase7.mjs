/** Static pinned inventory, not executed coverage. --write freezes only this new artifact. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {blob, command, engineRevision, hash, here, revision, save, source} from './phase7-common.mjs';

assert.ok(process.argv.slice(2).every(x => x === '--write') && process.argv.length <= 3,
  'usage: inventory-phase7.mjs [--write]');
const paths = command('git', ['-C', source, 'ls-tree', '-r', '--name-only', revision,
  'src', 'test', 'docs', 'data', 'services', 'vscode-knowledge', 'LICENSE', 'README.md'])
  .trim().split('\n');
const files = [], cases = [], definitions = [];
for (const path of paths) {
  if (['src/cli', 'src/repl', 'src/logging', 'vscode-miniscript'].includes(path)) continue; // Git links
  // Exclude image bytes from text scanning, but keep their byte-exact Git hash.
  const bytes = command('git', ['-C', source, 'show', `${revision}:${path}`], {encoding: 'buffer'});
  files.push({path, bytes: bytes.length, sha256: hash(bytes)});
  if (!/\.(?:ms|js|md|json|grfon|kb)$/u.test(path)) continue;
  const text = bytes.toString('utf8');
  for (const [index, line] of text.split('\n').entries()) {
    if (path.startsWith('test/') && /\b(?:h|harness)\.(?:check|require)\(/u.test(line)) {
      const literal = line.match(/\b(?:h|harness)\.(?:check|require)\("((?:[^"]|"")*)"/u);
      cases.push({id: `MS:${path}:${index + 1}`, path, line: index + 1,
        name: literal?.[1] ?? null, expression: line.trim(), kind: 'static-check-site'});
    }
    if (path.startsWith('vscode-knowledge/test/') && /^test\("/u.test(line)) {
      cases.push({id: `JS:${path}:${index + 1}`, path, line: index + 1,
        name: line.match(/^test\("([^"]+)"/u)?.[1] ?? null, kind: 'node-test'});
    }
    if (path.startsWith('src/') && /^[A-Za-z][\w.]*\s*=\s*(?:function|\{)/u.test(line))
      definitions.push({path, line: index + 1, declaration: line.trim()});
  }
}
const submodules = command('git', ['-C', source, 'ls-tree', revision,
  'src/cli', 'src/repl', 'src/logging', 'vscode-miniscript']).trim().split('\n');
const inventory = {schemaVersion: 1, referenceRevision: revision, engineRevision,
  license: {path: 'LICENSE', sha256: hash(blob('LICENSE')), name: 'MIT', copyright: '2026 Trey Tomes'},
  meaning: 'All pinned top-level source/test/docs/data/service/extension Git blobs, static declarations and check call sites. Not branch coverage, dynamic assertion totals, or all submodule source.',
  submodules, files, definitions, cases};
const destination = resolve(here, 'phase7-inventory.json');
if (process.argv.includes('--write')) save(destination, inventory);
else assert.deepEqual(inventory, JSON.parse(readFileSync(destination, 'utf8')), 'pinned inventory drift');
console.log(`Phase7 inventory: ${files.length} blobs, ${definitions.length} declarations, ${cases.length} static witnesses (${cases.filter(x => x.kind === 'node-test').length} extension tests); pinned ${revision}`);

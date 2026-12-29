/** Phase 7 provenance and bounded process helpers; never reads source working files. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const here = dirname(fileURLToPath(import.meta.url));
export const project = resolve(here, '../../..');
export const revision = '274dda965bd1fdadc7274c6241abef9d8d3267a8';
export const engineRevision = '9af692cc77d756cd12ad51c3f05708090f0cb6ed';
export const binarySha256 = '62d64cb4bde00dea84c0114156b5db90a05744a9aaca8e94f9da5b61198b84f7';
export const source = resolve(process.env.MICRO_EXPERT_ROOT ?? resolve(project, '../micro-expert'));
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function command(executable, args, options = {}) {
  const result = spawnSync(executable, args, {
    encoding: 'utf8', timeout: 10000, maxBuffer: 1048576, ...options,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${executable}: ${result.stdout}\n${result.stderr}`);
  assert.equal(String(result.stderr), '', `${executable}: unexpected stderr`);
  return result.stdout;
}
export function blob(path) {
  return command('git', ['-C', source, 'show', `${revision}:${path}`]);
}
export function json(path) { return JSON.parse(readFileSync(resolve(here, path), 'utf8')); }
export function save(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}
export function stageReference(prefix) {
  const output = mkdtempSync(`/tmp/opencode/${prefix}-`);
  const stage = resolve(output, 'stage');
  mkdirSync(stage);
  const archive = spawnSync('git', ['-C', source, 'archive', revision,
    'src', 'test', 'docs', 'data', 'services', 'vscode-knowledge', 'LICENSE'], {
    timeout: 10000, maxBuffer: 16777216,
  });
  assert.ifError(archive.error);
  assert.equal(archive.status, 0, String(archive.stderr));
  command('tar', ['-x', '-C', stage], {input: archive.stdout});
  // Top-level dotenv is NOT imported. Even accidental later reads see only this
  // private dummy file, never the checkout's .env or the parent's environment.
  writeFileSync(resolve(stage, '.env'), 'GEOCODE_MAPS_API_KEY=phase7-dummy-not-a-key\n');
  const executable = resolve(process.env.MINISCRIPT_EXE_PATH ??
    resolve(source, '3rd-party/miniscript-linux/miniscript'));
  assert.equal(hash(readFileSync(executable)), binarySha256, 'unreviewed interpreter binary');
  const env = {PATH: '/usr/bin:/bin', HOME: output, NO_COLOR: '1',
    MS_IMPORT_PATH: resolve(stage, 'src') + ':' + resolve(dirname(executable), 'lib')};
  const version = command(executable, ['--version'], {cwd: stage, env}).trim();
  assert.match(version, /^MiniScript 2\.0/u);
  return {output, stage, executable, env, version};
}

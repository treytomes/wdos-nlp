/** Capture pinned original expert behavior with an existing, isolated Pharo image. */
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const source = resolve(process.env.EXPERT_SOURCE_ROOT ?? resolve(project, '../lisp-expert'));
const runtime = resolve(process.env.COGLISP_ROOT ?? resolve(project, '../cog-lisp'));
const revision = '9af692cc77d756cd12ad51c3f05708090f0cb6ed';
const write = process.argv.includes('--write');
if (process.argv.slice(2).some(arg => arg !== '--write')) throw new Error('Usage: capture-pharo.mjs [--write]');
const scratch = mkdtempSync('/tmp/opencode/expert-pharo-');
const staged = resolve(scratch, 'source');
const imageDir = resolve(scratch, 'image');
const output = resolve(scratch, 'captures');
for (const path of [staged, imageDir, output]) mkdirSync(path);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const archive = spawnSync('git', ['-C', source, 'archive', revision], {maxBuffer: 32 * 1024 * 1024});
if (archive.status !== 0) throw new Error(String(archive.stderr));
const unpack = spawnSync('tar', ['-x', '-C', staged], {input: archive.stdout});
if (unpack.status !== 0) throw new Error(String(unpack.stderr));
const originalImage = resolve(runtime, 'pharo/cog-lisp.image');
const image = resolve(imageDir, 'cog-lisp.image');
copyFileSync(originalImage, image);
copyFileSync(resolve(runtime, 'pharo/cog-lisp.changes'), resolve(imageDir, 'cog-lisp.changes'));
for (const name of readdirSync(resolve(runtime, 'pharo'))) {
  if (name.endsWith('.sources')) copyFileSync(resolve(runtime, 'pharo', name), resolve(imageDir, name));
}
// Only private temporary filenames change; all assertions and engine forms stay intact.
const persistence = resolve(staged, 'expert/test/test-persistence.lisp');
writeFileSync(persistence, readFileSync(persistence, 'utf8').replaceAll('/tmp/cog-lisp-persistence', `${scratch}/cog-lisp-persistence`));
const explanation = resolve(staged, 'expert/test/test-explanation.lisp');
const explanationSource = readFileSync(explanation, 'utf8');
const tempExpression = '[[(smalltalk FileLocator) temp] fullName]';
if (!explanationSource.includes(tempExpression)) throw new Error('Expected explanation temporary-path expression missing');
writeFileSync(explanation, explanationSource.replace(tempExpression, JSON.stringify(scratch)));
const env = {...process.env, COGLISP_IMAGE: image, NO_COLOR: '1'};
delete env.COGLISP_COVERAGE;
delete env.COGLISP_COVERAGE_DATA;
const cases = [
  ...['knowledge-base', 'inference-core', 'names', 'data', 'temporal',
    'backward-chaining', 'forward-chaining', 'explanation', 'persistence', 'views']
    .map(name => ({name: `suite-${name}`, file: `expert/test/test-${name}.lisp`, suite: true})),
  {name: 'family', file: 'expert/main.lisp'},
  {name: 'persist-first', file: 'expert/examples/persist.lisp'},
  {name: 'persist-second', file: 'expert/examples/persist.lisp'},
];
const results = [];
for (const item of cases) {
  const result = spawnSync('bash', [resolve(runtime, 'cog-lisp.sh'), resolve(staged, item.file)], {
    cwd: imageDir, env, input: '', encoding: 'utf8', timeout: 120000, maxBuffer: 4 * 1024 * 1024,
  });
  writeFileSync(resolve(output, `${item.name}.stdout`), result.stdout ?? '');
  writeFileSync(resolve(output, `${item.name}.stderr`), result.stderr ?? '');
  const match = result.stdout?.match(/== RESULT: (\d+)\/(\d+) checks passed ==/u);
  const expectedStderr = item.name === 'suite-backward-chaining'
    ? 'warning: depth limit exceeded\nwarning: depth limit exceeded\n'
    : item.name === 'suite-explanation'
      ? 'warning: explanation depth limit exceeded\nwarning: explanation depth limit exceeded\n' : '';
  const passed = result.status === 0 && !result.error && result.stderr === expectedStderr &&
    (!item.suite || (match && Number(match[1]) > 0 && match[1] === match[2]));
  const record = {name: item.name, file: item.file, status: result.status,
    signal: result.signal, error: result.error?.message ?? null,
    summary: match?.[0] ?? null, passed: Boolean(passed),
    expectedStderr,
    stdoutSha256: hash(result.stdout ?? ''), stderrSha256: hash(result.stderr ?? '')};
  results.push(record);
  console.log(`${record.passed ? 'PASS' : 'FAIL'} ${item.name}: ${record.summary ?? result.error?.message ?? `exit ${result.status}`}`);
}
const metadata = {
  capturedOn: new Date().toISOString(), sourceRevision: revision,
  runtimeRevision: spawnSync('git', ['-C', runtime, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).stdout.trim(),
  runtimeDirty: Boolean(spawnSync('git', ['-C', runtime, 'status', '--porcelain'], {encoding: 'utf8'}).stdout.trim()),
  imageSha256: hash(readFileSync(originalImage)),
  launcherSha256: hash(readFileSync(resolve(runtime, 'cog-lisp.sh'))),
  isolation: 'Pinned git archive, private copied image/changes/sources, EOF stdin, no coverage, 120s/4MiB per case; only two suites temporary paths relocated.',
  results,
};
writeFileSync(resolve(output, 'metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);
console.log(`Captures retained at ${output}`);
if (write) {
  const destination = resolve(project, 'dev/nlp/expert/pharo-baseline');
  mkdirSync(destination, {recursive: true});
  for (const name of readdirSync(output)) copyFileSync(resolve(output, name), resolve(destination, name));
  console.log(`Baseline written to ${destination}`);
}
if (results.some(result => !result.passed)) process.exitCode = 1;

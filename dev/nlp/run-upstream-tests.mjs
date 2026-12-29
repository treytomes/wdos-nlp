/** Maintainer host/oracle checks; not part of the Lisp user's download pipeline. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const PROJECT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WDOS = resolve(process.env.WDOS_ROOT ?? resolve(PROJECT, '../wdos'));
const load = path => import(pathToFileURL(resolve(WDOS, path)).href);
const [{ createRoot }, { Machine }, { createCogKernel }, { compiledKernel }, { MemoryProvider },
        { APP_CONFIG, stripHeader }, { zipSeed }] = await Promise.all(['src/fs/root.js', 'src/os/index.js',
   'src/cog/kernel.js', 'tools/cog-transcripts.mjs', 'src/fs/providers/memory.js', 'tools/app-config.mjs',
   'tools/zip/library.mjs'].map(load));
const fixtures = JSON.parse(readFileSync(resolve(PROJECT, 'nlp/tools/upstream-fixtures.json')));
const args = process.argv.slice(2);
let archivePath, datasetId, timeout = 180000, profile = false, portable = false, fullExtraction = false, portableInflate = false;
while (args.length) {
  const arg = args.shift();
  if (arg === '--reference' || arg === '--compiled') continue;
  if (arg === '--profile') { profile = true; continue; }
  if (arg === '--portable') { portable = true; continue; }
  if (arg === '--full-extraction') { fullExtraction = true; continue; }
  if (arg === '--portable-inflate') { portableInflate = true; continue; }
  assert.ok(['--archive', '--id', '--timeout-ms'].includes(arg), `unknown option ${arg}`);
  const value = args.shift(); assert.ok(value, `${arg} requires a value`);
  if (arg === '--archive') archivePath = resolve(value);
  else if (arg === '--id') datasetId = value;
  else { timeout = Number(value); assert.ok(Number.isSafeInteger(timeout) && timeout > 0 && timeout <= 3600000); }
}
assert.ok(!archivePath || ['wordnet', 'english-pos'].includes(datasetId), '--archive requires --id wordnet/english-pos');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ?
    files(resolve(dir, entry.name)) : entry.name.endsWith('.lisp') ? [resolve(dir, entry.name)] : []);
}
const modes = process.argv.includes('--reference') ? [false] :
  process.argv.includes('--compiled') || archivePath ? [true] : [false, true];
for (const compiled of modes) {
  let output = '', drained = false, machine;
   const queue = [`(begin (require "/home/nlp/delivery/upstream.lisp") ${fullExtraction ? '(set! %ui-select-wordnet (make-parameter #f))' : ''})`, "(require 'net)",
    '(begin (run-file "/home/nlp/delivery/upstream-tests.lisp") (display ""))',
    '(begin (upstream-download-test "wordnet") (display ""))',
    '(begin (upstream-download-test "english-pos") (display ""))',
    '(begin (upstream-failure-test "version") (display ""))',
    '(begin (upstream-failure-test "receipt") (display ""))'];
  if (profile) queue.push('(load "/home/nlp/tools/upstream-profile.lisp")');
  if (archivePath) queue.push(`(begin
    ${profile ? '(upstream-profile-reset!) (display "UPSTREAM_REAL_BEGIN") (newline)' : ''}
    (define real-release (dataset-import-archive ${JSON.stringify(datasetId)} "/home/real.zip" "/home/real-store"))
    (unless (dataset-verify real-release) (error "real import validation failed"))
    (display "Real upstream import: ") (display (dataset-release-directory real-release)) (newline)
    ${profile ? '(upstream-profile-report)' : ''})`);
  if (profile && !archivePath) queue.push(`(begin
    (upstream-profile-reset!)
    (let* ((fixture (car *upstream-cases*))
           (spec (vector "wordnet" "profile-v1" "https://upstream.test/source.zip" (caddr fixture)))
           (release (%ui-run spec (cadr fixture) "/home/profile-store" "/home/nlp" %ui-download)))
      (unless (dataset-verify release) (error "profile fixture validation failed")))
    (upstream-profile-report))`);
  const terminal = { canInput: true, column: 0, row: 0, clear() {},
    print(text) { output += text; }, input() { const line = queue.shift();
      if (line !== undefined) {
        home.fault = line.includes('upstream-failure-test "version"') ? 'version' :
          line.includes('upstream-failure-test "receipt"') ? 'receipt' : null;
        return Promise.resolve(line);
      }
      drained = true; return new Promise(() => {}); } };
  class Failures extends MemoryProvider {
    paths = new Map(); fault = null;
    open(path, flags) { const fd = super.open(path, flags); if (fd >= 0) this.paths.set(fd, path); return fd; }
    close(fd) { const result = super.close(fd); this.paths.delete(fd); return result; }
    write(fd, bytes) {
      const path = this.paths.get(fd) ?? '';
      if (this.fault === 'version' && path.includes('/versions/') ||
          this.fault === 'receipt' && path.endsWith('/receipt.json')) return -5;
      return super.write(fd, bytes);
    }
  }
  const home = new Failures();
  const first = Buffer.from(fixtures.cases[0].archive, 'base64');
  const second = Buffer.from(fixtures.cases[1].archive, 'base64');
  const requests = [];
  const vfs = createRoot({ home, hash: !portable, inflate: !portable && !portableInflate, sink: bytes => machine.host.printCells(bytes),
    seed: zipSeed(WDOS,[['/lib/net.lisp', readFileSync(resolve(WDOS, 'lib/net.lisp'), 'utf8')]]),
    net: { stream: request => { requests.push(request); return {
      head: Promise.resolve({ status: 200, body: request.url.endsWith('english-pos.zip') ? second : first }),
      next: async () => null, cancel() {} }; } } });
  const put = (path, bytes) => {
    const parts = path.split('/').filter(Boolean).slice(0, -1);
    for (let n = 1; n <= parts.length; n++) vfs.mkdir('/' + parts.slice(0, n).join('/'));
    const fd = vfs.open(path, 14); assert.ok(fd >= 0, path);
    assert.equal(vfs.write(fd, bytes), bytes.length); vfs.close(fd);
  };
   for (const dir of ['nlp/delivery', 'nlp/lemma']) for (const path of files(resolve(PROJECT, dir)))
    put('/home/' + relative(PROJECT, path), new TextEncoder().encode(readFileSync(path, 'utf8')));
   for (const path of ['nlp/lemma/NLTK-LICENSE.txt', 'nlp/lemma/pos/MODEL-LICENSE.txt'])
    put('/home/' + path, readFileSync(resolve(PROJECT, path)));
  if (archivePath) put('/home/real.zip', readFileSync(archivePath));
  if (profile) put('/home/nlp/tools/upstream-profile.lisp',
    new TextEncoder().encode(readFileSync(resolve(PROJECT, 'nlp/tools/upstream-profile.lisp'), 'utf8')));
  const cases = fixtures.cases.map(fixture => {
    const path = '/home/fixtures/' + fixture.name + '.zip';
    put(path, Buffer.from(fixture.archive, 'base64'));
    return `(list ${JSON.stringify(fixture.id)} ${JSON.stringify(path)} "${fixture.sha256}"
      "${fixture.name}" (list ${Object.entries(fixture.expected).map(([name, text]) =>
        `(list ${JSON.stringify(name)} ${JSON.stringify(text)})`).join(' ')}) ${fixture.error ? JSON.stringify(fixture.error) : '#f'})`;
  });
  const values = [[], [0, 128, 255], ...[55, 56, 63, 64, 65, 257].map(n => Array.from({ length: n }, (_, i) => i % 256))];
  put('/home/nlp/delivery/upstream-fixtures.lisp', new TextEncoder().encode(`
    (define *upstream-cases* (list ${cases.join('\n')}))
    (define *upstream-hashes* (list ${values.map(bytes => `(list '(${bytes.join(' ')}) "${hash(Buffer.from(bytes))}")`).join(' ')}))
  `));
  const ports = [];
  machine = new Machine({ terminal, vfs, kernel: compiled ? compiledKernel(false, ports) :
    createCogKernel({ init: null, config: APP_CONFIG, timeBudgetMs: 60000,
      readLib: path => readFileSync(resolve(WDOS, path), 'utf8') }) });
  machine.boot();
  try {
    const started = Date.now(), baselineRSS = process.memoryUsage().rss;
    let peakRSS = baselineRSS;
    for (; !drained && Date.now() - started < timeout;) {
      machine.tick(); await new Promise(resolve => setTimeout(resolve, 1));
      peakRSS = Math.max(peakRSS, process.memoryUsage().rss);
    }
    output = stripHeader(output);
    assert.ok(drained, output); assert.ok(!output.includes('error:'), output);
    assert.match(output, /^> > > Upstream import: \d+ checks passed\.\n> Network import: wordnet passed\.\n> Network import: english-pos passed\.\n> Import failure: version preserved activation\.\n> Import failure: receipt preserved activation\.\n> /u);
    if (archivePath) {
      const match = /Real upstream import: (\/[^\n]+)\n/u.exec(output); assert.ok(match, output);
      const directory = match[1];
      function text(path) {
        const fd = vfs.open(path, 1); assert.ok(fd >= 0, path);
        const parts = [], buffer = new Uint8Array(4096);
        try { for (;;) { const n = vfs.read(fd, buffer); assert.ok(n >= 0); if (!n) break;
          parts.push(Buffer.from(buffer.subarray(0, n))); } } finally { vfs.close(fd); }
        return Buffer.concat(parts).toString();
      }
      const names = datasetId === 'wordnet' ?
        ['noun', 'verb', 'adj', 'adv'].flatMap(part => [`wordnet-${part}.words`, `wordnet-${part}.exceptions`]) :
        ['classes.txt', 'tagdict.tsv', 'weights.tsv'];
      for (const name of names) {
        const actual = text(directory + '/' + name);
        const expected = readFileSync(resolve(PROJECT, datasetId === 'wordnet' ? 'nlp/lemma/data' : 'nlp/lemma/pos/data', name), 'utf8');
        if (datasetId === 'english-pos' && name === 'weights.tsv') {
          const normalize = value => value.trimEnd().split('\n').map(line => {
            const [key, weights] = line.split('\t');
            return [key, weights === '-' ? [] : weights.split(' ').map(pair => pair.split(':').map(Number))];
          });
          assert.deepEqual(normalize(actual), normalize(expected), 'POS weights numerically match Python oracle');
        } else assert.equal(actual, expected, `${name} matches committed Python oracle`);
      }
      console.log('UPSTREAM_METRICS ' + JSON.stringify({ datasetId, milliseconds: Date.now() - started, baselineRSS, peakRSS,
        scope: 'whole Node harness/worker, not importer-only heap' }));
    } else assert.ok(output.endsWith('> '));
    if (profile) {
      const stages = /UPSTREAM_STAGES (\[.*\])/u.exec(output);
      assert.ok(stages, output);
      const timings = JSON.parse(stages[1]);
      for (const name of ['sha256-file', 'unzip', 'dataset-prepare', 'dataset-install-prepared'])
        assert.ok(timings.some(stage => stage.stage === name && stage.calls > 0), name);
      console.log('Measured inclusive stages: ' + stages[1]);
    }
    assert.ok(requests.some(request => request.url === 'https://upstream.test/wordnet.zip'), 'WordNet network provider used');
    assert.ok(requests.some(request => request.url === 'https://upstream.test/english-pos.zip'), 'POS network provider used');
    assert.equal(home.openHandles, 0, 'all import ports close');
    console.log(`${compiled ? 'Compiled' : 'Reference'}: ${output.trim()}`);
  } finally { await Promise.all(ports.map(port => port.terminate())); }
}

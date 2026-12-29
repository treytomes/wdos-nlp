/** Maintainer-only host integration; application setup lives in nlp/tools/bootstrap.lisp. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const PROJECT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WDOS = resolve(process.env.WDOS_ROOT ?? resolve(PROJECT, '../wdos'));
const load = path => import(pathToFileURL(resolve(WDOS, path)).href);
const [{ createRoot }, { Machine }, { createCogKernel }, { compiledKernel }, { APP_CONFIG, stripHeader }] =
  await Promise.all(['src/fs/root.js', 'src/os/index.js', 'src/cog/kernel.js',
                    'tools/cog-transcripts.mjs', 'tools/app-config.mjs'].map(load));
const hash = text => createHash('sha256').update(text).digest('hex');
const bodies = new Map();
const wordnet = {};
for (const part of ['noun', 'verb', 'adj', 'adv']) {
  wordnet[`wordnet-${part}.words`] = 'a\ndeliverywidget\nz\n';
  wordnet[`wordnet-${part}.exceptions`] = 'deliverywidgets deliverywidget\n';
}
wordnet['WORDNET-LICENSE.txt'] = 'Synthetic test license.\n';
wordnet['NLTK-LICENSE.txt'] = 'Synthetic test license.\n';
const pos = {
  'classes.txt': 'NN\nVB\n', 'tagdict.tsv': 'deliveryverb\t1\n',
  'weights.tsv': 'bias\t0:1.0 1:0.0\n', 'MODEL-LICENSE.txt': 'Synthetic test license.\n',
};
function release(id, version, payload) {
  const base = `https://datasets.test/${id}/${version}/`;
  const files = Object.entries(payload).map(([name, text]) => {
    const kind = name.endsWith('.words') ? 'words' : name.endsWith('.exceptions') ? 'exceptions' :
      name === 'classes.txt' ? 'classes' : name === 'tagdict.tsv' ? 'tagdict' : name === 'weights.tsv' ? 'weights' : 'text';
    bodies.set(base + name, text);
    return { name, kind, bytes: Buffer.byteLength(text), sha256: hash(text),
             ...(kind !== 'text' ? { records: text.trimEnd().split('\n').length } : {}) };
  });
  const manifest = JSON.stringify({ schema: 1, dataset: id, version,
    format: id === 'wordnet' ? 'wordnet-morphology-v1' : 'nltk-perceptron-eng-v1',
    sources: ['https://example.test/source'], files }) + '\n';
  bodies.set(base + 'manifest.json', manifest);
  return [base + 'manifest.json', manifest];
}
const [wordnetUrl] = release('wordnet', 'v1', wordnet);
const [posUrl] = release('english-pos', 'p1', pos);
const [wordnetV2] = release('wordnet', 'v2', wordnet);
const [posV2] = release('english-pos', 'p2', { ...pos, 'tagdict.tsv': 'deliveryverb\t0\n' });
const [checksumFailure] = release('wordnet', 'bad-sha', wordnet);
bodies.set(checksumFailure.replace('manifest.json', 'wordnet-noun.words'), 'a\ndeliverywidger\nz\n');
const [truncated] = release('wordnet', 'truncated', wordnet);
bodies.set(truncated.replace('manifest.json', 'wordnet-noun.words'), 'a\n');
const [unsorted] = release('wordnet', 'unsorted', { ...wordnet, 'wordnet-noun.words': 'z\na\ndeliverywidget\n' });
const [nonAscii] = release('wordnet', 'non-ascii', { ...wordnet, 'wordnet-noun.words': 'a\ncafé\nz\n' });
const [httpFailure] = release('wordnet', 'missing-file', wordnet);
bodies.delete(httpFailure.replace('manifest.json', 'wordnet-noun.words'));
const validManifest = JSON.parse(bodies.get(wordnetUrl));
const invalidManifests = ['{}', '[]', '{', '['.repeat(17) + '0' + ']'.repeat(17),
  '{"schema":' + '9'.repeat(33) + '}', ...[
  value => { value.files[0].name = '../escape'; },
  value => { value.files[0].sha256 = 'INVALID'; },
  value => { value.files[0].bytes = 4194305; },
  value => { value.files[0].records = -1; },
  value => { value.files[1] = value.files[0]; },
  value => { value.schema = 2; },
  value => { value.version = '../bad'; },
  value => { value.format = 'executable-lisp'; },
  value => { value.sources = ['file:///bad']; },
].map(change => { const value = structuredClone(validManifest); change(value); return JSON.stringify(value); })];
const hashes = ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64),
                'a'.repeat(65), 'x'.repeat(129), '\0\t\r\n', 'abc'.repeat(100)]
  .map(text => [text, hash(text)]);
const modes = process.argv.includes('--reference') ? [false] :
              process.argv.includes('--compiled') ? [true] : [false, true];
function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? sourceFiles(resolve(directory, entry.name)) :
    entry.name.endsWith('.lisp') ? [resolve(directory, entry.name)] : []);
}
for (const compiled of modes) {
  let output = '', drained = false, machine;
  const queue = [
    '(begin (load "/home/nlp/delivery/fixtures.lisp") (display ""))',
    '(begin (load "/home/nlp/delivery/tests.lisp") (display ""))',
  ];
  const terminal = {
    canInput: true, column: 0, row: 0, clear() {},
    print(text) { output += text; },
    input() { const line = queue.shift(); if (line !== undefined) return Promise.resolve(line);
      drained = true; return new Promise(() => {}); },
  };
  const vfs = createRoot({
    sink: bytes => machine.host.printCells(bytes),
    net: async request => ({ status: bodies.has(request.url) ? 200 : 404,
      headers: { 'content-type': 'text/plain' }, body: bodies.get(request.url) ?? 'not found' }),
    seed: [['/lib/net.lisp', readFileSync(resolve(WDOS, 'lib/net.lisp'), 'utf8')]],
  });
  for (const path of [...sourceFiles(resolve(PROJECT, 'nlp/delivery')), ...sourceFiles(resolve(PROJECT, 'nlp/lemma'))]) {
    const name = '/home/' + relative(PROJECT, path);
    const parts = name.split('/').filter(Boolean).slice(0, -1);
    for (let i = 1; i <= parts.length; i++) vfs.mkdir('/' + parts.slice(0, i).join('/'));
    const fd = vfs.open(name, 2 | 4 | 8);
    assert.ok(typeof fd === 'number' && fd >= 0);
    vfs.write(fd, new TextEncoder().encode(readFileSync(path, 'utf8')));
    vfs.close(fd);
  }
  const bodyJson = JSON.stringify(Object.fromEntries(bodies));
  const bodyPieces = [];
  for (let first = 0; first < bodyJson.length; first += 2048) bodyPieces.push(bodyJson.slice(first, first + 2048));
  const fixtureSource = `
    (define fixture-bodies (json-read (string-append ${bodyPieces.map(JSON.stringify).join(' ')})))
    (define (fixture-fetch url) (open-input-string (hash-table-ref fixture-bodies url)))
    (define (fixture-update url root)
      (${compiled ? 'dataset-refresh url root' : 'dataset-refresh-with-fetch url root fixture-fetch'}))
    (define *fixture-wordnet-v1* ${JSON.stringify(wordnetUrl)})
    (define *fixture-wordnet-v2* ${JSON.stringify(wordnetV2)})
    (define *fixture-pos-v1* ${JSON.stringify(posUrl)})
    (define *fixture-pos-v2* ${JSON.stringify(posV2)})
    (define *fixture-pos-weight-url* ${JSON.stringify(posUrl.replace('manifest.json', 'weights.tsv'))})
    (define *fixture-failed-updates* (list ${[checksumFailure, truncated, unsorted, nonAscii, httpFailure].map(JSON.stringify).join(' ')}))
    (define *fixture-invalid-manifests* (list ${invalidManifests.map(JSON.stringify).join(' ')}))
    (define *fixture-hashes* (list ${hashes.map(([text, digest]) =>
      `(list ${text.includes('\0') ? `(list->string (map integer->char '(0 9 13 10)))` : JSON.stringify(text)} "${digest}")`).join(' ')}))
  `;
  const fixtureFd = vfs.open('/home/nlp/delivery/fixtures.lisp', 2 | 4 | 8);
  vfs.write(fixtureFd, new TextEncoder().encode(fixtureSource));
  vfs.close(fixtureFd);
  for (const [folder, payload] of [['source-pos', pos], ['source-wordnet', wordnet]]) {
    vfs.mkdir('/home/' + folder);
    vfs.mkdir('/home/' + folder + '/data');
    for (const [name, text] of Object.entries(payload)) {
      const fd = vfs.open('/home/' + folder + '/' + (name.endsWith('LICENSE.txt') ? '' : 'data/') + name, 2 | 4 | 8);
      vfs.write(fd, new TextEncoder().encode(text));
      vfs.close(fd);
    }
  }
  const ports = [];
  const kernel = compiled ? compiledKernel(false, ports) : createCogKernel({
    init: null, config: APP_CONFIG,
    // The full protocol script performs many portable SHA-256 operations in
    // one loaded datum. Keep a finite test budget without changing VM defaults.
    timeBudgetMs: 30_000,
    readLib: path => readFileSync(resolve(WDOS, path), 'utf8'),
  });
  machine = new Machine({ terminal, kernel, vfs });
  machine.boot();
  try {
    const start = performance.now();
    while (!drained && machine.status === 'running' && performance.now() - start < 120000) {
      machine.tick();
      if (compiled) await new Promise(resolve => setTimeout(resolve, 1));
      else { await Promise.resolve(); await Promise.resolve(); }
    }
    output = stripHeader(output);
    assert.match(output, /^> > Dataset delivery: \d+ checks passed\.\n> $/u);
    console.log(`${compiled ? 'Compiled: real /dev/net' : 'Reference: injected streams'}: ${output.trim()}`);
  } finally { for (const port of ports) port.terminate(); }
}

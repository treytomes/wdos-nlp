/** Maintainer host adapter for the committed Lisp suites/examples. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PROJECT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const ROOT = resolve(PROJECT, 'nlp/lemma');
const WDOS = resolve(process.env.WDOS_ROOT ?? resolve(PROJECT, '../wdos'));
const load = path => import(pathToFileURL(resolve(WDOS, path)).href);
const [{ createRoot }, { Machine }, { createCogKernel }, { compiledKernel }, { APP_CONFIG, stripHeader }] =
  await Promise.all(['src/fs/root.js', 'src/os/index.js', 'src/cog/kernel.js',
                    'tools/cog-transcripts.mjs', 'tools/app-config.mjs'].map(load));

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(resolve(directory, entry.name)) :
    /\.(lisp|words|exceptions|tsv|txt)$/u.test(entry.name) ? [resolve(directory, entry.name)] : []);
}

const modes = process.argv.includes('--reference') ? [false] :
              process.argv.includes('--compiled') ? [true] : [false, true];
const wordBag = process.argv.includes('--word-bag') || process.argv.includes('--word-bag-demo') || process.argv.includes('--app');
const pos = process.argv.includes('--pos') || process.argv.includes('--pos-demo') || process.argv.includes('--pos-benchmark');
const automatic = process.argv.includes('--auto') || process.argv.includes('--auto-demo');
const resources = wordBag || pos || automatic;
const savedFunction = wordBag || automatic ? 'bag-build' : pos ? 'english-pos-tag' : 'lemmatize';
const savedLibrary = wordBag || automatic ? 'word-bag-pipeline.lisp' : pos ? 'pos/english-pos.lisp' : 'wordnet-lemma.lisp';
const entry = process.argv.includes('--app') ? '../word-bag.lisp' :
              process.argv.includes('--pos-benchmark') ? 'pos/examples/pos-benchmark.lisp' :
              process.argv.includes('--pos-demo') ? 'pos/examples/pos-demo.lisp' :
              process.argv.includes('--pos') ? 'pos/tests/pos-tests.lisp' :
              process.argv.includes('--auto-demo') ? 'examples/auto-lemma-demo.lisp' :
              process.argv.includes('--auto') ? 'tests/auto-lemma-tests.lisp' :
              process.argv.includes('--word-bag-demo') ? 'examples/word-bag-demo.lisp' :
              process.argv.includes('--word-bag') ? 'tests/word-bag-tests.lisp' :
              process.argv.includes('--demo') ? 'examples/lemma-demo.lisp' : 'tests/lemma-tests.lisp';

for (const compiled of modes) {
  let output = '', drained = false, machine;
  const queue = [`(begin (run-file "${entry === '../word-bag.lisp' ? '/home/nlp/word-bag.lisp' : '/home/nlp/lemma/' + entry}") (display ""))`,
                 `(define saved-function ${savedFunction})`,
                 `(require "/home/nlp/lemma/${savedLibrary}")`,
                 `(display (eq? saved-function ${savedFunction}))`];
  const terminal = {
    canInput: true, column: 0, row: 0, clear() {},
    print(text) { output += text; },
    input() {
      const line = queue.shift();
      if (line !== undefined) return Promise.resolve(line);
      drained = true;
      return new Promise(() => {});
    },
  };
  const vfs = createRoot({
    sink: bytes => machine.host.printCells(bytes),
    ...(resources ? { seed: ['pretty', 'regex'].map(name =>
      [`/lib/${name}.lisp`, readFileSync(resolve(WDOS, `lib/${name}.lisp`), 'utf8')]) } : {}),
  });
  const inputFiles = [...files(ROOT),
    ...['nlp/delivery/store.lisp', 'nlp/delivery/manifest.lisp', 'nlp/delivery/sha256.lisp'].map(path => resolve(PROJECT, path)),
    ...(resources ?
     ['data-table.lisp', 'nlp/treebank-tokenizer.lisp', 'nlp/english-stop-words.lisp', 'nlp/word-bag.lisp',
     'nlp/snowball/snowball-english.lisp'].map(path => resolve(PROJECT, path)) : [])];
  for (const path of inputFiles) {
    const name = '/home/' + relative(PROJECT, path).split('\\').join('/');
    const parts = name.split('/').filter(Boolean).slice(0, -1);
    for (let i = 1; i <= parts.length; i++) vfs.mkdir('/' + parts.slice(0, i).join('/'));
    const fd = vfs.open(name, 2 | 4 | 8);
    assert.ok(typeof fd === 'number' && fd >= 0, `seed ${name}`);
    vfs.write(fd, new TextEncoder().encode(readFileSync(path, 'utf8')));
    vfs.close(fd);
  }
  const ports = [];
  const kernel = compiled ? compiledKernel(false, ports) : createCogKernel({
    init: null, config: APP_CONFIG, readLib: path => readFileSync(resolve(WDOS, path), 'utf8'),
  });
  machine = new Machine({ terminal, kernel, vfs });
  const start = performance.now();
  machine.boot();
  try {
    while (!drained && machine.status === 'running' && performance.now() - start < 120000) {
      machine.tick();
      if (compiled) await new Promise(resolve => setTimeout(resolve, 1));
      else { await Promise.resolve(); await Promise.resolve(); }
    }
    output = stripHeader(output);
    assert.ok(drained, `VM did not finish:\n${output}`);
    assert.ok(!output.includes('error:'), output);
    assert.ok(output.endsWith('#t> '), `require-once failed:\n${output}`);
    if (entry === 'tests/lemma-tests.lisp') {
      assert.match(output, /^> WordNet lemma: \d+ checks passed\.\n> > > #t> $/u);
    } else if (entry === 'tests/word-bag-tests.lisp') {
      assert.match(output, /^> Word bag: \d+ checks passed\.\n> > > #t> $/u);
    } else if (entry === 'pos/tests/pos-tests.lisp') {
      assert.match(output, /^> English POS: \d+ checks passed; gold \d+\/\d+\.\n> > > #t> $/u);
    } else if (entry === 'tests/auto-lemma-tests.lisp') {
      assert.match(output, /^> Automatic lemma: \d+ checks passed\.\n> > > #t> $/u);
    } else if (entry === 'pos/examples/pos-benchmark.lisp') {
      assert.match(output, /^> Tagged 1000 tokens with a warm model, dictionary disabled: \d+ ms\.\n> > > #t> $/u);
    } else if (entry === 'examples/word-bag-demo.lisp') {
      for (const [mode, count] of [['tokens', 1], ['stems', 2], ['lemmas', 3]])
        assert.ok(output.includes(`${mode}: ${count} shared features`), output);
      assert.ok(output.includes('"built"'), output);
    } else if (entry === '../word-bag.lisp') {
      for (const mode of ['tokens', 'stems', 'lemmas'])
        assert.ok(output.includes(`Pipeline ${mode}: vocabulary size`), output);
      assert.ok(output.includes('Original Treebank tokens: 41'), output);
      assert.ok(output.includes('POS source automatic'), output);
      const tableRows = output.split('\n').filter(line => line.startsWith(String.fromCharCode(179)));
      assert.ok(tableRows.length > 0 && tableRows.every(line => line.length <= 80), output);
    } else if (entry === 'examples/auto-lemma-demo.lisp') {
      assert.ok(output.includes('saw / VBD -> POS v, lemma saw'), output);
      assert.ok(output.includes('saw / NN -> POS n, lemma saw'), output);
      assert.ok(output.includes('Filtered shared lemmas: ("go")'), output);
    } else if (entry === 'pos/examples/pos-demo.lisp') {
      assert.ok(output.includes('saw / VBD -> WordNet v'), output);
      assert.ok(output.includes('saw / NN -> WordNet n'), output);
    }
    console.log(`${compiled ? 'Compiled' : 'Reference'}: ${entry === '../word-bag.lisp' ?
      'Main word-bag app: three pipelines, provenance reports and 80-column tables passed.' : output.trim()}`);
    console.log(`Wall time including boot/load/tests: ${(performance.now() - start).toFixed(0)} ms; process RSS: ${(process.memoryUsage().rss / 1048576).toFixed(1)} MiB`);
  } finally { for (const port of ports) port.terminate(); }
}

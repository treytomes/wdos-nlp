/** Audited pure subset of the original suites; no full test/run.ms import graph. */
import assert from 'node:assert/strict';
import {copyFileSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {binarySha256, command, hash, here, json, revision, save, stageReference} from './phase7-common.mjs';

const args = process.argv.slice(2);
assert.ok(args.every(x => x === '--write') && args.length <= 1,
  'usage: capture-phase7-reference.mjs [--write]');
const context = stageReference('expert-phase7-reference');
const {output, stage, executable, env, version} = context;
env.MS_IMPORT_PATH += ':' + resolve(stage, 'test');
// This allowlist imports no dotenv, API, session, provider, notebook, main or
// submodule. Original case bodies are unchanged. File probes write only in stage.
const imports = ['triples', 'rule', 'knowledge', 'temporal', 'domain',
  'rules', 'facts', 'schema', 'mermaid', 'rete'];
const suites = {
  display: 't, h', knowledge: 't, k, h', proofs: 't, r, h', absence: 't, r, h',
  recursion: 't, r, h', relations: 't, r, h', temporal: 't, k, dates, h',
  schema: 't, k, s, h', mermaid: 't, m, k, s, f, rs, h',
  rete: 't, r, net, f, rs, h', domain: 'd, h',
};
const prelude = imports.map(name => `import "../src/${name}"`).join('\n') + `
env["MS_IMPORT_PATH"] = "test:" + env["MS_IMPORT_PATH"]
import "harness"
t = globals["../src/triples"]
r = globals["../src/rule"]
k = globals["../src/knowledge"]
dates = globals["../src/temporal"]
d = globals["../src/domain"]
s = globals["../src/schema"]
f = globals["../src/facts"]
rs = globals["../src/rules"]
m = globals["../src/mermaid"]
net = globals["../src/rete"]
h = globals["harness"]
h.options.json = 1
`;
const captures = [];
for (const [suite, parameters] of Object.entries(suites)) {
  const driver = prelude + `import "${suite}"\nglobals["${suite}"].run(${parameters})\nh.summary()\n`;
  const driverPath = resolve(stage, 'test/phase7-capture.ms');
  writeFileSync(driverPath, driver);
  const stdout = command(executable, [driverPath], {cwd: stage, env, input: '',
    timeout: 30000, maxBuffer: 1048576});
  writeFileSync(resolve(output, `${suite}.stdout`), stdout);
  const endings = [...stdout.matchAll(/^##END (.+)$/gmu)];
  assert.equal(endings.length, 1, `${suite}: missing/duplicate completion (exit zero is insufficient)\n${stdout}`);
  const summary = JSON.parse(endings[0][1]);
  const records = [...stdout.matchAll(/^##TEST (.+)$/gmu)].map(x => JSON.parse(x[1]));
  assert.ok(summary.passed > 0 && summary.failed === 0 && summary.skipped === 0, stdout);
  assert.equal(summary.passed, records.length, suite);
  assert.ok(records.every(x => x.status === 'pass'), suite);
  // Names/line locations are frozen, not nondeterministic host timestamps.
  const capture = {suite, summary, driverSha256: hash(driver), stdoutSha256: hash(stdout), records};
  captures.push(capture);
  writeFileSync(resolve(output, `${suite}.stdout`), stdout);
  if (args.includes('--write')) copyFileSync(resolve(output, `${suite}.stdout`),
    resolve(here, `phase7-reference/${suite}.stdout`));
  console.log(`micro-expert/${suite}: ${summary.passed}/${summary.passed}`);
}
// Original JS tests use the source's fake VS Code and fake engine. Never run
// kbnb-session.test.js, which can spawn the original notebook/full import graph.
const extensionFiles = ['kbnb-file.test.js', 'kbnb.test.js'];
const extension = command(process.execPath, ['--test', '--test-reporter=tap',
  ...extensionFiles.map(x => resolve(stage, 'vscode-knowledge/test', x))], {
  cwd: stage, env: {PATH: '/usr/bin:/bin', HOME: output, NO_COLOR: '1'},
  timeout: 10000, maxBuffer: 1048576,
});
assert.match(extension, /^# tests 9$/mu);
assert.match(extension, /^# pass 9$/mu);
assert.match(extension, /^# fail 0$/mu);
assert.match(extension, /^# skipped 0$/mu);
writeFileSync(resolve(output, 'extension.stdout'), extension);
if (args.includes('--write')) copyFileSync(resolve(output, 'extension.stdout'),
  resolve(here, 'phase7-reference/extension.stdout'));
const evidence = {schemaVersion: 1, referenceRevision: revision,
  binarySha256, version,
  standardLibraryHashes: Object.fromEntries(['json.ms'].map(name =>
    [name, hash(readFileSync(resolve(dirname(executable), 'lib', name)))])),
  isolation: 'Pinned archive; private cwd/HOME/dummy .env; explicit pure import allowlist; clean env; EOF; 30s/1MiB per original suite; no launcher, HTTP, credentials, bootstrap or UI. Original JS fake-controller/file tests only.',
  captures, extension: {files: extensionFiles, passed: 9, stdoutSha256: hash(extension)},
  unexecuted: ['test/run.ms full import graph', 'session/services/providers/notebook MiniScript suites',
    'vscode-knowledge/test/kbnb-session.test.js physical-process tests', 'submodule suites', 'physical editor/rendering'],
};
save(resolve(output, 'reference.json'), evidence);
if (args.includes('--write')) save(resolve(here, 'phase7-reference.json'), evidence);
else {
  const frozen = json('phase7-reference.json');
  assert.deepEqual(captures, frozen.captures, 'original reference summary/transcript drift');
  assert.equal(frozen.binarySha256, binarySha256);
  assert.deepEqual(evidence.standardLibraryHashes, frozen.standardLibraryHashes);
}
console.log(`Phase7 reference: ${captures.reduce((n, x) => n + x.summary.passed, 0)} original checks +9 mock extension tests; captures ${output}`);

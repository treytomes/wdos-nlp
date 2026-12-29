/** Independent finite corpus; no expectation update switch, engines or VM budgets changed. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {binarySha256, command, hash, here, json, project, revision, save, stageReference} from './phase7-common.mjs';

const args = process.argv.slice(2);
assert.ok(args.length === 0 || ([2,4].includes(args.length) && args[0] === '--vm' &&
  ['reference', 'compiled'].includes(args[1]) && (args.length === 2 ||
  (args[2] === '--case' && /^P7-C\d{2}$/u.test(args[3])))),
  'usage: differential-phase7.mjs [--vm reference|compiled [--case P7-Cnn]]');
const corpus = json('phase7-corpus.json');
assert.equal(corpus.referenceRevision, revision);
assert.equal(corpus.cases.length, 24);
assert.equal(new Set(corpus.cases.map(x => x.id)).size, 24);
const cases = args.length === 4 ? corpus.cases.filter(c => c.id === args[3]) : corpus.cases;
assert.ok(cases.length > 0, 'no matching case');
const ms = text => '"' + text.replaceAll('"', '""').replaceAll('\n', '" + char(10) + "') + '"';
const lisp = text => JSON.stringify(text);
const referencePrelude = `import "triples"
import "knowledge"
import "rule"
import "rete"
t = globals["triples"]
k = globals["knowledge"]
r = globals["rule"]
netModule = globals["rete"]
t.today = {"year":2026,"month":12,"day":16}
`;
function referenceDriver(c) {
  if (c.kind.endsWith('-reader'))
    return referencePrelude + `
value = k.${c.kind === 'facts-reader' ? 'parseFacts' : 'parseRules'}(t, [${ms(c.text)}])
if value isa error then
  print "P7 ${c.id} REFUSE"
else
  print "P7 ${c.id} ACCEPT"
end if
print "P7 END"
`;
  if (c.kind === 'unique') return referencePrelude + `
types = k.parseSchema([${ms(c.schema)}])
facts = k.parseFacts(t, (${ms(c.facts)}).split(char(10)))
clash = k.uniqueRepeats(types, facts)
if clash != null then
  print "P7 ${c.id} REFUSE"
else
  print "P7 ${c.id} ACCEPT"
end if
print "P7 END"
`;
  return referencePrelude + `
facts = k.parseFacts(t, (${ms(c.facts)}).split(char(10)))
rules = k.parseRules(t, (${ms(c.rules)}).split(char(10)))
goal = k.parseFact(t, ${ms(c.query)})
${c.kind.includes('forward') ? `net = netModule.Rete.make(t, rules)
net.add(facts)
${c.kind === 'repeat-forward' ? 'net.add(facts)' : ''}
${c.kind === 'retract-forward' ? `net.retract(k.parseFact(t, ${ms(c.retract)}))` : ''}
facts = net.facts
rules = []` : ''}
${c.kind === 'reset' ? 'facts = []\nrules = []' : ''}
rows = []
for answer in t.proveGoals(goal, facts, rules, 8)
  values = []
  for name in [${c.vars.map(ms).join(',')}]
    values.push(t.termText(t.deref(t.var(name), answer.binds)))
  end for
  row = values.join(",")
  if rows.indexOf(row) == null then rows.push(row)
end for
rows.sort
print "P7 ${c.id} " + str(rows.len) + ":" + rows.join(";")
print "P7 END"
`;
}
function targetDriver(c) {
  const prefix = `(require "/home/nlp/expert/domain/forward.lisp")\n(require "/home/nlp/expert/domain/writer.lisp")\n`;
  const result = `(define (%p7-emit x) (display "P7 ${c.id} ") (display x) (newline))\n`;
  if (c.kind.endsWith('-reader')) return prefix + result + `
(guard (e (#t (%p7-emit "REFUSE")))
  (${c.kind === 'facts-reader' ? 'expert-domain-read-facts' : 'expert-domain-read-rules'} "case" ${lisp(c.text)})
  (%p7-emit "ACCEPT"))
(display "P7 END") (newline)
`;
  const install = `(expert-domain-install! (expert-domain-stage
  (expert-domain-read-schema "s" ${lisp(c.schema ?? '')})
  (expert-domain-read-facts "f" ${lisp(c.facts)})
  (expert-domain-read-rules "r" ${lisp(c.rules ?? '')})))`;
  if (c.kind === 'unique') return prefix + result +
    `(guard (e (#t (%p7-emit "REFUSE"))) ${install} (%p7-emit "ACCEPT"))\n(display "P7 END") (newline)\n`;
  return prefix + result + install + '\n' +
    (c.kind.includes('forward') ? '(expert-domain-run-inference! "2026-12-16")\n' : '') +
    (c.kind === 'repeat-forward' ? '(expert-domain-run-inference! "2026-12-16")\n' : '') +
    (c.kind === 'retract-forward' ? `(expert-retract-fact "a" 'p "b")\n(expert-domain-run-inference! "2026-12-16")\n` : '') +
    (c.kind === 'reset' ? '(expert-reset-kb)\n(expert-reset-rules)\n' : '') + `
(let* ((answers (expert-domain-query ${lisp(c.query)} "2026-12-16"))
       (rows (sort (delete-duplicates
         (map (lambda (env)
           (%expert-domain-join (map (lambda (v)
             (let ((value (expert-walk v env)))
               (if (string? value) value
                 (if (number? value) (number->string value) (symbol->string value)))))
             '(${c.vars.map(x => '?' + x).join(' ')})) ",")) answers)) string<?)))
  (%p7-emit (string-append (number->string (length rows)) ":" (%expert-domain-join rows ";"))))
(display "P7 END") (newline)
`;
}
const wdos = resolve(process.env.WDOS_ROOT ?? resolve(project, '../wdos'));
if (process.env.EXPERT_PHASE7_CHILD === '1') {
  assert.equal(args.length, 4);
  const {runTranscript} = await import('./vm-host.mjs');
  const results = [];
  for (const c of cases) {
    // Every case is a fresh VM with production memory-only host and fixed clock.
    const driver = targetDriver(c);
    const path = '/home/tests/expert/test/phase7-case.lisp';
    const text = await runTranscript(wdos, project, args[1], [`(run-file "${path}")`],
      false, {[path]: driver});
    assert.ok(!/^(?:> )?\s*(?:error:|FAIL)|warning:/gmu.test(text), text);
    const match = [...text.matchAll(/^(?:> )?P7 (P7-C\d+) (.*)$/gmu)];
    assert.equal(match.length, 1, text);
    assert.equal(match[0][1], c.id);
    assert.equal(match[0][2], c.target, `${args[1]}/${c.id}: ${text}`);
    assert.equal((text.match(/^(?:> )?P7 END$/gmu) ?? []).length, 1, text);
    results.push({id: c.id, result: match[0][2], driverSha256: hash(driver)});
  }
  console.log(JSON.stringify({vm: args[1], passed: results.length, results}));
} else {
  const {output, stage, executable, env, version} = stageReference('expert-phase7-differential');
  const records = [];
  for (const c of cases) {
    const driver = referenceDriver(c);
    const path = resolve(stage, 'phase7-case.ms');
    writeFileSync(path, driver);
    const stdout = command(executable, [path], {cwd: stage, env, input: '', timeout: 5000, maxBuffer: 65536});
    writeFileSync(resolve(output, `${c.id}.stdout`), stdout);
    assert.equal(stdout, `P7 ${c.id} ${c.reference}\nP7 END\n`, `${c.id}: independent reference expectation`);
    records.push({id: c.id, result: c.reference, driverSha256: hash(driver), stdoutSha256: hash(stdout)});
  }
  const targets = [];
  for (const vm of args.length ? [args[1]] : ['reference', 'compiled']) {
    const results = [];
    for (const c of cases) {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--vm', vm, '--case', c.id], {
        cwd: project, encoding: 'utf8', timeout: 90000, maxBuffer: 1048576,
        env: {...process.env, WDOS_ROOT: wdos, EXPERT_PHASE7_CHILD: '1'},
      });
      writeFileSync(resolve(output, `${vm}-${c.id}.stdout`), child.stdout ?? '');
      writeFileSync(resolve(output, `${vm}-${c.id}.stderr`), child.stderr ?? '');
      assert.ifError(child.error);
      assert.equal(child.status, 0, child.stdout + child.stderr);
      assert.equal(child.stderr, '');
      const target = JSON.parse(child.stdout);
      assert.equal(target.passed, 1);
      results.push(...target.results);
    }
    const target = {vm, passed: results.length, results};
    targets.push(target);
    console.log(`${vm}: ${cases.length}/${cases.length} independent cases`);
  }
  const differences = cases.filter(c => c.reference !== c.target);
  if (cases.length === 24) assert.equal(differences.length, 4);
  assert.ok(differences.every(c => c.decision), 'unexplained difference');
  const evidence = {schemaVersion: 1, referenceRevision: revision, binarySha256, version,
    corpusSha256: hash(readFileSync(resolve(here, 'phase7-corpus.json'))),
    records, targets, differences: differences.map(c => ({id: c.id, decision: c.decision,
      reference: c.reference, target: c.target})),
    runtime: Object.fromEntries(['assets/wasm/wdos-runtime.wasm', 'assets/wasm/wdos-compiler.wasm',
      'src/cog/interpreter.js'].map(path => [path, hash(readFileSync(resolve(wdos, path)))])),
    scope: 'Finite answer-set/refusal/lifecycle cases only; fixed clock; no proof-order, full confidence, temporal-conclusion, session, service, notebook or physical-host parity.'};
  save(resolve(output, 'differential.json'), evidence);
  console.log(`micro-expert: ${cases.length}/${cases.length}; ${cases.length-differences.length} equal, ${differences.length} explicitly decided differences; evidence ${output}`);
}

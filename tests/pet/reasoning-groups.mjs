/** #44: opt-in diagnostics only. Never infer a successful run from totals alone. */
export function verifyGroup(text, expected) {
  const lines = text.split(/\r?\n/u).map(s => s.trim().replace(/^> +/u, ''))
    .filter(s => s && s !== '>');
  const passed = [];
  let i = 0;
  for (const {name, checks} of expected) {
    const prefix = `PASS  ${name}: `;
    for (let j = 0; j < checks; j++) {
      const line = lines[i++];
      if (!line?.startsWith(prefix) || !line.slice(prefix.length).trim())
        throw Error(`expected assertion ${j + 1} of ${name}, got ${line}`);
      passed.push(line);
    }
    if (lines[i++] !== `CLEAN ${name}`) throw Error(`missing cleanup confirmation for ${name}`);
  }
  const n = passed.length;
  if (!n || lines[i++] !== `== RESULT: ${n}/${n} checks passed ==`)
    throw Error('missing or inconsistent summary');
  if (lines[i] === '"/home/tests/pet/test-reasoning.lisp"') i++;
  if (i !== lines.length) throw Error(`unexpected transcript line: ${lines[i]}`);
  return passed;
}

// Named groups from the bounded experiment. A changed inventory must be
// reviewed explicitly: never infer compatibility from a filename or index.
const groups = [
  ['entry-provenance', 'emergency-inclusive', 'emergency-outside', 'just-before-entry'],
  ['release-equality', 'retention-only', 'without-hunger', 'without-energy'],
  ['without-hunger-threshold', 'without-energy-threshold', 'without-prior-hungry', 'without-prior-exhausted'],
  ['without-hunger-release', 'without-energy-release', 'without-observes-food', 'without-observes-bed'],
  ['contribution-audit-control'], ['remove-entry-first'], ['remove-retention-first'],
  ['improvement-no-eat'], ['stale-affordance'],
];
const counts = [23, 6, 4, 4, 2, 11, 8, 7, 8];
const inventory = groups.flat();

function guard(name) {
  return `(define-test cleanup-${name}
    (unless (and (null? (directory-list "/tmp")) (null? (expert-base-claims)))
      (error "fixture residue"))
    (let ((probe (expert-session-open)))
      (unless (zero? (expert-session-history-count probe)) (error "nonempty history"))
      (expert-session-close! probe))
    (display "CLEAN ${name}") (newline))`;
}

export function reasoningGroups(source, readSource) {
  const {nodes, error} = readSource(source);
  if (error) throw Error(error.message);
  const chars = Array.from(source);
  const text = n => chars.slice(n.start, n.end).join('');
  const fixtures = new Map();
  for (const node of nodes) {
    if (!node.children?.length || text(node.children[0]) !== 'define-test') continue;
    const name = text(node.children[1]);
    if (inventory[fixtures.size] !== name) throw Error(`unreviewed fixture or order: ${name}`);
    const checks = (text(node).match(/\(check\s/gu) ?? []).length;
    if (!checks) throw Error(`no checks in ${name}`);
    fixtures.set(node, {name, checks});
  }
  if (fixtures.size !== inventory.length) throw Error('incomplete reasoning inventory');
  return groups.map((names, index) => {
    const expected = [];
    const fixture = nodes.flatMap(node => {
      const entry = fixtures.get(node);
      if (!entry) return [text(node)];
      if (!names.includes(entry.name)) return [];
      expected.push(entry);
      return [text(node), guard(entry.name)];
    }).join('\n');
    if (expected.reduce((n, e) => n + e.checks, 0) !== counts[index])
      throw Error(`reasoning group ${index + 1} assertion count changed`);
    return {fixture, expected};
  });
}

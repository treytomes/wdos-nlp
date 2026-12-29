/** Deterministic source/test-to-feature traceability views from hand-authored matrix. */
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {here, json, project, revision, save} from './phase7-common.mjs';

assert.ok(process.argv.slice(2).every(x => x === '--write') && process.argv.length <= 3,
  'usage: render-phase7.mjs [--write]');
const matrix = JSON.parse(readFileSync(resolve(project, 'nlp/expert/docs/parity-matrix.json')));
const inventory = json('phase7-inventory.json'), captured = json('phase7-reference.json');
const rows = inventory.cases.map(c => ({
  ...c, features: matrix.features.filter(f => f.tests.includes(c.path)).map(f => f.id),
  executed: captured.captures.flatMap(x => x.records).filter(x =>
    c.path === 'test/' + x.file && c.line === x.line).length,
  evidence: c.kind === 'node-test' && !c.path.includes('kbnb-session.test.js') ?
    'original fake-controller/file test executed (not physical editor)' :
    c.kind === 'node-test' ? 'original process test unexecuted' :
    'static original check site; executed is dynamic invocation count, not ported parity',
}));
const mapping = {schemaVersion: 1, referenceRevision: revision,
  meaning: 'File-to-feature ownership for every extracted original check site. Many-to-many, not semantic equivalence. A dynamic expression name stays null; no guessed expected value. Extension fake tests have explicit separate evidence.',
  rows};
const text = `# Phase 7 feature → source → witness matrix

Generated from [parity-matrix.json](parity-matrix.json); do not edit this view by
hand. Every row inherits reference revision \`${revision}\`. Hashes, source
declarations and exact static check IDs/lines are in
\`dev/nlp/expert/phase7-inventory.json\`; the many-to-many witness index is
\`dev/nlp/expert/phase7-witness-map.json\`. “Reference tests” means pinned source
evidence, **not** that those tests were executed or ported. See
[phase-7.md](phase-7.md) for actual captures and exclusions.

Status and target state are independent: a host adaptation can still be deferred;
an intentional enhancement describes an explicit difference, not universal
superiority. Shared witness profiles supply positive/refusal/lifecycle/regression
admission/reset controls; feature-specific corpus and original suite witnesses
supplement them. Future profiles are requirements, not passed checks.

**Current owner decisions:** Option2 preserves individual numeric/core claims.
OptionB combines compatible derived contributions within conclusion/window/full
source scope while retaining every strength and proof. Final acceptance remains
determined by full8243/94 and source-free1219+36+18 captures; the exact20/20 cost
gate is restored. See [phase-9.md](phase-9.md). Historical decisions are unchanged.

| ID / capability | Reference implementation | Reference tests | Target API / host | Phase; status; target state | Decisions / corpus / target controls |
| --- | --- | --- | --- | --- | --- |
${matrix.features.map(f => `| ${f.id} ${f.name} | ${f.source.map(x => '`'+x+'`').join('<br>')} | ${f.tests.map(x => '`'+x+'`').join('<br>') || 'Unknown dedicated tests; static evidence only'} | ${f.target}<br>${f.host} | ${f.phase}; ${f.status}; ${f.targetState} | ${(f.decisions ?? []).join(', ') || 'Required parity within stated scope'}<br>${(f.corpus ?? []).join(', ') || 'Pinned suites / future requirement'}<br>profile: ${f.profile}${f.unknown ? '<br>Unknown: '+f.unknown : ''} |`).join('\n')}

## Decision register

${matrix.decisions.map(d => `### ${d.id} — ${d.name}\n\n**Choice:** ${d.choice}\n\n**Adapter requirement:** ${d.adapterRequirement}\n\n**Ownership:** ${d.owner}\n\n**Independent witnesses:** ${d.witnesses.map(x => '`'+x+'`').join(', ')}.\n`).join('\n')}
`;
const paths = [[resolve(here, 'phase7-witness-map.json'), JSON.stringify(mapping, null, 2)+'\n'],
  [resolve(project, 'nlp/expert/docs/parity-matrix.md'), text.trimEnd()+'\n']];
for (const [path, value] of paths) {
  if (process.argv.includes('--write')) writeFileSync(path, value);
  else assert.equal(readFileSync(path, 'utf8'), value, 'generated parity view drift: '+path);
}
console.log(`Phase7 views: ${matrix.features.length} features, ${matrix.decisions.length} decisions, ${rows.length} static sites`);

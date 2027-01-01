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

function checkNames(suite, names, reviewed) {
  if (names.length !== reviewed.length || reviewed.some((name, i) => names[i] !== name))
    throw Error(`${suite}: fixture inventory changed; review isolation before grouping`);
}

export function reasoningPlan(names) {
  checkNames('reasoning', names, inventory);
  return {groups: groups.map(g => g.slice()), counts: counts.slice()};
}

const pure = new Map([
  ['generation', ['generated-model-contract', 'generation-draw-order-and-preference']],
  ['physiology', ['exact-physiology-order', 'hysteresis-is-diagnostic']],
  ['world', ['habitat-isolation', 'habitat-admission', 'cardinal-paths', 'bounded-search', 'terrain-only']],
  ['actions', ['eat-once', 'refill-boundary', 'invalid-eat', 'sleep-intervals', 'moves-and-waits', 'terminal-bounds']],
  ['perception', ['radius-and-shape', 'physiological-inputs', 'retention-boundaries', 'verified-absence', 'precedence-and-bounds']],
  ['controller', ['rank-order', 'measured-ranking', 'preemption', 'satisfied-sleep', 'finishing-interruptions', 'bounded-fallback', 'preference-accounting']],
  ['console-layout', ['lab-geometry', 'lab-gauges', 'lab-knowledge', 'lab-docks']],
  ['console-clock', ['elapsed-policy']],
  ['console-inspect', ['claim-comparison', 'reading-labels', 'active-lines']],
  ['console-memory', ['memory-states', 'memory-history', 'readable-proof']],
]);

export function coveragePlan(suite, names) {
  if (suite === 'reasoning') return reasoningPlan(names).groups;
  if (!pure.has(suite)) return names.map(name => [name]);
  checkNames(suite, names, pure.get(suite));
  return [names.slice()];
}

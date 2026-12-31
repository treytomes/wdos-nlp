export function summarize(points, hitIds) {
  const files = [];
  const fileIndex = new Map();
  let total = 0;
  let covered = 0;
  const groups = {
    core: { total: 0, covered: 0 },
    ui: { total: 0, covered: 0 }
  };

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const coveredPoint = hitIds.has(point.id);
    total++;
    if (coveredPoint) {
      covered++;
    }

    const group = point.filename.startsWith('pet/console') ? 'ui' : 'core';
    groups[group].total++;
    if (coveredPoint) {
      groups[group].covered++;
    }

    let entry = fileIndex.get(point.filename);
    if (entry === undefined) {
      entry = { filename: point.filename, covered: 0, total: 0, uncovered: [] };
      fileIndex.set(point.filename, entry);
      files.push(entry);
    }
    entry.total++;
    if (coveredPoint) {
      entry.covered++;
    }
    if (!coveredPoint) entry.uncovered.push(point.line);
  }

  for (let i = 0; i < files.length; i++) {
    files[i].uncovered.sort((a, b) => a - b);
  }

  const percentOf = (c, t) => (t === 0 ? 0 : Math.round(10000 * c / t) / 100);

  return {
    covered,
    total,
    percent: percentOf(covered, total),
    groups: {
      core: {
        covered: groups.core.covered,
        total: groups.core.total,
        percent: percentOf(groups.core.covered, groups.core.total)
      },
      ui: {
        covered: groups.ui.covered,
        total: groups.ui.total,
        percent: percentOf(groups.ui.covered, groups.ui.total)
      }
    },
    files
  };
}

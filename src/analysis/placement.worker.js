// Greedy maximum-coverage placement over the population grid.
// Input: { cells: [{ id, x, y, population, covered }], count, radius } with x/y in meters (projected).
self.onmessage = ({ data }) => {
  const { cells, count, radius } = data;
  const uncovered = cells.filter((cell) => !cell.covered);
  const radiusSquared = radius * radius;
  const proposals = [];

  for (let i = 0; i < count && uncovered.some((cell) => !cell.covered); i++) {
    let best = null;
    for (const candidate of uncovered) {
      const gain = uncovered
        .filter((cell) => !cell.covered && distanceSquared(candidate, cell) <= radiusSquared)
        .reduce((sum, cell) => sum + cell.population, 0);
      if (!best || gain > best.gain) best = { candidate, gain };
    }
    if (!best || best.gain === 0) break;
    for (const cell of uncovered) {
      if (distanceSquared(best.candidate, cell) <= radiusSquared) cell.covered = true;
    }
    proposals.push({ x: best.candidate.x, y: best.candidate.y, newlyCovered: best.gain });
  }

  self.postMessage({ proposals });
};

function distanceSquared(a, b) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

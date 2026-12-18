import { WALKING_SPEED_M_PER_MIN } from "./coverage";

const ORIGIN = { lng: 26.1025, lat: 44.4268 };
const METERS_PER_DEGREE_LAT = 110574;
const METERS_PER_DEGREE_LNG = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

// A local flat projection is accurate enough at city scale and lets the worker compare plain distances.
function toMeters({ lng, lat }) {
  return { x: (lng - ORIGIN.lng) * METERS_PER_DEGREE_LNG, y: (lat - ORIGIN.lat) * METERS_PER_DEGREE_LAT };
}

function toLngLat({ x, y }) {
  return { lng: ORIGIN.lng + x / METERS_PER_DEGREE_LNG, lat: ORIGIN.lat + y / METERS_PER_DEGREE_LAT };
}

export function proposeAedLocations({ cells, openAeds, count, walkingMinutes }) {
  const radius = walkingMinutes * WALKING_SPEED_M_PER_MIN;
  const aedPoints = openAeds.map(toMeters);
  const projectedCells = cells.map((cell) => {
    const point = toMeters(cell);
    const covered = aedPoints.some((aed) => (aed.x - point.x) ** 2 + (aed.y - point.y) ** 2 <= radius ** 2);
    return { id: cell.id, population: cell.population, covered, ...point };
  });
  const alreadyCovered = projectedCells.filter((cell) => cell.covered).reduce((sum, cell) => sum + cell.population, 0);
  const totalPopulation = projectedCells.reduce((sum, cell) => sum + cell.population, 0);

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./placement.worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve({
        totalPopulation,
        alreadyCovered,
        proposals: data.proposals.map((proposal) => ({ ...toLngLat(proposal), newlyCovered: proposal.newlyCovered })),
      });
    };
    worker.onerror = (error) => {
      worker.terminate();
      reject(error);
    };
    worker.postMessage({ cells: projectedCells, count, radius });
  });
}

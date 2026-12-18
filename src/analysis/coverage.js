import Point from "@arcgis/core/geometry/Point";
import * as geodesicBuffer from "@arcgis/core/geometry/operators/geodesicBufferOperator";
import * as geodeticDistance from "@arcgis/core/geometry/operators/geodeticDistanceOperator";
import * as union from "@arcgis/core/geometry/operators/unionOperator";
import * as difference from "@arcgis/core/geometry/operators/differenceOperator";

export const WALKING_SPEED_M_PER_MIN = 80;

export async function loadGeometryOperators() {
  if (!geodesicBuffer.geodesicBufferIsLoaded()) await geodesicBuffer.geodesicBufferLoad();
  if (!geodeticDistance.geodeticDistanceIsLoaded()) await geodeticDistance.geodeticDistanceLoad();
}

export function toPoint({ lng, lat }) {
  return new Point({ longitude: lng, latitude: lat });
}

export function distanceMeters(from, to) {
  return geodeticDistance.geodeticDistanceExecute(toPoint(from), toPoint(to));
}

export function nearestCandidates(position, aeds, count = 5, maxDistance = 2000) {
  return aeds
    .map((aed) => ({ aed, distance: distanceMeters(position, aed) }))
    .filter(({ distance }) => distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count);
}

export function coverageArea(aed, walkingMinutes = 3) {
  return geodesicBuffer.geodesicBufferExecute(toPoint(aed), walkingMinutes * WALKING_SPEED_M_PER_MIN);
}

export function totalCoverage(aeds, walkingMinutes = 3) {
  const areas = aeds.map((aed) => coverageArea(aed, walkingMinutes)).filter(Boolean);
  return areas.length ? union.unionExecuteMany(areas) : null;
}

export function uncoveredArea(cityBoundary, coverage) {
  if (!cityBoundary) return null;
  return coverage ? difference.differenceExecute(cityBoundary, coverage) : cityBoundary;
}

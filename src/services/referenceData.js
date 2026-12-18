import Polygon from "@arcgis/core/geometry/Polygon";
import * as union from "@arcgis/core/geometry/operators/unionOperator";

export const POPULATION_GRID_URL = "/data/population_grid.geojson";
const SECTORS_URL = "/data/sectoare.geojson";

const cache = new Map();

function loadGeoJson(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((response) => response.json()));
  }
  return cache.get(url);
}

export async function loadPopulationCells() {
  const { features } = await loadGeoJson(POPULATION_GRID_URL);
  return features
    .map((feature, index) => ({
      id: feature.id ?? index,
      population: Number(feature.properties?.population) || 0,
      ...centroid(feature.geometry),
    }))
    .filter((cell) => cell.population > 0 && Number.isFinite(cell.lng));
}

export async function loadCityBoundary() {
  const { features } = await loadGeoJson(SECTORS_URL);
  const sectors = features.map((feature) => toPolygon(feature.geometry)).filter(Boolean);
  return sectors.length ? union.unionExecuteMany(sectors) : null;
}

function toPolygon(geometry) {
  if (geometry?.type === "Polygon") return new Polygon({ rings: geometry.coordinates, spatialReference: { wkid: 4326 } });
  if (geometry?.type === "MultiPolygon") return new Polygon({ rings: geometry.coordinates.flat(), spatialReference: { wkid: 4326 } });
  return null;
}

function centroid(geometry) {
  if (geometry?.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    return { lng, lat };
  }
  const ring = geometry?.type === "Polygon" ? geometry.coordinates[0]
    : geometry?.type === "MultiPolygon" ? geometry.coordinates[0][0]
      : null;
  if (!ring?.length) return { lng: NaN, lat: NaN };
  const vertices = ring.slice(0, -1);
  return {
    lng: vertices.reduce((sum, [lng]) => sum + lng, 0) / vertices.length,
    lat: vertices.reduce((sum, [, lat]) => sum + lat, 0) / vertices.length,
  };
}

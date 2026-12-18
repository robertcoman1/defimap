// Builds public/data/population_grid.geojson: 250 m cells with population, clipped to the 6 Bucharest sectors.
// Source: GHSL GHS-POP 2025, 3 arc-second WGS84 tile R5_C21 (EU JRC, CC BY 4.0):
// https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_3ss/V1-0/tiles/
// Any WGS84 population GeoTIFF of the same kind (for example WorldPop 100 m) also works.
// Usage: npm run data:population -- <path to the unzipped .tif>  (run npm run data:sectors first)
import { readFile, writeFile } from "node:fs/promises";
import { fromFile } from "geotiff";

const CELL_METERS = 250;
const tifPath = process.argv[2];
if (!tifPath) throw new Error("Usage: npm run data:population -- <population GeoTIFF>");

const sectors = JSON.parse(await readFile(new URL("../public/data/sectoare.geojson", import.meta.url), "utf8")).features;
if (!sectors.length) throw new Error("sectoare.geojson is empty. Run npm run data:sectors first.");

const [west, south, east, north] = boundingBox(sectors);
const centerLat = (south + north) / 2;
const cellLat = CELL_METERS / 110574;
const cellLng = CELL_METERS / (111320 * Math.cos((centerLat * Math.PI) / 180));
const columns = Math.ceil((east - west) / cellLng);
const rows = Math.ceil((north - south) / cellLat);

const image = await (await fromFile(tifPath)).getImage();
const [originX, originY] = image.getOrigin();
const [pixelX, pixelY] = image.getResolution();
const noData = image.getGDALNoData();
const window = [
  Math.floor((west - originX) / pixelX),
  Math.floor((north - originY) / pixelY),
  Math.ceil((east - originX) / pixelX),
  Math.ceil((south - originY) / pixelY),
];
const [pixels] = await image.readRasters({ window });
const windowWidth = window[2] - window[0];

const totals = new Float64Array(columns * rows);
for (let i = 0; i < pixels.length; i++) {
  const value = pixels[i];
  if (!(value > 0) || value === noData) continue;
  const lng = originX + (window[0] + (i % windowWidth) + 0.5) * pixelX;
  const lat = originY + (window[1] + Math.floor(i / windowWidth) + 0.5) * pixelY;
  const column = Math.floor((lng - west) / cellLng);
  const row = Math.floor((lat - south) / cellLat);
  if (column >= 0 && column < columns && row >= 0 && row < rows) totals[row * columns + column] += value;
}

const features = [];
for (let row = 0; row < rows; row++) {
  for (let column = 0; column < columns; column++) {
    const population = Math.round(totals[row * columns + column]);
    if (!population) continue;
    const x = west + column * cellLng;
    const y = south + row * cellLat;
    const sector = sectors.find((feature) => contains(feature.geometry, [x + cellLng / 2, y + cellLat / 2]));
    if (!sector) continue;
    features.push({
      type: "Feature",
      properties: { population, sector: sector.properties.sector },
      geometry: { type: "Polygon", coordinates: [[[x, y], [x + cellLng, y], [x + cellLng, y + cellLat], [x, y + cellLat], [x, y]].map(round)] },
    });
  }
}

await writeFile(new URL("../public/data/population_grid.geojson", import.meta.url), JSON.stringify({ type: "FeatureCollection", features }));
const total = features.reduce((sum, feature) => sum + feature.properties.population, 0);
console.log(`Cells: ${features.length}, population: ${total.toLocaleString("en-US")}`);

function boundingBox(features) {
  const points = features.flatMap((feature) => polygons(feature.geometry).flat(2));
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

function polygons(geometry) {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

function contains(geometry, point) {
  return polygons(geometry).some(([outer, ...holes]) => inRing(outer, point) && !holes.some((hole) => inRing(hole, point)));
}

function inRing(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function round([lng, lat]) {
  return [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
}

// Builds public/data/sectoare.geojson: the 6 Bucharest sectors from OpenStreetMap (Overpass API).
// Usage: npm run data:sectors
import { writeFile } from "node:fs/promises";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const QUERY = `[out:json][timeout:90];
area["name"="București"]["admin_level"="4"]->.b;
rel["boundary"="administrative"]["admin_level"="9"]["name"~"^Sector [1-6]$"](area.b);
out geom;`;

const response = await fetch(OVERPASS_URL, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "DefiMap-student-project" },
  body: new URLSearchParams({ data: QUERY }),
});
if (!response.ok) throw new Error(`Overpass error ${response.status}`);
const { elements } = await response.json();

const features = elements
  .map((relation) => ({
    type: "Feature",
    properties: {
      sector: Number(relation.tags.name.replace("Sector ", "")),
      name: relation.tags.name,
      osm_id: `relation/${relation.id}`,
    },
    geometry: toGeometry(joinRings(relation.members)),
  }))
  .sort((a, b) => a.properties.sector - b.properties.sector);

if (features.length !== 6) throw new Error(`Expected 6 sectors, got ${features.length}`);
await writeFile(new URL("../public/data/sectoare.geojson", import.meta.url), JSON.stringify({ type: "FeatureCollection", features }));
console.log(`Sectors: ${features.map((f) => `${f.properties.name} (${f.geometry.type})`).join(", ")}`);

// GeoJSON (RFC 7946) wants counterclockwise outer rings.
function toGeometry(rings) {
  const outer = rings.map((ring) => (signedArea(ring) < 0 ? ring.reverse() : ring));
  return outer.length === 1
    ? { type: "Polygon", coordinates: outer }
    : { type: "MultiPolygon", coordinates: outer.map((ring) => [ring]) };
}

function signedArea(ring) {
  return ring.reduce((sum, [x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    return sum + (x1 * y2 - x2 * y1);
  }, 0) / 2;
}

// OSM stores a boundary as separate ways; join them end to end into closed rings.
function joinRings(members) {
  const ways = members
    .filter((member) => member.type === "way" && member.role === "outer")
    .map((member) => member.geometry.map(({ lon, lat }) => [round(lon), round(lat)]));
  const rings = [];
  while (ways.length) {
    const ring = ways.shift();
    while (!samePoint(ring[0], ring.at(-1))) {
      const index = ways.findIndex((way) => samePoint(way[0], ring.at(-1)) || samePoint(way.at(-1), ring.at(-1)));
      if (index === -1) throw new Error("Boundary ways do not form a closed ring");
      const [next] = ways.splice(index, 1);
      ring.push(...(samePoint(next[0], ring.at(-1)) ? next : next.reverse()).slice(1));
    }
    rings.push(ring);
  }
  return rings.sort((a, b) => b.length - a.length);
}

function round(value) {
  return Math.round(value * 1e6) / 1e6;
}

function samePoint(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

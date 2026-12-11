// Builds public/data/aed_initial.geojson from OpenStreetMap (Overpass API) plus manual DSU / Red Cross locations.
// Usage: npm run data:aeds
import { readFile, writeFile } from "node:fs/promises";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const BUCHAREST_AREA = 'area["name"="București"]["admin_level"="4"]->.b;';
const QUERY = `[out:json][timeout:60];
${BUCHAREST_AREA}
(
  nwr["shop"="supermarket"]["brand"="Lidl"](area.b);
  nwr["emergency"="defibrillator"](area.b);
);
out center tags;`;

const response = await fetch(OVERPASS_URL, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "DefiMap-student-project" },
  body: new URLSearchParams({ data: QUERY }),
});
if (!response.ok) throw new Error(`Overpass error ${response.status}`);
const { elements } = await response.json();

const osmFeatures = elements.map((element) => {
  const tags = element.tags ?? {};
  const isAed = tags.emergency === "defibrillator";
  return {
    type: "Feature",
    geometry: {
      type: "Point",
      coordinates: [element.lon ?? element.center.lon, element.lat ?? element.center.lat],
    },
    properties: {
      name: isAed ? tags.name ?? "Defibrilator (OSM)" : `Lidl ${tags["addr:street"] ?? ""}`.trim(),
      address: [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" "),
      opening_hours: tags.opening_hours ?? "",
      access: tags.access === "private" ? "restricted" : "public",
      indoor: isAed ? tags.indoor === "yes" : true,
      source: "osm",
      osm_id: `${element.type}/${element.id}`,
    },
  };
});

const manual = JSON.parse(await readFile(new URL("./manual_aeds.geojson", import.meta.url), "utf8"));
const collection = { type: "FeatureCollection", features: [...osmFeatures, ...manual.features] };
await writeFile(new URL("../public/data/aed_initial.geojson", import.meta.url), JSON.stringify(collection, null, 2));

console.log(`OSM: ${osmFeatures.length} (Lidl + AED nodes), manual: ${manual.features.length}, total: ${collection.features.length}`);

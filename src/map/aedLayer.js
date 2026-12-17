import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import Graphic from "@arcgis/core/Graphic";
import { isOpenAt } from "../analysis/openingHours";

const marker = (color, size = 10) => ({
  type: "simple-marker",
  color,
  size,
  outline: { color: "white", width: 1.5 },
});

const renderer = {
  type: "unique-value",
  field: "state",
  defaultSymbol: marker("#6b7280"),
  uniqueValueInfos: [
    { value: "open", label: "Funcțional, deschis", symbol: marker("#16a34a", 11) },
    { value: "closed", label: "Funcțional, închis", symbol: marker("#9ca3af") },
    { value: "maintenance", label: "În mentenanță", symbol: marker("#f97316") },
    { value: "defect", label: "Defect raportat", symbol: marker("#dc2626") },
    { value: "inactive", label: "Inactiv", symbol: marker("#374151", 8) },
  ],
};

const fields = [
  { name: "oid", type: "oid" },
  { name: "aedId", type: "string" },
  { name: "name", type: "string" },
  { name: "address", type: "string" },
  { name: "openingHours", type: "string" },
  { name: "access", type: "string" },
  { name: "source", type: "string" },
  { name: "status", type: "string" },
  { name: "state", type: "string" },
];

export function createAedLayer() {
  return new FeatureLayer({
    title: "AED-uri",
    source: [],
    fields,
    objectIdField: "oid",
    geometryType: "point",
    spatialReference: { wkid: 4326 },
    renderer,
    outFields: ["*"],
    popupTemplate: {
      title: "{name}",
      content: `
        <b>Adresă:</b> {address}<br/>
        <b>Program:</b> {openingHours}<br/>
        <b>Acces:</b> {access}<br/>
        <b>Sursă:</b> {source}`,
    },
  });
}

export async function syncAedLayer(layer, aeds, time) {
  const { features } = await layer.queryFeatures({ where: "1=1", outFields: ["oid", "aedId"], returnGeometry: false });
  const existingIds = new Map(features.map(({ attributes }) => [attributes.aedId, attributes.oid]));
  const located = aeds.filter((aed) => Number.isFinite(aed.lat) && Number.isFinite(aed.lng));
  const keptIds = new Set(located.map((aed) => aed.id));
  const graphics = located.map((aed) => toGraphic(aed, time, existingIds.get(aed.id)));

  await layer.applyEdits({
    addFeatures: graphics.filter((graphic) => graphic.attributes.oid == null),
    updateFeatures: graphics.filter((graphic) => graphic.attributes.oid != null),
    deleteFeatures: features.filter(({ attributes }) => !keptIds.has(attributes.aedId)),
  });
}

export function aedState(aed, time) {
  if (aed.status !== "functional") return aed.status ?? "inactive";
  return isOpenAt(aed.openingHours, time) ? "open" : "closed";
}

function toGraphic(aed, time, oid) {
  return new Graphic({
    geometry: { type: "point", longitude: aed.lng, latitude: aed.lat },
    attributes: {
      oid,
      aedId: aed.id,
      name: aed.name ?? "AED",
      address: aed.address ?? "",
      openingHours: aed.openingHours ?? "",
      access: aed.access ?? "",
      source: aed.source ?? "",
      status: aed.status ?? "",
      state: aedState(aed, time),
    },
  });
}

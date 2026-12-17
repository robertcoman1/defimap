import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import Graphic from "@arcgis/core/Graphic";

const renderer = {
  type: "simple",
  symbol: { type: "simple-marker", color: "#16a34a", size: 10, outline: { color: "white", width: 1.5 } },
};

const fields = [
  { name: "oid", type: "oid" },
  { name: "aedId", type: "string" },
  { name: "name", type: "string" },
  { name: "address", type: "string" },
  { name: "openingHours", type: "string" },
  { name: "access", type: "string" },
  { name: "source", type: "string" },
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

export async function syncAedLayer(layer, aeds) {
  const { features } = await layer.queryFeatures({ where: "1=1", outFields: ["oid", "aedId"], returnGeometry: false });
  const existingIds = new Map(features.map(({ attributes }) => [attributes.aedId, attributes.oid]));
  const located = aeds.filter((aed) => Number.isFinite(aed.lat) && Number.isFinite(aed.lng));
  const keptIds = new Set(located.map((aed) => aed.id));
  const graphics = located.map((aed) => toGraphic(aed, existingIds.get(aed.id)));

  await layer.applyEdits({
    addFeatures: graphics.filter((graphic) => graphic.attributes.oid == null),
    updateFeatures: graphics.filter((graphic) => graphic.attributes.oid != null),
    deleteFeatures: features.filter(({ attributes }) => !keptIds.has(attributes.aedId)),
  });
}

function toGraphic(aed, oid) {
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
    },
  });
}

import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import Graphic from "@arcgis/core/Graphic";
import ActionButton from "@arcgis/core/support/actions/ActionButton";
import { isOpenAt } from "../analysis/openingHours";

export const ROUTE_ACTION = "route-here";
export const REPORT_ACTION = "report";

const STATUS_LABELS = {
  functional: "Funcțional",
  maintenance: "În mentenanță",
  defect: "Defect",
  inactive: "Inactiv",
};

const ACCESS_LABELS = { public: "Public", restricted: "Restricționat" };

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
  { name: "indoor", type: "string" },
  { name: "status", type: "string" },
  { name: "state", type: "string" },
  { name: "openLabel", type: "string" },
  { name: "updatedAt", type: "string" },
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
      outFields: ["*"],
      content: ({ graphic }) => popupContent(graphic.attributes),
      overwriteActions: true,
      actions: [
        new ActionButton({ id: ROUTE_ACTION, title: "Rută până aici", icon: "walking" }),
        new ActionButton({ id: REPORT_ACTION, title: "Raportează o problemă", icon: "exclamation-mark-triangle" }),
      ],
    },
  });
}

export async function syncAedLayer(layer, aeds, time, isNow) {
  const { features } = await layer.queryFeatures({ where: "1=1", outFields: ["oid", "aedId"], returnGeometry: false });
  const existingIds = new Map(features.map(({ attributes }) => [attributes.aedId, attributes.oid]));
  const located = aeds.filter((aed) => Number.isFinite(aed.lat) && Number.isFinite(aed.lng));
  const keptIds = new Set(located.map((aed) => aed.id));
  const graphics = located.map((aed) => toGraphic(aed, time, isNow, existingIds.get(aed.id)));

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

function toGraphic(aed, time, isNow, oid) {
  const open = isOpenAt(aed.openingHours, time);
  const when = isNow ? "acum" : `la ${time.getHours()}:00`;
  return new Graphic({
    geometry: { type: "point", longitude: aed.lng, latitude: aed.lat },
    attributes: {
      oid,
      aedId: aed.id,
      name: aed.name ?? "AED",
      address: aed.address ?? "",
      openingHours: aed.openingHours ?? "",
      access: aed.access ?? "",
      indoor: aed.indoor == null ? "" : aed.indoor ? "Interior" : "Exterior",
      status: aed.status ?? "",
      state: aedState(aed, time),
      openLabel: `${open ? "Deschis" : "Închis"} ${when}`,
      updatedAt: formatDate(aed.updatedAt),
    },
  });
}

function popupContent(attributes) {
  const rows = [
    ["Adresă", attributes.address],
    ["Program", attributes.openingHours || "necunoscut"],
    ["Disponibil", attributes.openLabel],
    ["Acces", ACCESS_LABELS[attributes.access] ?? attributes.access],
    ["Amplasare", attributes.indoor],
    ["Status", STATUS_LABELS[attributes.status] ?? attributes.status],
    ["Ultima actualizare", attributes.updatedAt || "necunoscută"],
  ];
  const list = document.createElement("dl");
  list.className = "aed-popup";
  for (const [label, value] of rows) {
    if (!value) continue;
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = value;
    list.append(term, detail);
  }
  return list;
}

function formatDate(value) {
  const date = value?.toDate?.() ?? (value ? new Date(value) : null);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("ro-RO") : "";
}

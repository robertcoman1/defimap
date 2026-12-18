import {
  addDoc,
  collection,
  doc,
  GeoPoint,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../lib/firebase";

const aeds = collection(db, "aeds");
const BATCH_LIMIT = 500;

export async function getAvailableAeds() {
  if (isFirebaseConfigured) {
    const snapshot = await getDocs(query(aeds, where("status", "==", "functional")));
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => ({ id: d.id, ...fromFirestore(d.data()) }));
    }
  }
  return loadInitialAeds();
}

export async function getAed(aedId) {
  if (isFirebaseConfigured) {
    const snapshot = await getDoc(doc(db, "aeds", aedId));
    if (snapshot.exists()) return { id: snapshot.id, ...fromFirestore(snapshot.data()) };
  }
  return (await loadInitialAeds()).find((aed) => aed.id === aedId) ?? null;
}

// Firestore is the source of truth; the initial GeoJSON is shown until the first import fills it.
export function watchAeds(onChange) {
  let stopped = false;
  const showInitialAeds = () => loadInitialAeds().then((initial) => !stopped && onChange(initial));

  if (!isFirebaseConfigured) {
    showInitialAeds();
    return () => { stopped = true; };
  }
  const unsubscribe = onSnapshot(
    aeds,
    (snapshot) => {
      if (snapshot.empty) showInitialAeds();
      else onChange(snapshot.docs.map((d) => ({ id: d.id, ...fromFirestore(d.data()) })));
    },
    showInitialAeds,
  );
  return () => {
    stopped = true;
    unsubscribe();
  };
}

export async function updateAed(aedId, changes) {
  await updateDoc(doc(db, "aeds", aedId), { ...changes, updatedAt: serverTimestamp() });
}

// Creates only the missing AEDs, so a second run does not overwrite edits made in the app.
export async function importInitialAeds() {
  const existingIds = new Set((await getDocs(aeds)).docs.map((d) => d.id));
  const missing = (await loadInitialAeds()).filter((aed) => !existingIds.has(aed.id));
  for (let start = 0; start < missing.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const aed of missing.slice(start, start + BATCH_LIMIT)) {
      batch.set(doc(db, "aeds", aed.id), toFirestore(aed));
    }
    await batch.commit();
  }
  return { created: missing.length, skipped: existingIds.size };
}

export async function createReport(report) {
  return addDoc(collection(db, "reports"), {
    ...report,
    status: "pending",
    reviewedBy: null,
    createdAt: serverTimestamp(),
  });
}

export async function loadInitialAeds() {
  const response = await fetch("/data/aed_initial.geojson");
  const geojson = await response.json();
  return geojson.features.map(({ properties, geometry }) => ({
    id: initialAedId(properties),
    name: properties.name,
    address: properties.address,
    openingHours: properties.opening_hours,
    access: properties.access,
    indoor: properties.indoor,
    source: properties.source,
    osmId: properties.osm_id ?? null,
    status: "functional",
    lng: geometry.coordinates[0],
    lat: geometry.coordinates[1],
  }));
}

export function toGeoPoint({ lat, lng }) {
  return new GeoPoint(lat, lng);
}

// Firestore IDs cannot contain "/", so "node/123" becomes "node-123".
function initialAedId(properties) {
  if (properties.osm_id) return properties.osm_id.replace("/", "-");
  const slug = properties.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `manual-${slug.replace(/^-|-$/g, "")}`;
}

function toFirestore(aed) {
  return {
    name: aed.name,
    location: toGeoPoint(aed),
    address: aed.address ?? "",
    openingHours: aed.openingHours ?? "",
    is247: aed.openingHours?.trim() === "24/7",
    access: aed.access ?? "public",
    indoor: Boolean(aed.indoor),
    status: aed.status,
    padsExpiry: null,
    batteryExpiry: null,
    ownerId: null,
    source: aed.source,
    osmId: aed.osmId,
    updatedAt: serverTimestamp(),
  };
}

function fromFirestore(data) {
  return { ...data, lat: data.location?.latitude, lng: data.location?.longitude };
}

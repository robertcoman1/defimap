import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../lib/firebase";

const aeds = collection(db, "aeds");

export async function getAvailableAeds() {
  if (isFirebaseConfigured) {
    const snapshot = await getDocs(query(aeds, where("status", "==", "functional")));
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => ({ id: d.id, ...fromFirestore(d.data()) }));
    }
  }
  return loadInitialAeds();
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

export async function createReport(report) {
  return addDoc(collection(db, "reports"), {
    ...report,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}

export async function loadInitialAeds() {
  const response = await fetch("/data/aed_initial.geojson");
  const geojson = await response.json();
  return geojson.features.map((feature, index) => ({
    id: feature.properties.osm_id ?? `initial-${index}`,
    name: feature.properties.name,
    address: feature.properties.address,
    openingHours: feature.properties.opening_hours,
    access: feature.properties.access,
    indoor: feature.properties.indoor,
    source: feature.properties.source,
    status: "functional",
    lng: feature.geometry.coordinates[0],
    lat: feature.geometry.coordinates[1],
  }));
}

function fromFirestore(data) {
  return { ...data, lat: data.location?.latitude, lng: data.location?.longitude };
}

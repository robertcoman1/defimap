import { useEffect, useRef, useState } from "react";
import AedMap from "../map/AedMap";
import { getAvailableAeds, watchAeds } from "../services/aedService";
import { openAedsAt } from "../analysis/openingHours";
import { loadGeometryOperators, nearestCandidates } from "../analysis/coverage";
import { shortestWalkingRoute } from "../analysis/routing";

export default function MapPage() {
  const mapRef = useRef(null);
  const [message, setMessage] = useState("");
  const [awaitingMapClick, setAwaitingMapClick] = useState(false);
  const [aeds, setAeds] = useState([]);

  const [now, setNow] = useState(() => new Date());

  useEffect(() => watchAeds(setAeds), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  async function findNearestAed(position) {
    setMessage("Caut cel mai apropiat AED...");
    await loadGeometryOperators();
    const openAeds = openAedsAt(await getAvailableAeds());
    const candidates = nearestCandidates(position, openAeds);
    if (!candidates.length) {
      setMessage("Niciun AED disponibil în apropiere. Sună la 112!");
      return;
    }
    try {
      const best = await shortestWalkingRoute(position, candidates);
      mapRef.current.showRoute(position, best.aed, best.geometry);
      setMessage(`${best.aed.name}: ~${Math.ceil(best.minutes)} min pe jos`);
    } catch {
      const nearest = candidates[0];
      mapRef.current.showRoute(position, nearest.aed);
      setMessage(`${nearest.aed.name}: ${Math.round(nearest.distance)} m în linie dreaptă (rutare indisponibilă)`);
    }
  }

  function startEmergency() {
    if (!navigator.geolocation) {
      askForMapClick();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => findNearestAed({ lat: coords.latitude, lng: coords.longitude }),
      askForMapClick,
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function askForMapClick() {
    setAwaitingMapClick(true);
    setMessage("Nu am putut obține poziția. Apasă pe hartă unde te afli.");
  }

  function handleMapClick(mapPoint) {
    if (!awaitingMapClick) return;
    setAwaitingMapClick(false);
    findNearestAed({ lat: mapPoint.latitude, lng: mapPoint.longitude });
  }

  return (
    <div className="map-page">
      <AedMap ref={mapRef} aeds={aeds} displayTime={now} onMapClick={handleMapClick} />
      {message && <div className="status">{message}</div>}
      <div className="emergency-bar">
        <button className="emergency" onClick={startEmergency}>Urgență – cel mai apropiat AED</button>
        <a className="call-112" href="tel:112">Sună la 112</a>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AedMap from "../map/AedMap";
import { REPORT_ACTION, ROUTE_ACTION } from "../map/aedLayer";
import AnalysisPanel from "../components/AnalysisPanel";
import { getAvailableAeds, watchAeds } from "../services/aedService";
import { loadPopulationCells } from "../services/referenceData";
import { availableAedsAt, openAedsAt } from "../analysis/openingHours";
import { distanceMeters, loadGeometryOperators, nearestCandidates } from "../analysis/coverage";
import { shortestWalkingRoute, solveWalkingRoute } from "../analysis/routing";
import { proposeAedLocations } from "../analysis/placement";
import { useCoverageAnalysis } from "../analysis/useCoverageAnalysis";

function startOfHour(date) {
  const hour = new Date(date);
  hour.setMinutes(0, 0, 0);
  return hour;
}

export default function MapPage() {
  const mapRef = useRef(null);
  const pendingPositionAction = useRef(null);
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [aeds, setAeds] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisTime, setAnalysisTime] = useState(() => startOfHour(new Date()));
  const [walkingMinutes, setWalkingMinutes] = useState(3);
  const [visibleLayers, setVisibleLayers] = useState({ coverage: true, uncovered: true, population: false, proposals: true });
  const [proposals, setProposals] = useState([]);
  const [placement, setPlacement] = useState({ running: false, message: "" });

  useEffect(() => watchAeds(setAeds), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const coverage = useCoverageAnalysis({ enabled: analysisOpen, aeds, time: analysisTime, walkingMinutes });
  const analysis = useMemo(
    () => ({ coverage: coverage.coverage, uncovered: coverage.uncovered, proposals: analysisOpen ? proposals : [] }),
    [coverage, proposals, analysisOpen],
  );

  function withUserPosition(action) {
    const askForMapClick = () => {
      pendingPositionAction.current = action;
      setMessage("Nu am putut obține poziția. Apasă pe hartă unde te afli.");
    };
    if (!navigator.geolocation) {
      askForMapClick();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => action({ lat: coords.latitude, lng: coords.longitude }),
      askForMapClick,
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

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

  async function routeToAed(position, aed) {
    setMessage(`Calculez ruta până la ${aed.name}...`);
    try {
      const route = await solveWalkingRoute(position, aed);
      mapRef.current.showRoute(position, aed, route.geometry);
      setMessage(`${aed.name}: ~${Math.ceil(route.minutes)} min pe jos`);
    } catch {
      await loadGeometryOperators();
      mapRef.current.showRoute(position, aed);
      setMessage(`${aed.name}: ${Math.round(distanceMeters(position, aed))} m în linie dreaptă (rutare indisponibilă)`);
    }
  }

  const handlePopupAction = useCallback((actionId, aedId) => {
    const aed = aeds.find((candidate) => candidate.id === aedId);
    if (!aed) return;
    if (actionId === ROUTE_ACTION) withUserPosition((position) => routeToAed(position, aed));
    if (actionId === REPORT_ACTION) navigate(`/report/${encodeURIComponent(aedId)}`);
  }, [aeds, navigate]);

  function handleMapClick(mapPoint) {
    const action = pendingPositionAction.current;
    if (!action) return;
    pendingPositionAction.current = null;
    action({ lat: mapPoint.latitude, lng: mapPoint.longitude });
  }

  function changeAnalysisParameters(update) {
    return (value) => {
      update(value);
      setProposals([]);
      setPlacement({ running: false, message: "" });
    };
  }

  async function runPlacement(count) {
    setPlacement({ running: true, message: "" });
    try {
      const cells = await loadPopulationCells();
      if (!cells.length) {
        setPlacement({ running: false, message: "Gridul de populație lipsește (population_grid.geojson e gol)." });
        return;
      }
      const result = await proposeAedLocations({
        cells,
        openAeds: availableAedsAt(aeds, analysisTime),
        count,
        walkingMinutes,
      });
      const gained = result.proposals.reduce((sum, proposal) => sum + proposal.newlyCovered, 0);
      const percent = (value) => ((100 * value) / result.totalPopulation).toFixed(1);
      setProposals(result.proposals);
      setPlacement({
        running: false,
        message: result.proposals.length
          ? `${result.proposals.length} locații propuse. Populație acoperită: ${percent(result.alreadyCovered)}% → ${percent(result.alreadyCovered + gained)}%.`
          : "Orașul este acoperit integral.",
      });
    } catch (error) {
      console.error(error);
      setPlacement({ running: false, message: "Calculul a eșuat." });
    }
  }

  return (
    <div className="map-page">
      <AedMap
        ref={mapRef}
        aeds={aeds}
        displayTime={analysisOpen ? analysisTime : now}
        isNow={!analysisOpen}
        analysis={analysis}
        visibleLayers={visibleLayers}
        onMapClick={handleMapClick}
        onPopupAction={handlePopupAction}
      />
      <button className="analysis-toggle" onClick={() => setAnalysisOpen(!analysisOpen)}>
        {analysisOpen ? "Închide analiza" : "Mod analiză"}
      </button>
      {analysisOpen && (
        <AnalysisPanel
          time={analysisTime}
          onTimeChange={changeAnalysisParameters(setAnalysisTime)}
          walkingMinutes={walkingMinutes}
          onWalkingMinutesChange={changeAnalysisParameters(setWalkingMinutes)}
          visibleLayers={visibleLayers}
          onVisibleLayersChange={setVisibleLayers}
          coverage={coverage}
          placement={placement}
          onRunPlacement={runPlacement}
        />
      )}
      {message && <div className="status">{message}</div>}
      <div className="emergency-bar">
        <button className="emergency" onClick={() => withUserPosition(findNearestAed)}>Urgență – cel mai apropiat AED</button>
        <a className="call-112" href="tel:112">Sună la 112</a>
      </div>
    </div>
  );
}

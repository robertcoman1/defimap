import { useEffect, useState } from "react";
import { availableAedsAt } from "./openingHours";
import { loadGeometryOperators, totalCoverage, uncoveredArea } from "./coverage";
import { loadCityBoundary } from "../services/referenceData";

const EMPTY = { coverage: null, uncovered: null, availableCount: 0, hasCityBoundary: true };

export function useCoverageAnalysis({ enabled, aeds, time, walkingMinutes }) {
  const [result, setResult] = useState(EMPTY);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      await loadGeometryOperators();
      const available = availableAedsAt(aeds, time);
      const coverage = totalCoverage(available, walkingMinutes);
      const cityBoundary = await loadCityBoundary();
      if (cancelled) return;
      setResult({
        coverage,
        uncovered: uncoveredArea(cityBoundary, coverage),
        availableCount: available.length,
        hasCityBoundary: Boolean(cityBoundary),
      });
    })();
    return () => { cancelled = true; };
  }, [enabled, aeds, time, walkingMinutes]);

  return enabled ? result : EMPTY;
}

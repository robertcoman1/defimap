import { useState } from "react";
import HourSlider from "./HourSlider";

const LAYER_OPTIONS = [
  ["coverage", "Zone de acoperire"],
  ["uncovered", "Zone descoperite"],
  ["population", "Populație"],
  ["proposals", "Locații propuse"],
];

export default function AnalysisPanel({
  time,
  onTimeChange,
  walkingMinutes,
  onWalkingMinutesChange,
  visibleLayers,
  onVisibleLayersChange,
  coverage,
  placement,
  onRunPlacement,
}) {
  const [count, setCount] = useState(5);
  const toggleLayer = (key) => onVisibleLayersChange({ ...visibleLayers, [key]: !visibleLayers[key] });
  const countIsValid = Number.isInteger(count) && count >= 1 && count <= 50;

  return (
    <aside className="analysis-panel">
      <h3>Mod analiză</h3>

      <fieldset>
        <legend>Straturi</legend>
        {LAYER_OPTIONS.map(([key, label]) => (
          <label key={key}>
            <input type="checkbox" checked={visibleLayers[key]} onChange={() => toggleLayer(key)} />
            {label}
          </label>
        ))}
      </fieldset>

      <label>
        Rază de acoperire:{" "}
        <select value={walkingMinutes} onChange={(e) => onWalkingMinutesChange(Number(e.target.value))}>
          <option value={2}>2 minute de mers (160 m)</option>
          <option value={3}>3 minute de mers (240 m)</option>
        </select>
      </label>

      <div>
        <strong>Ora analizată</strong>
        <HourSlider value={time} onChange={onTimeChange} />
        <p className="hint">{coverage.availableCount} AED-uri disponibile la {time.getHours()}:00</p>
        {!coverage.hasCityBoundary && (
          <p className="hint warning">Zonele descoperite au nevoie de sectoare.geojson (fișierul e gol).</p>
        )}
      </div>

      <form
        className="placement"
        onSubmit={(event) => {
          event.preventDefault();
          if (countIsValid) onRunPlacement(count);
        }}
      >
        <strong>Plasare optimă</strong>
        <label>
          AED-uri noi:{" "}
          <input type="number" min={1} max={50} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <button type="submit" disabled={!countIsValid || placement.running}>
          {placement.running ? "Se calculează..." : "Propune locații"}
        </button>
        {placement.message && <p className="hint">{placement.message}</p>}
      </form>
    </aside>
  );
}

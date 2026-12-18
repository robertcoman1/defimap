import { useState } from "react";
import { importInitialAeds } from "../services/aedService";

export default function AdminPage() {
  const [importState, setImportState] = useState({ running: false, message: "" });

  async function runImport() {
    setImportState({ running: true, message: "" });
    try {
      const { created, skipped } = await importInitialAeds();
      setImportState({ running: false, message: `${created} AED-uri importate, ${skipped} existau deja.` });
    } catch (error) {
      setImportState({ running: false, message: `Importul a eșuat: ${error.message}` });
    }
  }

  return (
    <div className="page">
      <h2>Panou admin</h2>
      <section>
        <h3>Date inițiale</h3>
        <p>Copiază AED-urile din aed_initial.geojson în Firestore. AED-urile existente nu se modifică.</p>
        <button onClick={runImport} disabled={importState.running}>
          {importState.running ? "Se importă..." : "Importă AED-urile inițiale"}
        </button>
        {importState.message && <p>{importState.message}</p>}
      </section>
    </div>
  );
}

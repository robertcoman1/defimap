# DefiMap

DefiMap shows the AEDs (defibrillators) in Bucharest and finds the nearest open AED in an emergency.
Stack: React + Vite, ArcGIS Maps SDK for JavaScript (`@arcgis/core`), Firebase (Auth, Firestore, Hosting).

## Prerequisites

- Node.js 20 or later
- Firebase CLI: `npm i -g firebase-tools`
- A free ArcGIS Location Platform account: https://location.arcgis.com
- A Firebase project on the Spark plan: https://console.firebase.google.com

## Setup

1. Install the dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values.
3. ArcGIS: create an API key with the **Basemap styles** and **Routing** privileges. Set `VITE_ARCGIS_API_KEY`.
4. Firebase console:
   - Add a **Web app** and copy its config into `VITE_FIREBASE_*`.
   - Authentication: enable **Email/Password** and **Google**.
   - Firestore: create the database (region `eur3`).
5. Link the CLI to the project: `firebase login`, then `firebase use --add` (this updates `.firebaserc`).
6. Deploy the rules and indexes: `firebase deploy --only firestore`
7. Start the app: `./start.sh` (or `npm run dev`), then open http://localhost:5173

To make a user an admin, open Firestore and set `users/{uid}.role` to `admin`.

Import the AEDs once: sign in as an admin, open **Admin**, and click **Importă AED-urile inițiale**. The import creates only the missing AEDs (document ID `node-<osm id>` or `manual-<name>`), so you can run it again after `npm run data:aeds`.

Report photos are resized in the browser and saved in the report as a small JPEG data URL (`photoUrl`), because Firebase Storage needs the paid Blaze plan.

## Scripts

| Command | Action |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Build to `dist/` |
| `npm run lint` | Run oxlint |
| `npm run data:aeds` | Rebuild `public/data/aed_initial.geojson` from OpenStreetMap (Lidl stores + AED nodes) and `scripts/manual_aeds.geojson` |
| `npm run data:sectors` | Rebuild `public/data/sectoare.geojson` (the 6 sectors) from OpenStreetMap |
| `npm run data:population -- <file.tif>` | Rebuild `public/data/population_grid.geojson` (250 m cells, `population` and `sector` fields) from a population GeoTIFF |
| `npm run emulators` | Start the local Auth + Firestore emulators (set `VITE_USE_FIREBASE_EMULATORS=true`) |
| `npm run deploy` | Build and deploy to Firebase Hosting |

## Structure

```
public/data/          aed_initial, population_grid, sectoare (GeoJSON, served by Hosting)
scripts/              data build script + manual DSU / Red Cross AED locations
src/lib/              Firebase and ArcGIS configuration
src/context/          authentication and roles (user / owner / admin)
src/services/         Firestore access (aeds, reports), GeoJSON reference data (population grid, sectors)
src/map/              ArcGIS map component, AED layer (status colours, popup, actions)
src/analysis/         opening hours, coverage (buffer, union, uncovered zones), walking route, placement Web Worker
src/components/       nav bar, protected route, analysis panel, hour slider
src/pages/            map + emergency button + analysis mode, login / register, placeholders for the other pages
firestore.rules       role and owner checks for every write
```

## Data to complete

- `scripts/manual_aeds.geojson`: check the coordinates and add the remaining metro stations, then run `npm run data:aeds`.

## Data sources

- `sectoare.geojson`: OpenStreetMap boundary relations `Sector 1` to `Sector 6` (ODbL).
- `population_grid.geojson`: GHSL GHS-POP 2025, 3 arc-second WGS84 tile `R5_C21` (EU JRC, CC BY 4.0), summed into 250 m cells and clipped to the sectors.
  Download: https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_3ss/V1-0/tiles/

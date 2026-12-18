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

## Scripts

| Command | Action |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Build to `dist/` |
| `npm run lint` | Run oxlint |
| `npm run data:aeds` | Rebuild `public/data/aed_initial.geojson` from OpenStreetMap (Lidl stores + AED nodes) and `scripts/manual_aeds.geojson` |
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
- `public/data/population_grid.geojson`: export a 250 m grid from WorldPop with a `population` field.
- `public/data/sectoare.geojson`: add the 6 sector polygons.

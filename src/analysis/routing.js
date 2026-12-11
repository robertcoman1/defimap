import Graphic from "@arcgis/core/Graphic";
import FeatureSet from "@arcgis/core/rest/support/FeatureSet";
import RouteParameters from "@arcgis/core/rest/support/RouteParameters";
import * as route from "@arcgis/core/rest/route";
import { fetchServiceDescription } from "@arcgis/core/rest/networkService";
import { ROUTE_SERVICE_URL } from "../lib/arcgis";
import { toPoint } from "./coverage";

let walkingTravelMode;

async function getWalkingTravelMode() {
  if (walkingTravelMode) return walkingTravelMode;
  const description = await fetchServiceDescription(ROUTE_SERVICE_URL);
  walkingTravelMode = description.supportedTravelModes.find((mode) => mode.name === "Walking Time");
  return walkingTravelMode;
}

export async function solveWalkingRoute(from, to) {
  const params = new RouteParameters({
    stops: new FeatureSet({
      features: [new Graphic({ geometry: toPoint(from) }), new Graphic({ geometry: toPoint(to) })],
    }),
    travelMode: await getWalkingTravelMode(),
    returnDirections: false,
    outSpatialReference: { wkid: 4326 },
  });
  const result = await route.solve(ROUTE_SERVICE_URL, params);
  const solved = result.routeResults[0].route;
  return { geometry: solved.geometry, minutes: solved.attributes.Total_WalkTime ?? solved.attributes.Total_TravelTime };
}

export async function shortestWalkingRoute(from, candidates) {
  const routes = await Promise.all(
    candidates.map(async ({ aed }) => ({ aed, ...(await solveWalkingRoute(from, aed)) })),
  );
  return routes.sort((a, b) => a.minutes - b.minutes)[0];
}

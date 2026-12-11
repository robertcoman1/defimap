import esriConfig from "@arcgis/core/config";

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

export const ROUTE_SERVICE_URL =
  "https://route-api.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World";

export const BUCHAREST_CENTER = [26.1025, 44.4268];

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import Search from "@arcgis/core/widgets/Search";
import Locate from "@arcgis/core/widgets/Locate";
import Legend from "@arcgis/core/widgets/Legend";
import Expand from "@arcgis/core/widgets/Expand";
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils";
import { BUCHAREST_CENTER } from "../lib/arcgis";
import { POPULATION_GRID_URL } from "../services/referenceData";
import { createAedLayer, syncAedLayer } from "./aedLayer";

const populationRenderer = {
  type: "simple",
  symbol: { type: "simple-fill", outline: { width: 0 } },
  visualVariables: [{
    type: "color",
    field: "population",
    stops: [
      { value: 0, color: [255, 255, 204, 0.1] },
      { value: 300, color: [253, 141, 60, 0.45] },
      { value: 1500, color: [189, 0, 38, 0.7] },
    ],
  }],
};

const coverageSymbol = { type: "simple-fill", color: [22, 163, 74, 0.25], outline: { color: [22, 163, 74, 0.8], width: 1 } };
const uncoveredSymbol = { type: "simple-fill", color: [220, 38, 38, 0.2], outline: { width: 0 } };
const proposalSymbol = { type: "simple-marker", style: "diamond", color: "#7c3aed", size: 16, outline: { color: "white", width: 2 } };

const AedMap = forwardRef(function AedMap(
  { aeds, displayTime, isNow, analysis, visibleLayers, onMapClick, onPopupAction },
  ref,
) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const layersRef = useRef(null);
  const syncQueue = useRef(Promise.resolve());
  const callbacks = useRef({ onMapClick, onPopupAction });

  useEffect(() => {
    callbacks.current = { onMapClick, onPopupAction };
  }, [onMapClick, onPopupAction]);

  useEffect(() => {
    const layers = {
      population: new GeoJSONLayer({
        url: POPULATION_GRID_URL,
        title: "Populație",
        renderer: populationRenderer,
        visible: false,
        legendEnabled: false,
      }),
      analysis: new GraphicsLayer({ title: "Analiză" }),
      aeds: createAedLayer(),
      overlay: new GraphicsLayer(),
    };
    const map = new Map({ basemap: "arcgis/streets", layers: Object.values(layers) });
    const view = new MapView({ container: containerRef.current, map, center: BUCHAREST_CENTER, zoom: 12 });

    view.ui.add(new Search({ view }), "top-right");
    view.ui.add(new Locate({ view }), "top-left");
    view.ui.add(new Expand({
      view,
      content: new Legend({ view, layerInfos: [{ layer: layers.aeds, title: "AED-uri" }] }),
      expandTooltip: "Legendă",
    }), "bottom-right");

    const handles = [
      view.on("click", (event) => callbacks.current.onMapClick?.(event.mapPoint)),
      reactiveUtils.on(() => view.popup, "trigger-action", ({ action }) => {
        const aedId = view.popup.selectedFeature?.attributes?.aedId;
        if (aedId) callbacks.current.onPopupAction?.(action.id, aedId);
      }),
    ];

    viewRef.current = view;
    layersRef.current = layers;
    return () => {
      handles.forEach((handle) => handle.remove());
      view.destroy();
    };
  }, []);

  useEffect(() => {
    const layer = layersRef.current.aeds;
    syncQueue.current = syncQueue.current
      .then(() => syncAedLayer(layer, aeds, displayTime, isNow))
      .catch((error) => {
        if (!layer.destroyed) console.error("AED layer update failed", error);
      });
  }, [aeds, displayTime, isNow]);

  useEffect(() => {
    layersRef.current.population.visible = visibleLayers.population;
  }, [visibleLayers.population]);

  useEffect(() => {
    const layer = layersRef.current.analysis;
    layer.removeAll();
    if (visibleLayers.uncovered && analysis.uncovered) {
      layer.add(new Graphic({ geometry: analysis.uncovered, symbol: uncoveredSymbol }));
    }
    if (visibleLayers.coverage && analysis.coverage) {
      layer.add(new Graphic({ geometry: analysis.coverage, symbol: coverageSymbol }));
    }
    if (visibleLayers.proposals) {
      analysis.proposals.forEach((proposal, index) => layer.add(new Graphic({
        geometry: { type: "point", longitude: proposal.lng, latitude: proposal.lat },
        symbol: proposalSymbol,
        attributes: { rank: index + 1, newlyCovered: Math.round(proposal.newlyCovered) },
        popupTemplate: {
          title: "Locație propusă #{rank}",
          content: "Populație nou acoperită: {newlyCovered} persoane",
        },
      })));
    }
  }, [analysis, visibleLayers]);

  useImperativeHandle(ref, () => ({
    showRoute(from, aed, routeGeometry) {
      const overlay = layersRef.current.overlay;
      overlay.removeAll();
      overlay.add(new Graphic({
        geometry: { type: "point", longitude: from.lng, latitude: from.lat },
        symbol: { type: "simple-marker", color: "#2563eb", size: 12 },
      }));
      overlay.add(new Graphic({
        geometry: { type: "point", longitude: aed.lng, latitude: aed.lat },
        symbol: { type: "simple-marker", color: "#dc2626", size: 14 },
      }));
      if (routeGeometry) {
        overlay.add(new Graphic({
          geometry: routeGeometry,
          symbol: { type: "simple-line", color: "#2563eb", width: 4 },
        }));
      }
      viewRef.current?.closePopup();
      viewRef.current?.goTo(overlay.graphics.toArray());
    },
    clearOverlay() {
      layersRef.current?.overlay.removeAll();
    },
  }));

  return <div ref={containerRef} className="map" />;
});

export default AedMap;

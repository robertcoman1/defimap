import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import Search from "@arcgis/core/widgets/Search";
import Locate from "@arcgis/core/widgets/Locate";
import Legend from "@arcgis/core/widgets/Legend";
import Expand from "@arcgis/core/widgets/Expand";
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils";
import { BUCHAREST_CENTER } from "../lib/arcgis";
import { createAedLayer, syncAedLayer } from "./aedLayer";

const AedMap = forwardRef(function AedMap({ aeds, displayTime, isNow, onMapClick, onPopupAction }, ref) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const overlayRef = useRef(null);
  const aedLayerRef = useRef(null);
  const syncQueue = useRef(Promise.resolve());
  const callbacks = useRef({ onMapClick, onPopupAction });

  useEffect(() => {
    callbacks.current = { onMapClick, onPopupAction };
  }, [onMapClick, onPopupAction]);

  useEffect(() => {
    const aedLayer = createAedLayer();
    overlayRef.current = new GraphicsLayer();
    const map = new Map({ basemap: "arcgis/streets", layers: [aedLayer, overlayRef.current] });
    const view = new MapView({ container: containerRef.current, map, center: BUCHAREST_CENTER, zoom: 12 });

    view.ui.add(new Search({ view }), "top-right");
    view.ui.add(new Locate({ view }), "top-left");
    view.ui.add(new Expand({
      view,
      content: new Legend({ view, layerInfos: [{ layer: aedLayer, title: "AED-uri" }] }),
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
    aedLayerRef.current = aedLayer;
    return () => {
      handles.forEach((handle) => handle.remove());
      view.destroy();
    };
  }, []);

  useEffect(() => {
    const layer = aedLayerRef.current;
    syncQueue.current = syncQueue.current
      .then(() => syncAedLayer(layer, aeds, displayTime, isNow))
      .catch((error) => {
        if (!layer.destroyed) console.error("AED layer update failed", error);
      });
  }, [aeds, displayTime, isNow]);

  useImperativeHandle(ref, () => ({
    showRoute(from, aed, routeGeometry) {
      const overlay = overlayRef.current;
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
      overlayRef.current?.removeAll();
    },
  }));

  return <div ref={containerRef} className="map" />;
});

export default AedMap;

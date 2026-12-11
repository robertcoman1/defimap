import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import Search from "@arcgis/core/widgets/Search";
import Locate from "@arcgis/core/widgets/Locate";
import { BUCHAREST_CENTER } from "../lib/arcgis";

const aedPopup = {
  title: "{name}",
  content: `
    <b>Adresă:</b> {address}<br/>
    <b>Program:</b> {opening_hours}<br/>
    <b>Acces:</b> {access}<br/>
    <b>Sursă:</b> {source}`,
};

const aedRenderer = {
  type: "simple",
  symbol: { type: "simple-marker", color: "#16a34a", size: 10, outline: { color: "white", width: 1.5 } },
};

const AedMap = forwardRef(function AedMap({ onMapClick }, ref) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const overlayRef = useRef(null);
  const onMapClickRef = useRef(onMapClick);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    const aedLayer = new GeoJSONLayer({
      url: "/data/aed_initial.geojson",
      title: "AED-uri",
      popupTemplate: aedPopup,
      renderer: aedRenderer,
    });
    overlayRef.current = new GraphicsLayer();
    const map = new Map({ basemap: "arcgis/streets", layers: [aedLayer, overlayRef.current] });
    const view = new MapView({ container: containerRef.current, map, center: BUCHAREST_CENTER, zoom: 12 });

    view.ui.add(new Search({ view }), "top-right");
    view.ui.add(new Locate({ view }), "top-left");
    const clickHandle = view.on("click", (event) => onMapClickRef.current?.(event.mapPoint));

    viewRef.current = view;
    return () => {
      clickHandle.remove();
      view.destroy();
    };
  }, []);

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
      viewRef.current?.goTo(overlay.graphics.toArray());
    },
    clearOverlay() {
      overlayRef.current?.removeAll();
    },
  }));

  return <div ref={containerRef} className="map" />;
});

export default AedMap;

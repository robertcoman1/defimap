import { useEffect, useRef } from "react";
import TimeSlider from "@arcgis/core/widgets/TimeSlider";
import * as reactiveUtils from "@arcgis/core/core/reactiveUtils";

const formatHour = (date) => `${String(date.getHours()).padStart(2, "0")}:00`;

export default function HourSlider({ value, onChange }) {
  const containerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const initialValue = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    // The widget removes its container on destroy, so it gets a node React does not own.
    const node = document.createElement("div");
    containerRef.current.appendChild(node);
    const start = new Date(initialValue.current);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23);

    const slider = new TimeSlider({
      container: node,
      mode: "instant",
      layout: "compact",
      fullTimeExtent: { start, end },
      timeExtent: { start: initialValue.current, end: initialValue.current },
      stops: { interval: { value: 1, unit: "hours" } },
      labelFormatFunction: (date, type, element) => {
        element.textContent = formatHour(Array.isArray(date) ? date[0] : date);
      },
    });
    const handle = reactiveUtils.watch(
      () => slider.timeExtent?.start,
      (selected) => selected && onChangeRef.current(new Date(selected)),
    );
    return () => {
      handle.remove();
      slider.destroy();
    };
  }, []);

  return <div ref={containerRef} className="hour-slider" />;
}

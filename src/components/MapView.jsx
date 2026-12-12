// src/components/MapView.jsx
import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const cx = (...a) => a.filter(Boolean).join(" ");
const ROUTE = [
  [34.718, 36.7],
  [34.725, 36.706],
  [34.73, 36.715],
  [34.735, 36.72],
  [34.742, 36.726],
];

function MapViewSync({ center, route }) {
  const map = useMap();
  useEffect(() => {
    if (Array.isArray(route) && route.length > 1) {
      map.fitBounds(route, { padding: [30, 30], maxZoom: 15 });
    } else {
      map.setView(center, 14);
    }
  }, [map, center, route]);
  return null;
}

export function MapView({ className, route = ROUTE, buses = [] }) {
  const safeRoute = Array.isArray(route)
    ? route.filter(
        (point) =>
          Array.isArray(point) &&
          point.length >= 2 &&
          Number.isFinite(Number(point[0])) &&
          Number.isFinite(Number(point[1])),
      )
    : [];

  const points = safeRoute.length ? safeRoute : ROUTE;
  const center = points[Math.floor(points.length / 2)] || ROUTE[0];
  const safeBuses = Array.isArray(buses)
    ? buses.filter(
        (bus) =>
          Array.isArray(bus?.pos) &&
          bus.pos.length >= 2 &&
          Number.isFinite(Number(bus.pos[0])) &&
          Number.isFinite(Number(bus.pos[1])),
      )
    : [];

  return (
    <div className={cx("isolate overflow-hidden rounded-xl", className)}>
      <MapContainer
        center={center}
        zoom={14}
        scrollWheelZoom={false}
        className="h-full w-full"
        style={{ minHeight: 260 }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline
          positions={points}
          pathOptions={{ color: "#5BC41F", weight: 5 }}
        />
        {points.map((p, i) => (
          <CircleMarker
            key={i}
            center={p}
            radius={6}
            pathOptions={{
              color: "#fff",
              fillColor: "#0E1F3B",
              fillOpacity: 1,
              weight: 2,
            }}
          />
        ))}
        {safeBuses.map((b) => (
          <CircleMarker
            key={b.id}
            center={b.pos}
            radius={10}
            pathOptions={{
              color: "#fff",
              fillColor: b.on ? "#7CF03A" : "#EF4444",
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Tooltip permanent direction="top">
              {b.plate || b.id}
            </Tooltip>
          </CircleMarker>
        ))}
        <MapViewSync center={center} route={points} />
      </MapContainer>
    </div>
  );
}

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const cx = (...a) => a.filter(Boolean).join(" ");
const HOMS = [34.7312, 36.7134];

function MapViewSync({ fitKey, points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) {
      map.fitBounds(points, { padding: [30, 30], maxZoom: 15 });
    } else {
      map.setView(points[0] || HOMS, 14);
    }
  }, [map, fitKey]);
  return null;
}

function ClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => onMapClick?.([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

export function MapView({ className, route = [], buses = [], onMapClick }) {
  const safeRoute = Array.isArray(route)
    ? route.filter(
        (point) =>
          Array.isArray(point) &&
          Number.isFinite(Number(point[0])) &&
          Number.isFinite(Number(point[1])),
      )
    : [];

  const safeBuses = Array.isArray(buses)
    ? buses.filter(
        (bus) =>
          Array.isArray(bus?.pos) &&
          Number.isFinite(Number(bus.pos[0])) &&
          Number.isFinite(Number(bus.pos[1])),
      )
    : [];

  const fitPoints = safeRoute.length ? safeRoute : safeBuses.map((b) => b.pos);
  const fitKey = safeRoute.length
    ? JSON.stringify(safeRoute)
    : safeBuses.length
      ? "buses"
      : "empty";

  return (
    <div className={cx("isolate overflow-hidden rounded-xl", className)}>
      <MapContainer
        center={HOMS}
        zoom={14}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline
          positions={safeRoute}
          pathOptions={{ color: "#5BC41F", weight: 5 }}
        />
        {safeRoute.map((p, i) => (
          <CircleMarker
            key={i}
            center={p}
            radius={5}
            pathOptions={{
              color: "#0F223D",
              fillColor: "#5BC41F",
              fillOpacity: 1,
              weight: 2,
            }}
          />
        ))}
        {safeBuses.map((bus) => (
          <CircleMarker
            key={bus.id}
            center={bus.pos}
            radius={8}
            pathOptions={{
              color: "#fff",
              fillColor: bus.on === false ? "#94A3B8" : "#0F223D",
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]}>
              باص {bus.id}
            </Tooltip>
          </CircleMarker>
        ))}
        <MapViewSync fitKey={fitKey} points={fitPoints} />
        <ClickHandler onMapClick={onMapClick} />
      </MapContainer>
    </div>
  );
}

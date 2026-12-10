"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import { pointColor, pointRadius, type LocationPoint } from "@/lib/analytics";

type Props = {
  points: LocationPoint[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onFlyTo?: (key: string) => void;
};

function FlyTo({ selected }: { selected: LocationPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (selected) map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 11), { duration: 0.8 });
  }, [selected, map]);
  return null;
}

export default function TicketMap({ points, selectedKey, onSelect }: Props) {
  const selected = points.find((p) => p.key === selectedKey) ?? null;
  const counts = points.map((p) => p.count).sort((a, b) => a - b);
  const center: [number, number] = selected ? [selected.lat, selected.lng] : points.length ? [points[0].lat, points[0].lng] : [-2.5, 118];

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <MapContainer center={center} zoom={points.length ? 6 : 5} scrollWheelZoom={false} className="h-[340px] w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FlyTo selected={selected} />
        {points.map((p) => (
          <CircleMarker
            key={p.key}
            center={[p.lat, p.lng]}
            radius={pointRadius(p.count)}
            pathOptions={{ color: pointColor(p.count, counts), fillColor: pointColor(p.count, counts), fillOpacity: 0.55, weight: 2 }}
            eventHandlers={{ click: () => onSelect(p.key) }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-semibold">{p.location}</p>
                <p>{p.count} tiket</p>
                <p>Terbanyak: {p.topService}</p>
                <button
                  type="button"
                  className="mt-2 underline"
                  onClick={() => onSelect(p.key)}
                >
                  Lihat tiket
                </button>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}

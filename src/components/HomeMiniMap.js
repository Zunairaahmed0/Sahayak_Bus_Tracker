import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const busDot = (color) => L.divIcon({
  className: '',
  html: `<div style="width:10px;height:10px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

const youDot = L.divIcon({
  className: '',
  html: `<div style="width:13px;height:13px;border-radius:50%;background:#1565C0;border:2.5px solid #fff;box-shadow:0 1px 8px rgba(21,101,192,0.65);"></div>`,
  iconSize: [13, 13],
  iconAnchor: [6, 6],
});

function Recenter({ pos }) {
  const map = useMap();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (pos) map.setView([pos.lat, pos.lng], 14); }, [pos]);
  return null;
}

export default function HomeMiniMap({ buses = [] }) {
  const [userPos, setUserPos] = useState(null);

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setUserPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {}
    );
  }, []);

  const center = userPos ? [userPos.lat, userPos.lng] : [18.5204, 73.8567];
  const liveBuses = buses.filter((b) => b.lat && b.lng);

  return (
    <MapContainer
      center={center}
      zoom={14}
      style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
      zoomControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      touchZoom={false}
      keyboard={false}
      attributionControl={false}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
      <Recenter pos={userPos} />
      {userPos && <Marker position={[userPos.lat, userPos.lng]} icon={youDot} />}
      {liveBuses.map((bus, i) => {
        const p = bus.passengers ?? 0;
        const c = p >= 30 ? '#E53935' : p >= 15 ? '#FF8F00' : '#2E7D32';
        return <Marker key={i} position={[bus.lat, bus.lng]} icon={busDot(c)} />;
      })}
    </MapContainer>
  );
}

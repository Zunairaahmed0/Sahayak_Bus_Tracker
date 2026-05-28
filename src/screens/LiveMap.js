import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Home, Map, Ticket, MessageCircle, Gift, MapPin, Navigation2, Clock, Users } from 'lucide-react';
import { listenToBuses, calculateETA } from '../firebase/config';
import { PMPML_BUS_STOPS } from '../constants/busStops';
import { PMPML_BUS_DEPOTS } from '../constants/busDepots';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const crowdColor  = (p) => p >= 30 ? '#E53935' : p >= 15 ? '#FF8F00' : '#2E7D32';
const crowdText   = (p) => p >= 30 ? 'High crowd' : p >= 15 ? 'Medium crowd' : 'Low crowd';
const crowdBg     = (p) => p >= 30 ? '#FFEBEE' : p >= 15 ? '#FFF3E0' : '#E8F5E9';

function fmtDist(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}
function walkMin(m) { return Math.max(1, Math.round(m / 80)); }

const busIcon = (bus) => {
  const p  = bus.passengers ?? null;
  const bg = p !== null ? crowdColor(p) : '#2E7D32';
  return L.divIcon({
    className: '',
    html: `<div style="
        width:48px; height:48px; border-radius:50%;
        background:${bg};
        display:flex; align-items:center; justify-content:center;
        font-size:22px; box-shadow:0 3px 10px rgba(0,0,0,0.3);
        border:2px solid rgba(255,255,255,0.7);
        position:relative;">
      🚌
      <span style="position:absolute;top:-6px;right:-6px;
        background:#FF8F00;color:#fff;font-size:8px;font-weight:900;
        padding:1px 5px;border-radius:999px;">LIVE</span>
    </div>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
    popupAnchor: [0, -28],
  });
};

const youIcon = L.divIcon({
  className: '',
  html: `<div style="position:relative;width:18px;height:18px;">
    <div style="position:absolute;inset:-8px;border-radius:50%;
      background:rgba(21,101,192,0.18);animation:pulse 2s infinite;"></div>
    <div style="width:18px;height:18px;border-radius:50%;
      background:#1565C0;border:3px solid #fff;
      box-shadow:0 2px 10px rgba(21,101,192,0.55);position:relative;z-index:1;"></div>
  </div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const stopIcon = (isNearest) => L.divIcon({
  className: '',
  html: isNearest
    ? `<div style="width:28px;height:28px;border-radius:50%;background:#1565C0;
        border:3px solid #fff;box-shadow:0 2px 10px rgba(21,101,192,0.5);
        display:flex;align-items:center;justify-content:center;font-size:13px;">🚏</div>`
    : `<div style="width:14px;height:14px;border-radius:50%;background:#42A5F5;
        border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,0.3);cursor:pointer;"></div>`,
  iconSize:   isNearest ? [28, 28] : [14, 14],
  iconAnchor: isNearest ? [14, 14] : [7, 7],
  popupAnchor: [0, isNearest ? -16 : -9],
});

const depotIcon = L.divIcon({
  className: '',
  html: `<div style="
      width:34px; height:34px; border-radius:8px;
      background:#E65100;
      display:flex; align-items:center; justify-content:center;
      font-size:17px; box-shadow:0 3px 8px rgba(230,81,0,0.45);
      border:2px solid #fff;">
    🏢
  </div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -20],
});

function DepotsLayer() {
  return (
    <>
      {PMPML_BUS_DEPOTS.map((depot, i) => (
        <Marker key={`depot${i}`} position={[depot.lat, depot.lng]} icon={depotIcon}>
          <Popup minWidth={185}>
            <div style={{ fontFamily: 'system-ui' }}>
              <div style={{ background: '#E65100', margin: '-12px -16px 10px', padding: '10px 14px', borderRadius: '8px 8px 0 0' }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: '#fff' }}>🏢 {depot.name}</div>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>PMPML Bus Depot</div>
              </div>
              <div style={{ fontSize: 11, color: '#666', lineHeight: 1.5 }}>{depot.address}</div>
            </div>
          </Popup>
        </Marker>
      ))}
    </>
  );
}

function BusStopsLayer({ nearestStop }) {
  const [visibleStops, setVisibleStops] = useState([]);
  const update = (map) => {
    if (map.getZoom() < 13) { setVisibleStops([]); return; }
    const b = map.getBounds();
    setVisibleStops(
      PMPML_BUS_STOPS
        .filter(s => s.lat >= b.getSouth() && s.lat <= b.getNorth() && s.lng >= b.getWest() && s.lng <= b.getEast())
        .slice(0, 300)
    );
  };
  const map = useMapEvents({ moveend: () => update(map), zoomend: () => update(map) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { update(map); }, []);

  return (
    <>
      {visibleStops.map((stop, i) => {
        const isNearest = nearestStop && stop.n === nearestStop.n;
        return (
          <Marker key={`s${i}`} position={[stop.lat, stop.lng]} icon={stopIcon(isNearest)}>
            <Popup>
              <div style={{ fontFamily: 'system-ui', minWidth: 160 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1A1A1A', marginBottom: 2 }}>
                  🚏 {stop.n}
                </div>
                <div style={{ fontSize: 11, color: '#888' }}>PMPML Bus Stop</div>
                {isNearest && (
                  <div style={{ color: '#1565C0', fontSize: 12, marginTop: 6, fontWeight: 700 }}>
                    ⭐ Nearest stop to you
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

function MapController({ buses, userPos }) {
  const map = useMap();
  const fitted = useRef(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fitted.current) return;
    const pts = [];
    if (userPos) pts.push([userPos.lat, userPos.lng]);
    buses.forEach(b => pts.push([b.lat, b.lng]));
    if (pts.length === 1) { map.setView(pts[0], 15); fitted.current = true; }
    else if (pts.length > 1) { map.fitBounds(L.latLngBounds(pts), { padding: [50, 50] }); fitted.current = true; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buses, userPos]);
  return null;
}

export default function LiveMapScreen({ setActiveTab }) {
  const [liveBuses, setLiveBuses]     = useState({});
  const [userPos, setUserPos]         = useState(null);
  const [connected, setConnected]     = useState(false);
  const [filter, setFilter]           = useState(0);
  const [nearestStop, setNearestStop] = useState(null);
  const [nearestDist, setNearestDist] = useState(null);
  const [panelOpen, setPanelOpen]     = useState(true);
  const filters = ['All', 'On Time', 'Delayed'];

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setUserPos({ lat, lng });
        let minD = Infinity, nearest = null;
        for (const stop of PMPML_BUS_STOPS) {
          const dlat = (stop.lat - lat) * 111000;
          const dlng = (stop.lng - lng) * 111000 * Math.cos(lat * Math.PI / 180);
          const d = Math.hypot(dlat, dlng);
          if (d < minD) { minD = d; nearest = stop; }
        }
        setNearestStop(nearest);
        setNearestDist(minD);
      },
      () => setUserPos({ lat: 18.5204, lng: 73.8567 })
    );
  }, []);

  useEffect(() => {
    const unsub = listenToBuses(data => { setLiveBuses(data || {}); setConnected(true); });
    return () => unsub();
  }, []);

  const activeBuses = Object.entries(liveBuses)
    .map(([id, bus]) => ({ id, ...bus }))
    .filter(b => b.status === 'active' && b.lat && b.lng && Date.now() - b.timestamp < 30000);

  const defaultCenter = userPos ? [userPos.lat, userPos.lng] : [18.5204, 73.8567];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* Header */}
      <div style={{ background: '#fff', padding: '48px 16px 0', zIndex: 1000, position: 'relative', boxShadow: '0 1px 0 #E0E0E0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <MapPin size={18} color='#2E7D32' />
          <span style={{ fontSize: 18, fontWeight: 700, flex: 1 }}>Live Bus Map</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, background: connected ? '#2E7D32' : '#9E9E9E', color: '#fff', padding: '4px 11px', borderRadius: 999, fontSize: 11, fontWeight: 800 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', display: 'inline-block', animation: connected ? 'pulse 1.5s infinite' : 'none' }} />
            {connected ? 'LIVE' : 'CONNECTING'}
          </span>
          <span style={{ fontSize: 13, color: '#888', fontWeight: 600 }}>{activeBuses.length} active</span>
        </div>
        <div style={{ display: 'flex', gap: 6, paddingBottom: 10 }}>
          {filters.map((f, i) => (
            <button key={f} onClick={() => setFilter(i)} style={{
              padding: '6px 14px', borderRadius: 999, fontSize: 12, cursor: 'pointer', fontWeight: i === filter ? 700 : 500,
              border: 'none',
              background: i === filter ? '#2E7D32' : '#F0F0F0',
              color:      i === filter ? '#fff'    : '#666',
              transition: 'all 0.15s',
            }}>
              {f}{i === 0 ? ` (${activeBuses.length})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Map */}
      <div style={{ flex: 1, position: 'relative', zIndex: 1 }}>
        <MapContainer center={defaultCenter} zoom={14} style={{ width: '100%', height: '100%' }} zoomControl={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController buses={activeBuses} userPos={userPos} />
          <DepotsLayer />
          <BusStopsLayer nearestStop={nearestStop} />

          {userPos && (
            <Marker position={[userPos.lat, userPos.lng]} icon={youIcon}>
              <Popup minWidth={140}>
                <div style={{ fontFamily: 'system-ui', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#1565C0', flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 700 }}>You are here</span>
                </div>
              </Popup>
            </Marker>
          )}

          {activeBuses.map(bus => {
            const eta  = userPos ? calculateETA(bus.lat, bus.lng, userPos.lat, userPos.lng, bus.speed) : null;
            const p    = bus.passengers ?? null;
            const cap  = bus.capacity || 40;
            const pct  = p !== null ? Math.min(100, Math.round((p / cap) * 100)) : null;
            const col  = p !== null ? crowdColor(p) : '#2E7D32';
            const bg   = p !== null ? crowdBg(p)    : '#E8F5E9';
            return (
              <Marker key={bus.id} position={[bus.lat, bus.lng]} icon={busIcon(bus)}>
                <Popup minWidth={195}>
                  <div style={{ fontFamily: 'system-ui, sans-serif' }}>
                    {/* Coloured header */}
                    <div style={{ background: col, margin: '-12px -16px 12px', padding: '10px 14px', borderRadius: '8px 8px 0 0' }}>
                      <div style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>Bus {bus.busNumber || bus.id}</div>
                      {p !== null && <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>{crowdText(p)}</div>}
                    </div>
                    {/* ETA */}
                    {eta !== null && (
                      <div style={{ textAlign: 'center', marginBottom: 10 }}>
                        <div style={{ fontSize: 28, fontWeight: 900, color: '#1565C0', lineHeight: 1 }}>{eta}</div>
                        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>min away</div>
                      </div>
                    )}
                    {/* Passenger bar */}
                    {pct !== null && (
                      <div style={{ marginBottom: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#888', marginBottom: 4 }}>
                          <span>{p} / {cap} passengers</span>
                          <span style={{ color: col, fontWeight: 700 }}>{pct}%</span>
                        </div>
                        <div style={{ height: 6, background: '#F0F0F0', borderRadius: 999, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: col, borderRadius: 999, transition: 'width 0.4s' }} />
                        </div>
                      </div>
                    )}
                    {/* Stats row */}
                    <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                      <div style={{ flex: 1, background: '#F5F5F5', borderRadius: 8, padding: '5px 8px', textAlign: 'center' }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{bus.speed || 0}</div>
                        <div style={{ fontSize: 10, color: '#888' }}>km/h</div>
                      </div>
                      <div style={{ flex: 1, background: bg, borderRadius: 8, padding: '5px 8px', textAlign: 'center' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: col }}>{p ?? '—'}</div>
                        <div style={{ fontSize: 10, color: '#888' }}>seated</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, color: '#aaa', display: 'flex', alignItems: 'center', gap: 3 }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#43A047', display: 'inline-block' }} />
                      Updated {Math.round((Date.now() - bus.timestamp) / 1000)}s ago
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {/* No buses overlay */}
        {activeBuses.length === 0 && connected && (
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: 'rgba(255,255,255,0.96)', padding: '20px 28px', borderRadius: 20, textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', zIndex: 1000 }}>
            <Navigation2 size={32} color='#9E9E9E' style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: '#555' }}>No active buses right now</div>
            <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Driver needs to start their route</div>
          </div>
        )}
      </div>

      {/* Bottom panel */}
      {panelOpen && (
        <div style={{ background: '#fff', boxShadow: '0 -4px 20px rgba(0,0,0,0.1)', paddingBottom: 80 }}>
          {/* Drag handle + dismiss */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 16px 0', position: 'relative' }}>
            <div style={{ width: 36, height: 4, background: '#E0E0E0', borderRadius: 999 }} />
            <button onClick={() => setPanelOpen(false)} style={{ position: 'absolute', right: 12, top: 4, background: 'none', border: 'none', fontSize: 18, color: '#9E9E9E', cursor: 'pointer', lineHeight: 1, padding: 4 }}>×</button>
          </div>

          <div style={{ padding: '10px 16px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Nearest stop */}
            {nearestStop && (
              <div style={{ background: '#E3F2FD', borderRadius: 14, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#1565C0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <MapPin size={16} color='#fff' />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 10, color: '#1565C0', fontWeight: 800, letterSpacing: 0.5, marginBottom: 2 }}>NEAREST STOP</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1A1A1A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nearestStop.n}</div>
                </div>
                {nearestDist !== null && (
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#1565C0' }}>{fmtDist(nearestDist)}</div>
                    <div style={{ fontSize: 10, color: '#888', display: 'flex', alignItems: 'center', gap: 3 }}>
                      <Clock size={9} /> {walkMin(nearestDist)} min walk
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bus ETAs */}
            {activeBuses.length > 0 ? (
              <div style={{ display: 'flex', gap: 10 }}>
                {activeBuses.slice(0, 2).map(bus => {
                  const eta = userPos ? calculateETA(bus.lat, bus.lng, userPos.lat, userPos.lng, bus.speed) : null;
                  const p   = bus.passengers ?? null;
                  const cap = bus.capacity || 40;
                  const col = p !== null ? crowdColor(p) : '#2E7D32';
                  const pct = p !== null ? Math.min(100, Math.round((p / cap) * 100)) : null;
                  return (
                    <div key={bus.id} style={{ flex: 1, background: '#F8F8F8', borderRadius: 14, padding: '12px 14px', border: '1px solid #F0F0F0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                        <div style={{ fontSize: 13, fontWeight: 800 }}>Bus {bus.busNumber}</div>
                        <div style={{ background: col, color: '#fff', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 999 }}>
                          {p !== null ? crowdText(p).split(' ')[0].toUpperCase() : 'LIVE'}
                        </div>
                      </div>
                      <div style={{ fontSize: 22, fontWeight: 900, color: '#1565C0', lineHeight: 1 }}>
                        {eta !== null ? eta : '—'}
                        <span style={{ fontSize: 12, fontWeight: 500, color: '#888', marginLeft: 3 }}>min</span>
                      </div>
                      {pct !== null && (
                        <div style={{ marginTop: 8 }}>
                          <div style={{ height: 4, background: '#E0E0E0', borderRadius: 999, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${pct}%`, background: col, borderRadius: 999 }} />
                          </div>
                          <div style={{ fontSize: 10, color: '#888', marginTop: 3, display: 'flex', alignItems: 'center', gap: 3 }}>
                            <Users size={9} /> {p}/{cap}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: '#9E9E9E', fontSize: 13, padding: '8px 0' }}>Waiting for buses to go live...</div>
            )}
          </div>
        </div>
      )}

      {/* Re-open panel button when dismissed */}
      {!panelOpen && (
        <div style={{ position: 'fixed', bottom: 72, left: '50%', transform: 'translateX(-50%)', zIndex: 1500 }}>
          <button onClick={() => setPanelOpen(true)} style={{ background: '#2E7D32', color: '#fff', border: 'none', borderRadius: 999, padding: '8px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(46,125,50,0.4)' }}>
            Show Info
          </button>
        </div>
      )}

      {/* Bottom nav */}
      <nav style={{ position: 'fixed', bottom: 0, width: 390, background: '#fff', display: 'flex', borderTop: '1px solid #E0E0E0', padding: '8px 0 16px', zIndex: 2000 }}>
        {[['home', Home, 'Home'],['map', Map, 'Live Map'],['tickets', Ticket, 'Tickets'],['chat', MessageCircle, 'Voice Chat'],['rewards', Gift, 'Rewards']].map(([id, Icon, label]) => {
          const isActive = id === 'map';
          return (
            <button key={id} onClick={() => setActiveTab(id)} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:3, cursor:'pointer', padding:'4px 0', border:'none', background:'none' }}>
              <div style={{ background: isActive ? '#E8F5E9' : 'transparent', borderRadius: 10, padding: '3px 12px', transition: 'background 0.2s' }}>
                <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} color={isActive ? '#2E7D32' : '#9E9E9E'} />
              </div>
              <span style={{ fontSize:10, color: isActive ? '#2E7D32' : '#9E9E9E', fontWeight: isActive ? 700 : 500 }}>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

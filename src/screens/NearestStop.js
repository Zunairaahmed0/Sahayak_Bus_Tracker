import React, { useState, useEffect } from 'react';
import { getNearestStops, formatDistance, getWalkTime } from '../constants/busStops';

export default function NearestStopScreen({ setActiveTab }) {
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [stops, setStops] = useState([]);
  const [userPos, setUserPos] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedStop, setSelectedStop] = useState(null);

  const findNearest = () => {
    setStatus('loading');
    setStops([]);
    setErrorMsg('');
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser.');
      setStatus('error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserPos({ lat: latitude, lng: longitude });
        const nearest = getNearestStops(latitude, longitude, 8);
        setStops(nearest);
        setStatus('done');
      },
      (err) => {
        setErrorMsg('Could not get your location. Please allow location access and try again.');
        setStatus('error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    findNearest();
  }, []);

  const openMaps = (stop) => {
    window.open(`https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lng}`, '_blank');
  };

  return (
    <div className="screen" style={{ background: '#F0F4F0' }}>
      {/* Header */}
      <div style={{
        background: 'var(--blue)',
        padding: '48px 16px 24px',
        display: 'flex', flexDirection: 'column', gap: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={() => setActiveTab('home')}
            style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 999, width: 36, height: 36, fontSize: 20, cursor: 'pointer', color: '#fff' }}
          >‹</button>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>📍 Nearest Bus Stops</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>
              5,598 real PMPML stops • Tap to open in Maps
            </div>
          </div>
        </div>

        {/* Your location card */}
        {userPos && (
          <div style={{
            background: 'rgba(255,255,255,0.15)', borderRadius: 12, padding: '10px 14px',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ fontSize: 20 }}>🎯</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>Your Location</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.8)' }}>
                {userPos.lat.toFixed(4)}, {userPos.lng.toFixed(4)}
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 30 }}>

        {/* Loading */}
        {status === 'loading' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, paddingTop: 40 }}>
            <div style={{ fontSize: 48 }}>📡</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Finding nearest stops...</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', textAlign: 'center' }}>
              Getting your GPS location and searching 5,598 PMPML stops
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  width: 10, height: 10, borderRadius: '50%',
                  background: 'var(--blue)', opacity: 0.4,
                  animation: `pulse 1s ease-in-out ${i * 0.2}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div style={{ background: 'var(--red-bg)', borderRadius: 16, padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>❌</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--red)', marginBottom: 6 }}>Location Error</div>
            <div style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 16, lineHeight: 1.5 }}>{errorMsg}</div>
            <button
              onClick={findNearest}
              style={{ background: 'var(--red)', color: '#fff', border: 'none', borderRadius: 999, padding: '12px 24px', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}
            >
              Try Again
            </button>
          </div>
        )}

        {/* Results */}
        {status === 'done' && stops.length > 0 && (
          <>
            <div style={{ fontSize: 13, color: 'var(--text-2)', fontWeight: 600, paddingLeft: 4 }}>
              🚏 {stops.length} stops found nearby
            </div>

            {stops.map((stop, i) => (
              <div
                key={i}
                onClick={() => openMaps(stop)}
                className="card"
                style={{
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 14,
                  borderLeft: i === 0 ? '4px solid var(--primary)' : i === 1 ? '4px solid var(--blue)' : '4px solid var(--border)',
                  transition: 'transform 0.1s',
                }}
              >
                {/* Rank badge */}
                <div style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  background: i === 0 ? 'var(--primary)' : i === 1 ? 'var(--blue)' : 'var(--bg)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: i < 2 ? 18 : 14, fontWeight: 800,
                  color: i < 2 ? '#fff' : 'var(--text-2)',
                }}>
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : `#${i + 1}`}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {stop.n}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{
                      background: i === 0 ? 'var(--primary-bg)' : 'var(--bg)',
                      color: i === 0 ? 'var(--primary)' : 'var(--text-2)',
                      fontSize: 12, fontWeight: 700,
                      padding: '2px 8px', borderRadius: 999,
                    }}>
                      📏 {formatDistance(stop.distance)}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
                      🚶 {getWalkTime(stop.distance)}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                      Tap → Maps
                    </span>
                  </div>
                </div>

                <span style={{ fontSize: 18, color: 'var(--text-3)' }}>›</span>
              </div>
            ))}

            <button
              onClick={findNearest}
              style={{
                background: '#fff', border: '1.5px solid var(--border)', borderRadius: 999,
                padding: '12px', fontSize: 14, fontWeight: 600,
                cursor: 'pointer', color: 'var(--text-2)', marginTop: 4,
              }}
            >
              🔄 Refresh Location
            </button>

            <div style={{
              background: 'var(--primary-bg)', borderRadius: 12, padding: '12px 14px',
              fontSize: 12, color: 'var(--primary)', lineHeight: 1.5,
            }}>
              ℹ️ Data source: PMPML official stop locations (5,598 stops). Tap any stop to open navigation in Google Maps.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowDownRight, Camera, MapPin, X } from 'lucide-react';

function getStopPhotos(stop) {
  if (!stop) return [];
  if (Array.isArray(stop.photos) && stop.photos.length > 0) {
    return stop.photos;
  }
  if (stop.photoUrl) {
    return [{ url: stop.photoUrl, caption: '' }];
  }
  return [];
}

export default function RouteMap({
  stops = [],
  routeStart,
  routeEnd,
  activeStopIndex = null,
  onHoverStop,
  onSelectStop,
  onPhotoClick,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const closeTimerRef = useRef(null);

  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [pinnedIdx, setPinnedIdx] = useState(null);

  const geoStops = useMemo(
    () =>
      stops
        .map((s, originalIndex) => ({ ...s, originalIndex }))
        .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number'),
    [stops]
  );
  const hasRealCoords = geoStops.length >= 2;

  const displayIdx = pinnedIdx ?? hoveredIdx ?? activeStopIndex;
  const activeStop =
    displayIdx !== null && stops[displayIdx] ? stops[displayIdx] : null;
  const activePhotos = getStopPhotos(activeStop);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setHoveredIdx(null);
      onHoverStop?.(null);
    }, 200);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  // Build Leaflet map & markers once per stop coordinates change
  useEffect(() => {
    if (!hasRealCoords || !containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
    markersRef.current = [];

    const map = L.map(containerRef.current, {
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapRef.current = map;

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution:
          'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
        maxZoom: 18,
      }
    ).addTo(map);

    const latLngs = geoStops.map((s) => [s.lat, s.lng]);

    L.polyline(latLngs, {
      color: '#ff7138',
      weight: 3.5,
      dashArray: '7 7',
      opacity: 0.9,
    }).addTo(map);

    map.on('click', () => {
      setPinnedIdx(null);
    });

    markersRef.current = geoStops.map((stop, idx) => {
      const isEnd = idx === geoStops.length - 1;
      const isStart = idx === 0;
      const fillColor = isEnd ? '#246b4a' : '#ff7138';
      const baseRadius = isStart || isEnd ? 9 : 7;

      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: baseRadius,
        color: '#ffffff',
        weight: 2.5,
        fillColor,
        fillOpacity: 1,
      }).addTo(map);

      marker.on('mouseover', () => {
        clearCloseTimer();
        setHoveredIdx(stop.originalIndex);
        onHoverStop?.(stop.originalIndex);
      });

      marker.on('mouseout', () => {
        scheduleClose();
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        clearCloseTimer();
        setPinnedIdx((prev) =>
          prev === stop.originalIndex ? null : stop.originalIndex
        );
        onHoverStop?.(stop.originalIndex);
      });

      return { marker, baseRadius, fillColor, originalIndex: stop.originalIndex };
    });

    const bounds = L.latLngBounds(latLngs);
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = [];
    };
  }, [hasRealCoords, geoStops]);

  // Update marker emphasis smoothly on hover/pin without recreating map
  useEffect(() => {
    markersRef.current.forEach(
      ({ marker, baseRadius, fillColor, originalIndex }) => {
        const isActive = displayIdx === originalIndex;
        marker.setStyle?.({
          radius: isActive ? baseRadius + 4 : baseRadius,
          color: isActive ? '#141A18' : '#ffffff',
          weight: isActive ? 3.5 : 2.5,
          fillColor,
          fillOpacity: 1,
        });
        if (isActive) {
          marker.bringToFront?.();
        }
      }
    );
  }, [displayIdx]);

  const svgPoints = useMemo(() => {
    if (stops.length === 0) return [];
    return stops.map((stop, idx) => {
      const ratio = stops.length === 1 ? 0.5 : idx / (stops.length - 1);
      const x = 40 + ratio * 340;
      const y = 78 + Math.sin(ratio * Math.PI * 1.6) * -32 + (idx % 2 === 0 ? 14 : -10);
      return { stop, idx, x, y };
    });
  }, [stops]);

  const svgPathD = useMemo(() => {
    if (svgPoints.length < 2) return '';
    return svgPoints
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }, [svgPoints]);

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-6 py-4">
        <span className="text-xs font-bold uppercase tracking-[.16em] text-[var(--muted-foreground)]">
          {hasRealCoords
            ? 'Interactive route map · Hover a point'
            : 'Route preview · Hover a point'}
        </span>
        <span className="rounded-full bg-[var(--secondary)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)]">
          {hasRealCoords ? `${geoStops.length} mapped stops` : `${stops.length} stops`}
        </span>
      </div>

      {/* Map Canvas or Interactive Topo Fallback */}
      <div className="relative">
        {hasRealCoords ? (
          <div
            ref={containerRef}
            className="relative z-0 h-80 w-full"
            aria-label="Interactive journey route map"
          />
        ) : (
          <div className="topo-dots relative px-6 py-8">
            <svg
              viewBox="0 0 420 155"
              fill="none"
              className="h-44 w-full overflow-visible"
              aria-label="Interactive visual route path"
            >
              {svgPathD && (
                <path
                  d={svgPathD}
                  stroke="var(--accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="6 6"
                />
              )}

              {svgPoints.map(({ stop, idx, x, y }) => {
                const isActive = displayIdx === idx;
                const isEnd = idx === svgPoints.length - 1;
                const stopPhotos = getStopPhotos(stop);
                return (
                  <g
                    key={`${stop.name}-${idx}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspect stop ${stop.name}`}
                    className="cursor-pointer outline-none"
                    onMouseEnter={() => {
                      clearCloseTimer();
                      setHoveredIdx(idx);
                      onHoverStop?.(idx);
                    }}
                    onMouseLeave={scheduleClose}
                    onFocus={() => {
                      clearCloseTimer();
                      setHoveredIdx(idx);
                      onHoverStop?.(idx);
                    }}
                    onClick={() =>
                      setPinnedIdx((prev) => (prev === idx ? null : idx))
                    }
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isActive ? 14 : 11}
                      fill="transparent"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isActive ? 10 : 7}
                      fill={isEnd ? 'var(--primary)' : 'var(--accent)'}
                      stroke={isActive ? 'var(--foreground)' : 'var(--card)'}
                      strokeWidth={isActive ? 3 : 2.5}
                    />
                    {stopPhotos.length > 0 && (
                      <circle
                        cx={x + 7}
                        cy={y - 7}
                        r={3.5}
                        fill="var(--sky)"
                        stroke="var(--card)"
                        strokeWidth={1.5}
                      />
                    )}
                    <text
                      x={x}
                      y={y + (idx % 2 === 0 ? 22 : -15)}
                      textAnchor="middle"
                      className="fill-[var(--foreground)] text-[10px] font-bold"
                    >
                      {stop.name || (idx === 0 ? routeStart : routeEnd)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Floating Stop Name & Pic Catalog Card */}
        {activeStop && (
          <div
            data-testid="map-hover-catalog"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
            className="absolute right-3 bottom-3 left-3 z-[450] rounded-2xl border border-[var(--border)] bg-[var(--card)]/95 p-3.5 shadow-2xl backdrop-blur-md sm:left-auto sm:w-80"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <MapPin className="size-2.5" />
                    <span>{activeStop.day || `STOP ${displayIdx + 1}`}</span>
                  </span>
                  {activeStop.mode && (
                    <span className="rounded-full bg-[var(--secondary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--foreground)]">
                      {activeStop.mode}
                    </span>
                  )}
                </div>
                <h4 className="font-heading mt-1 truncate text-base font-extrabold text-[var(--foreground)]">
                  {activeStop.name}
                </h4>
              </div>

              {pinnedIdx !== null && (
                <button
                  type="button"
                  onClick={() => setPinnedIdx(null)}
                  aria-label="Close stop catalog"
                  className="rounded-full p-1 text-[var(--muted-foreground)] hover:bg-[var(--secondary)] hover:text-[var(--foreground)]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {activePhotos.length > 0 ? (
              <div className="mt-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                  <span className="flex items-center gap-1">
                    <Camera className="size-3 text-[var(--accent)]" />
                    <span>Pic catalog</span>
                  </span>
                  <span>
                    {activePhotos.length}{' '}
                    {activePhotos.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {activePhotos.slice(0, 6).map((photo, pIdx) => (
                    <button
                      key={`${photo.url}-${pIdx}`}
                      type="button"
                      onClick={() => onPhotoClick?.(photo.url)}
                      title={photo.caption || activeStop.name}
                      className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--background)]"
                    >
                      <img
                        src={photo.url}
                        alt={photo.caption || activeStop.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--muted-foreground)]">
                {activeStop.note || 'No photos added for this stop yet.'}
              </p>
            )}

            {onSelectStop && (
              <button
                type="button"
                onClick={() => onSelectStop(displayIdx)}
                className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline"
              >
                <span>Jump to stop details</span>
                <ArrowDownRight className="size-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick Stop Pill Bar (hover or tap any stop point directly) */}
      {stops.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] bg-[var(--background)]/60 px-4 py-2.5">
          {stops.map((stop, idx) => {
            const isActive = displayIdx === idx;
            const photoCount = getStopPhotos(stop).length;
            return (
              <button
                key={`${stop.name}-${idx}`}
                type="button"
                onMouseEnter={() => {
                  clearCloseTimer();
                  setHoveredIdx(idx);
                  onHoverStop?.(idx);
                }}
                onMouseLeave={scheduleClose}
                onClick={() =>
                  setPinnedIdx((prev) => (prev === idx ? null : idx))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--foreground)] text-[var(--background)]'
                    : 'border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--accent)]'
                }`}
              >
                <span>{stop.name}</span>
                {photoCount > 0 && (
                  <span className="rounded-full bg-[var(--accent)]/20 px-1.5 text-[10px] font-bold text-[var(--accent)]">
                    {photoCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

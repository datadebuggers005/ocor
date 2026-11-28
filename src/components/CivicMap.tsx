import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Compass } from 'lucide-react';
import type { Category, City, Incident, Sector } from '../types/ocor';
import { getStatusLabel } from '../lib/constants';

interface CivicMapProps {
  city: City | null;
  sectors?: Sector[];
  incidents?: Incident[];
  categories: Category[];
  selectedIncidentId?: string | null;
  onSelectIncident?: (incident: Incident) => void;
  pickMode?: boolean;
  pickedLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}

function createPinIcon(color: string, isSelected: boolean, isPicker = false) {
  const size = isSelected || isPicker ? 30 : 22;
  const ring = isSelected || isPicker ? 'stroke="#0f172a" stroke-width="2.5"' : 'stroke="#ffffff" stroke-width="2"';
  const html = isPicker
    ? `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
         <path d="M16 2C10.477 2 6 6.477 6 12C6 19.5 16 30 16 30C16 30 26 19.5 26 12C26 6.477 21.523 2 16 2Z" fill="${color}" stroke="#0f172a" stroke-width="2"/>
         <circle cx="16" cy="12" r="4" fill="#ffffff"/>
       </svg>`
    : `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
         <circle cx="12" cy="12" r="8" fill="${color}" ${ring}/>
         ${isSelected ? '<circle cx="12" cy="12" r="3" fill="#ffffff"/>' : ''}
       </svg>`;

  return L.divIcon({
    className: 'ocor-custom-pin',
    html,
    iconSize: [size, size],
    iconAnchor: isPicker ? [size / 2, size] : [size / 2, size / 2],
  });
}

export function CivicMap({
  city,
  sectors = [],
  incidents = [],
  categories,
  selectedIncidentId,
  onSelectIncident,
  pickMode = false,
  pickedLocation,
  onPickLocation,
  heightClass = 'h-[480px] lg:h-[580px]',
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const pickMarkerRef = useRef<L.Marker | null>(null);
  const lastCityIdRef = useRef<string | null>(null);

  const categoryColorMap = new Map(categories.map((c) => [c.id, c.accent]));

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = city?.center.lat ?? 28.6448;
    const initialLng = city?.center.lng ?? 77.2167;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    layersRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
      pickMarkerRef.current = null;
    };
  }, []);

  // Re-center when city changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !city) return;
    if (lastCityIdRef.current !== city.id) {
      map.setView([city.center.lat, city.center.lng], 12, { animate: true });
      lastCityIdRef.current = city.id;
    }
  }, [city]);

  // Handle map click in pickMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (pickMode && onPickLocation) {
        onPickLocation(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickMode, onPickLocation]);

  // Render sectors & incident markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layersRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Subtle ward nodes
    for (const sector of sectors) {
      if (typeof sector.lat !== 'number' || typeof sector.lng !== 'number') continue;
      L.circleMarker([sector.lat, sector.lng], {
        radius: 4,
        color: '#64748b',
        weight: 1,
        opacity: 0.45,
        fillColor: '#94a3b8',
        fillOpacity: 0.25,
      })
        .bindTooltip(sector.name, { direction: 'top', opacity: 0.9 })
        .addTo(group);
    }

    // Incident markers
    for (const incident of incidents) {
      if (typeof incident.lat !== 'number' || typeof incident.lng !== 'number') continue;
      const color = categoryColorMap.get(incident.categoryId) || '#1d4ed8';
      const isSelected = incident.id === selectedIncidentId;

      const marker = L.marker([incident.lat, incident.lng], {
        icon: createPinIcon(color, isSelected),
        zIndexOffset: isSelected ? 500 : 10,
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'p-3 text-slate-900';
      popupEl.innerHTML = `
        <div class="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
          <span class="font-mono font-semibold text-slate-800">${incident.code}</span>
          <span>${getStatusLabel(incident.status)}</span>
        </div>
        <div class="text-sm font-semibold text-slate-950 leading-snug mb-1">${incident.title}</div>
        <div class="text-xs text-slate-600 mb-2">${incident.landmark || 'Ward ' + (incident.wardNumber ?? '—')}</div>
      `;

      if (onSelectIncident) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View Incident Details';
        btn.className =
          'w-full rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer';
        btn.onclick = () => onSelectIncident(incident);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        if (onSelectIncident && !pickMode) {
          onSelectIncident(incident);
        }
      });

      marker.addTo(group);
    }
  }, [sectors, incidents, selectedIncidentId, categories, onSelectIncident, pickMode]);

  // Render draggable/clickable picked location pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickMarkerRef.current) {
      map.removeLayer(pickMarkerRef.current);
      pickMarkerRef.current = null;
    }

    if (pickMode && pickedLocation) {
      const marker = L.marker([pickedLocation.lat, pickedLocation.lng], {
        icon: createPinIcon('#1d4ed8', true, true),
        draggable: true,
        zIndexOffset: 1000,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        if (onPickLocation) {
          onPickLocation(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        }
      });

      pickMarkerRef.current = marker;
      map.panTo([pickedLocation.lat, pickedLocation.lng], { animate: true });
    }
  }, [pickMode, pickedLocation, onPickLocation]);

  const handleRecenter = () => {
    if (!mapRef.current) return;
    if (pickMode && pickedLocation) {
      mapRef.current.setView([pickedLocation.lat, pickedLocation.lng], 14, { animate: true });
    } else if (city) {
      mapRef.current.setView([city.center.lat, city.center.lng], 12, { animate: true });
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className={`relative w-full ${heightClass}`}>
        <div
          ref={containerRef}
          className={`h-full w-full ${pickMode ? 'cursor-crosshair' : ''}`}
          aria-label={pickMode ? 'Click map to set incident coordinates' : 'Live civic incident map'}
        />

        <button
          type="button"
          onClick={handleRecenter}
          title="Center map"
          className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <Compass className="h-3.5 w-3.5 text-slate-600" />
          <span>Center</span>
        </button>

        {pickMode && (
          <div className="pointer-events-none absolute left-3 bottom-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm">
            Click anywhere on the map or drag the blue pin to set exact coordinates
          </div>
        )}
      </div>

      {/* Category Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {categories.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: cat.accent }}
                aria-hidden="true"
              />
              <span className="font-medium text-slate-700">{cat.name}</span>
            </span>
          ))}
        </div>
        <span className="font-mono tabular-nums text-slate-500">
          {city ? `${city.name} (${city.center.lat.toFixed(4)}, ${city.center.lng.toFixed(4)})` : 'All Cities'}
        </span>
      </div>
    </div>
  );
}

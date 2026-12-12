'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import type { MockVehicle } from '../../lib/mocks/dispatch';

type MapPoint = { lat: number; lng: number };
type MapBounds = { extend: (point: MapPoint) => void };
type MapInstance = { fitBounds: (bounds: MapBounds) => void };
type MapsApi = {
  Map: new (element: HTMLElement, options: { center: MapPoint; zoom: number; mapTypeControl: boolean; streetViewControl: boolean; fullscreenControl: boolean }) => MapInstance;
  Marker: new (options: { map: MapInstance; position: MapPoint; title: string; label: string }) => unknown;
  LatLngBounds: new () => MapBounds;
};

declare global {
  interface Window { google?: { maps?: MapsApi } }
}

type GoogleDispatchMapProps = {
  vehicles: MockVehicle[];
  destination: { name: string; latitude: number; longitude: number };
};

const mapKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

export function GoogleDispatchMap({ vehicles, destination }: GoogleDispatchMapProps) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    if (!mapKey || !scriptReady || !mapElement.current || !window.google?.maps) return;
    const maps = window.google.maps;
    const destinationPoint = { lat: destination.latitude, lng: destination.longitude };
    const map = new maps.Map(mapElement.current, {
      center: destinationPoint, zoom: 13, mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
    });
    const bounds = new maps.LatLngBounds();
    vehicles.forEach((vehicle) => {
      const position = { lat: vehicle.latitude, lng: vehicle.longitude };
      bounds.extend(position);
      new maps.Marker({ map, position, title: `${vehicle.callSign} · ${vehicle.capability}`, label: vehicle.callSign.slice(-2) });
    });
    bounds.extend(destinationPoint);
    new maps.Marker({ map, position: destinationPoint, title: destination.name, label: 'H' });
    if (vehicles.length > 0) map.fitBounds(bounds);
  }, [destination, scriptReady, vehicles]);

  if (!mapKey || scriptFailed) {
    return <MockMapPreview vehicles={vehicles} destination={destination} missingKey={!mapKey} />;
  }

  return <div className="relative overflow-hidden rounded-lg border border-care-border">
    <Script
      src={`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapKey)}`}
      strategy="afterInteractive"
      onLoad={() => setScriptReady(true)}
      onError={() => setScriptFailed(true)}
    />
    {!scriptReady && <div className="absolute inset-0 z-[1] grid place-items-center bg-care-canvas text-sm text-care-muted">Loading Google Maps…</div>}
    <div ref={mapElement} className="h-[320px] w-full" aria-label="Google map showing demo ambulance locations and destination" />
  </div>;
}

function MockMapPreview({ vehicles, destination, missingKey }: GoogleDispatchMapProps & { missingKey: boolean }) {
  const points = [
    ...vehicles.map((vehicle) => ({ id: vehicle.callSign, x: vehicle.longitude, y: vehicle.latitude, hospital: false })),
    { id: 'H', x: destination.longitude, y: destination.latitude, hospital: true },
  ];
  const xValues = points.map((point) => point.x);
  const yValues = points.map((point) => point.y);
  const minX = Math.min(...xValues) - 0.006;
  const maxX = Math.max(...xValues) + 0.006;
  const minY = Math.min(...yValues) - 0.006;
  const maxY = Math.max(...yValues) + 0.006;
  const toPoint = (x: number, y: number) => ({
    x: 30 + ((x - minX) / (maxX - minX)) * 540,
    y: 30 + ((maxY - y) / (maxY - minY)) * 260,
  });

  return <div>
    <div className="relative overflow-hidden rounded-lg border border-care-border bg-[#e9f0e8]">
      <svg viewBox="0 0 600 320" role="img" aria-label="Illustrative map with synthetic ambulance and hospital positions" className="block h-[320px] w-full">
        <path d="M-20 80 C130 35 190 145 310 110 S485 30 630 95 M-30 235 C115 170 210 285 330 225 S485 160 640 225 M190 -20 C150 90 255 180 205 350 M430 -25 C380 90 490 180 450 350" fill="none" stroke="#fff" strokeWidth="15" />
        <path d="M-20 80 C130 35 190 145 310 110 S485 30 630 95 M-30 235 C115 170 210 285 330 225 S485 160 640 225 M190 -20 C150 90 255 180 205 350 M430 -25 C380 90 490 180 450 350" fill="none" stroke="#cbd5cf" strokeWidth="2" />
        {points.map((point) => {
          const position = toPoint(point.x, point.y);
          return <g key={point.id} transform={`translate(${position.x} ${position.y})`}>
            <circle r="16" fill={point.hospital ? '#101D30' : '#2457D6'} stroke="white" strokeWidth="3" />
            <text textAnchor="middle" y="5" fill="white" fontSize="10" fontWeight="700">{point.hospital ? 'H' : point.id.slice(-2)}</text>
            <text textAnchor="middle" y="32" fill="#101D30" fontSize="11" fontWeight="700">{point.id}</text>
          </g>;
        })}
      </svg>
      <span className="absolute left-3 top-3 rounded bg-white/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-care-navy">Illustrative demo map</span>
    </div>
    <p className="mt-2 text-xs leading-5 text-care-muted">{missingKey ? <>Add <code className="rounded bg-care-canvas px-1">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to show this demo data on Google Maps.</> : 'Google Maps could not load; showing the synthetic preview instead.'} Coordinates and travel times are fictional.</p>
  </div>;
}

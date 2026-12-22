'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Feature } from 'geojson';
import { Coordinates, RoundResultPayload } from '../../../shared/types';

if (typeof window !== 'undefined' && typeof maplibregl.setWorkerUrl === 'function') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.js');
}

interface GuessMapProps {
  selectedCoords: Coordinates | null;
  onSelectCoords: (coords: Coordinates) => void;
  disabled?: boolean;
  roundResults?: RoundResultPayload | null;
  mySocketId?: string;
}

// Direct Google Maps tiles (m = roadmap, y = hybrid satellite with labels)
const GOOGLE_ROAD_TILES = [
  'https://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
];

const GOOGLE_HYBRID_TILES = [
  'https://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
  'https://mt1.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
  'https://mt2.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
  'https://mt3.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
];

export default function GuessMap({
  selectedCoords,
  onSelectCoords,
  disabled = false,
  roundResults = null,
  mySocketId = '',
}: GuessMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const guessMarkerRef = useRef<maplibregl.Marker | null>(null);
  const resultMarkersRef = useRef<maplibregl.Marker[]>([]);
  const [mapMode, setMapMode] = useState<'street' | 'satellite'>('street');

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          'google-road': {
            type: 'raster',
            tiles: GOOGLE_ROAD_TILES,
            tileSize: 256,
            attribution: '© Google Maps',
          },
          'google-hybrid': {
            type: 'raster',
            tiles: GOOGLE_HYBRID_TILES,
            tileSize: 256,
            attribution: '© Google Maps',
          },
        },
        layers: [
          {
            id: 'road-layer',
            type: 'raster',
            source: 'google-road',
            layout: { visibility: 'visible' },
          },
          {
            id: 'hybrid-layer',
            type: 'raster',
            source: 'google-hybrid',
            layout: { visibility: 'none' },
          },
        ],
      },
      center: [15, 25],
      zoom: 2,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setLayoutProperty('road-layer', 'visibility', mapMode === 'street' ? 'visible' : 'none');
    map.setLayoutProperty('hybrid-layer', 'visibility', mapMode === 'satellite' ? 'visible' : 'none');
  }, [mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: maplibregl.MapMouseEvent) => {
      if (disabled || roundResults) return;
      onSelectCoords({
        lat: Number(e.lngLat.lat.toFixed(5)),
        lng: Number(e.lngLat.lng.toFixed(5)),
      });
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [disabled, roundResults, onSelectCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selectedCoords || roundResults) {
      guessMarkerRef.current?.remove();
      guessMarkerRef.current = null;
      return;
    }

    if (!guessMarkerRef.current) {
      guessMarkerRef.current = new maplibregl.Marker({ color: '#10b981' })
        .setLngLat([selectedCoords.lng, selectedCoords.lat])
        .addTo(map);
    } else {
      guessMarkerRef.current.setLngLat([selectedCoords.lng, selectedCoords.lat]);
    }
  }, [selectedCoords, roundResults]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    resultMarkersRef.current.forEach((m) => m.remove());
    resultMarkersRef.current = [];
    if (map.getLayer('guess-lines-layer')) map.removeLayer('guess-lines-layer');
    if (map.getSource('guess-lines')) map.removeSource('guess-lines');

    if (!roundResults) {
      map.flyTo({ center: [15, 25], zoom: 2, duration: 800 });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    const { actualCoords, playerResults } = roundResults;

    const targetMarker = new maplibregl.Marker({ color: '#f59e0b' })
      .setLngLat([actualCoords.lng, actualCoords.lat])
      .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML('<b>🎯 True Location</b>'))
      .addTo(map);
    resultMarkersRef.current.push(targetMarker);
    bounds.extend([actualCoords.lng, actualCoords.lat]);

    const lineFeatures: Feature[] = [];

    playerResults.forEach((p) => {
      if (!p.guessCoords) return;
      const isMe = p.playerId === mySocketId;
      const pinColor = isMe ? '#10b981' : '#06b6d4';

      const playerMarker = new maplibregl.Marker({ color: pinColor })
        .setLngLat([p.guessCoords.lng, p.guessCoords.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 25 }).setHTML(
            `<b>${p.username}</b><br/>${p.distanceKm} km away (+${p.pointsEarned} pts)`
          )
        )
        .addTo(map);

      resultMarkersRef.current.push(playerMarker);
      bounds.extend([p.guessCoords.lng, p.guessCoords.lat]);

      lineFeatures.push({
        type: 'Feature',
        properties: { color: pinColor },
        geometry: {
          type: 'LineString',
          coordinates: [
            [p.guessCoords.lng, p.guessCoords.lat],
            [actualCoords.lng, actualCoords.lat],
          ],
        },
      });
    });

    const drawLines = () => {
      if (map.getSource('guess-lines')) return;
      map.addSource('guess-lines', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: lineFeatures,
        },
      });

      map.addLayer({
        id: 'guess-lines-layer',
        type: 'line',
        source: 'guess-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3,
          'line-dasharray': [2, 2],
        },
      });
    };

    if (map.isStyleLoaded()) {
      drawLines();
    } else {
      map.once('load', drawLines);
    }

    map.fitBounds(bounds, { padding: 70, maxZoom: 6, duration: 1200 });
  }, [roundResults, mySocketId]);

  return (
    <div className="relative w-full h-full min-h-[420px] rounded-xl overflow-hidden border border-slate-800">
      <div ref={mapContainerRef} className="w-full h-full min-h-[420px]" />

      <div className="absolute bottom-3 left-3 flex bg-slate-950/90 backdrop-blur rounded-lg border border-slate-800 p-1 z-10">
        <button
          onClick={() => setMapMode('street')}
          className={`px-3 py-1 text-xs rounded-md font-medium cursor-pointer transition ${
            mapMode === 'street' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Map
        </button>
        <button
          onClick={() => setMapMode('satellite')}
          className={`px-3 py-1 text-xs rounded-md font-medium cursor-pointer transition ${
            mapMode === 'satellite' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Satellite
        </button>
      </div>

      {!roundResults && (
        <div className="absolute top-3 left-3 bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300 pointer-events-none">
          {selectedCoords
            ? `📌 Pin: ${selectedCoords.lat}, ${selectedCoords.lng}`
            : 'Click anywhere on the world map to drop your guess pin'}
        </div>
      )}
    </div>
  );
}

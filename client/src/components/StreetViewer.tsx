'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Viewer, RenderMode } from 'mapillary-js';
import { Compass, RotateCcw } from 'lucide-react';

interface StreetViewerProps {
  imageId: string | null;
  roundNumber: number;
}

export default function StreetViewer({ imageId, roundNumber }: StreetViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const accessToken = process.env.NEXT_PUBLIC_MAPILLARY_TOKEN;

  useEffect(() => {
    if (!accessToken || !containerRef.current || !imageId) return;

    setIsLoading(true);
    setLoadError(null);

    if (!viewerRef.current) {
      try {
        const viewer = new Viewer({
          accessToken,
          container: containerRef.current,
          renderMode: RenderMode.Fill,
          component: {
            cover: false,
            sequence: false,
            zoom: true,
          },
        });

        viewer.on('image', () => {
          setIsLoading(false);
          // Force crisp resize matching the container's full pixel density
          viewer.resize();
        });

        viewerRef.current = viewer;
      } catch (err) {
        console.error('Mapillary Viewer init error:', err);
        setLoadError('Failed to initialize 360° viewer.');
        setIsLoading(false);
      }
    }

    viewerRef.current
      ?.moveTo(imageId)
      .then(() => {
        setIsLoading(false);
        viewerRef.current?.resize();
      })
      .catch((err: Error) => {
        if (err?.name === 'CancelMapillaryError') return;
        console.warn('Mapillary moveTo warning:', err);
        setLoadError('Could not load street panorama for this ID.');
        setIsLoading(false);
      });
  }, [accessToken, imageId, roundNumber]);

  const handleReturnToStart = () => {
    if (!viewerRef.current || !imageId) return;
    viewerRef.current.moveTo(imageId).catch(() => {});
  };

  return (
    <div className="relative w-full h-full min-h-[460px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
      <div ref={containerRef} className="w-full h-full min-h-[460px]" />

      {isLoading && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center z-10 pointer-events-none">
          <Compass className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
          <p className="text-sm font-medium text-slate-300">Loading HD 360° Street View...</p>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center z-10">
          <p className="text-red-400 font-semibold mb-2">{loadError}</p>
          <button
            onClick={handleReturnToStart}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-white cursor-pointer"
          >
            Retry Loading Panorama
          </button>
        </div>
      )}

      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
        <div className="bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300">
          🖱️ Drag to look 360° • Scroll to zoom • Click arrows to walk
        </div>

        <button
          onClick={handleReturnToStart}
          title="Return to starting spawn point"
          className="pointer-events-auto bg-slate-950/85 hover:bg-slate-900 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-emerald-400 flex items-center gap-1.5 cursor-pointer transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Spawn
        </button>
      </div>
    </div>
  );
}

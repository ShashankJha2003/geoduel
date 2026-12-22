'use client';

import React, { useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';

interface StreetViewerProps {
  imageId: string | null;
  embedUrl?: string | null;
  roundNumber: number;
}

export default function StreetViewer({ imageId, embedUrl, roundNumber }: StreetViewerProps) {
  const [reloadKey, setReloadKey] = useState(0);

  if (!embedUrl) {
    return (
      <div className="relative w-full h-full min-h-[460px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col items-center justify-center">
        <Compass className="w-10 h-10 text-emerald-400 animate-spin mb-3" />
        <p className="text-sm font-medium text-slate-300">Loading HD Google Street View...</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[460px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
      {/* Slightly oversized wrapper clips Google's top-left address card */}
      <div className="absolute -top-14 -left-4 -right-4 -bottom-4">
        <iframe
          key={`${imageId}-${roundNumber}-${reloadKey}`}
          src={embedUrl}
          className="w-full h-full border-0"
          allowFullScreen
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          title="360 Street View"
        />
      </div>

      {/* Top HUD Controls */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
        <div className="bg-slate-950/85 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300">
          Drag to look 360° • Scroll to zoom • Click arrows to walk
        </div>

        <button
          onClick={() => setReloadKey((k) => k + 1)}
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

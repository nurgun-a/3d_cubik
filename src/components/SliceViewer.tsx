import React, { useEffect, useRef, useState } from 'react';
import { LayerData, ToolpathPointType } from '../types';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface SliceViewerProps {
  layer: LayerData | undefined;
  activePointIndex: number;
  setActivePointIndex: React.Dispatch<React.SetStateAction<number>>;
  printSpeed: number;
}

export const SliceViewer: React.FC<SliceViewerProps> = ({
  layer,
  activePointIndex,
  setActivePointIndex,
  printSpeed
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const playTimerRef = useRef<number | null>(null);

  // View port scale & offset for panning
  const [scale, setScale] = useState(2.2);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const points = layer?.points || [];

  // Color mapping matching Three.js
  const getColor = (type: ToolpathPointType): string => {
    switch (type) {
      case 'wall-outer': return '#ef4444'; // Red
      case 'wall-inner': return '#22c55e'; // Green
      case 'infill': return '#f59e0b';     // Amber
      case 'support': return '#06b6d4';    // Cyan
      case 'skirt':
      case 'brim':
      case 'raft': return '#a855f7';       // Purple
      case 'travel': return 'rgba(100, 116, 139, 0.15)'; // Slate transparent
      default: return '#64748b';
    }
  };

  // 1. Draw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI screens
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    // Clear background
    ctx.fillStyle = '#090d16'; // Deep space dark blue
    ctx.fillRect(0, 0, w, h);

    // Draw Grid Lines (Bed background)
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.5)';
    ctx.lineWidth = 0.5;
    const gridSpacing = 20;

    const center = { x: w / 2 + offset.x, y: h / 2 + offset.y };

    // Draw grid
    for (let x = -200; x <= 200; x += gridSpacing) {
      const cx = center.x + x * scale;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
    }
    for (let y = -200; y <= 200; y += gridSpacing) {
      const cy = center.y + y * scale;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
    }

    // Draw build plate boundary (200x200 mm)
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      center.x - 100 * scale,
      center.y - 100 * scale,
      200 * scale,
      200 * scale
    );

    // If no points, show message
    if (points.length === 0) {
      ctx.fillStyle = '#475569';
      ctx.font = '13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Slice model to generate layer pathways', w / 2, h / 2);
      return;
    }

    // Draw print paths
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const endPointIndex = activePointIndex === -1 ? points.length - 1 : activePointIndex;

    for (let i = 1; i <= endPointIndex; i++) {
      const p1 = points[i - 1];
      const p2 = points[i];

      ctx.beginPath();
      ctx.moveTo(center.x + p1.x * scale, center.y - p1.y * scale); // Flip Y because canvas Y is down
      ctx.lineTo(center.x + p2.x * scale, center.y - p2.y * scale);
      
      ctx.strokeStyle = getColor(p2.type);
      ctx.lineWidth = p2.type === 'wall-outer' ? 2 * (scale / 2) : 1 * (scale / 2);
      ctx.stroke();
    }

    // Draw active nozzle (Extruder nozzle icon)
    const nozzlePt = points[endPointIndex];
    if (nozzlePt) {
      const nx = center.x + nozzlePt.x * scale;
      const ny = center.y - nozzlePt.y * scale;

      // Outer rings of nozzle
      ctx.beginPath();
      ctx.arc(nx, ny, 8, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.15)'; // yellow aura
      ctx.fill();

      ctx.beginPath();
      ctx.arc(nx, ny, 4, 0, 2 * Math.PI);
      ctx.strokeStyle = '#eab308'; // solid yellow ring
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Nozzle core dot
      ctx.beginPath();
      ctx.arc(nx, ny, 1.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

  }, [points, activePointIndex, scale, offset]);

  // 2. Play / Pause Simulator logic
  useEffect(() => {
    if (isPlaying) {
      // Speed multiplier
      const stepSize = Math.max(1, Math.round(printSpeed / 5));
      
      playTimerRef.current = window.setInterval(() => {
        setActivePointIndex((prev) => {
          if (prev >= points.length - 1 || prev === -1) {
            setIsPlaying(false);
            return 0; // reset
          }
          return Math.min(points.length - 1, prev + stepSize);
        });
      }, 30);
    } else {
      if (playTimerRef.current) {
        clearInterval(playTimerRef.current);
        playTimerRef.current = null;
      }
    }

    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying, points, printSpeed]);

  // Mouse interaction for Panning
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setScale(2.2);
    setOffset({ x: 0, y: 0 });
    setActivePointIndex(-1);
    setIsPlaying(false);
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="bg-slate-900/80 px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex flex-col">
          <h3 className="text-sm font-semibold text-slate-200">2D Layer Toolpath</h3>
          <span className="text-[10px] text-slate-500 font-mono">
            {layer ? `Layer Z: ${layer.z.toFixed(2)}mm | ${points.length} coords` : 'No layer sliced'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <button 
            onClick={() => setScale(s => Math.max(1.0, s - 0.3))}
            className="w-7 h-7 text-xs bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-300 font-mono flex items-center justify-center transition"
            title="Zoom Out"
          >
            -
          </button>
          <button 
            onClick={() => setScale(s => Math.min(10.0, s + 0.3))}
            className="w-7 h-7 text-xs bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-slate-300 font-mono flex items-center justify-center transition"
            title="Zoom In"
          >
            +
          </button>
          <button 
            onClick={resetView}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded transition"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 relative cursor-grab active:cursor-grabbing overflow-hidden">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="w-full h-full block"
        />

        {/* Play controls embedded at the bottom */}
        {points.length > 0 && (
          <div className="absolute bottom-4 left-4 right-4 bg-slate-950/80 backdrop-blur border border-slate-800/80 px-4 py-3 rounded-lg flex items-center gap-3">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-lg transition active:scale-95 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
            </button>

            <div className="flex-1 flex flex-col gap-1.5">
              <input
                type="range"
                min={0}
                max={points.length - 1}
                value={activePointIndex === -1 ? points.length - 1 : activePointIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  setActivePointIndex(parseInt(e.target.value));
                }}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>Start</span>
                <span>
                  Coord: {activePointIndex === -1 ? points.length : activePointIndex + 1} / {points.length}
                </span>
                <span>End</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

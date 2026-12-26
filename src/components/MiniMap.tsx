import React, { useEffect, useRef } from 'react';
import { X, Compass } from 'lucide-react';
import {
  FROZEN_LAKE_CENTER,
  TROPICAL_LAKE_CENTER,
  WATER_LEVEL,
  WORLD_POIS,
  WORLD_RADIUS,
  getSnowFactor,
  groundHeightAt,
} from '../shared/worldMath';
import { RemotePlayerState, Vec3 } from '../shared/types';

interface Props {
  playerPos: Vec3;
  playerYaw: number;
  players: RemotePlayerState[];
  selfSocketId: string;
  expanded: boolean;
  onToggleExpand: () => void;
}

const MAP_RES = 220;

export const MiniMap: React.FC<Props> = ({ playerPos, playerYaw, players, selfSocketId, expanded, onToggleExpand }) => {
  const terrainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pre-render exact topographical island relief once from shared worldMath
  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = MAP_RES;
    off.height = MAP_RES;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(MAP_RES, MAP_RES);
    const data = img.data;
    const span = WORLD_RADIUS * 2.24;

    for (let py = 0; py < MAP_RES; py++) {
      const z = ((py / MAP_RES) - 0.5) * span;
      for (let px = 0; px < MAP_RES; px++) {
        const x = ((px / MAP_RES) - 0.5) * span;
        const h = groundHeightAt(x, z);
        const snow = getSnowFactor(x, z);
        const idx = (py * MAP_RES + px) * 4;

        let r = 18;
        let g = 68;
        let b = 92;

        if (h < WATER_LEVEL) {
          const depth = Math.min(1, Math.abs(h) / 6);
          r = 14 + (1 - depth) * 24;
          g = 52 + (1 - depth) * 58;
          b = 76 + (1 - depth) * 56;
        } else if (Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z) < FROZEN_LAKE_CENTER.radius) {
          r = 160; g = 212; b = 232;
        } else if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius) {
          r = 34; g = 138; b = 144;
        } else if (h < 3.4 && snow < 0.25) {
          r = 202; g = 178; b = 132;
        } else {
          // Topographical shade
          const shade = Math.min(1.25, 0.78 + h / 38);
          const jr = 46 * shade;
          const jg = 96 * shade;
          const jb = 48 * shade;
          const sr = 212 * shade;
          const sg = 224 * shade;
          const sb = 234 * shade;
          r = jr + (sr - jr) * snow;
          g = jg + (sg - jg) * snow;
          b = jb + (sb - jb) * snow;
        }

        // Contour lines every 6m
        if (h > 1 && Math.abs((h % 6)) < 0.35) {
          r *= 0.84; g *= 0.84; b *= 0.84;
        }

        data[idx] = Math.min(255, Math.max(0, r));
        data[idx + 1] = Math.min(255, Math.max(0, g));
        data[idx + 2] = Math.min(255, Math.max(0, b));
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    terrainCanvasRef.current = off;
  }, []);

  // Draw live players, POIs, and directional arrow
  useEffect(() => {
    const canvas = viewCanvasRef.current;
    const terrain = terrainCanvasRef.current;
    if (!canvas || !terrain) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;
    const span = WORLD_RADIUS * 2.24;
    const toPx = (x: number, z: number) => [((x / span) + 0.5) * W, ((z / span) + 0.5) * H];

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(terrain, 0, 0, W, H);

    // Draw POIs
    for (const poi of WORLD_POIS) {
      const [px, py] = toPx(poi.pos.x, poi.pos.z);
      ctx.fillStyle = poi.kind === 'bunker' ? '#ef4444' : poi.kind === 'crash' ? '#f59e0b' : poi.kind.includes('cave') ? '#38bdf8' : '#e8ecea';
      ctx.beginPath();
      ctx.arc(px, py, expanded ? 4.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (expanded) {
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(poi.name, px + 7, py + 3);
        ctx.fillText(poi.name, px + 7, py + 3);
      }
    }

    // Draw remote teammates
    for (const p of players) {
      if (p.id === selfSocketId) continue;
      const [px, py] = toPx(p.pos.x, p.pos.z);
      ctx.fillStyle = p.downed ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, expanded ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw local player chevron
    const [sx, sy] = toPx(playerPos.x, playerPos.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0b1012';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, expanded ? -8 : -6);
    ctx.lineTo(expanded ? 6 : 4.5, expanded ? 7 : 5);
    ctx.lineTo(0, expanded ? 3 : 2);
    ctx.lineTo(expanded ? -6 : -4.5, expanded ? 7 : 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerPos, playerYaw, players, selfSocketId, expanded]);

  if (expanded) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4">
        <div className="panel-surface-elevated rounded-md p-4 w-full max-w-xl flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-2xl font-semibold text-white">Island Topographical Map</h2>
            </div>
            <button type="button" onClick={onToggleExpand} className="p-1.5 rounded hover:bg-white/10 text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <canvas ref={viewCanvasRef} width={520} height={520} className="w-full aspect-square rounded border border-white/15 bg-[#0e2a38]" />
          <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[#98a8a4]">
            <span>Amber: Crash Site · Blue: Caves · Red: Underground Bunker</span>
            <span className="font-mono-num">X {Math.round(playerPos.x)} · Z {Math.round(playerPos.z)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggleExpand}
      title="Open full island map"
      className="fixed top-12 right-3 z-20 rounded-md overflow-hidden border border-white/25 bg-[#0b1113]/85 hover:border-amber-400 transition-colors"
      style={{ width: 108, height: 108 }}
    >
      <canvas ref={viewCanvasRef} width={108} height={108} className="w-full h-full block" />
      <span className="absolute top-1 left-1.5 text-[9px] font-semibold text-white/90 drop-shadow">N</span>
      <span className="absolute bottom-0.5 right-1 text-[9px] font-mono-num text-white/80 bg-black/50 px-1 rounded">Map</span>
    </button>
  );
};

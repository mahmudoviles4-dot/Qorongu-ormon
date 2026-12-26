import React from 'react';
import { X, Sliders, Users, LogOut, Play } from 'lucide-react';
import { GameSettings, GraphicsPreset, RemotePlayerState } from '../shared/types';

interface Props {
  mode: 'settings' | 'pause' | 'credits';
  settings: GameSettings;
  players?: RemotePlayerState[];
  roomCode?: string;
  onUpdateSettings: (next: GameSettings) => void;
  onEditTouchLayout: () => void;
  onResume: () => void;
  onOpenSettings: () => void;
  onLeaveGame: () => void;
  onClose: () => void;
}

export const SettingsPauseModal: React.FC<Props> = ({
  mode,
  settings,
  players = [],
  roomCode,
  onUpdateSettings,
  onEditTouchLayout,
  onResume,
  onOpenSettings,
  onLeaveGame,
  onClose,
}) => {
  if (mode === 'credits') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
        <div className="panel-surface-elevated w-full max-w-md rounded-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-3xl font-semibold text-white">WILD ISLAND: LOST</h2>
            <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2.5 text-sm text-[#c7d3cf]">
            <p>Original 3D online multiplayer survival horror expedition built with Three.js, React, TypeScript, Socket.IO, and Firebase.</p>
            <p className="text-xs text-[#98a8a4]">All island environments, PBR textures, composite character & creature rigs, and spatial Web Audio soundscapes are generated procedurally in real time.</p>
          </div>
          <button type="button" onClick={onClose} className="mt-6 w-full py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold">
            Close
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'pause') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
        <div className="panel-surface-elevated w-full max-w-md rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">Paused</h2>
              {roomCode && <div className="text-xs text-[#98a8a4]">Room {roomCode} · {players.length}/16 players</div>}
            </div>
            <button type="button" onClick={onResume} className="p-1.5 rounded hover:bg-white/10 text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2">
            <button type="button" onClick={onResume} className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold flex items-center justify-center gap-2">
              <Play className="w-4 h-4" /> Resume
            </button>
            <button type="button" onClick={onOpenSettings} className="w-full py-2.5 rounded bg-white/10 hover:bg-white/20 text-white text-sm font-medium flex items-center justify-center gap-2">
              <Sliders className="w-4 h-4" /> Settings
            </button>
          </div>

          {players.length > 0 && (
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center gap-1.5 text-xs text-[#98a8a4] mb-2">
                <Users className="w-3.5 h-3.5" /> Connected Survivors
              </div>
              <div className="max-h-32 overflow-y-auto game-scroll space-y-1 text-xs">
                {players.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-1">
                    <span className="text-white">{p.nickname} {p.isHost ? '· Host' : ''}</span>
                    <span className={`font-mono-num ${p.downed ? 'text-red-400' : 'text-[#98a8a4]'}`}>
                      {p.downed ? 'Downed' : `${Math.round(p.health)} HP`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button type="button" onClick={onLeaveGame} className="w-full py-2 rounded bg-red-900/40 hover:bg-red-800/60 text-red-200 text-sm font-medium flex items-center justify-center gap-2">
            <LogOut className="w-4 h-4" /> Leave Game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="panel-surface-elevated w-full max-w-xl max-h-[88vh] rounded-md flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-2xl font-semibold text-white">Settings</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto game-scroll p-5 space-y-5 text-xs">
          <div>
            <div className="text-[#98a8a4] mb-2">Graphics Preset</div>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, graphics: g })}
                  className={`py-2 rounded capitalize font-medium ${settings.graphics === g ? 'bg-amber-600 text-white' : 'bg-white/10 text-[#c7d3cf]'}`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[#98a8a4] mb-1.5">Camera Mode</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['first', 'third'] as const).map((cm) => (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, cameraMode: cm })}
                    className={`py-2 rounded font-medium ${settings.cameraMode === cm ? 'bg-amber-600 text-white' : 'bg-white/10 text-[#c7d3cf]'}`}
                  >
                    {cm === 'first' ? 'First Person' : 'Third Person'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[#98a8a4] mb-1.5">Mobile Touch Controls</div>
              <select
                value={settings.mobileControls.showMobileControls}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    mobileControls: { ...settings.mobileControls, showMobileControls: e.target.value as any },
                  })
                }
                className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-white"
              >
                <option value="auto">Auto (Touch Devices)</option>
                <option value="always">Always Show</option>
                <option value="off">Hidden</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="font-semibold text-white">Audio Mix</div>
            {([
              ['masterVolume', 'Master Volume'],
              ['musicVolume', 'Music & Drone'],
              ['ambientVolume', 'Environment (Wind / Rain)'],
              ['sfxVolume', 'Effects & Footsteps'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-4">
                <span className="text-[#c7d3cf]">{label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings[key]}
                    onChange={(e) => onUpdateSettings({ ...settings, [key]: Number(e.target.value) })}
                  />
                  <span className="font-mono-num w-9 text-right text-white">{Math.round(settings[key] * 100)}%</span>
                </div>
              </label>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="font-semibold text-white">Controls & Display</div>
            <label className="flex items-center justify-between gap-4">
              <span className="text-[#c7d3cf]">Look Sensitivity</span>
              <input
                type="range"
                min={0.4}
                max={2.4}
                step={0.1}
                value={settings.mobileControls.lookSensitivity}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    mobileControls: { ...settings.mobileControls, lookSensitivity: Number(e.target.value) },
                  })
                }
              />
            </label>
            <label className="flex items-center gap-2 text-[#c7d3cf]">
              <input
                type="checkbox"
                checked={settings.mobileControls.invertY}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    mobileControls: { ...settings.mobileControls, invertY: e.target.checked },
                  })
                }
              />
              Invert Vertical Look
            </label>
            <label className="flex items-center gap-2 text-[#c7d3cf]">
              <input type="checkbox" checked={settings.showFps} onChange={(e) => onUpdateSettings({ ...settings, showFps: e.target.checked })} />
              Show FPS Counter
            </label>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditTouchLayout();
              }}
              className="px-4 py-2 rounded bg-white/10 hover:bg-white/20 text-white font-medium"
            >
              Customize Touch Button Layout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

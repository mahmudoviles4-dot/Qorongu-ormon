import React, { useRef, useState } from 'react';
import { Backpack, Flashlight, Footprints, Hammer, Hand, ShieldAlert, Swords, ArrowUp, RotateCcw, Check } from 'lucide-react';
import { ControlButtonLayout, MobileControlSettings } from '../shared/types';

interface Props {
  settings: MobileControlSettings;
  editing: boolean;
  onUpdateSettings: (next: MobileControlSettings) => void;
  onFinishEdit: () => void;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onRunToggle: (running: boolean) => void;
  onAction: (id: string) => void;
  hasInteractPrompt?: boolean;
  flashlightOn?: boolean;
  buildActive?: boolean;
}

const ICONS: Record<string, React.ReactNode> = {
  jump: <ArrowUp className="w-5 h-5" />,
  crouch: <ShieldAlert className="w-4 h-4" />,
  run: <Footprints className="w-5 h-5" />,
  attack: <Swords className="w-5 h-5" />,
  interact: <Hand className="w-5 h-5" />,
  flashlight: <Flashlight className="w-4 h-4" />,
  build: <Hammer className="w-4 h-4" />,
  inventory: <Backpack className="w-4 h-4" />,
};

export const MobileControlsHUD: React.FC<Props> = ({
  settings,
  editing,
  onUpdateSettings,
  onFinishEdit,
  onMove,
  onLook,
  onRunToggle,
  onAction,
  hasInteractPrompt,
  flashlightOn,
  buildActive,
}) => {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [selectedBtnId, setSelectedBtnId] = useState<string | null>(null);
  const [runLocked, setRunLocked] = useState(false);
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouch = useRef<{ id: number | null; x: number; y: number }>({ id: null, x: 0, y: 0 });
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const selectedBtn: ControlButtonLayout | undefined = settings.buttons.find((b) => b.id === selectedBtnId);

  const handleJoyStart = (e: React.TouchEvent) => {
    if (editing) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    joyOrigin.current = { x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    if (editing || joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        const maxR = 44 * settings.joystickSize;
        let dx = t.clientX - joyOrigin.current.x;
        let dy = t.clientY - joyOrigin.current.y;
        const len = Math.hypot(dx, dy);
        if (len > maxR) {
          dx = (dx / len) * maxR;
          dy = (dy / len) * maxR;
        }
        setJoyOffset({ x: dx, y: dy });
        onMove(dx / maxR, dy / maxR);
      }
    }
  };

  const handleJoyEnd = () => {
    joyTouchId.current = null;
    setJoyOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    if (editing) return;
    const t = e.changedTouches[0];
    lookTouch.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    if (editing || lookTouch.current.id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouch.current.id) {
        onLook(t.clientX - lookTouch.current.x, t.clientY - lookTouch.current.y);
        lookTouch.current.x = t.clientX;
        lookTouch.current.y = t.clientY;
      }
    }
  };

  const handleLookEnd = () => {
    lookTouch.current.id = null;
  };

  const startDragBtn = (btn: ControlButtonLayout, e: React.PointerEvent) => {
    if (!editing) return;
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedBtnId(btn.id);
    dragRef.current = { id: btn.id, startX: e.clientX, startY: e.clientY, origX: btn.x, origY: btn.y };
  };

  const moveDragBtn = (e: React.PointerEvent) => {
    if (!editing || !dragRef.current) return;
    const dxPct = ((e.clientX - dragRef.current.startX) / window.innerWidth) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / window.innerHeight) * 100;
    const nx = Math.max(4, Math.min(96, dragRef.current.origX + dxPct));
    const ny = Math.max(8, Math.min(94, dragRef.current.origY + dyPct));
    onUpdateSettings({
      ...settings,
      buttons: settings.buttons.map((b) => (b.id === dragRef.current!.id ? { ...b, x: nx, y: ny } : b)),
    });
  };

  const endDragBtn = () => {
    dragRef.current = null;
  };

  const joyPx = Math.round(108 * settings.joystickSize);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Right-half camera touch rotation zone */}
      {!editing && (
        <div
          className="fixed right-0 top-14 bottom-0 w-1/2 pointer-events-auto"
          style={{ touchAction: 'none' }}
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          onTouchCancel={handleLookEnd}
        />
      )}

      {/* Analog Joystick */}
      <div
        className="fixed pointer-events-auto flex items-center justify-center rounded-full border border-[#eef2f0]/25"
        style={{
          left: `${settings.joystickX}%`,
          top: `${settings.joystickY}%`,
          width: joyPx,
          height: joyPx,
          transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(11, 17, 19, 0.45)',
          opacity: settings.joystickOpacity,
          touchAction: 'none',
        }}
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="rounded-full bg-[#eef2f0]/75 border border-black/30"
          style={{
            width: Math.round(44 * settings.joystickSize),
            height: Math.round(44 * settings.joystickSize),
            transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
          }}
        />
      </div>

      {/* Action Buttons */}
      {settings.buttons.map((btn) => {
        const sizePx = Math.round(52 * btn.size);
        const isActive =
          (btn.id === 'run' && runLocked) ||
          (btn.id === 'flashlight' && flashlightOn) ||
          (btn.id === 'build' && buildActive) ||
          (btn.id === 'interact' && hasInteractPrompt);

        return (
          <button
            key={btn.id}
            type="button"
            onPointerDown={(e) => {
              if (editing) {
                startDragBtn(btn, e);
              } else if (btn.id === 'run') {
                const next = !runLocked;
                setRunLocked(next);
                onRunToggle(next);
              } else {
                onAction(btn.id);
              }
            }}
            onPointerMove={moveDragBtn}
            onPointerUp={endDragBtn}
            className={`fixed pointer-events-auto flex flex-col items-center justify-center rounded-full border text-[10px] font-medium transition-colors ${
              editing ? 'ring-2 ring-amber-500/80 cursor-move' : ''
            } ${
              isActive
                ? 'bg-amber-600/90 border-amber-300 text-white'
                : 'bg-[#0b1113]/75 border-[#eef2f0]/25 text-[#eef2f0] active:bg-amber-600/80'
            }`}
            style={{
              left: `${btn.x}%`,
              top: `${btn.y}%`,
              width: sizePx,
              height: sizePx,
              transform: 'translate(-50%, -50%)',
              opacity: editing ? 0.95 : btn.opacity,
              touchAction: 'none',
            }}
          >
            {ICONS[btn.id]}
            <span className="mt-0.5 leading-none">{btn.label}</span>
          </button>
        );
      })}

      {/* Layout Customizer Bar */}
      {editing && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto panel-surface-elevated rounded-md px-4 py-3 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-amber-400">Drag buttons to reposition</span>
          {selectedBtn ? (
            <>
              <span className="text-[#98a8a4]">Selected: {selectedBtn.label}</span>
              <label className="flex items-center gap-2">
                <span>Size</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  value={selectedBtn.size}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      buttons: settings.buttons.map((b) => (b.id === selectedBtn.id ? { ...b, size: Number(e.target.value) } : b)),
                    })
                  }
                />
              </label>
              <label className="flex items-center gap-2">
                <span>Opacity</span>
                <input
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={selectedBtn.opacity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      buttons: settings.buttons.map((b) => (b.id === selectedBtn.id ? { ...b, opacity: Number(e.target.value) } : b)),
                    })
                  }
                />
              </label>
            </>
          ) : (
            <label className="flex items-center gap-2">
              <span>Joystick Size</span>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.joystickSize}
                onChange={(e) => onUpdateSettings({ ...settings, joystickSize: Number(e.target.value) })}
              />
            </label>
          )}
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                joystickSize: 1,
                joystickOpacity: 0.74,
              })
            }
            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={onFinishEdit}
            className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold"
          >
            <Check className="w-3.5 h-3.5" /> Save Layout
          </button>
        </div>
      )}
    </div>
  );
};

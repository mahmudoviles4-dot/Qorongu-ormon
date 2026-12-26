import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { CharacterAppearance } from '../shared/types';

interface Props {
  appearance: CharacterAppearance;
  nickname: string;
  onSave: (nickname: string, appearance: CharacterAppearance) => void;
  onClose: () => void;
}

const SKIN_TONES = ['#e8c3a5', '#c99776', '#a87250', '#7a4d32', '#4d301e'];
const HAIR_COLORS = ['#1b1614', '#2b1e16', '#5e3d28', '#a07241', '#6e7377'];
const OUTFIT_COLORS = ['#4c5b48', '#3c4b59', '#6e4934', '#2e3133', '#7f2f2c', '#d4d9dc'];
const GEAR_COLORS = ['#2d2621', '#3a332e', '#574c41', '#1f2937'];

export const CharacterModal: React.FC<Props> = ({ appearance, nickname, onSave, onClose }) => {
  const [name, setName] = useState(nickname);
  const [app, setApp] = useState<CharacterAppearance>({ ...appearance });

  const swatchRow = (label: string, colors: string[], current: string, onPick: (c: string) => void) => (
    <div>
      <div className="text-xs text-[#98a8a4] mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onPick(c)}
            className={`w-8 h-8 rounded border-2 ${current === c ? 'border-amber-400 scale-105' : 'border-white/15'}`}
            style={{ backgroundColor: c }}
            aria-label={`${label} ${c}`}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-3">
      <div className="panel-surface-elevated w-full max-w-2xl max-h-[88vh] rounded-md flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-2xl font-semibold text-white">Survivor Appearance</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto game-scroll p-5 space-y-4">
          <div>
            <label className="block text-xs text-[#98a8a4] mb-1">Survivor Nickname</label>
            <input
              type="text"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded bg-black/40 border border-white/15 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#98a8a4] mb-1">Face</label>
              <select value={app.face} onChange={(e) => setApp({ ...app, face: e.target.value as any })} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-sm text-white">
                <option value="determined">Determined</option>
                <option value="weathered">Weathered</option>
                <option value="scarred">Scarred</option>
                <option value="calm">Calm</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#98a8a4] mb-1">Hair Style</label>
              <select value={app.hair} onChange={(e) => setApp({ ...app, hair: e.target.value as any })} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-sm text-white">
                <option value="short">Short</option>
                <option value="swept">Swept</option>
                <option value="buzz">Buzz</option>
                <option value="ponytail">Ponytail</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#98a8a4] mb-1">Clothing</label>
              <select value={app.outfit} onChange={(e) => setApp({ ...app, outfit: e.target.value as any })} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-sm text-white">
                <option value="survivor">Survivor Jacket</option>
                <option value="ranger">Forest Ranger</option>
                <option value="medic">Field Medic</option>
                <option value="parka">Alpine Parka</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#98a8a4] mb-1">Backpack</label>
              <select value={app.backpack} onChange={(e) => setApp({ ...app, backpack: e.target.value as any })} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-sm text-white">
                <option value="canvas">Canvas Pack</option>
                <option value="tactical">Tactical Pack</option>
                <option value="expedition">Expedition Pack</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#98a8a4] mb-1">Headwear</label>
              <select value={app.headwear} onChange={(e) => setApp({ ...app, headwear: e.target.value as any })} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-sm text-white">
                <option value="none">None</option>
                <option value="cap">Field Cap</option>
                <option value="beanie">Wool Beanie</option>
                <option value="goggles">Snow Goggles</option>
                <option value="hood">Rain Hood</option>
              </select>
            </div>
          </div>

          {swatchRow('Skin Appearance', SKIN_TONES, app.skinColor, (c) => setApp({ ...app, skinColor: c }))}
          {swatchRow('Hair Color', HAIR_COLORS, app.hairColor, (c) => setApp({ ...app, hairColor: c }))}
          {swatchRow('Outfit Color', OUTFIT_COLORS, app.outfitColor, (c) => setApp({ ...app, outfitColor: c }))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {swatchRow('Gloves', GEAR_COLORS, app.gloves, (c) => setApp({ ...app, gloves: c }))}
            {swatchRow('Shoes / Boots', GEAR_COLORS, app.shoes, (c) => setApp({ ...app, shoes: c }))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-white/10">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded text-sm text-[#98a8a4] hover:text-white">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(name.trim() || 'Survivor', app);
              onClose();
            }}
            className="flex items-center gap-1.5 px-5 py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold"
          >
            <Check className="w-4 h-4" /> Save Profile
          </button>
        </div>
      </div>
    </div>
  );
};

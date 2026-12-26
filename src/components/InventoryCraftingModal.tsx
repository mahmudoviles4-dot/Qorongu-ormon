import React, { useState } from 'react';
import { X, Hammer, Package, Backpack, Flame, ArrowRight, Trash2 } from 'lucide-react';
import { CRAFT_RECIPES, ITEMS } from '../shared/items';
import { BuildingType, InventorySlot, ItemCategory } from '../shared/types';

interface Props {
  initialTab?: 'inventory' | 'crafting' | 'storage';
  inventory: InventorySlot[];
  sharedStorage: InventorySlot[];
  equippedItemId: string;
  nearCampfire: boolean;
  hasWarmCoat: boolean;
  onClose: () => void;
  onEquip: (itemId: string) => void;
  onUse: (itemId: string) => void;
  onDrop: (itemId: string, qty: number) => void;
  onPlaceKit: (type: BuildingType, itemId: string) => void;
  onCraft: (recipeId: string) => void;
  onReorderInventory: (next: InventorySlot[]) => void;
  onTransferToStorage: (itemId: string, qty: number) => void;
  onTransferFromStorage: (itemId: string, qty: number) => void;
}

const CATEGORIES: { id: 'all' | ItemCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'tools', label: 'Tools' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
  { id: 'medical', label: 'Medical' },
  { id: 'materials', label: 'Materials' },
  { id: 'clothing', label: 'Clothing' },
  { id: 'quest', label: 'Quest' },
];

export const InventoryCraftingModal: React.FC<Props> = ({
  initialTab = 'inventory',
  inventory,
  sharedStorage,
  equippedItemId,
  nearCampfire,
  hasWarmCoat,
  onClose,
  onEquip,
  onUse,
  onDrop,
  onPlaceKit,
  onCraft,
  onReorderInventory,
  onTransferToStorage,
  onTransferFromStorage,
}) => {
  const [tab, setTab] = useState<'inventory' | 'crafting' | 'storage'>(initialTab);
  const [category, setCategory] = useState<'all' | ItemCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(inventory[0]?.itemId || null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const countItem = (id: string) => inventory.find((s) => s.itemId === id)?.quantity || 0;

  const filteredInv = inventory.filter((s) => {
    const def = ITEMS[s.itemId];
    return def && (category === 'all' || def.category === category);
  });

  const filteredRecipes = CRAFT_RECIPES.filter((r) => category === 'all' || r.category === category);
  const selectedDef = selectedId ? ITEMS[selectedId] : null;
  const selectedQty = selectedId ? countItem(selectedId) : 0;

  const handleDropSlot = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const copy = [...inventory];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    onReorderInventory(copy);
    setDragIdx(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-3">
      <div className="panel-surface-elevated w-full max-w-4xl h-[86vh] max-h-[600px] rounded-md flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
                tab === 'inventory' ? 'bg-amber-600 text-white' : 'text-[#98a8a4] hover:text-white hover:bg-white/5'
              }`}
            >
              <Backpack className="w-4 h-4" /> Inventory
            </button>
            <button
              type="button"
              onClick={() => setTab('crafting')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
                tab === 'crafting' ? 'bg-amber-600 text-white' : 'text-[#98a8a4] hover:text-white hover:bg-white/5'
              }`}
            >
              <Hammer className="w-4 h-4" /> Crafting
            </button>
            <button
              type="button"
              onClick={() => setTab('storage')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
                tab === 'storage' ? 'bg-amber-600 text-white' : 'text-[#98a8a4] hover:text-white hover:bg-white/5'
              }`}
            >
              <Package className="w-4 h-4" /> Shared Storage
            </button>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#98a8a4]">
            {nearCampfire && (
              <span className="flex items-center gap-1 text-amber-400">
                <Flame className="w-3.5 h-3.5" /> Near Campfire
              </span>
            )}
            {hasWarmCoat && <span>Insulated Coat Active</span>}
            <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        {tab !== 'storage' && (
          <div className="flex items-center gap-1 px-5 py-2 border-b border-white/10 overflow-x-auto game-scroll">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 ${
                  category === c.id ? 'bg-white/15 text-white' : 'text-[#98a8a4] hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}

        {/* Content Body */}
        {tab === 'inventory' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3">
            <div className="md:col-span-2 p-4 overflow-y-auto game-scroll grid grid-cols-3 sm:grid-cols-4 gap-2.5 content-start">
              {filteredInv.length === 0 ? (
                <div className="col-span-full py-12 text-center text-sm text-[#98a8a4]">
                  No items in this category. Gather resources or salvage crates around the island.
                </div>
              ) : (
                filteredInv.map((slot, idx) => {
                  const def = ITEMS[slot.itemId];
                  const isSel = selectedId === slot.itemId;
                  const isEq = equippedItemId === slot.itemId;
                  return (
                    <button
                      key={slot.itemId}
                      type="button"
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropSlot(idx)}
                      onClick={() => setSelectedId(slot.itemId)}
                      className={`relative p-3 rounded border text-left transition-colors ${
                        isSel ? 'border-amber-500 bg-amber-500/10' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: def.color }} />
                        <span className="font-mono-num text-xs text-white">{slot.quantity}</span>
                      </div>
                      <div className="text-xs font-medium text-[#eef2f0] truncate">{def.name}</div>
                      <div className="text-[11px] text-[#98a8a4] mt-0.5 truncate">
                        {isEq ? 'Equipped' : def.category}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t md:border-t-0 md:border-l border-white/10 flex flex-col justify-between">
              {selectedDef ? (
                <div>
                  <div className="text-xs text-[#98a8a4] capitalize">{selectedDef.category} · ×{selectedQty}</div>
                  <h3 className="font-display text-2xl font-semibold text-white mt-0.5">{selectedDef.name}</h3>
                  <p className="text-xs text-[#98a8a4] leading-relaxed mt-2">{selectedDef.description}</p>
                  <div className="mt-4 space-y-1 text-xs text-[#c7d3cf]">
                    {selectedDef.damage && <div>Damage: <span className="font-mono-num text-white">{selectedDef.damage}</span></div>}
                    {selectedDef.hungerRestore && <div>Hunger: <span className="font-mono-num text-white">+{selectedDef.hungerRestore}</span></div>}
                    {selectedDef.thirstRestore && <div>Thirst: <span className="font-mono-num text-white">+{selectedDef.thirstRestore}</span></div>}
                    {selectedDef.healthRestore && (
                      <div>Health: <span className={`font-mono-num ${selectedDef.healthRestore < 0 ? 'text-red-400' : 'text-emerald-400'}`}>{selectedDef.healthRestore > 0 ? '+' : ''}{selectedDef.healthRestore}</span></div>
                    )}
                    {selectedDef.batteryRestore && <div>Flashlight Battery: <span className="font-mono-num text-amber-400">+{selectedDef.batteryRestore}%</span></div>}
                    {selectedDef.warmth && <div>Warmth Protection: <span className="font-mono-num text-sky-300">+{selectedDef.warmth}°C</span></div>}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-[#98a8a4]">Select an item to inspect or use.</div>
              )}

              {selectedDef && selectedQty > 0 && (
                <div className="flex flex-col gap-2 pt-4">
                  {selectedDef.equippable === 'hand' && (
                    <button type="button" onClick={() => onEquip(selectedDef.id)} className="w-full py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium">
                      {equippedItemId === selectedDef.id ? 'Unequip' : 'Equip in Hand'}
                    </button>
                  )}
                  {selectedDef.placeable && (
                    <button type="button" onClick={() => { onPlaceKit(selectedDef.placeable!, selectedDef.id); onClose(); }} className="w-full py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-medium">
                      Place in World
                    </button>
                  )}
                  {(selectedDef.hungerRestore || selectedDef.thirstRestore || selectedDef.healthRestore || selectedDef.batteryRestore) && (
                    <button type="button" onClick={() => onUse(selectedDef.id)} className="w-full py-2 rounded bg-white/15 hover:bg-white/25 text-white text-sm font-medium">
                      Use / Consume
                    </button>
                  )}
                  <div className="flex gap-2">
                    <button type="button" onClick={() => onTransferToStorage(selectedDef.id, 1)} className="flex-1 py-2 rounded bg-white/10 hover:bg-white/20 text-xs text-white">
                      Stash 1
                    </button>
                    <button type="button" onClick={() => onDrop(selectedDef.id, 1)} className="px-3 py-2 rounded bg-red-900/40 hover:bg-red-800/60 text-xs text-red-200 flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" /> Drop
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'crafting' && (
          <div className="flex-1 min-h-0 p-4 overflow-y-auto game-scroll grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {filteredRecipes.map((rec) => {
              const out = ITEMS[rec.resultId];
              const needsFire = rec.station === 'campfire' && !nearCampfire;
              const canCraft = !needsFire && rec.ingredients.every((ing) => countItem(ing.itemId) >= ing.qty);
              return (
                <div key={rec.id} className="p-3.5 rounded border border-white/10 bg-white/[0.03] flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-white">
                        {out?.name} {rec.resultQty > 1 ? `×${rec.resultQty}` : ''}
                      </div>
                      {rec.station === 'campfire' && (
                        <span className={`text-[11px] flex items-center gap-1 ${nearCampfire ? 'text-amber-400' : 'text-red-400'}`}>
                          <Flame className="w-3 h-3" /> Campfire
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#98a8a4] mt-0.5">{rec.description}</p>
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {rec.ingredients.map((ing) => {
                        const have = countItem(ing.itemId);
                        const ok = have >= ing.qty;
                        return (
                          <span key={ing.itemId} className={`font-mono-num ${ok ? 'text-emerald-400' : 'text-red-300'}`}>
                            {ITEMS[ing.itemId]?.name} {have}/{ing.qty}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canCraft}
                    onClick={() => onCraft(rec.id)}
                    className={`w-full py-2 rounded text-xs font-semibold transition-colors ${
                      canCraft ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-white/5 text-[#6d7a76] cursor-not-allowed'
                    }`}
                  >
                    {needsFire ? 'Requires Campfire Nearby' : canCraft ? 'Craft' : 'Missing Resources'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'storage' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10">
            <div className="p-4 overflow-y-auto game-scroll">
              <h4 className="text-xs font-semibold text-[#98a8a4] mb-3">Your Pack (click to deposit)</h4>
              <div className="space-y-1.5">
                {inventory.map((s) => (
                  <button
                    key={s.itemId}
                    type="button"
                    onClick={() => onTransferToStorage(s.itemId, 1)}
                    className="w-full px-3 py-2 rounded bg-white/[0.03] hover:bg-white/10 flex items-center justify-between text-xs"
                  >
                    <span className="text-white">{ITEMS[s.itemId]?.name}</span>
                    <span className="flex items-center gap-2 font-mono-num text-[#98a8a4]">
                      ×{s.quantity} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="p-4 overflow-y-auto game-scroll">
              <h4 className="text-xs font-semibold text-[#98a8a4] mb-3">Team Shared Storage (synced live)</h4>
              <div className="space-y-1.5">
                {sharedStorage.length === 0 ? (
                  <div className="text-xs text-[#98a8a4] py-8 text-center">Storage crate is empty.</div>
                ) : (
                  sharedStorage.map((s) => (
                    <button
                      key={s.itemId}
                      type="button"
                      onClick={() => onTransferFromStorage(s.itemId, 1)}
                      className="w-full px-3 py-2 rounded bg-white/[0.03] hover:bg-white/10 flex items-center justify-between text-xs"
                    >
                      <span className="text-white">{ITEMS[s.itemId]?.name}</span>
                      <span className="font-mono-num text-amber-400">Take 1 ({s.quantity})</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import { BuildingType, ItemCategory, MissionProgress } from './types';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  stackMax: number;
  icon: string; // lucide icon key
  color: string;
  damage?: number;
  range?: number;
  chopPower?: number;
  minePower?: number;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  energyRestore?: number;
  batteryRestore?: number;
  warmth?: number;
  poisonous?: boolean;
  placeable?: BuildingType;
  equippable?: 'hand' | 'clothing';
}

export interface CraftRecipe {
  id: string;
  resultId: string;
  resultQty: number;
  category: ItemCategory;
  ingredients: { itemId: string; qty: number }[];
  station?: 'none' | 'campfire';
  description: string;
}

export interface BuildingDef {
  type: BuildingType;
  name: string;
  hp: number;
  cost: { itemId: string; qty: number }[];
  size: [number, number, number];
  snapHeight?: number;
  description: string;
}

export const ITEMS: Record<string, ItemDef> = {
  // Materials
  wood: { id: 'wood', name: 'Timber', category: 'materials', description: 'Solid island wood cut from palms, jungle trees, and pines.', stackMax: 99, icon: 'Trees', color: '#9c6f44' },
  stone: { id: 'stone', name: 'Stone', category: 'materials', description: 'Fractured volcanic rock for tools and reinforced walls.', stackMax: 99, icon: 'Mountain', color: '#8d9699' },
  fiber: { id: 'fiber', name: 'Plant Fiber', category: 'materials', description: 'Tough vines and fronds woven into rope and cloth.', stackMax: 99, icon: 'Leaf', color: '#6ea862' },
  iron_ore: { id: 'iron_ore', name: 'Iron Scrap', category: 'materials', description: 'Salvaged ore and corroded hull plating from wrecks.', stackMax: 99, icon: 'Cog', color: '#94a3b8' },
  hide: { id: 'hide', name: 'Animal Pelt', category: 'materials', description: 'Thick hide used for warm winter clothing and shelters.', stackMax: 40, icon: 'Layers', color: '#a47148' },
  bone: { id: 'bone', name: 'Bone', category: 'materials', description: 'Sharp skeletal fragments useful for arrows and spears.', stackMax: 50, icon: 'Bone', color: '#e2dcd0' },
  cloth: { id: 'cloth', name: 'Cloth', category: 'materials', description: 'Torn fabric from crash luggage and abandoned camps.', stackMax: 50, icon: 'Shirt', color: '#d4cfc4' },
  electronics: { id: 'electronics', name: 'Circuit Unit', category: 'materials', description: 'Salvaged relays needed to restore facility power.', stackMax: 20, icon: 'Cpu', color: '#46a3b8' },
  battery_cell: { id: 'battery_cell', name: 'Battery Cell', category: 'tools', description: 'Recharges the tactical flashlight (+60% power).', stackMax: 12, icon: 'BatteryCharging', color: '#eab308', batteryRestore: 60 },

  // Weapons & Tools
  fists: { id: 'fists', name: 'Hands', category: 'weapons', description: 'Unarmed. Gather sticks and berries or craft a tool.', stackMax: 1, icon: 'Hand', color: '#c99776', damage: 8, range: 2.8, chopPower: 1, minePower: 1, equippable: 'hand' },
  wooden_club: { id: 'wooden_club', name: 'Wooden Club', category: 'weapons', description: 'Heavy makeshift cudgel for close-quarters defense.', stackMax: 1, icon: 'Hammer', color: '#8f633a', damage: 20, range: 3.2, chopPower: 1.5, equippable: 'hand' },
  wooden_axe: { id: 'wooden_axe', name: 'Wooden Axe', category: 'tools', description: 'Simple timber hatchet for felling trees faster.', stackMax: 1, icon: 'Axe', color: '#a87d4c', damage: 18, range: 3.4, chopPower: 3, minePower: 1.2, equippable: 'hand' },
  stone_axe: { id: 'stone_axe', name: 'Stone Axe', category: 'tools', description: 'Chipped stone edge. Effective for wood, ore, and threats.', stackMax: 1, icon: 'Pickaxe', color: '#9ca8ad', damage: 26, range: 3.5, chopPower: 5, minePower: 4, equippable: 'hand' },
  hunting_knife: { id: 'hunting_knife', name: 'Hunting Knife', category: 'weapons', description: 'Fast blade ideal for skinning wildlife and tight fights.', stackMax: 1, icon: 'Sword', color: '#cbd5e1', damage: 30, range: 3.0, chopPower: 1.5, equippable: 'hand' },
  spear: { id: 'spear', name: 'Tribal Spear', category: 'weapons', description: 'Extended reach weapon crafted from timber and bone.', stackMax: 1, icon: 'ArrowUpRight', color: '#b48a5b', damage: 38, range: 4.5, equippable: 'hand' },
  bow: { id: 'bow', name: 'Hunting Bow', category: 'weapons', description: 'Silent ranged weapon. Fires crafted arrows.', stackMax: 1, icon: 'Crosshair', color: '#9c6f44', damage: 44, range: 48, equippable: 'hand' },
  arrows: { id: 'arrows', name: 'Arrows', category: 'weapons', description: 'Feathered bone-tipped arrows for the hunting bow.', stackMax: 60, icon: 'MoveUpRight', color: '#d4c9b4' },
  torch: { id: 'torch', name: 'Torch', category: 'tools', description: 'Emits warm firelight and keeps cold at bay.', stackMax: 2, icon: 'Flame', color: '#f97316', damage: 14, range: 3.1, warmth: 3.0, equippable: 'hand' },

  // Food & Water
  berries: { id: 'berries', name: 'Island Berries', category: 'food', description: 'Sweet edible wild berries found on tropical bushes.', stackMax: 30, icon: 'Cherry', color: '#e14957', hungerRestore: 14, thirstRestore: 6 },
  poison_berries: { id: 'poison_berries', name: 'Nightshade Berries', category: 'food', description: 'Glossy violet berries. Toxic—avoid eating.', stackMax: 20, icon: 'Skull', color: '#8b5cf6', hungerRestore: 6, healthRestore: -18, poisonous: true },
  raw_meat: { id: 'raw_meat', name: 'Raw Meat', category: 'food', description: 'Uncooked game meat. Cook at a campfire to avoid illness.', stackMax: 20, icon: 'Beef', color: '#c84b4b', hungerRestore: 16, healthRestore: -8, poisonous: true },
  cooked_meat: { id: 'cooked_meat', name: 'Roasted Meat', category: 'food', description: 'Hot, nourishing meal cooked over an open fire.', stackMax: 20, icon: 'Flame', color: '#c9783e', hungerRestore: 42, healthRestore: 10, energyRestore: 12 },
  fish_raw: { id: 'fish_raw', name: 'Fresh Fish', category: 'food', description: 'Caught from tropical rivers or frozen holes.', stackMax: 20, icon: 'Fish', color: '#58b4c9', hungerRestore: 14 },
  fish_cooked: { id: 'fish_cooked', name: 'Grilled Fish', category: 'food', description: 'Clean protein restored with salt and smoke.', stackMax: 20, icon: 'Utensils', color: '#df9d57', hungerRestore: 36, thirstRestore: 5, healthRestore: 8 },
  clean_water: { id: 'clean_water', name: 'Clean Water', category: 'water', description: 'Purified drinking water collected from rain or streams.', stackMax: 10, icon: 'Droplets', color: '#38bdf8', thirstRestore: 45, energyRestore: 6 },
  dirty_water: { id: 'dirty_water', name: 'Murky Water', category: 'water', description: 'Stagnant water. May cause poisoning if consumed raw.', stackMax: 10, icon: 'Droplet', color: '#708469', thirstRestore: 22, healthRestore: -10, poisonous: true },

  // Medical
  herb: { id: 'herb', name: 'Medicinal Herb', category: 'medical', description: 'Bitter mountain leaf used in poultices and antivenom.', stackMax: 30, icon: 'Flower2', color: '#4ade80', healthRestore: 10 },
  bandage: { id: 'bandage', name: 'Bandage', category: 'medical', description: 'Stops bleeding and restores 35 health.', stackMax: 12, icon: 'Bandage', color: '#f1f5f9', healthRestore: 35 },
  medkit: { id: 'medkit', name: 'Trauma Kit', category: 'medical', description: 'Full emergency field kit from crash luggage.', stackMax: 5, icon: 'HeartPulse', color: '#ef4444', healthRestore: 75, energyRestore: 25 },
  antidote: { id: 'antidote', name: 'Herbal Tonic', category: 'medical', description: 'Cures poisoning and restores calm focus.', stackMax: 8, icon: 'FlaskConical', color: '#22c55e', healthRestore: 20, energyRestore: 20 },

  // Clothing
  warm_coat: { id: 'warm_coat', name: 'Insulated Pelt Coat', category: 'clothing', description: 'Essential fur-lined coat for surviving the snowy mountains.', stackMax: 1, icon: 'Shield', color: '#c4a484', warmth: 6.0, equippable: 'clothing' },

  // Placeable crafted structures
  campfire_kit: { id: 'campfire_kit', name: 'Campfire Kit', category: 'tools', description: 'Place a crackling campfire to cook food and stay warm.', stackMax: 5, icon: 'Flame', color: '#f59e0b', placeable: 'campfire' },
  shelter_kit: { id: 'shelter_kit', name: 'Small Shelter Kit', category: 'tools', description: 'Place a lean-to shelter to sleep and restore energy.', stackMax: 3, icon: 'Tent', color: '#84cc16', placeable: 'shelter' },
  water_collector_kit: { id: 'water_collector_kit', name: 'Water Collector', category: 'water', description: 'Dew and rain condenser producing clean water.', stackMax: 3, icon: 'GlassWater', color: '#38bdf8', placeable: 'water_collector' },
  storage_kit: { id: 'storage_kit', name: 'Storage Crate', category: 'materials', description: 'Shared team storage box synced across all players.', stackMax: 5, icon: 'Package', color: '#b48a5b', placeable: 'storage' },
  trap_kit: { id: 'trap_kit', name: 'Spike Trap', category: 'weapons', description: 'Snare defense that injures encroaching wildlife and creatures.', stackMax: 6, icon: 'TriangleAlert', color: '#ef4444', placeable: 'trap' },

  // Quest items
  keycard_alpha: { id: 'keycard_alpha', name: 'Lab Keycard A', category: 'quest', description: 'Recovered magnetic pass granting entry to Research Tunnel A.', stackMax: 1, icon: 'KeyRound', color: '#f59e0b' },
  keycard_omega: { id: 'keycard_omega', name: 'Bunker Keycard B', category: 'quest', description: 'High-clearance card from the Snowy Underground Bunker.', stackMax: 1, icon: 'Key', color: '#38bdf8' },
  flight_recorder: { id: 'flight_recorder', name: 'Flight Black Box', category: 'quest', description: 'Damaged cockpit log recording an electromagnetic anomaly.', stackMax: 1, icon: 'Radio', color: '#fb7185' },
  research_dossier: { id: 'research_dossier', name: 'Subject Zero Notes', category: 'quest', description: 'Classified island expedition logs detailing Project Eidolon.', stackMax: 5, icon: 'FileText', color: '#e2e8f0' },
};

export const CRAFT_RECIPES: CraftRecipe[] = [
  { id: 'r_wooden_axe', resultId: 'wooden_axe', resultQty: 1, category: 'tools', ingredients: [{ itemId: 'wood', qty: 4 }, { itemId: 'fiber', qty: 2 }], description: 'Basic axe for cutting timber.' },
  { id: 'r_stone_axe', resultId: 'stone_axe', resultQty: 1, category: 'tools', ingredients: [{ itemId: 'wood', qty: 3 }, { itemId: 'stone', qty: 4 }, { itemId: 'fiber', qty: 3 }], description: 'High-efficiency axe & pick.' },
  { id: 'r_wooden_club', resultId: 'wooden_club', resultQty: 1, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 5 }, { itemId: 'fiber', qty: 1 }], description: 'Sturdy melee club.' },
  { id: 'r_hunting_knife', resultId: 'hunting_knife', resultQty: 1, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 1 }, { itemId: 'iron_ore', qty: 2 }, { itemId: 'hide', qty: 1 }], description: 'Fast blade for hunting & defense.' },
  { id: 'r_spear', resultId: 'spear', resultQty: 1, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 4 }, { itemId: 'stone', qty: 2 }, { itemId: 'fiber', qty: 3 }], description: 'Long-reach thrusting spear.' },
  { id: 'r_bow', resultId: 'bow', resultQty: 1, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 5 }, { itemId: 'fiber', qty: 6 }], description: 'Silent hunting bow.' },
  { id: 'r_arrows', resultId: 'arrows', resultQty: 6, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 2 }, { itemId: 'stone', qty: 1 }, { itemId: 'fiber', qty: 2 }], description: 'Bundle of 6 arrows.' },
  { id: 'r_torch', resultId: 'torch', resultQty: 1, category: 'tools', ingredients: [{ itemId: 'wood', qty: 2 }, { itemId: 'cloth', qty: 1 }], description: 'Warm handheld light source.' },
  { id: 'r_campfire', resultId: 'campfire_kit', resultQty: 1, category: 'tools', ingredients: [{ itemId: 'wood', qty: 5 }, { itemId: 'stone', qty: 4 }], description: 'Warmth, light, and cooking station.' },
  { id: 'r_water_collector', resultId: 'water_collector_kit', resultQty: 1, category: 'water', ingredients: [{ itemId: 'wood', qty: 4 }, { itemId: 'cloth', qty: 2 }, { itemId: 'fiber', qty: 3 }], description: 'Collects clean drinking water.' },
  { id: 'r_shelter', resultId: 'shelter_kit', resultQty: 1, category: 'tools', ingredients: [{ itemId: 'wood', qty: 10 }, { itemId: 'fiber', qty: 8 }, { itemId: 'cloth', qty: 2 }], description: 'Sleep & respawn shelter.' },
  { id: 'r_storage', resultId: 'storage_kit', resultQty: 1, category: 'materials', ingredients: [{ itemId: 'wood', qty: 8 }, { itemId: 'iron_ore', qty: 2 }], description: 'Shared base storage box.' },
  { id: 'r_trap', resultId: 'trap_kit', resultQty: 1, category: 'weapons', ingredients: [{ itemId: 'wood', qty: 6 }, { itemId: 'stone', qty: 3 }], description: 'Defensive ground snare.' },
  { id: 'r_warm_coat', resultId: 'warm_coat', resultQty: 1, category: 'clothing', ingredients: [{ itemId: 'hide', qty: 4 }, { itemId: 'cloth', qty: 3 }, { itemId: 'fiber', qty: 4 }], description: 'Protects against freezing alpine winds.' },
  { id: 'r_bandage', resultId: 'bandage', resultQty: 2, category: 'medical', ingredients: [{ itemId: 'cloth', qty: 2 }, { itemId: 'herb', qty: 1 }], description: 'Field dressing (+35 HP).' },
  { id: 'r_antidote', resultId: 'antidote', resultQty: 1, category: 'medical', ingredients: [{ itemId: 'herb', qty: 3 }, { itemId: 'clean_water', qty: 1 }], description: 'Cures toxins & restores energy.' },
  { id: 'r_cooked_meat', resultId: 'cooked_meat', resultQty: 1, category: 'food', ingredients: [{ itemId: 'raw_meat', qty: 1 }], station: 'campfire', description: 'Cook meat safely near a campfire.' },
  { id: 'r_cooked_fish', resultId: 'fish_cooked', resultQty: 1, category: 'food', ingredients: [{ itemId: 'fish_raw', qty: 1 }], station: 'campfire', description: 'Grill fish near a campfire.' },
  { id: 'r_boil_water', resultId: 'clean_water', resultQty: 1, category: 'water', ingredients: [{ itemId: 'dirty_water', qty: 1 }], station: 'campfire', description: 'Boil murky water over a fire.' },
];

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  foundation: { type: 'foundation', name: 'Foundation', hp: 220, cost: [{ itemId: 'wood', qty: 6 }, { itemId: 'stone', qty: 2 }], size: [4, 0.5, 4], description: 'Raised timber base platform.' },
  wall: { type: 'wall', name: 'Timber Wall', hp: 160, cost: [{ itemId: 'wood', qty: 5 }], size: [4, 3.2, 0.4], description: 'Reinforced log defense wall.' },
  door: { type: 'door', name: 'Doorway', hp: 140, cost: [{ itemId: 'wood', qty: 6 }, { itemId: 'fiber', qty: 2 }], size: [4, 3.2, 0.4], description: 'Framed wall with hinged door.' },
  window: { type: 'window', name: 'Window Wall', hp: 130, cost: [{ itemId: 'wood', qty: 5 }], size: [4, 3.2, 0.4], description: 'Timber wall with lookout shutter.' },
  roof: { type: 'roof', name: 'Roof Panel', hp: 120, cost: [{ itemId: 'wood', qty: 5 }, { itemId: 'fiber', qty: 3 }], size: [4.2, 0.35, 4.2], description: 'Weatherproof thatch-and-timber roof.' },
  stairs: { type: 'stairs', name: 'Stairs', hp: 140, cost: [{ itemId: 'wood', qty: 6 }], size: [3, 3, 4], description: 'Wooden ramp to upper decks.' },
  fence: { type: 'fence', name: 'Palisade Fence', hp: 180, cost: [{ itemId: 'wood', qty: 4 }], size: [4, 2.2, 0.35], description: 'Sharpened log perimeter barrier.' },
  watchtower: { type: 'watchtower', name: 'Watchtower', hp: 320, cost: [{ itemId: 'wood', qty: 14 }, { itemId: 'stone', qty: 4 }], size: [3.6, 6.2, 3.6], description: 'Elevated timber lookout post.' },
  storage: { type: 'storage', name: 'Storage Box', hp: 120, cost: [{ itemId: 'wood', qty: 6 }, { itemId: 'iron_ore', qty: 1 }], size: [1.8, 1.0, 1.1], description: 'Shared survivor stash.' },
  campfire: { type: 'campfire', name: 'Campfire', hp: 80, cost: [{ itemId: 'wood', qty: 4 }, { itemId: 'stone', qty: 3 }], size: [1.6, 0.5, 1.6], description: 'Heat, light, and cooking hearth.' },
  shelter: { type: 'shelter', name: 'Shelter', hp: 160, cost: [{ itemId: 'wood', qty: 8 }, { itemId: 'fiber', qty: 6 }], size: [3.2, 2.3, 2.6], description: 'Lean-to tent for sleeping.' },
  water_collector: { type: 'water_collector', name: 'Water Collector', hp: 90, cost: [{ itemId: 'wood', qty: 4 }, { itemId: 'cloth', qty: 2 }], size: [1.6, 1.8, 1.6], description: 'Condenses clean drinking water.' },
  trap: { type: 'trap', name: 'Spike Trap', hp: 100, cost: [{ itemId: 'wood', qty: 5 }, { itemId: 'stone', qty: 2 }], size: [2.1, 0.5, 2.1], description: 'Damages hostile creatures.' },
};

export const INITIAL_MISSIONS: MissionProgress[] = [
  {
    id: 'm_crash_clues',
    title: 'Investigate the Crash & Wreckage',
    description: 'Search the beach crash site and shipwreck to recover 3 expedition clue logs.',
    kind: 'main',
    goal: 3,
    progress: 0,
    completed: false,
    rewardText: 'Unlocks Research Facility coordinates',
  },
  {
    id: 'm_first_camp',
    title: 'Establish Base Camp',
    description: 'Build a Campfire and a Small Shelter to survive the island nights.',
    kind: 'main',
    goal: 2,
    progress: 0,
    completed: false,
    rewardText: 'Warmth & rest checkpoint',
  },
  {
    id: 'm_keycards',
    title: 'Recover Security Keycards',
    description: 'Find both Lab Keycard A (Tropical Cave) and Bunker Keycard B (Snowy Bunker).',
    kind: 'main',
    goal: 2,
    progress: 0,
    completed: false,
    rewardText: 'Access to the Final Underground Vault',
  },
  {
    id: 'm_power',
    title: 'Restore Electrical Grid',
    description: 'Interact with the abandoned research generator using Iron Scrap & Circuits.',
    kind: 'main',
    goal: 1,
    progress: 0,
    completed: false,
    rewardText: 'Activates the underground facility beacon',
  },
  {
    id: 'm_hunt',
    title: 'Island Provisions',
    description: 'Gather wood, stone, or berries and hunt wildlife across either biome.',
    kind: 'side',
    goal: 5,
    progress: 0,
    completed: false,
    rewardText: 'Field survival readiness',
  },
];

export const STORY_CLUES: Record<string, { title: string; text: string }> = {
  clue_01: {
    title: 'Flight 408 — Torn Manifest',
    text: 'All instruments spiked to zero two miles offshore. The captain reported blue static rising from the northern mountain ridge before impact.',
  },
  clue_02: {
    title: 'Village Elder Journal',
    text: 'When the research domes opened beneath the ice, the jungle went silent. Do not follow the tall silhouettes watching from the palms.',
  },
  clue_03: {
    title: 'Dr. K. Mercer — Lab Memo 09',
    text: 'Generator backup holds the containment doors sealed. If power drops, the Cave Dwellers surface before midnight. Light repels them briefly.',
  },
  clue_04: {
    title: 'Shipwreck Captain Log',
    text: 'We ran aground chasing a distress signal that repeated our own voices. Keycard Alpha was dropped inside the eastern waterfall cavern.',
  },
  clue_05: {
    title: 'Northern Bunker Transmission',
    text: 'Sub-zero vault integrity holding. Keycard Omega secured inside the alpine bunker. Bring a pelt coat—the storm steals heat in minutes.',
  },
};

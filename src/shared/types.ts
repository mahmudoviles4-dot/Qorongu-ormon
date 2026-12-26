export type BiomeType = 'beach' | 'tropical' | 'mountain' | 'transition' | 'snow' | 'frozen_lake' | 'cave' | 'ocean';

export type WeatherType = 'clear' | 'fog' | 'rain' | 'storm' | 'snowstorm';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type ItemCategory =
  | 'weapons'
  | 'tools'
  | 'food'
  | 'water'
  | 'medical'
  | 'materials'
  | 'clothing'
  | 'quest';

export type BuildingType =
  | 'foundation'
  | 'wall'
  | 'door'
  | 'window'
  | 'roof'
  | 'stairs'
  | 'fence'
  | 'watchtower'
  | 'storage'
  | 'campfire'
  | 'shelter'
  | 'water_collector'
  | 'trap';

export type AnimalSpecies = 'deer' | 'rabbit' | 'wolf' | 'bear' | 'bird' | 'fish' | 'boar';

export type EnemySpecies = 'watcher' | 'hunter' | 'screamer' | 'mutant' | 'cave_dweller';

export type ResourceKind =
  | 'palm_tree'
  | 'jungle_tree'
  | 'pine_tree'
  | 'rock'
  | 'iron_rock'
  | 'berry_bush'
  | 'poison_bush'
  | 'herb'
  | 'scrap_pile'
  | 'loot_crate'
  | 'clue_note'
  | 'keycard'
  | 'generator'
  | 'bunker_door'
  | 'radio_tower'
  | 'fresh_water';

export type ConnectionState = 'offline' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type PlayerActionAnim =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'crouch'
  | 'swim'
  | 'climb'
  | 'fall'
  | 'attack'
  | 'gather'
  | 'downed';

export interface CharacterAppearance {
  face: 'determined' | 'weathered' | 'scarred' | 'calm';
  hair: 'short' | 'swept' | 'buzz' | 'ponytail';
  hairColor: string;
  skinColor: string;
  outfit: 'survivor' | 'ranger' | 'medic' | 'parka';
  outfitColor: string;
  backpack: 'canvas' | 'tactical' | 'expedition' | 'none';
  gloves: string;
  shoes: string;
  headwear: 'none' | 'cap' | 'beanie' | 'goggles' | 'hood';
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  face: 'determined',
  hair: 'short',
  hairColor: '#2b1e16',
  skinColor: '#c99776',
  outfit: 'survivor',
  outfitColor: '#4c5b48',
  backpack: 'canvas',
  gloves: '#3a332e',
  shoes: '#2d2621',
  headwear: 'none',
};

export interface InventorySlot {
  itemId: string;
  quantity: number;
}

export interface SurvivalStats {
  health: number;      // 0..100
  hunger: number;      // 0..100
  thirst: number;      // 0..100
  stamina: number;     // 0..100
  energy: number;      // 0..100
  temperature: number; // 28..40 Celsius (normal 36.8)
  fatigue: number;     // 0..100 (0 rested, 100 exhausted)
  battery: number;     // 0..100 flashlight battery
  poisoned: boolean;
  bleeding: boolean;
  warmthBonus: number; // from clothing
}

export const DEFAULT_STATS: SurvivalStats = {
  health: 100,
  hunger: 92,
  thirst: 90,
  stamina: 100,
  energy: 95,
  temperature: 36.8,
  fatigue: 8,
  battery: 100,
  poisoned: false,
  bleeding: false,
  warmthBonus: 0,
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RemotePlayerState {
  id: string;
  uid: string;
  nickname: string;
  photoURL?: string;
  appearance: CharacterAppearance;
  pos: Vec3;
  yaw: number;
  pitch: number;
  anim: PlayerActionAnim;
  heldItemId: string;
  flashlightOn: boolean;
  health: number;
  downed: boolean;
  reviveProgress: number;
  ready: boolean;
  isHost: boolean;
  lastUpdate: number;
  pingMs?: number;
}

export interface WorldBuilding {
  id: string;
  type: BuildingType;
  pos: Vec3;
  rotY: number;
  hp: number;
  maxHp: number;
  ownerId: string;
  ownerName: string;
  createdAt: number;
  isOpen?: boolean;
  storage?: InventorySlot[];
  fuel?: number;
}

export interface WorldResourceNode {
  id: string;
  kind: ResourceKind;
  pos: Vec3;
  rotY: number;
  scale: number;
  hp: number;
  maxHp: number;
  depletedUntil: number; // 0 = alive, timestamp = respawns after
  biome: BiomeType;
  clueId?: string;
}

export interface AnimalState {
  id: string;
  species: AnimalSpecies;
  pos: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'wander' | 'eat' | 'flee' | 'chase' | 'attack' | 'dead';
  targetPos: Vec3;
  speed: number;
  respawnAt: number;
}

export interface EnemyState {
  id: string;
  species: EnemySpecies;
  pos: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'patrol' | 'observe' | 'investigate' | 'chase' | 'attack' | 'retreat' | 'search' | 'dead';
  targetPlayerId: string | null;
  alertLevel: number;
  lastKnownPos: Vec3 | null;
  respawnAt: number;
}

export interface DroppedItem {
  id: string;
  itemId: string;
  quantity: number;
  pos: Vec3;
  droppedBy: string;
  createdAt: number;
}

export interface RoomSettings {
  friendlyFire: boolean;
  deathPenalty: 'drop_some' | 'keep' | 'drop_all';
  difficulty: 'normal' | 'hard' | 'nightmare';
  maxPlayers: number;
  isPrivate: boolean;
}

export interface MissionProgress {
  id: string;
  title: string;
  description: string;
  kind: 'main' | 'side';
  goal: number;
  progress: number;
  completed: boolean;
  rewardText: string;
}

export interface WorldStateSnapshot {
  roomCode: string;
  roomName: string;
  isPrivate: boolean;
  hostId: string;
  phase: 'lobby' | 'playing';
  settings: RoomSettings;
  timeOfDay: number; // 0..24 hours
  dayCount: number;
  weather: WeatherType;
  weatherIntensity: number; // 0..1
  powerRestored: boolean;
  bunkerUnlocked: boolean;
  cluesFound: string[];
  keycardsFound: string[];
  players: RemotePlayerState[];
  buildings: WorldBuilding[];
  resources: WorldResourceNode[];
  animals: AnimalState[];
  enemies: EnemyState[];
  droppedItems: DroppedItem[];
  missions: MissionProgress[];
  sharedStorage: InventorySlot[];
  eventsLog: { id: string; text: string; time: number; kind: 'info' | 'danger' | 'mission' | 'chat' }[];
}

export interface PublicRoomListing {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: 'lobby' | 'playing';
  difficulty: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  time: number;
  system?: boolean;
}

export interface ControlButtonLayout {
  id: string;
  label: string;
  x: number; // % from left (0..100)
  y: number; // % from top (0..100)
  size: number; // multiplier 0.7..1.5
  opacity: number; // 0.3..1.0
}

export interface MobileControlSettings {
  buttons: ControlButtonLayout[];
  joystickX: number;
  joystickY: number;
  joystickSize: number;
  joystickOpacity: number;
  lookSensitivity: number;
  invertY: boolean;
  showMobileControls: 'auto' | 'always' | 'off';
}

export interface GameSettings {
  graphics: GraphicsPreset;
  masterVolume: number;
  musicVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  showFps: boolean;
  cameraMode: 'first' | 'third';
  mobileControls: MobileControlSettings;
}

export const DEFAULT_CONTROL_BUTTONS: ControlButtonLayout[] = [
  { id: 'jump', label: 'Jump', x: 89, y: 72, size: 1.0, opacity: 0.78 },
  { id: 'crouch', label: 'Crouch', x: 79, y: 83, size: 0.9, opacity: 0.72 },
  { id: 'run', label: 'Run', x: 16, y: 50, size: 0.92, opacity: 0.74 },
  { id: 'attack', label: 'Strike', x: 79, y: 65, size: 1.12, opacity: 0.85 },
  { id: 'interact', label: 'Use', x: 70, y: 75, size: 0.98, opacity: 0.8 },
  { id: 'flashlight', label: 'Light', x: 89, y: 52, size: 0.86, opacity: 0.74 },
  { id: 'build', label: 'Build', x: 69, y: 58, size: 0.86, opacity: 0.74 },
  { id: 'inventory', label: 'Bag', x: 90, y: 87, size: 0.9, opacity: 0.78 },
];

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  masterVolume: 0.8,
  musicVolume: 0.5,
  ambientVolume: 0.75,
  sfxVolume: 0.9,
  showFps: false,
  cameraMode: 'first',
  mobileControls: {
    buttons: DEFAULT_CONTROL_BUTTONS,
    joystickX: 12,
    joystickY: 75,
    joystickSize: 1.0,
    joystickOpacity: 0.74,
    lookSensitivity: 1.0,
    invertY: false,
    showMobileControls: 'auto',
  },
};

export interface PlayerProfileDoc {
  uid: string;
  nickname: string;
  photoURL: string;
  appearance: CharacterAppearance;
  inventory: InventorySlot[];
  stats: SurvivalStats;
  settings: GameSettings;
  lastRoomCode: string;
  cluesFound: string[];
  updatedAt: any;
  createdAt?: any;
}

import { BiomeType, Vec3, WorldResourceNode } from './types';

export const WORLD_RADIUS = 520;
export const WORLD_HALF_SIZE = 540;
export const WATER_LEVEL = 0.0;
export const FROZEN_LAKE_CENTER = { x: -72, z: -135, radius: 44, level: 11.4 };
export const TROPICAL_LAKE_CENTER = { x: 74, z: 72, radius: 34, level: 2.2 };

// Important points of interest shared by terrain flattening, 3D builders, server spawning, and HUD compass
export interface WorldPOI {
  id: string;
  name: string;
  pos: Vec3;
  radius: number;
  biome: BiomeType;
  kind: 'crash' | 'village' | 'shipwreck' | 'research' | 'cave_tropical' | 'camp' | 'cabin' | 'cave_snow' | 'bunker' | 'frozen_lake' | 'waterfall';
}

export const WORLD_POIS: WorldPOI[] = [
  { id: 'poi_crash', name: 'Flight 408 Crash Site', pos: { x: 0, y: 0, z: 122 }, radius: 22, biome: 'beach', kind: 'crash' },
  { id: 'poi_shipwreck', name: 'Stranded Shipwreck', pos: { x: -128, y: 0, z: 162 }, radius: 26, biome: 'beach', kind: 'shipwreck' },
  { id: 'poi_village', name: 'Abandoned Village', pos: { x: -64, y: 0, z: 68 }, radius: 28, biome: 'tropical', kind: 'village' },
  { id: 'poi_waterfall', name: 'Emerald Waterfall Lake', pos: { x: 74, y: 0, z: 72 }, radius: 38, biome: 'tropical', kind: 'waterfall' },
  { id: 'poi_camp', name: 'Hostile Ridge Camp', pos: { x: 18, y: 0, z: 22 }, radius: 22, biome: 'tropical', kind: 'camp' },
  { id: 'poi_research', name: 'Abandoned Research Facility', pos: { x: 108, y: 0, z: -8 }, radius: 28, biome: 'transition', kind: 'research' },
  { id: 'poi_cave_tropical', name: 'Eastern Jungle Cave', pos: { x: 158, y: 0, z: 86 }, radius: 26, biome: 'cave', kind: 'cave_tropical' },
  { id: 'poi_cabin', name: 'Alpine Ranger Cabins', pos: { x: 54, y: 0, z: -102 }, radius: 26, biome: 'snow', kind: 'cabin' },
  { id: 'poi_frozen_lake', name: 'Mirror Frozen Lake', pos: { x: -72, y: 0, z: -135 }, radius: 46, biome: 'frozen_lake', kind: 'frozen_lake' },
  { id: 'poi_cave_snow', name: 'Glacier Cave', pos: { x: -148, y: 0, z: -96 }, radius: 26, biome: 'cave', kind: 'cave_snow' },
  { id: 'poi_bunker', name: 'Underground Bunker 04', pos: { x: 4, y: 0, z: -186 }, radius: 28, biome: 'snow', kind: 'bunker' },
];

export function hash2D(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + 1442695041;
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return val / norm;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 0 = full tropical, 1 = full snowy biome. Seamless organic border around z = -22.
 */
export function getSnowFactor(x: number, z: number): number {
  const curve = Math.sin(x * 0.011) * 24 + (fbm2D(x * 0.008 + 7.1, z * 0.008 - 3.4, 3) - 0.5) * 32;
  const raw = (-z + curve - 12) / 58;
  return Math.max(0, Math.min(1, smooth(Math.max(0, Math.min(1, raw)))));
}

/**
 * Exact deterministic heightmap shared identically by Three.js terrain mesh, prop placement, and authoritative server physics.
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const edgeNoise = (fbm2D(x * 0.007 + 2.3, z * 0.007 + 5.1, 3) - 0.5) * 60;
  const normR = (r + edgeNoise) / WORLD_RADIUS;

  // Island mask falls smoothly below sea level past coastline
  let islandMask = 1.0 - Math.pow(Math.max(0, normR), 2.35);
  if (normR > 1.06) {
    islandMask = -Math.min(1.4, (normR - 1.06) * 3.8 + 0.08);
  }

  const baseNoise = fbm2D(x * 0.0085 + 11.4, z * 0.0085 - 9.2, 4);
  const detailNoise = fbm2D(x * 0.032 - 3.1, z * 0.032 + 6.7, 3);
  const ridge = 1.0 - Math.abs(fbm2D(x * 0.0065 + 4.0, z * 0.0065 + 1.5, 3) * 2 - 1);

  const snow = getSnowFactor(x, z);

  // Tropical lowland rolling hills + northern elevated alpine peaks
  let h = islandMask * (9 + baseNoise * 16 + detailNoise * 3.2);
  h += islandMask > 0 ? Math.max(0, islandMask) * snow * (14 + ridge * ridge * 24) : 0;

  // Central mountain divide for dramatic biome transition
  const centralBand = Math.exp(-Math.pow((z + 18) / 36, 2)) * (1 - Math.exp(-Math.pow((x + 12) / 52, 2)));
  h += Math.max(0, islandMask) * centralBand * 11 * (0.6 + 0.4 * ridge);

  // Slight coastal sandy beach shelf in southern tropical half
  if (z > 80 && normR > 0.35 && normR < 0.96) {
    const shelf = Math.exp(-Math.pow((normR - 0.72) / 0.24, 2));
    h = h * (1 - shelf * 0.45) + 2.2 * shelf * 0.45;
  }

  // Smooth river carving flowing from northern ridge all the way to the southern sea
  const riverCenterX = 36 + Math.sin(z * 0.015) * 44;
  const distRiver = Math.abs(x - riverCenterX);
  if (distRiver < 18 && z > -24 && z < 470) {
    const rt = 1 - distRiver / 18;
    const carve = smooth(rt);
    const riverBed = z > 72 ? -0.9 : 1.8 - (z / 120) * 1.6;
    h = h * (1 - carve * 0.72) + riverBed * carve * 0.72;
  }

  // Tropical waterfall lake basin
  const dTropLake = Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z);
  if (dTropLake < TROPICAL_LAKE_CENTER.radius + 14) {
    const lt = Math.max(0, Math.min(1, (TROPICAL_LAKE_CENTER.radius + 14 - dTropLake) / 16));
    const blend = smooth(lt);
    const target = dTropLake < TROPICAL_LAKE_CENTER.radius - 4 ? TROPICAL_LAKE_CENTER.level - 2.3 : TROPICAL_LAKE_CENTER.level + 0.8;
    h = h * (1 - blend) + target * blend;
  }

  // Frozen alpine lake (flat ice sheet at FROZEN_LAKE_CENTER.level)
  const dSnowLake = Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z);
  if (dSnowLake < FROZEN_LAKE_CENTER.radius + 16) {
    const lt = Math.max(0, Math.min(1, (FROZEN_LAKE_CENTER.radius + 16 - dSnowLake) / 18));
    const blend = smooth(lt);
    h = h * (1 - blend) + FROZEN_LAKE_CENTER.level * blend;
  }

  // Flatten POI pads gently so buildings, crash site, cabins, bunker sit cleanly on ground
  const padHeights: Record<string, number> = {
    poi_crash: 2.8,
    poi_shipwreck: 0.9,
    poi_village: 5.5,
    poi_camp: 9.8,
    poi_research: 12.5,
    poi_cave_tropical: 9.0,
    poi_cabin: 16.5,
    poi_cave_snow: 20.0,
    poi_bunker: 18.5,
  };
  for (const poi of WORLD_POIS) {
    const targetH = padHeights[poi.id];
    if (targetH === undefined) continue;
    const d = Math.hypot(x - poi.pos.x, z - poi.pos.z);
    if (d < poi.radius + 14) {
      const pt = smooth(Math.max(0, Math.min(1, (poi.radius + 14 - d) / 16)));
      h = h * (1 - pt * 0.9) + targetH * pt * 0.9;
    }
  }

  // Deepen sea floor gently outside coast
  if (r > WORLD_RADIUS + 20) {
    h = Math.min(h, -6);
  }
  return Math.max(-10, h);
}

export function getBiomeAt(x: number, z: number): BiomeType {
  const h = groundHeightAt(x, z);
  if (h < WATER_LEVEL - 0.15) return 'ocean';

  // Caves
  const dCaveT = Math.hypot(x - 158, z - 86);
  const dCaveS = Math.hypot(x + 148, z + 96);
  if (dCaveT < 18 || dCaveS < 18) return 'cave';

  // Frozen lake
  if (Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z) < FROZEN_LAKE_CENTER.radius) {
    return 'frozen_lake';
  }

  const snow = getSnowFactor(x, z);
  if (snow > 0.62) return 'snow';
  if (snow > 0.25) return 'transition';
  if (h < 3.4 && z > 80) return 'beach';
  if (h > 25) return 'mountain';
  return 'tropical';
}

export function getAmbientTemperature(x: number, z: number, timeOfDay: number, weather: string): number {
  const snow = getSnowFactor(x, z);
  const h = Math.max(0, groundHeightAt(x, z));
  const nightDip = Math.cos(((timeOfDay - 14) / 24) * Math.PI * 2) * 4.5; // warmest 14:00, coldest 02:00
  let temp = 27 - snow * 31 - h * 0.16 + nightDip;
  if (weather === 'rain') temp -= 3.5;
  if (weather === 'storm') temp -= 5.5;
  if (weather === 'snowstorm') temp -= 11;
  return temp;
}

export function getWaterHeightAt(x: number, z: number): number {
  if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius + 2) {
    return TROPICAL_LAKE_CENTER.level;
  }
  return WATER_LEVEL;
}

export function isNearPOI(x: number, z: number, pad = 2): boolean {
  for (const poi of WORLD_POIS) {
    if (poi.kind === 'frozen_lake' || poi.kind === 'waterfall') continue;
    if (Math.hypot(x - poi.pos.x, z - poi.pos.z) < poi.radius + pad) return true;
  }
  return false;
}

/**
 * Generates deterministic resource nodes shared across server and clients so gathering/respawning stays authoritative.
 */
export function generateWorldResources(seed = 4082026): WorldResourceNode[] {
  const rng = mulberry32(seed);
  const nodes: WorldResourceNode[] = [];
  let idx = 0;

  const pushNode = (
    kind: WorldResourceNode['kind'],
    x: number,
    z: number,
    hp: number,
    scale: number,
    clueId?: string,
  ) => {
    const y = groundHeightAt(x, z);
    nodes.push({
      id: `res_${idx++}`,
      kind,
      pos: { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) },
      rotY: +(rng() * Math.PI * 2).toFixed(2),
      scale: +scale.toFixed(2),
      hp,
      maxHp: hp,
      depletedUntil: 0,
      biome: getBiomeAt(x, z),
      ...(clueId ? { clueId } : {}),
    });
  };

  // Fixed story & quest interactables
  pushNode('clue_note', 4, 126, 1, 1, 'clue_01');       // Crash site manifest
  pushNode('clue_note', -62, 69, 1, 1, 'clue_02');     // Village journal
  pushNode('clue_note', 108, -10, 1, 1, 'clue_03');    // Research memo
  pushNode('clue_note', -124, 158, 1, 1, 'clue_04');   // Shipwreck captain log
  pushNode('clue_note', 6, -184, 1, 1, 'clue_05');     // Bunker transmission

  pushNode('keycard', 162, 88, 1, 1, 'keycard_alpha');    // Tropical cave
  pushNode('keycard', 8, -191, 1, 1, 'keycard_omega');    // Snowy bunker
  pushNode('generator', 112, -2, 1, 1);                   // Research facility generator
  pushNode('bunker_door', 4, -194, 1, 1);                 // Final vault entrance
  pushNode('radio_tower', 100, -14, 1, 1);

  // Supply crates near POIs
  const crateSpots: [number, number][] = [
    [-6, 124], [8, 118], [-126, 165], [-131, 159],
    [-68, 72], [-58, 63], [16, 20], [22, 26],
    [104, -5], [114, -12], [52, -98], [58, -104],
    [154, 84], [-145, -94], [0, -182],
  ];
  for (const [cx, cz] of crateSpots) {
    pushNode('loot_crate', cx, cz, 25, 1);
  }

  // Fresh water spots near waterfall lake
  pushNode('fresh_water', TROPICAL_LAKE_CENTER.x - 16, TROPICAL_LAKE_CENTER.z + 24, 999, 1);
  pushNode('fresh_water', 38, 108, 999, 1);

  // Trees, boulders, ore, berries, herbs, scrap across the expanded island
  for (let i = 0; i < 1150; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 16 + Math.sqrt(rng()) * (WORLD_RADIUS - 38);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.8) continue;
    if (isNearPOI(x, z, 6)) continue;
    if (Math.hypot(x - FROZEN_LAKE_CENTER.x, z - FROZEN_LAKE_CENTER.z) < FROZEN_LAKE_CENTER.radius + 4) continue;
    if (Math.hypot(x - TROPICAL_LAKE_CENTER.x, z - TROPICAL_LAKE_CENTER.z) < TROPICAL_LAKE_CENTER.radius + 3) continue;

    const biome = getBiomeAt(x, z);
    const roll = rng();

    if (biome === 'beach') {
      if (roll < 0.42) pushNode('palm_tree', x, z, 65, 0.85 + rng() * 0.45);
      else if (roll < 0.62) pushNode('rock', x, z, 80, 0.7 + rng() * 0.8);
      else if (roll < 0.8) pushNode('scrap_pile', x, z, 40, 0.9 + rng() * 0.3);
      else pushNode('berry_bush', x, z, 15, 0.9 + rng() * 0.3);
    } else if (biome === 'tropical' || biome === 'mountain') {
      if (roll < 0.28) pushNode('palm_tree', x, z, 65, 0.85 + rng() * 0.5);
      else if (roll < 0.58) pushNode('jungle_tree', x, z, 85, 0.85 + rng() * 0.5);
      else if (roll < 0.72) pushNode('rock', x, z, 90, 0.75 + rng() * 0.9);
      else if (roll < 0.8) pushNode('iron_rock', x, z, 110, 0.8 + rng() * 0.5);
      else if (roll < 0.9) pushNode('berry_bush', x, z, 15, 0.85 + rng() * 0.35);
      else if (roll < 0.95) pushNode('poison_bush', x, z, 15, 0.85 + rng() * 0.3);
      else pushNode('herb', x, z, 12, 0.9 + rng() * 0.3);
    } else if (biome === 'transition') {
      if (roll < 0.45) pushNode('pine_tree', x, z, 80, 0.85 + rng() * 0.45);
      else if (roll < 0.65) pushNode('jungle_tree', x, z, 80, 0.85 + rng() * 0.4);
      else if (roll < 0.82) pushNode('rock', x, z, 95, 0.8 + rng() * 0.8);
      else if (roll < 0.92) pushNode('iron_rock', x, z, 115, 0.8 + rng() * 0.5);
      else pushNode('herb', x, z, 12, 0.9 + rng() * 0.3);
    } else if (biome === 'snow') {
      if (roll < 0.56) pushNode('pine_tree', x, z, 85, 0.85 + rng() * 0.55);
      else if (roll < 0.75) pushNode('rock', x, z, 100, 0.8 + rng() * 0.9);
      else if (roll < 0.88) pushNode('iron_rock', x, z, 125, 0.8 + rng() * 0.5);
      else pushNode('herb', x, z, 12, 0.9 + rng() * 0.3);
    }
  }

  return nodes;
}

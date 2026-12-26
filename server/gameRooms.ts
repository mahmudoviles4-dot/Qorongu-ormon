import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AnimalSpecies,
  AnimalState,
  BuildingType,
  CharacterAppearance,
  DEFAULT_APPEARANCE,
  DroppedItem,
  EnemySpecies,
  EnemyState,
  InventorySlot,
  MissionProgress,
  PublicRoomListing,
  RemotePlayerState,
  RoomSettings,
  Vec3,
  WeatherType,
  WorldBuilding,
  WorldResourceNode,
  WorldStateSnapshot,
} from '../src/shared/types.ts';
import { BUILDINGS, INITIAL_MISSIONS, ITEMS } from '../src/shared/items.ts';
import {
  FROZEN_LAKE_CENTER,
  TROPICAL_LAKE_CENTER,
  WORLD_RADIUS,
  WATER_LEVEL,
  generateWorldResources,
  groundHeightAt,
} from '../src/shared/worldMath.ts';

const SAVE_DIR = path.resolve(process.cwd(), process.env.SAVE_DATA_DIR || '.world-data');
const MAX_ROOM_PLAYERS = 16;

function ensureSaveDir() {
  if (!fs.existsSync(SAVE_DIR)) {
    fs.mkdirSync(SAVE_DIR, { recursive: true });
  }
}

function safeRoomCode(raw: string): string {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function sanitizeText(raw: string, maxLen: number, fallback: string): string {
  const cleaned = String(raw || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function dist2D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function dist3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[crypto.randomInt(chars.length)];
  return out;
}

function spawnPosForIndex(idx: number): Vec3 {
  const angle = (idx / MAX_ROOM_PLAYERS) * Math.PI * 2;
  const x = Math.cos(angle) * 5.5;
  const z = 122 + Math.sin(angle) * 4.5;
  return { x: +x.toFixed(2), y: +groundHeightAt(x, z).toFixed(2), z: +z.toFixed(2) };
}

function createInitialAnimals(): AnimalState[] {
  const animals: AnimalState[] = [];
  const specs: { species: AnimalSpecies; count: number; hp: number; speed: number; zone: 'south' | 'north' | 'water' | 'sky' }[] = [
    { species: 'deer', count: 8, hp: 50, speed: 5.5, zone: 'south' },
    { species: 'rabbit', count: 9, hp: 22, speed: 6.2, zone: 'south' },
    { species: 'boar', count: 5, hp: 70, speed: 4.9, zone: 'south' },
    { species: 'wolf', count: 6, hp: 75, speed: 6.0, zone: 'north' },
    { species: 'bear', count: 3, hp: 165, speed: 4.4, zone: 'north' },
    { species: 'bird', count: 10, hp: 15, speed: 7.5, zone: 'sky' },
    { species: 'fish', count: 8, hp: 15, speed: 2.2, zone: 'water' },
  ];
  let id = 0;
  for (const s of specs) {
    for (let i = 0; i < s.count; i++) {
      let x = 0;
      let z = 0;
      let y = 0;
      if (s.zone === 'south') {
        x = (Math.random() - 0.5) * 260;
        z = 25 + Math.random() * 145;
        y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(x, z));
      } else if (s.zone === 'north') {
        x = (Math.random() - 0.5) * 260;
        z = -175 + Math.random() * 140;
        y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(x, z));
      } else if (s.zone === 'sky') {
        x = (Math.random() - 0.5) * 280;
        z = (Math.random() - 0.5) * 280;
        y = 18 + Math.random() * 18;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * (TROPICAL_LAKE_CENTER.radius - 10);
        x = TROPICAL_LAKE_CENTER.x + Math.cos(a) * r;
        z = TROPICAL_LAKE_CENTER.z + Math.sin(a) * r;
        y = TROPICAL_LAKE_CENTER.level - 0.35;
      }
      animals.push({
        id: `ani_${id++}`,
        species: s.species,
        pos: { x, y, z },
        yaw: Math.random() * Math.PI * 2,
        hp: s.hp,
        maxHp: s.hp,
        state: 'wander',
        targetPos: { x, y, z },
        speed: s.speed,
        respawnAt: 0,
      });
    }
  }
  return animals;
}

function createInitialEnemies(): EnemyState[] {
  const specs: { species: EnemySpecies; spots: [number, number][]; hp: number }[] = [
    { species: 'watcher', spots: [[-36, 48], [62, 22], [-18, -56], [42, -78]], hp: 110 },
    { species: 'hunter', spots: [[18, 22], [-48, 30], [85, -18], [-22, -110]], hp: 130 },
    { species: 'screamer', spots: [[-68, 76], [96, 36], [56, -108]], hp: 90 },
    { species: 'mutant', spots: [[108, -8], [4, -186], [-96, 130]], hp: 280 },
    { species: 'cave_dweller', spots: [[158, 86], [164, 82], [-148, -96], [-142, -100]], hp: 145 },
  ];
  const list: EnemyState[] = [];
  let id = 0;
  for (const s of specs) {
    for (const [x, z] of s.spots) {
      const y = groundHeightAt(x, z);
      list.push({
        id: `enm_${id++}`,
        species: s.species,
        pos: { x, y, z },
        yaw: Math.random() * Math.PI * 2,
        hp: s.hp,
        maxHp: s.hp,
        state: 'patrol',
        targetPlayerId: null,
        alertLevel: 0,
        lastKnownPos: null,
        respawnAt: 0,
      });
    }
  }
  return list;
}

interface PersistedRoomData {
  roomCode: string;
  roomName: string;
  isPrivate: boolean;
  hostUid: string;
  settings: RoomSettings;
  timeOfDay: number;
  dayCount: number;
  weather: WeatherType;
  powerRestored: boolean;
  bunkerUnlocked: boolean;
  cluesFound: string[];
  keycardsFound: string[];
  buildings: WorldBuilding[];
  resources: WorldResourceNode[];
  missions: MissionProgress[];
  sharedStorage: InventorySlot[];
  droppedItems: DroppedItem[];
  updatedAt: number;
}

export class GameRoom {
  roomCode: string;
  roomName: string;
  isPrivate: boolean;
  hostId = '';
  hostUid = '';
  phase: 'lobby' | 'playing' = 'lobby';
  settings: RoomSettings;
  timeOfDay = 8.4; // atmospheric morning light on start
  dayCount = 1;
  weather: WeatherType = 'clear';
  weatherIntensity = 0;
  weatherTimer = 90;
  powerRestored = false;
  bunkerUnlocked = false;
  cluesFound = new Set<string>();
  keycardsFound = new Set<string>();
  players = new Map<string, RemotePlayerState>();
  buildings: WorldBuilding[] = [];
  resources: WorldResourceNode[] = [];
  animals: AnimalState[] = [];
  enemies: EnemyState[] = [];
  droppedItems: DroppedItem[] = [];
  missions: MissionProgress[] = INITIAL_MISSIONS.map((m) => ({ ...m }));
  sharedStorage: InventorySlot[] = [
    { itemId: 'wood', quantity: 12 },
    { itemId: 'stone', quantity: 6 },
    { itemId: 'bandage', quantity: 3 },
  ];
  eventsLog: { id: string; text: string; time: number; kind: 'info' | 'danger' | 'mission' | 'chat' }[] = [];
  lastEnemyAttack = new Map<string, number>();
  lastAnimalAttack = new Map<string, number>();
  lastTrapTrigger = new Map<string, number>();
  dirtySave = false;
  private lastSaveAt = 0;
  private broadcastTick = 0;

  constructor(code: string, name: string, hostUid: string, settings: Partial<RoomSettings>, persisted?: PersistedRoomData) {
    this.roomCode = code;
    this.roomName = sanitizeText(name, 36, `Island ${code}`);
    this.isPrivate = !!settings.isPrivate;
    this.hostUid = hostUid;
    this.settings = {
      friendlyFire: !!settings.friendlyFire,
      deathPenalty: settings.deathPenalty || 'drop_some',
      difficulty: settings.difficulty || 'normal',
      maxPlayers: clamp(Number(settings.maxPlayers || MAX_ROOM_PLAYERS), 2, MAX_ROOM_PLAYERS),
      isPrivate: !!settings.isPrivate,
    };

    if (persisted) {
      this.roomName = persisted.roomName || this.roomName;
      this.isPrivate = persisted.isPrivate;
      this.hostUid = persisted.hostUid || hostUid;
      this.settings = persisted.settings || this.settings;
      this.timeOfDay = persisted.timeOfDay ?? 8.4;
      this.dayCount = persisted.dayCount ?? 1;
      this.weather = persisted.weather || 'clear';
      this.powerRestored = !!persisted.powerRestored;
      this.bunkerUnlocked = !!persisted.bunkerUnlocked;
      this.cluesFound = new Set(persisted.cluesFound || []);
      this.keycardsFound = new Set(persisted.keycardsFound || []);
      this.buildings = Array.isArray(persisted.buildings) ? persisted.buildings : [];
      this.resources = Array.isArray(persisted.resources) && persisted.resources.length > 0 ? persisted.resources : generateWorldResources();
      this.missions = Array.isArray(persisted.missions) && persisted.missions.length > 0 ? persisted.missions : INITIAL_MISSIONS.map((m) => ({ ...m }));
      this.sharedStorage = Array.isArray(persisted.sharedStorage) ? persisted.sharedStorage : [];
      this.droppedItems = Array.isArray(persisted.droppedItems) ? persisted.droppedItems : [];
    } else {
      this.resources = generateWorldResources();
      // Place one atmospheric starter campfire near the crash site for visual warmth on first load
      const fireY = groundHeightAt(0, 118);
      this.buildings.push({
        id: 'bld_crash_fire',
        type: 'campfire',
        pos: { x: 0, y: fireY, z: 118 },
        rotY: 0,
        hp: 80,
        maxHp: 80,
        ownerId: 'world',
        ownerName: 'Crash Site',
        createdAt: Date.now(),
        fuel: 100,
      });
    }

    this.animals = createInitialAnimals();
    this.enemies = createInitialEnemies();
  }

  pushEvent(text: string, kind: 'info' | 'danger' | 'mission' | 'chat' = 'info') {
    this.eventsLog.push({
      id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: sanitizeText(text, 140, ''),
      time: Date.now(),
      kind,
    });
    if (this.eventsLog.length > 40) this.eventsLog.shift();
  }

  toSnapshot(): WorldStateSnapshot {
    return {
      roomCode: this.roomCode,
      roomName: this.roomName,
      isPrivate: this.isPrivate,
      hostId: this.hostId,
      phase: this.phase,
      settings: this.settings,
      timeOfDay: +this.timeOfDay.toFixed(3),
      dayCount: this.dayCount,
      weather: this.weather,
      weatherIntensity: +this.weatherIntensity.toFixed(2),
      powerRestored: this.powerRestored,
      bunkerUnlocked: this.bunkerUnlocked,
      cluesFound: Array.from(this.cluesFound),
      keycardsFound: Array.from(this.keycardsFound),
      players: Array.from(this.players.values()),
      buildings: this.buildings,
      resources: this.resources,
      animals: this.animals,
      enemies: this.enemies,
      droppedItems: this.droppedItems,
      missions: this.missions,
      sharedStorage: this.sharedStorage,
      eventsLog: this.eventsLog.slice(-16),
    };
  }

  toListing(): PublicRoomListing {
    const host = this.players.get(this.hostId);
    return {
      code: this.roomCode,
      name: this.roomName,
      hostName: host?.nickname || 'Host',
      playerCount: this.players.size,
      maxPlayers: this.settings.maxPlayers,
      phase: this.phase,
      difficulty: this.settings.difficulty,
    };
  }

  addPlayer(socketId: string, uid: string, nickname: string, appearance?: CharacterAppearance, photoURL?: string): RemotePlayerState | null {
    if (this.players.size >= this.settings.maxPlayers && !this.players.has(socketId)) {
      return null;
    }
    const pos = spawnPosForIndex(this.players.size);
    const isHost = this.players.size === 0 || (this.hostUid && uid === this.hostUid) || !this.players.has(this.hostId);
    const player: RemotePlayerState = {
      id: socketId,
      uid: sanitizeText(uid, 80, socketId),
      nickname: sanitizeText(nickname, 24, 'Survivor'),
      photoURL: photoURL ? String(photoURL).slice(0, 300) : '',
      appearance: appearance ? { ...DEFAULT_APPEARANCE, ...appearance } : { ...DEFAULT_APPEARANCE },
      pos,
      yaw: Math.PI,
      pitch: 0,
      anim: 'idle',
      heldItemId: 'fists',
      flashlightOn: false,
      health: 100,
      downed: false,
      reviveProgress: 0,
      ready: false,
      isHost,
      lastUpdate: Date.now(),
    };
    this.players.set(socketId, player);
    if (isHost) {
      this.hostId = socketId;
      this.hostUid = player.uid;
      for (const p of this.players.values()) p.isHost = p.id === this.hostId;
    }
    this.pushEvent(`${player.nickname} joined the island.`, 'info');
    return player;
  }

  removePlayer(socketId: string): RemotePlayerState | undefined {
    const removed = this.players.get(socketId);
    if (!removed) return undefined;
    this.players.delete(socketId);
    this.pushEvent(`${removed.nickname} left the session.`, 'info');
    if (this.hostId === socketId) {
      const next = this.players.values().next().value;
      if (next) {
        this.hostId = next.id;
        this.hostUid = next.uid;
        next.isHost = true;
      } else {
        this.hostId = '';
      }
    }
    return removed;
  }

  updatePlayerTransform(socketId: string, data: { pos: Vec3; yaw: number; pitch: number; anim: RemotePlayerState['anim']; heldItemId?: string; flashlightOn?: boolean; health?: number; downed?: boolean }) {
    const p = this.players.get(socketId);
    if (!p || !data?.pos) return false;
    const now = Date.now();
    const dt = Math.max(0.03, Math.min(1.0, (now - p.lastUpdate) / 1000));
    const maxStep = 14.5 * dt + 2.5; // Authoritative speed guard against teleport cheats

    const rawX = Number(data.pos.x);
    const rawY = Number(data.pos.y);
    const rawZ = Number(data.pos.z);
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY) || !Number.isFinite(rawZ)) return false;

    const r = Math.hypot(rawX, rawZ);
    const clampedR = Math.min(r, WORLD_RADIUS + 40);
    const tx = r > 0.001 ? (rawX / r) * clampedR : rawX;
    const tz = r > 0.001 ? (rawZ / r) * clampedR : rawZ;
    const stepDist = Math.hypot(tx - p.pos.x, tz - p.pos.z);

    if (stepDist > maxStep && p.lastUpdate > 0) {
      const factor = maxStep / stepDist;
      p.pos.x += (tx - p.pos.x) * factor;
      p.pos.z += (tz - p.pos.z) * factor;
    } else {
      p.pos.x = tx;
      p.pos.z = tz;
    }
    const minGround = Math.max(WATER_LEVEL - 0.8, groundHeightAt(p.pos.x, p.pos.z) - 0.5);
    p.pos.y = clamp(rawY, minGround, 110);
    p.yaw = Number.isFinite(Number(data.yaw)) ? Number(data.yaw) : p.yaw;
    p.pitch = clamp(Number.isFinite(Number(data.pitch)) ? Number(data.pitch) : p.pitch, -1.5, 1.5);
    p.anim = data.anim || 'idle';
    if (typeof data.heldItemId === 'string' && ITEMS[data.heldItemId]) p.heldItemId = data.heldItemId;
    if (typeof data.flashlightOn === 'boolean') p.flashlightOn = data.flashlightOn;
    if (typeof data.health === 'number') p.health = clamp(data.health, 0, 100);
    if (typeof data.downed === 'boolean') p.downed = data.downed;
    p.lastUpdate = now;
    return true;
  }

  advanceMission(missionId: string, amount = 1) {
    const m = this.missions.find((x) => x.id === missionId);
    if (!m || m.completed) return false;
    m.progress = Math.min(m.goal, m.progress + amount);
    if (m.progress >= m.goal) {
      m.completed = true;
      this.pushEvent(`Mission Complete: ${m.title}`, 'mission');
    }
    this.dirtySave = true;
    return true;
  }

  tick(dt: number, emit: (event: string, payload: unknown) => void, emitToPlayer: (socketId: string, event: string, payload: unknown) => void) {
    const now = Date.now();
    this.broadcastTick++;

    // Advance 24-hour cycle while playing (1 game hour ≈ 40 real seconds => 16 min full day)
    if (this.phase === 'playing') {
      this.timeOfDay += dt * 0.025;
      if (this.timeOfDay >= 24) {
        this.timeOfDay -= 24;
        this.dayCount++;
        this.pushEvent(`Day ${this.dayCount} breaks across the island.`, 'info');
      }

      // Dynamic weather cycle
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const pool: WeatherType[] = ['clear', 'clear', 'fog', 'rain', 'storm', 'snowstorm'];
        this.weather = pool[Math.floor(Math.random() * pool.length)];
        this.weatherTimer = 55 + Math.random() * 85;
        this.dirtySave = true;
      }
      const targetIntensity = this.weather === 'clear' ? 0 : this.weather === 'fog' ? 0.55 : this.weather === 'rain' ? 0.72 : 1.0;
      this.weatherIntensity += (targetIntensity - this.weatherIntensity) * Math.min(1, dt * 0.2);
    }

    // Respawn depleted resource nodes after cooldown
    let respawnedNodes = false;
    for (const n of this.resources) {
      if (n.depletedUntil > 0 && now >= n.depletedUntil) {
        n.depletedUntil = 0;
        n.hp = n.maxHp;
        respawnedNodes = true;
      }
    }
    if (respawnedNodes) {
      emit('resources:batch', this.resources.filter((r) => r.depletedUntil === 0).map((r) => ({ id: r.id, hp: r.hp, depletedUntil: 0 })));
    }

    if (this.phase !== 'playing' || this.players.size === 0) return;

    const activePlayers = Array.from(this.players.values()).filter((p) => !p.downed);
    const isNight = this.timeOfDay < 5.5 || this.timeOfDay > 19.8;
    const diffMult = this.settings.difficulty === 'nightmare' ? 1.45 : this.settings.difficulty === 'hard' ? 1.2 : 1.0;

    // Update Animals AI
    for (const a of this.animals) {
      if (a.state === 'dead') {
        if (now >= a.respawnAt) {
          a.hp = a.maxHp;
          a.state = 'wander';
          a.respawnAt = 0;
        }
        continue;
      }

      let nearestPlayer: RemotePlayerState | null = null;
      let nearestDist = 999;
      for (const p of activePlayers) {
        const d = dist2D(a.pos, p.pos);
        if (d < nearestDist) {
          nearestDist = d;
          nearestPlayer = p;
        }
      }

      if (a.species === 'bird') {
        const angle = a.yaw + Math.sin(now * 0.0007 + a.pos.x) * dt * 0.65;
        a.yaw = angle;
        a.pos.x += Math.sin(angle) * a.speed * dt;
        a.pos.z += Math.cos(angle) * a.speed * dt;
        if (Math.hypot(a.pos.x, a.pos.z) > WORLD_RADIUS - 35) a.yaw += Math.PI * 0.65;
        continue;
      }

      if (a.species === 'fish') {
        const dx = a.targetPos.x - a.pos.x;
        const dz = a.targetPos.z - a.pos.z;
        if (Math.hypot(dx, dz) < 2) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 4 + Math.random() * (TROPICAL_LAKE_CENTER.radius - 10);
          a.targetPos = { x: TROPICAL_LAKE_CENTER.x + Math.cos(ang) * rad, y: TROPICAL_LAKE_CENTER.level - 0.35, z: TROPICAL_LAKE_CENTER.z + Math.sin(ang) * rad };
        } else {
          a.yaw = Math.atan2(dx, dz);
          a.pos.x += Math.sin(a.yaw) * a.speed * dt;
          a.pos.z += Math.cos(a.yaw) * a.speed * dt;
        }
        continue;
      }

      const isPredator = a.species === 'wolf' || a.species === 'bear' || a.species === 'boar';
      const detectRange = a.species === 'bear' ? 24 : a.species === 'wolf' ? 28 : 18;

      if (nearestPlayer && nearestDist < detectRange) {
        if (isPredator && (a.species !== 'boar' || nearestDist < 10)) {
          a.state = nearestDist < 2.6 ? 'attack' : 'chase';
          const dx = nearestPlayer.pos.x - a.pos.x;
          const dz = nearestPlayer.pos.z - a.pos.z;
          a.yaw = Math.atan2(dx, dz);
          if (nearestDist > 2.2) {
            a.pos.x += Math.sin(a.yaw) * a.speed * dt * 1.1;
            a.pos.z += Math.cos(a.yaw) * a.speed * dt * 1.1;
          } else {
            const last = this.lastAnimalAttack.get(a.id) || 0;
            if (now - last > 1600) {
              this.lastAnimalAttack.set(a.id, now);
              const dmg = Math.round((a.species === 'bear' ? 22 : a.species === 'wolf' ? 14 : 10) * diffMult);
              emitToPlayer(nearestPlayer.id, 'player:damaged', { amount: dmg, source: a.species, bleeding: a.species === 'wolf' });
            }
          }
        } else {
          // Prey runs away
          a.state = 'flee';
          const dx = a.pos.x - nearestPlayer.pos.x;
          const dz = a.pos.z - nearestPlayer.pos.z;
          a.yaw = Math.atan2(dx, dz);
          a.pos.x += Math.sin(a.yaw) * a.speed * dt * 1.25;
          a.pos.z += Math.cos(a.yaw) * a.speed * dt * 1.25;
        }
      } else {
        a.state = 'wander';
        const dx = a.targetPos.x - a.pos.x;
        const dz = a.targetPos.z - a.pos.z;
        if (Math.hypot(dx, dz) < 3 || Math.random() < 0.008) {
          const rx = a.pos.x + (Math.random() - 0.5) * 46;
          const rz = a.pos.z + (Math.random() - 0.5) * 46;
          if (Math.hypot(rx, rz) < WORLD_RADIUS - 30 && groundHeightAt(rx, rz) > WATER_LEVEL + 0.6) {
            a.targetPos = { x: rx, y: groundHeightAt(rx, rz), z: rz };
          }
        } else {
          a.yaw = Math.atan2(dx, dz);
          a.pos.x += Math.sin(a.yaw) * a.speed * 0.45 * dt;
          a.pos.z += Math.cos(a.yaw) * a.speed * 0.45 * dt;
        }
      }

      const dF = Math.hypot(a.pos.x - FROZEN_LAKE_CENTER.x, a.pos.z - FROZEN_LAKE_CENTER.z);
      a.pos.y = dF < FROZEN_LAKE_CENTER.radius ? FROZEN_LAKE_CENTER.level : Math.max(WATER_LEVEL + 0.1, groundHeightAt(a.pos.x, a.pos.z));
    }

    // Update Horror Enemies AI
    for (const e of this.enemies) {
      if (e.state === 'dead') {
        if (now >= e.respawnAt) {
          e.hp = e.maxHp;
          e.state = 'patrol';
          e.alertLevel = 0;
          e.respawnAt = 0;
        }
        continue;
      }

      let target: RemotePlayerState | null = null;
      let targetDist = 999;
      for (const p of activePlayers) {
        const d = dist2D(e.pos, p.pos);
        // Running & flashlight increase detection distance
        const detectMod = (p.anim === 'run' ? 12 : 0) + (p.flashlightOn ? 9 : 0) + (isNight ? 12 : 0);
        if (d < targetDist && d < 32 + detectMod) {
          targetDist = d;
          target = p;
        }
      }

      // Check spike traps
      for (const b of this.buildings) {
        if (b.type === 'trap' && dist2D(e.pos, b.pos) < 1.8) {
          const lt = this.lastTrapTrigger.get(`${b.id}_${e.id}`) || 0;
          if (now - lt > 2000) {
            this.lastTrapTrigger.set(`${b.id}_${e.id}`, now);
            e.hp -= 28;
            if (e.hp <= 0) {
              e.hp = 0;
              e.state = 'dead';
              e.respawnAt = now + 90_000;
              this.pushEvent(`A ${e.species.replace('_', ' ')} fell to a survivor trap.`, 'info');
            }
          }
        }
      }
      if (e.state === 'dead') continue;

      const baseSpeed = e.species === 'hunter' ? (isNight ? 6.8 : 5.3) : e.species === 'mutant' ? 4.4 : e.species === 'cave_dweller' ? 6.0 : e.species === 'screamer' ? 5.2 : 4.8;

      if (target) {
        e.targetPlayerId = target.id;
        e.lastKnownPos = { ...target.pos };

        // Cave dweller retreats when hit directly by flashlight
        if (e.species === 'cave_dweller' && target.flashlightOn && targetDist < 16) {
          e.state = 'retreat';
          const awayYaw = Math.atan2(e.pos.x - target.pos.x, e.pos.z - target.pos.z);
          e.yaw = awayYaw;
          e.pos.x += Math.sin(awayYaw) * baseSpeed * 0.9 * dt;
          e.pos.z += Math.cos(awayYaw) * baseSpeed * 0.9 * dt;
        } else if (e.species === 'watcher' && targetDist > 16 && targetDist < 42) {
          // Watcher observes silently from trees until close
          e.state = 'observe';
          e.yaw = Math.atan2(target.pos.x - e.pos.x, target.pos.z - e.pos.z);
        } else if (targetDist < 2.8) {
          e.state = 'attack';
          const last = this.lastEnemyAttack.get(e.id) || 0;
          const cd = e.species === 'mutant' ? 1900 : 1450;
          if (now - last > cd) {
            this.lastEnemyAttack.set(e.id, now);
            const rawDmg = e.species === 'mutant' ? 30 : e.species === 'hunter' ? 20 : e.species === 'cave_dweller' ? 22 : e.species === 'screamer' ? 15 : 18;
            emitToPlayer(target.id, 'player:damaged', { amount: Math.round(rawDmg * diffMult), source: e.species, bleeding: e.species === 'hunter' || e.species === 'mutant' });

            // Screamer attracts other nearby enemies
            if (e.species === 'screamer') {
              emit('horror:scream', { pos: e.pos });
              for (const other of this.enemies) {
                if (other.id !== e.id && other.state !== 'dead' && dist2D(other.pos, e.pos) < 65) {
                  other.state = 'investigate';
                  other.lastKnownPos = { ...target.pos };
                }
              }
            }
          }
        } else {
          e.state = 'chase';
          const dx = target.pos.x - e.pos.x;
          const dz = target.pos.z - e.pos.z;
          e.yaw = Math.atan2(dx, dz);
          e.pos.x += Math.sin(e.yaw) * baseSpeed * dt;
          e.pos.z += Math.cos(e.yaw) * baseSpeed * dt;

          // Mutant damages weak player structures blocking its path
          if (e.species === 'mutant') {
            for (let bi = this.buildings.length - 1; bi >= 0; bi--) {
              const b = this.buildings[bi];
              if (b.ownerId === 'world' || b.type === 'campfire') continue;
              if (dist2D(e.pos, b.pos) < 3.4) {
                const last = this.lastEnemyAttack.get(e.id) || 0;
                if (now - last > 1800) {
                  this.lastEnemyAttack.set(e.id, now);
                  b.hp -= 35;
                  if (b.hp <= 0) {
                    this.buildings.splice(bi, 1);
                    emit('building:removed', { id: b.id });
                    this.pushEvent(`A Mutant destroyed a ${BUILDINGS[b.type]?.name || 'structure'}!`, 'danger');
                  } else {
                    emit('building:updated', b);
                  }
                  this.dirtySave = true;
                }
                break;
              }
            }
          }
        }
      } else if (e.lastKnownPos) {
        const dx = e.lastKnownPos.x - e.pos.x;
        const dz = e.lastKnownPos.z - e.pos.z;
        if (Math.hypot(dx, dz) < 3) {
          e.lastKnownPos = null;
          e.state = 'search';
        } else {
          e.state = 'investigate';
          e.yaw = Math.atan2(dx, dz);
          e.pos.x += Math.sin(e.yaw) * baseSpeed * 0.65 * dt;
          e.pos.z += Math.cos(e.yaw) * baseSpeed * 0.65 * dt;
        }
      } else {
        e.state = 'patrol';
        e.yaw += Math.sin(now * 0.0005 + Number(e.id.replace(/\D/g, ''))) * dt * 0.45;
        const nx = e.pos.x + Math.sin(e.yaw) * baseSpeed * 0.35 * dt;
        const nz = e.pos.z + Math.cos(e.yaw) * baseSpeed * 0.35 * dt;
        if (Math.hypot(nx, nz) < WORLD_RADIUS - 35 && groundHeightAt(nx, nz) > WATER_LEVEL + 0.5) {
          e.pos.x = nx;
          e.pos.z = nz;
        } else {
          e.yaw += Math.PI * 0.7;
        }
      }

      e.pos.y = Math.max(WATER_LEVEL + 0.1, groundHeightAt(e.pos.x, e.pos.z));
    }

    // Broadcast compact world tick at ~5Hz (200ms) for AI + environment
    if (this.broadcastTick % 2 === 0) {
      emit('world:tick', {
        timeOfDay: +this.timeOfDay.toFixed(3),
        dayCount: this.dayCount,
        weather: this.weather,
        weatherIntensity: +this.weatherIntensity.toFixed(2),
        animals: this.animals.map((a) => [a.id, +a.pos.x.toFixed(1), +a.pos.y.toFixed(1), +a.pos.z.toFixed(1), +a.yaw.toFixed(2), a.hp, a.state]),
        enemies: this.enemies.map((e) => [e.id, +e.pos.x.toFixed(1), +e.pos.y.toFixed(1), +e.pos.z.toFixed(1), +e.yaw.toFixed(2), e.hp, e.state]),
      });
    }

    // Auto-save dirty world state every 15 seconds
    if (this.dirtySave && now - this.lastSaveAt > 15_000) {
      this.saveToDisk();
    }
  }

  saveToDisk() {
    try {
      ensureSaveDir();
      const file = path.join(SAVE_DIR, `${this.roomCode}.json`);
      const payload: PersistedRoomData = {
        roomCode: this.roomCode,
        roomName: this.roomName,
        isPrivate: this.isPrivate,
        hostUid: this.hostUid,
        settings: this.settings,
        timeOfDay: this.timeOfDay,
        dayCount: this.dayCount,
        weather: this.weather,
        powerRestored: this.powerRestored,
        bunkerUnlocked: this.bunkerUnlocked,
        cluesFound: Array.from(this.cluesFound),
        keycardsFound: Array.from(this.keycardsFound),
        buildings: this.buildings,
        resources: this.resources,
        missions: this.missions,
        sharedStorage: this.sharedStorage,
        droppedItems: this.droppedItems,
        updatedAt: Date.now(),
      };
      fs.writeFileSync(file, JSON.stringify(payload), 'utf8');
      this.dirtySave = false;
      this.lastSaveAt = Date.now();
    } catch (err) {
      console.error('Room save failed:', err);
    }
  }
}

export class RoomManager {
  rooms = new Map<string, GameRoom>();

  constructor() {
    this.loadSavedRooms();
  }

  private loadSavedRooms() {
    try {
      ensureSaveDir();
      const files = fs.readdirSync(SAVE_DIR).filter((f) => f.endsWith('.json'));
      for (const file of files.slice(0, 20)) {
        const resolved = path.resolve(SAVE_DIR, file);
        if (!resolved.startsWith(SAVE_DIR + path.sep)) continue;
        const data = JSON.parse(fs.readFileSync(resolved, 'utf8')) as PersistedRoomData;
        if (data?.roomCode) {
          const room = new GameRoom(safeRoomCode(data.roomCode), data.roomName, data.hostUid, data.settings, data);
          this.rooms.set(room.roomCode, room);
        }
      }
    } catch {
      // Ignore malformed legacy saves
    }
  }

  createRoom(name: string, hostUid: string, settings: Partial<RoomSettings>): GameRoom {
    let code = randomCode();
    while (this.rooms.has(code)) code = randomCode();
    const room = new GameRoom(code, name, hostUid, settings);
    this.rooms.set(code, room);
    room.saveToDisk();
    return room;
  }

  getRoom(codeRaw: string): GameRoom | undefined {
    const code = safeRoomCode(codeRaw);
    if (!code) return undefined;
    return this.rooms.get(code);
  }

  listPublicRooms(): PublicRoomListing[] {
    return Array.from(this.rooms.values())
      .filter((r) => !r.isPrivate)
      .sort((a, b) => b.players.size - a.players.size)
      .map((r) => r.toListing());
  }

  validateBuild(room: GameRoom, pos: Vec3, type: BuildingType): { ok: boolean; reason?: string } {
    const def = BUILDINGS[type];
    if (!def) return { ok: false, reason: 'Unknown building type' };
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return { ok: false, reason: 'Invalid position' };
    if (Math.hypot(pos.x, pos.z) > WORLD_RADIUS - 6) return { ok: false, reason: 'Out of island bounds' };
    const ground = groundHeightAt(pos.x, pos.z);
    if (ground < WATER_LEVEL - 0.5 && type !== 'foundation') return { ok: false, reason: 'Cannot build in deep water' };
    if (Math.abs(pos.y - ground) > 10) return { ok: false, reason: 'Too far from terrain surface' };
    for (const existing of room.buildings) {
      const minSpacing = type === 'roof' || existing.type === 'foundation' || type === 'foundation' ? 1.2 : 1.0;
      if (dist3D(existing.pos, pos) < minSpacing) {
        return { ok: false, reason: 'Blocked by another structure' };
      }
    }
    return { ok: true };
  }
}

export { MAX_ROOM_PLAYERS, sanitizeText, safeRoomCode, dist2D, dist3D };

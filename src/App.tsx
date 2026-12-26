import React, { Component, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Backpack,
  BatteryCharging,
  BookOpen,
  Camera,
  Check,
  Compass,
  Droplets,
  Flame,
  Flashlight,
  Hammer,
  Heart,
  LogIn,
  Menu,
  Mic,
  MicOff,
  Moon,
  RotateCw,
  Sun,
  Thermometer,
  Users,
  Utensils,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { GameEngine, InteractionPrompt, PlayerHudMarker } from './game/GameEngine';
import { MultiplayerClient } from './lib/network';
import { ProximityVoiceManager, type VoiceSignalPayload, type VoiceStatusSnapshot } from './lib/voiceChat';
import {
  auth,
  loadPlayerProfile,
  savePlayerProfile,
  signInWithGoogleAccount,
  signOutAccount,
  testConnection,
} from './lib/firebase';
import { BUILDINGS, CRAFT_RECIPES, ITEMS, STORY_CLUES } from './shared/items';
import {
  BiomeType,
  BuildingType,
  CharacterAppearance,
  ChatMessage,
  ConnectionState,
  DEFAULT_APPEARANCE,
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  GameSettings,
  InventorySlot,
  MissionProgress,
  PublicRoomListing,
  RoomSettings,
  SurvivalStats,
  Vec3,
  WorldStateSnapshot,
} from './shared/types';
import { MobileControlsHUD } from './components/MobileControlsHUD';
import { InventoryCraftingModal } from './components/InventoryCraftingModal';
import { CharacterModal } from './components/CharacterModal';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { SettingsPauseModal } from './components/SettingsPauseModal';
import { MiniMap } from './components/MiniMap';

const STARTER_INVENTORY: InventorySlot[] = [
  { itemId: 'wooden_axe', quantity: 1 },
  { itemId: 'bandage', quantity: 2 },
  { itemId: 'berries', quantity: 5 },
  { itemId: 'clean_water', quantity: 2 },
  { itemId: 'wood', quantity: 8 },
  { itemId: 'stone', quantity: 6 },
  { itemId: 'fiber', quantity: 6 },
];

class AppErrorBoundary extends Component<{ children: React.ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(err: Error) {
    return { error: err.message };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 bg-[#0b1012] text-[#eef2f0] flex items-center justify-center p-6">
          <div className="panel-surface-elevated max-w-md w-full p-6 rounded-md space-y-3">
            <h1 className="font-display text-2xl font-semibold text-red-400">Game encountered an error</h1>
            <p className="text-xs text-[#98a8a4] break-words">{this.state.error}</p>
            <button type="button" onClick={() => window.location.reload()} className="px-4 py-2 rounded bg-amber-600 text-white text-sm font-semibold">
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function formatGameClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function mergeItem(inv: InventorySlot[], itemId: string, qty: number): InventorySlot[] {
  const copy = inv.map((s) => ({ ...s }));
  const idx = copy.findIndex((s) => s.itemId === itemId);
  if (idx >= 0) copy[idx].quantity += qty;
  else copy.push({ itemId, quantity: qty });
  return copy.filter((s) => s.quantity > 0);
}

function WildIslandApp() {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const netRef = useRef<MultiplayerClient>(new MultiplayerClient());
  const voiceRef = useRef<ProximityVoiceManager | null>(null);
  const remotePosMapRef = useRef<Map<string, Vec3>>(new Map());
  const voicePosThrottleRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);

  // Auth & Profile
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [nickname, setNickname] = useState('Survivor');
  const [appearance, setAppearance] = useState<CharacterAppearance>(DEFAULT_APPEARANCE);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [inventory, setInventory] = useState<InventorySlot[]>(STARTER_INVENTORY);
  const [stats, setStats] = useState<SurvivalStats>(DEFAULT_STATS);
  const [equippedItemId, setEquippedItemId] = useState('wooden_axe');
  const [cluesFound, setCluesFound] = useState<string[]>([]);

  // Screen & Modals
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [modal, setModal] = useState<null | 'inventory' | 'crafting' | 'storage' | 'character' | 'lobby' | 'settings' | 'pause' | 'credits' | 'missions'>(null);
  const [lobbyInitView, setLobbyInitView] = useState<'browse' | 'create' | 'join' | 'lobby'>('browse');
  const [editingTouch, setEditingTouch] = useState(false);
  const [activeClue, setActiveClue] = useState<{ title: string; text: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // World & Multiplayer
  const [connState, setConnState] = useState<ConnectionState>('offline');
  const [connError, setConnError] = useState<string | undefined>();
  const [publicRooms, setPublicRooms] = useState<PublicRoomListing[]>([]);
  const [snapshot, setSnapshot] = useState<WorldStateSnapshot | null>(null);
  const [selfSocketId, setSelfSocketId] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [biome, setBiome] = useState<BiomeType>('beach');
  const [ambientTemp, setAmbientTemp] = useState(25);
  const [prompt, setPrompt] = useState<InteractionPrompt | null>(null);
  const [markers, setMarkers] = useState<PlayerHudMarker[]>([]);
  const [fps, setFps] = useState(0);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [buildType, setBuildType] = useState<BuildingType | null>(null);
  const [buildKitItem, setBuildKitItem] = useState<string | null>(null);
  const [missions, setMissions] = useState<MissionProgress[]>([]);
  const [sharedStorage, setSharedStorage] = useState<InventorySlot[]>([]);
  const [nearCampfire, setNearCampfire] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [playerPos, setPlayerPos] = useState<Vec3>({ x: 0, y: 2, z: 122 });
  const [playerYaw, setPlayerYaw] = useState(0);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [introState, setIntroState] = useState<{ active: boolean; eyelid: number }>({ active: false, eyelid: 0 });
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusSnapshot>({
    enabled: false,
    muted: true,
    error: null,
    localSpeaking: false,
    connectedPeers: 0,
    speakingPeerIds: [],
  });

  // Latest refs for callbacks inside Three.js engine loop
  const invRef = useRef(inventory);
  const statsRef = useRef(stats);
  const equippedRef = useRef(equippedItemId);
  const flashRef = useRef(flashlightOn);
  const snapRef = useRef(snapshot);
  const mapThrottleRef = useRef(0);
  const moveStateRef = useRef({ speed: 0, running: false, swimming: false, crouching: false });

  useEffect(() => { invRef.current = inventory; }, [inventory]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { equippedRef.current = equippedItemId; }, [equippedItemId]);
  useEffect(() => { flashRef.current = flashlightOn; }, [flashlightOn]);
  useEffect(() => { snapRef.current = snapshot; }, [snapshot]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  // Detect touch device & URL ?room=CODE invite
  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
    testConnection();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setLobbyInitView('join');
      setModal('lobby');
    }
  }, []);

  // Load saved profile from Firebase on auth state change
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          const prof = await loadPlayerProfile(u.uid);
          if (prof) {
            if (prof.nickname) setNickname(prof.nickname);
            if (prof.appearance) setAppearance({ ...DEFAULT_APPEARANCE, ...prof.appearance });
            if (prof.settings) setSettings({ ...DEFAULT_SETTINGS, ...prof.settings });
            if (prof.inventory?.length) setInventory(prof.inventory);
            if (prof.stats) setStats({ ...DEFAULT_STATS, ...prof.stats });
            if (prof.cluesFound) setCluesFound(prof.cluesFound);
          } else {
            const name = (u.displayName || 'Survivor').slice(0, 24);
            setNickname(name);
            await savePlayerProfile(
              u.uid,
              {
                uid: u.uid,
                nickname: name,
                photoURL: u.photoURL || '',
                appearance: DEFAULT_APPEARANCE,
                inventory: STARTER_INVENTORY,
                stats: DEFAULT_STATS,
                settings: DEFAULT_SETTINGS,
                lastRoomCode: '',
                cluesFound: [],
              },
              true,
            );
          }
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Debounced cloud profile save when user is signed in
  const scheduleProfileSave = (override?: {
    nickname?: string;
    appearance?: CharacterAppearance;
    settings?: GameSettings;
    inventory?: InventorySlot[];
    stats?: SurvivalStats;
    cluesFound?: string[];
  }) => {
    if (!user) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      savePlayerProfile(user.uid, {
        uid: user.uid,
        nickname: override?.nickname ?? nickname,
        photoURL: user.photoURL || '',
        appearance: override?.appearance ?? appearance,
        inventory: override?.inventory ?? invRef.current,
        stats: override?.stats ?? statsRef.current,
        settings: override?.settings ?? settings,
        lastRoomCode: snapRef.current?.roomCode || '',
        cluesFound: override?.cluesFound ?? cluesFound,
      }).catch(() => {});
    }, 1500);
  };

  // Initialize Three.js GameEngine once
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current, {
      onBiomeChange: (b, t) => {
        setBiome(b);
        setAmbientTemp(Math.round(t));
      },
      onPromptChange: (p) => setPrompt(p),
      onFps: (f) => setFps(f),
      onMarkersUpdate: (m) => setMarkers(m),
      onLocalMove: (pos, yaw, pitch, anim) => {
        netRef.current.sendTransform({
          pos,
          yaw,
          pitch,
          anim,
          heldItemId: equippedRef.current,
          flashlightOn: flashRef.current,
          health: statsRef.current.health,
          downed: statsRef.current.health <= 0,
        });
      },
      onPositionTick: (pos, yaw, speed, running, swimming, crouching) => {
        moveStateRef.current = { speed, running, swimming, crouching };
        const now = performance.now();
        if (now - mapThrottleRef.current > 100) {
          mapThrottleRef.current = now;
          setPlayerPos({ x: pos.x, y: pos.y, z: pos.z });
          setPlayerYaw(yaw);
        }
        if (now - voicePosThrottleRef.current > 110 && voiceRef.current) {
          voicePosThrottleRef.current = now;
          const remotes: { id: string; pos: Vec3 }[] = [];
          for (const [id, rpos] of remotePosMapRef.current) remotes.push({ id, pos: rpos });
          voiceRef.current.updatePositions(pos, yaw, remotes);
        }
        const buildings = snapRef.current?.buildings || [];
        const closeFire = buildings.some((b) => b.type === 'campfire' && Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) < 9);
        setNearCampfire(closeFire);
      },
      onAttackHit: async (target) => {
        const tool = ITEMS[equippedRef.current];
        const power = tool?.damage || 12;
        if (target.kind === 'resource') {
          const cards = invRef.current.filter((s) => s.itemId.startsWith('keycard')).map((s) => s.itemId);
          const elec = invRef.current.find((s) => s.itemId === 'electronics')?.quantity || 0;
          const res = await netRef.current.hitResource(target.id, Math.max(power, (tool?.chopPower || 1) * 12), cards, elec);
          if (res?.ok && res.loot) {
            setInventory((prev) => {
              let next = prev;
              for (const l of res.loot) next = mergeItem(next, l.itemId, l.qty);
              scheduleProfileSave({ inventory: next });
              return next;
            });
            showToast(`+${res.loot.map((l: any) => `${l.qty} ${ITEMS[l.itemId]?.name || l.itemId}`).join(', ')}`);
          }
        } else {
          const res = await netRef.current.hitEntity(target.kind, target.id, power);
          if (res?.ok && res.killed && res.loot) {
            setInventory((prev) => {
              let next = prev;
              for (const l of res.loot) next = mergeItem(next, l.itemId, l.qty);
              scheduleProfileSave({ inventory: next });
              return next;
            });
            showToast(`Looted: ${res.loot.map((l: any) => `${l.qty} ${ITEMS[l.itemId]?.name || l.itemId}`).join(', ')}`);
          }
        }
      },
      onInteract: async (p) => {
        if (p.kind === 'player') {
          const res = await netRef.current.revivePlayer(p.id);
          if (res?.ok) showToast(`Revived ${p.label.replace('Revive ', '')}!`);
          return;
        }
        if (p.kind === 'drop') {
          const res = await netRef.current.pickupItem(p.id);
          if (res?.ok) {
            setInventory((prev) => {
              const next = mergeItem(prev, res.itemId, res.quantity);
              scheduleProfileSave({ inventory: next });
              return next;
            });
            showToast(`Picked up ${ITEMS[res.itemId]?.name || res.itemId} ×${res.quantity}`);
          }
          return;
        }
        if (p.kind === 'building') {
          const b = p.data;
          if (b.type === 'door') netRef.current.toggleDoor(b.id);
          else if (b.type === 'campfire') setModal('crafting');
          else if (b.type === 'storage') setModal('storage');
          else if (b.type === 'shelter') {
            setStats((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 45), fatigue: Math.max(0, prev.fatigue - 55), health: Math.min(100, prev.health + 15) }));
            showToast('Rested at shelter. Energy restored.');
          } else if (b.type === 'water_collector') {
            setInventory((prev) => mergeItem(prev, 'clean_water', 1));
            showToast('Collected Clean Water ×1');
          }
          return;
        }
        if (p.kind === 'resource') {
          const cards = invRef.current.filter((s) => s.itemId.startsWith('keycard')).map((s) => s.itemId);
          const elec = invRef.current.find((s) => s.itemId === 'electronics')?.quantity || 0;
          const res = await netRef.current.hitResource(p.id, 18, cards, elec);
          if (!res?.ok) {
            if (res?.error) showToast(res.error);
            return;
          }
          if (res.clueId && STORY_CLUES[res.clueId]) {
            setActiveClue(STORY_CLUES[res.clueId]);
            setCluesFound((prev) => (prev.includes(res.clueId) ? prev : [...prev, res.clueId]));
          }
          if (res.message) showToast(res.message);
          if (res.consumeItem) {
            setInventory((prev) => mergeItem(prev, res.consumeItem, -1));
          }
          if (res.loot) {
            setInventory((prev) => {
              let next = prev;
              for (const l of res.loot) next = mergeItem(next, l.itemId, l.qty);
              scheduleProfileSave({ inventory: next });
              return next;
            });
            showToast(`+${res.loot.map((l: any) => `${l.qty} ${ITEMS[l.itemId]?.name || l.itemId}`).join(', ')}`);
          }
        }
      },
      onBuildConfirm: async (type, pos, rotY) => {
        const res = await netRef.current.placeBuilding(type, pos, rotY);
        if (!res?.ok) {
          showToast(res?.error || 'Cannot place structure here.');
          return;
        }
        if (buildKitItem) {
          setInventory((prev) => mergeItem(prev, buildKitItem, -1));
          setBuildKitItem(null);
        } else {
          const cost = BUILDINGS[type].cost;
          setInventory((prev) => {
            let next = prev;
            for (const c of cost) next = mergeItem(next, c.itemId, -c.qty);
            scheduleProfileSave({ inventory: next });
            return next;
          });
        }
        engineRef.current?.setBuildMode(null);
        setBuildType(null);
        showToast(`Built ${BUILDINGS[type].name}`);
      },
      onFlashlightToggle: (on) => {
        if (on && statsRef.current.battery <= 1) {
          showToast('Flashlight battery empty! Use a Battery Cell.');
          return;
        }
        setFlashlightOn(on);
        engineRef.current?.setFlashlight(on);
      },
      onFallDamage: (dmg) => {
        setDamageFlash(true);
        window.setTimeout(() => setDamageFlash(false), 260);
        setStats((prev) => {
          const nextHp = Math.max(0, prev.health - dmg);
          if (nextHp <= 0) engineRef.current?.setDowned(true);
          return { ...prev, health: nextHp };
        });
        showToast(`-${dmg} HP from fall`);
      },
      onIntroStateChange: (active, eyelid) => {
        setIntroState({ active, eyelid });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!introState.active) return;
    const onSkipKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        engineRef.current?.skipIntro();
      }
    };
    window.addEventListener('keydown', onSkipKey);
    return () => window.removeEventListener('keydown', onSkipKey);
  }, [introState.active]);

  // Connect Socket.IO client & bind idempotent event handlers
  useEffect(() => {
    const net = netRef.current;
    net.onStateChange = (s, err) => {
      setConnState(s);
      setConnError(err);
    };
    const socket = net.connect();

    const voice = new ProximityVoiceManager({
      sendSignal: (to, signal) => net.sendVoiceSignal(to, signal),
      sendState: (enabled, muted) => net.sendVoiceState(enabled, muted),
      onStatus: (st) => {
        setVoiceStatus(st);
        if (st.error) showToast(st.error);
      },
    });
    voiceRef.current = voice;

    socket.on('rooms:updated', (rooms: PublicRoomListing[]) => setPublicRooms(rooms));
    socket.on('player:joined', (p) => {
      if (p?.id && p?.pos) remotePosMapRef.current.set(p.id, p.pos);
      engineRef.current?.upsertRemotePlayer(p);
      setSnapshot((prev) => (prev ? { ...prev, players: [...prev.players.filter((x) => x.id !== p.id), p] } : prev));
    });
    socket.on('player:left', ({ id, hostId }) => {
      remotePosMapRef.current.delete(id);
      voiceRef.current?.removePlayer(id);
      engineRef.current?.removeRemotePlayer(id);
      setSnapshot((prev) => (prev ? { ...prev, hostId, players: prev.players.filter((x) => x.id !== id) } : prev));
    });
    socket.on('player:moved', (p) => {
      if (p?.id && p?.pos) remotePosMapRef.current.set(p.id, p.pos);
      engineRef.current?.upsertRemotePlayer(p as any);
    });
    socket.on('voice:signal', ({ from, signal }: { from: string; signal: VoiceSignalPayload }) => {
      voiceRef.current?.handleSignal(from, signal);
    });
    socket.on('voice:state', ({ id, enabled, muted }: { id: string; enabled: boolean; muted: boolean }) => {
      voiceRef.current?.setRemoteVoiceState(id, enabled, muted);
    });
    socket.on('player:ready', ({ id, ready }) => {
      setSnapshot((prev) => (prev ? { ...prev, players: prev.players.map((p) => (p.id === id ? { ...p, ready } : p)) } : prev));
    });
    socket.on('player:appearance', ({ id, appearance: app }) => {
      engineRef.current?.updateRemotePlayerAppearance(id, app);
    });
    socket.on('room:started', ({ phase, timeOfDay }) => {
      setSnapshot((prev) => (prev ? { ...prev, phase, timeOfDay } : prev));
      setModal(null);
      setScreen('playing');
      engineRef.current?.setMode('playing');
      engineRef.current?.audio.unlock();
      showToast('Expedition started. Survive the island.');
    });
    socket.on('world:tick', (tick) => {
      engineRef.current?.applyWorldTick(tick);
      setSnapshot((prev) => (prev ? { ...prev, timeOfDay: tick.timeOfDay, dayCount: tick.dayCount, weather: tick.weather, weatherIntensity: tick.weatherIntensity } : prev));
    });
    socket.on('resource:updated', (node) => engineRef.current?.upsertResource(node));
    socket.on('resources:batch', (list: any[]) => {
      for (const item of list) {
        const cur = snapRef.current?.resources.find((r) => r.id === item.id);
        if (cur) engineRef.current?.upsertResource({ ...cur, hp: item.hp, depletedUntil: 0 });
      }
    });
    socket.on('building:created', (b) => engineRef.current?.upsertBuilding(b));
    socket.on('building:updated', (b) => engineRef.current?.upsertBuilding(b));
    socket.on('building:removed', ({ id }) => engineRef.current?.removeBuilding(id));
    socket.on('item:dropped', (d) => engineRef.current?.upsertDrop(d));
    socket.on('item:picked', ({ id }) => engineRef.current?.removeDrop(id));
    socket.on('storage:updated', (slots) => setSharedStorage(slots));
    socket.on('missions:updated', (m) => setMissions(m));
    socket.on('story:updated', (st) => {
      setMissions(st.missions);
      setSnapshot((prev) => (prev ? { ...prev, ...st } : prev));
    });
    socket.on('chat:message', (msg: ChatMessage) => setChat((prev) => [...prev.slice(-60), msg]));
    socket.on('horror:scream', () => {
      engineRef.current?.audio.playScream();
      showToast('A terrifying scream echoes through the trees...');
    });
    socket.on('player:damaged', ({ amount, source, bleeding }) => {
      setDamageFlash(true);
      window.setTimeout(() => setDamageFlash(false), 240);
      engineRef.current?.triggerDamageShake(Math.min(0.4, 0.14 + amount * 0.008));
      setStats((prev) => {
        const nextHp = Math.max(0, prev.health - amount);
        if (nextHp <= 0) engineRef.current?.setDowned(true);
        return { ...prev, health: nextHp, bleeding: prev.bleeding || !!bleeding };
      });
      showToast(`-${amount} HP from ${source}`);
    });
    socket.on('player:revived', ({ by, health }) => {
      engineRef.current?.setDowned(false);
      setStats((prev) => ({ ...prev, health, bleeding: false }));
      showToast(`Revived by ${by}!`);
    });

    net.listRooms().then(setPublicRooms);
    return () => {
      voiceRef.current?.dispose();
      voiceRef.current = null;
      net.disconnect();
    };
  }, []);

  // Survival simulation tick (1Hz while playing)
  useEffect(() => {
    if (screen !== 'playing' || modal === 'pause') return;
    const id = window.setInterval(() => {
      const hasCoat = invRef.current.some((s) => s.itemId === 'warm_coat' && s.quantity > 0);
      const holdingTorch = equippedRef.current === 'torch';
      const warmthBonus = (hasCoat ? 6 : 0) + (holdingTorch ? 3 : 0) + (nearCampfire ? 10 : 0);

      setStats((prev) => {
        const ms = moveStateRef.current;
        const hunger = Math.max(0, prev.hunger - (ms.running ? 0.24 : 0.08));
        const thirst = Math.max(0, prev.thirst - (ms.running ? 0.3 : 0.11));
        const fatigue = Math.min(100, prev.fatigue + (ms.running ? 0.22 : 0.06));
        const stamina = ms.running
          ? Math.max(0, prev.stamina - 4.2)
          : Math.min(100, prev.stamina + (hunger > 15 && thirst > 15 ? 5.5 : 1.5));
        const energy = Math.max(0, prev.energy - (fatigue > 70 ? 0.25 : 0.06));
        const targetBodyTemp = Math.max(29, Math.min(38.2, 36.8 + (ambientTemp + warmthBonus - 18) * 0.09));
        const temperature = prev.temperature + (targetBodyTemp - prev.temperature) * 0.14;
        const battery = flashRef.current ? Math.max(0, prev.battery - 0.55) : prev.battery;
        if (battery <= 0.1 && flashRef.current) {
          setFlashlightOn(false);
          engineRef.current?.setFlashlight(false);
        }

        let hpDelta = 0;
        if (hunger <= 0) hpDelta -= 1.5;
        if (thirst <= 0) hpDelta -= 1.8;
        if (temperature < 34.0) hpDelta -= 1.4;
        if (prev.poisoned) hpDelta -= 1.2;
        if (prev.bleeding) hpDelta -= 1.0;
        if (hunger > 65 && thirst > 65 && temperature >= 35.5 && !prev.poisoned && !prev.bleeding) {
          hpDelta += 0.45;
        }
        const health = Math.max(0, Math.min(100, prev.health + hpDelta));
        if (health <= 0 && prev.health > 0) {
          engineRef.current?.setDowned(true);
        }
        return { ...prev, hunger, thirst, stamina, energy, fatigue, temperature, battery, health, warmthBonus };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, modal, ambientTemp, nearCampfire]);

  // Apply appearance & settings changes to engine
  useEffect(() => {
    engineRef.current?.applyAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setHeldItem(equippedItemId);
  }, [equippedItemId]);

  // Toggle expanded topographical map with M key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'playing' || modal) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyM') {
        e.preventDefault();
        setMapExpanded((cur) => !cur);
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        voiceRef.current?.toggleMic();
      } else if (e.code === 'Escape' && mapExpanded) {
        setMapExpanded(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal, mapExpanded]);

  const applySnapshot = (snap: WorldStateSnapshot, selfId: string) => {
    setSnapshot(snap);
    setSelfSocketId(selfId);
    setMissions(snap.missions);
    setSharedStorage(snap.sharedStorage);
    remotePosMapRef.current.clear();
    for (const p of snap.players) {
      if (p.id !== selfId && p.pos) remotePosMapRef.current.set(p.id, p.pos);
    }
    voiceRef.current?.setSelfId(selfId);
    engineRef.current?.setSelfSocketId(selfId);
    engineRef.current?.syncSnapshot(snap);
  };

  const handleQuickPlay = async () => {
    engineRef.current?.audio.unlock();
    const res = await netRef.current.createRoom({
      name: `${nickname}'s Island`,
      uid: user?.uid || `guest_${Date.now()}`,
      nickname,
      photoURL: user?.photoURL || '',
      appearance,
      settings: { isPrivate: false, difficulty: 'normal', maxPlayers: 16 },
      instantPlay: true,
    });
    if (!res.ok || !res.snapshot || !res.selfId) {
      showToast(res.error || 'Could not reach multiplayer server.');
      return;
    }
    applySnapshot(res.snapshot, res.selfId);
    setModal(null);
    setScreen('playing');
    engineRef.current?.setMode('playing');
  };

  const handleCreateRoom = async (name: string, roomSettings: Partial<RoomSettings>): Promise<string | null> => {
    const res = await netRef.current.createRoom({
      name,
      uid: user?.uid || `guest_${Date.now()}`,
      nickname,
      photoURL: user?.photoURL || '',
      appearance,
      settings: roomSettings,
    });
    if (!res.ok || !res.snapshot || !res.selfId) return res.error || 'Failed to create room.';
    applySnapshot(res.snapshot, res.selfId);
    return null;
  };

  const handleJoinRoom = async (code: string): Promise<string | null> => {
    const res = await netRef.current.joinRoom({
      code,
      uid: user?.uid || `guest_${Date.now()}`,
      nickname,
      photoURL: user?.photoURL || '',
      appearance,
    });
    if (!res.ok || !res.snapshot || !res.selfId) return res.error || 'Failed to join room.';
    applySnapshot(res.snapshot, res.selfId);
    if (res.snapshot.phase === 'playing') {
      setModal(null);
      setScreen('playing');
      engineRef.current?.setMode('playing');
    }
    return null;
  };

  const handleCraft = (recipeId: string) => {
    const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    if (rec.station === 'campfire' && !nearCampfire) {
      showToast('Move closer to a lit campfire.');
      return;
    }
    const ok = rec.ingredients.every((ing) => (invRef.current.find((s) => s.itemId === ing.itemId)?.quantity || 0) >= ing.qty);
    if (!ok) return;
    setInventory((prev) => {
      let next = prev;
      for (const ing of rec.ingredients) next = mergeItem(next, ing.itemId, -ing.qty);
      next = mergeItem(next, rec.resultId, rec.resultQty);
      scheduleProfileSave({ inventory: next });
      return next;
    });
    engineRef.current?.audio.playHit('build');
    showToast(`Crafted ${ITEMS[rec.resultId]?.name}`);
  };

  const handleUseItem = (itemId: string) => {
    const def = ITEMS[itemId];
    if (!def) return;
    setInventory((prev) => {
      const next = mergeItem(prev, itemId, -1);
      scheduleProfileSave({ inventory: next });
      return next;
    });
    setStats((prev) => ({
      ...prev,
      hunger: Math.max(0, Math.min(100, prev.hunger + (def.hungerRestore || 0))),
      thirst: Math.max(0, Math.min(100, prev.thirst + (def.thirstRestore || 0))),
      health: Math.max(0, Math.min(100, prev.health + (def.healthRestore || 0))),
      energy: Math.max(0, Math.min(100, prev.energy + (def.energyRestore || 0))),
      battery: Math.max(0, Math.min(100, prev.battery + (def.batteryRestore || 0))),
      poisoned: itemId === 'antidote' ? false : def.poisonous ? true : prev.poisoned,
      bleeding: itemId === 'bandage' || itemId === 'medkit' ? false : prev.bleeding,
    }));
    showToast(`Used ${def.name}`);
  };

  const startBuild = (type: BuildingType, kitItem?: string) => {
    setBuildKitItem(kitItem || null);
    setBuildType(type);
    engineRef.current?.setBuildMode(type);
  };

  const handleLeaveGame = () => {
    remotePosMapRef.current.clear();
    voiceRef.current?.leaveRoom();
    netRef.current.leaveRoom();
    setSnapshot(null);
    setBuildType(null);
    setMapExpanded(false);
    engineRef.current?.setBuildMode(null);
    engineRef.current?.setMode('menu');
    setModal(null);
    setScreen('menu');
  };

  const showTouchHud =
    screen === 'playing' &&
    !modal &&
    (settings.mobileControls.showMobileControls === 'always' ||
      (settings.mobileControls.showMobileControls === 'auto' && isTouchDevice));

  const isNight = (snapshot?.timeOfDay ?? 8) < 5.5 || (snapshot?.timeOfDay ?? 8) > 19.8;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1012]">
      {/* Isolated Full-Viewport WebGL Canvas */}
      <div ref={canvasRef} className="fixed inset-0 z-0" />

      {/* Damage screen vignette */}
      {damageFlash && <div className="fixed inset-0 z-10 pointer-events-none bg-red-600/30" />}

      {/* Cinematic Crash Awakening Eyelid Shutter Overlay (no backdrop-filter) */}
      {introState.active && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto"
          onKeyDown={(e) => {
            if (e.code === 'Space' || e.code === 'Enter') engineRef.current?.skipIntro();
          }}
        >
          <div
            className="fixed top-0 left-0 right-0 bg-black pointer-events-none"
            style={{ height: `${Math.min(54, introState.eyelid * 54)}vh` }}
          />
          <div
            className="fixed bottom-0 left-0 right-0 bg-black pointer-events-none"
            style={{ height: `${Math.min(54, introState.eyelid * 54)}vh` }}
          />
          {introState.eyelid > 0.04 && (
            <div
              className="fixed inset-0 bg-black pointer-events-none"
              style={{ opacity: Math.min(0.92, introState.eyelid * 0.65) }}
            />
          )}
          <div className="fixed bottom-6 left-6 pointer-events-none text-left">
            <div className="font-display text-xl sm:text-2xl tracking-[0.2em] text-white/85 uppercase">
              Flight 408
            </div>
            <div className="text-[11px] tracking-[0.18em] text-amber-300/80 uppercase">
              Day 1 · Crash Site
            </div>
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.skipIntro()}
            className="fixed bottom-6 right-6 z-50 px-3.5 py-1.5 rounded bg-black/70 border border-white/25 hover:border-amber-400 text-[11px] uppercase tracking-[0.14em] text-white/85 hover:text-white"
          >
            Skip intro
          </button>
        </div>
      )}

      {/* Floating Teammate Markers */}
      {screen === 'playing' && !modal && !introState.active && markers.map((m) => {
        const isSpeaking = voiceStatus.speakingPeerIds.includes(m.id);
        return (
          <div
            key={m.id}
            className="fixed z-10 pointer-events-none -translate-x-1/2 -translate-y-full text-center"
            style={{ left: m.screenX, top: m.screenY }}
          >
            <div className={`text-[11px] font-semibold px-1.5 py-0.5 rounded bg-black/60 whitespace-nowrap inline-flex items-center gap-1 ${m.downed ? 'text-red-400' : isSpeaking ? 'text-emerald-300 ring-1 ring-emerald-400/70' : 'text-sky-200'}`}>
              {isSpeaking && <Volume2 className="w-3 h-3 text-emerald-400" />}
              {m.nickname} · {m.distance}m {m.downed ? '· DOWN' : ''}
            </div>
          </div>
        );
      })}

      {/* =================================================================== */}
      {/* AAA MAIN MENU (Live animated 3D island behind atmospheric scrim)    */}
      {/* =================================================================== */}
      {screen === 'menu' && !modal && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between scrim-left p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <div className="text-xs text-[#98a8a4] font-medium">
              {connState === 'connected' ? 'Multiplayer Ready' : connState === 'reconnecting' ? 'Reconnecting to server…' : 'Connecting…'}
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Up to 16 players</span>
            </div>
            <div className="flex items-center gap-3">
              {authReady && user ? (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-[#eef2f0] font-medium">{nickname}</span>
                  <button type="button" onClick={() => signOutAccount()} className="text-[#98a8a4] hover:text-white underline">
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => signInWithGoogleAccount().catch(() => showToast('Sign-in popup blocked or cancelled.'))}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs text-white font-medium"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign in with Google
                </button>
              )}
            </div>
          </div>

          <div className="max-w-lg">
            <div className="text-xs font-medium text-amber-400 tracking-wider mb-1">Survival Horror Expedition</div>
            <h1 className="font-display text-5xl sm:text-7xl font-bold text-white leading-[0.95] tracking-tight text-balance">
              WILD ISLAND: LOST
            </h1>
            <p className="text-sm text-[#c7d3cf] mt-3 max-w-md leading-relaxed">
              Stranded between a dense tropical jungle and a frozen mountain ridge. Scavenge, craft, build shelter, uncover the underground facility, and survive the night with real players.
            </p>

            <div className="mt-7 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleQuickPlay}
                className="px-6 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Play
              </button>
              <button
                type="button"
                onClick={() => { setLobbyInitView('browse'); netRef.current.listRooms().then(setPublicRooms); setModal('lobby'); }}
                className="px-5 py-2.5 rounded bg-white/12 hover:bg-white/20 text-white text-sm font-medium whitespace-nowrap"
              >
                Multiplayer
              </button>
              <button
                type="button"
                onClick={() => { setLobbyInitView('create'); setModal('lobby'); }}
                className="px-4 py-2.5 rounded bg-white/8 hover:bg-white/15 text-[#e8ecea] text-sm font-medium whitespace-nowrap"
              >
                Create World
              </button>
              <button
                type="button"
                onClick={() => { setLobbyInitView('join'); setModal('lobby'); }}
                className="px-4 py-2.5 rounded bg-white/8 hover:bg-white/15 text-[#e8ecea] text-sm font-medium whitespace-nowrap"
              >
                Join World
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#c7d3cf]">
              <button type="button" onClick={() => setModal('character')} className="hover:text-white underline-offset-4 hover:underline">Character</button>
              <button type="button" onClick={() => setModal('inventory')} className="hover:text-white underline-offset-4 hover:underline">Inventory</button>
              <button type="button" onClick={() => setModal('settings')} className="hover:text-white underline-offset-4 hover:underline">Settings</button>
              <button type="button" onClick={() => setModal('credits')} className="hover:text-white underline-offset-4 hover:underline">Credits</button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#98a8a4]">
            <span>Tropical Coast · Snowy Peaks · Caves · Research Bunker</span>
            <span className="hidden sm:inline">WASD Move · Mouse Look · E Use · F Light · R Rotate Build</span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* IN-GAME HUD (Slim edges, unobstructed center 3D viewport)           */}
      {/* =================================================================== */}
      {screen === 'playing' && !introState.active && (
        <>
          {/* Center Reticle */}
          {!modal && !buildType && (
            <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none w-1.5 h-1.5 rounded-full bg-white/80" />
          )}

          {/* Top Bar Strip */}
          <div className="fixed top-0 left-0 right-0 z-20 px-4 py-2.5 scrim-top flex items-center justify-between gap-4 pointer-events-none">
            <div className="flex items-center gap-3 text-xs text-[#eef2f0]">
              <span className="font-semibold capitalize">{biome.replace('_', ' ')}</span>
              <span aria-hidden="true" className="text-white/35">·</span>
              <span className="flex items-center gap-1 font-mono-num">
                {isNight ? <Moon className="w-3.5 h-3.5 text-sky-300" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
                Day {snapshot?.dayCount || 1} {formatGameClock(snapshot?.timeOfDay ?? 8)}
              </span>
              <span aria-hidden="true" className="text-white/35">·</span>
              <span className="flex items-center gap-1 font-mono-num">
                <Thermometer className="w-3.5 h-3.5" /> {ambientTemp}°C
              </span>
              {settings.showFps && (
                <>
                  <span aria-hidden="true" className="text-white/35">·</span>
                  <span className="font-mono-num text-emerald-300">{fps} FPS</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  voiceRef.current?.toggleMic();
                }}
                className={`px-2 py-1.5 rounded text-xs flex items-center gap-1.5 transition-colors ${
                  voiceStatus.enabled && !voiceStatus.muted
                    ? voiceStatus.localSpeaking
                      ? 'bg-emerald-600/85 text-white ring-1 ring-emerald-300'
                      : 'bg-emerald-900/75 hover:bg-emerald-800/85 text-emerald-100'
                    : 'bg-black/50 hover:bg-black/75 text-white/80'
                }`}
                title="Proximity Voice Chat (V)"
              >
                {voiceStatus.enabled && !voiceStatus.muted ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
                {voiceStatus.connectedPeers > 0 && (
                  <span className="font-mono-num text-[10px]">{voiceStatus.connectedPeers}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setModal('lobby')}
                className="px-2.5 py-1.5 rounded bg-black/50 hover:bg-black/75 text-xs text-white flex items-center gap-1.5"
                title="Room & Players"
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono-num">{snapshot?.players.length || 1}/16</span>
                <span className="hidden sm:inline text-[#98a8a4] font-mono-num">{snapshot?.roomCode}</span>
              </button>
              <button type="button" onClick={() => setModal('missions')} className="p-1.5 rounded bg-black/50 hover:bg-black/75 text-white" title="Missions & Clues">
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSettings((s) => ({ ...s, cameraMode: s.cameraMode === 'first' ? 'third' : 'first' }))}
                className="p-1.5 rounded bg-black/50 hover:bg-black/75 text-white"
                title="Switch 1st / 3rd Person"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setModal('pause')} className="p-1.5 rounded bg-black/50 hover:bg-black/75 text-white" title="Pause">
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Topographical Island MiniMap & Expandable Full Map */}
          {(!modal || mapExpanded) && (
            <MiniMap
              playerPos={playerPos}
              playerYaw={playerYaw}
              players={snapshot?.players || []}
              selfSocketId={selfSocketId}
              expanded={mapExpanded}
              onToggleExpand={() => setMapExpanded((cur) => !cur)}
            />
          )}

          {/* Survival Vitals — Compact Bottom-Left Stack (Desktop) or Top-Left (Mobile) */}
          <div className={`fixed z-20 pointer-events-none flex flex-col gap-1.5 px-3 py-2 rounded panel-surface ${showTouchHud ? 'top-12 left-3 w-40' : 'bottom-4 left-4 w-52'}`}>
            {[
              { icon: <Heart className="w-3 h-3 text-red-400" />, val: stats.health, col: 'bg-red-500' },
              { icon: <Utensils className="w-3 h-3 text-amber-400" />, val: stats.hunger, col: 'bg-amber-500' },
              { icon: <Droplets className="w-3 h-3 text-sky-400" />, val: stats.thirst, col: 'bg-sky-500' },
              { icon: <Zap className="w-3 h-3 text-emerald-400" />, val: stats.stamina, col: 'bg-emerald-500' },
            ].map((bar, i) => (
              <div key={i} className="flex items-center gap-2">
                {bar.icon}
                <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className={`h-full ${bar.col}`} style={{ width: `${Math.round(bar.val)}%` }} />
                </div>
                <span className="font-mono-num text-[10px] w-7 text-right text-[#e8ecea]">{Math.round(bar.val)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between text-[10px] text-[#98a8a4] pt-0.5 font-mono-num">
              <span className="flex items-center gap-1"><Thermometer className="w-3 h-3" />{stats.temperature.toFixed(1)}°</span>
              <span className="flex items-center gap-1"><BatteryCharging className="w-3 h-3 text-amber-300" />{Math.round(stats.battery)}%</span>
              {nearCampfire && <Flame className="w-3 h-3 text-amber-400" />}
            </div>
            {(stats.poisoned || stats.bleeding) && (
              <div className="text-[10px] font-semibold text-red-400">
                {stats.poisoned ? 'Poisoned ' : ''}{stats.bleeding ? 'Bleeding' : ''}
              </div>
            )}
          </div>

          {/* Context Interaction Prompt */}
          {prompt && !modal && !buildType && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerInteract()}
              className="fixed left-1/2 bottom-28 -translate-x-1/2 z-20 px-4 py-2 rounded panel-surface-elevated text-xs text-white flex items-center gap-2 hover:border-amber-500"
            >
              <span className="px-1.5 py-0.5 rounded bg-amber-600 font-mono-num text-[10px] font-semibold">E</span>
              <span className="font-medium">{prompt.label}</span>
            </button>
          )}

          {/* Desktop Quick Action Dock (Inventory / Crafting / Build / Flashlight) */}
          {!showTouchHud && !buildType && !modal && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded panel-surface">
              <button type="button" onClick={() => setModal('inventory')} className="px-3 py-1.5 rounded hover:bg-white/10 text-xs text-white flex items-center gap-1.5">
                <Backpack className="w-3.5 h-3.5" /> Bag
              </button>
              <button type="button" onClick={() => setModal('crafting')} className="px-3 py-1.5 rounded hover:bg-white/10 text-xs text-white flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5" /> Craft
              </button>
              <button type="button" onClick={() => startBuild('wall')} className="px-3 py-1.5 rounded hover:bg-white/10 text-xs text-white flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" /> Build
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !flashlightOn;
                  if (next && stats.battery <= 1) { showToast('Flashlight battery empty!'); return; }
                  setFlashlightOn(next);
                  engineRef.current?.setFlashlight(next);
                }}
                className={`px-3 py-1.5 rounded text-xs flex items-center gap-1.5 ${flashlightOn ? 'bg-amber-600 text-white' : 'hover:bg-white/10 text-white'}`}
              >
                <Flashlight className="w-3.5 h-3.5" /> Light
              </button>
            </div>
          )}

          {/* Modular 3D Building Selection Bar */}
          {buildType && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[94vw] panel-surface-elevated rounded-md p-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto game-scroll">
                {(Object.keys(BUILDINGS) as BuildingType[]).map((bt) => {
                  const def = BUILDINGS[bt];
                  const affordable = def.cost.every((c) => (inventory.find((s) => s.itemId === c.itemId)?.quantity || 0) >= c.qty);
                  return (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => startBuild(bt)}
                      className={`px-2.5 py-1.5 rounded text-[11px] font-medium whitespace-nowrap shrink-0 border ${
                        buildType === bt
                          ? 'bg-amber-600 border-amber-400 text-white'
                          : affordable
                            ? 'bg-white/5 border-white/10 text-white hover:bg-white/15'
                            : 'bg-white/[0.02] border-white/5 text-[#6d7a76]'
                      }`}
                    >
                      {def.name}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#98a8a4]">
                  Cost: {BUILDINGS[buildType].cost.map((c) => `${ITEMS[c.itemId]?.name} ×${c.qty}`).join(', ')}
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => engineRef.current?.rotateBuildPreview()} className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-white flex items-center gap-1">
                    <RotateCw className="w-3.5 h-3.5" /> Rotate
                  </button>
                  <button type="button" onClick={() => engineRef.current?.confirmBuild()} className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Place
                  </button>
                  <button type="button" onClick={() => { setBuildType(null); setBuildKitItem(null); engineRef.current?.setBuildMode(null); }} className="px-2.5 py-1 rounded bg-red-900/50 text-red-200">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Landscape Touch Controls */}
          {showTouchHud && (
            <MobileControlsHUD
              settings={settings.mobileControls}
              editing={editingTouch}
              onUpdateSettings={(mc) => setSettings((s) => ({ ...s, mobileControls: mc }))}
              onFinishEdit={() => {
                setEditingTouch(false);
                scheduleProfileSave({ settings });
                showToast('Custom touch layout saved.');
              }}
              onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
              onRunToggle={(r) => engineRef.current?.setTouchRun(r)}
              onAction={(id) => {
                if (id === 'jump') engineRef.current?.triggerJump();
                else if (id === 'crouch') engineRef.current?.toggleCrouch();
                else if (id === 'attack') engineRef.current?.triggerAttack();
                else if (id === 'interact') engineRef.current?.triggerInteract();
                else if (id === 'inventory') setModal('inventory');
                else if (id === 'build') startBuild(buildType ? null as any : 'wall');
                else if (id === 'flashlight') {
                  const next = !flashlightOn;
                  if (next && stats.battery <= 1) { showToast('Battery empty!'); return; }
                  setFlashlightOn(next);
                  engineRef.current?.setFlashlight(next);
                }
              }}
              hasInteractPrompt={!!prompt}
              flashlightOn={flashlightOn}
              buildActive={!!buildType}
            />
          )}

          {/* Downed / Respawn Overlay */}
          {stats.health <= 0 && (
            <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
              <div className="panel-surface-elevated max-w-sm w-full p-6 rounded-md text-center space-y-3">
                <h2 className="font-display text-3xl font-semibold text-red-400">You Are Down</h2>
                <p className="text-xs text-[#98a8a4]">Teammates can revive you nearby, or respawn back at the crash site.</p>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.respawnAtCrashSite();
                    setStats((prev) => ({ ...prev, health: 80, hunger: Math.max(prev.hunger, 45), thirst: Math.max(prev.thirst, 45), bleeding: false, poisoned: false }));
                  }}
                  className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold"
                >
                  Respawn at Crash Site
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Clue Story Reader */}
      {activeClue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="panel-surface-elevated max-w-md w-full rounded-md p-6 space-y-3">
            <div className="text-xs text-amber-400 font-medium">Recovered Clue Log</div>
            <h3 className="font-display text-2xl font-semibold text-white">{activeClue.title}</h3>
            <p className="text-sm text-[#c7d3cf] leading-relaxed">{activeClue.text}</p>
            <button type="button" onClick={() => setActiveClue(null)} className="w-full mt-2 py-2 rounded bg-amber-600 text-white text-sm font-semibold">
              Close Log
            </button>
          </div>
        </div>
      )}

      {/* Missions Overlay */}
      {modal === 'missions' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="panel-surface-elevated w-full max-w-lg max-h-[82vh] rounded-md flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <h2 className="font-display text-2xl font-semibold text-white">Expedition Objectives</h2>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded hover:bg-white/10 text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto game-scroll p-5 space-y-3">
              {missions.map((m) => (
                <div key={m.id} className="p-3.5 rounded border border-white/10 bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{m.title}</span>
                    <span className={`font-mono-num text-xs ${m.completed ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {m.completed ? 'Complete' : `${m.progress}/${m.goal}`}
                    </span>
                  </div>
                  <p className="text-xs text-[#98a8a4] mt-1">{m.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 rounded panel-surface-elevated text-xs font-medium text-white">
          {toast}
        </div>
      )}

      {/* Feature Modals */}
      {(modal === 'inventory' || modal === 'crafting' || modal === 'storage') && (
        <InventoryCraftingModal
          initialTab={modal}
          inventory={inventory}
          sharedStorage={sharedStorage}
          equippedItemId={equippedItemId}
          nearCampfire={nearCampfire}
          hasWarmCoat={inventory.some((s) => s.itemId === 'warm_coat' && s.quantity > 0)}
          onClose={() => setModal(null)}
          onEquip={(id) => setEquippedItemId((cur) => (cur === id ? 'fists' : id))}
          onUse={handleUseItem}
          onDrop={(id, qty) => {
            setInventory((prev) => mergeItem(prev, id, -qty));
            netRef.current.dropItem(id, qty, engineRef.current?.getPlayerPosition() || { x: 0, y: 2, z: 122 });
          }}
          onPlaceKit={(type, itemId) => startBuild(type, itemId)}
          onCraft={handleCraft}
          onReorderInventory={(next) => setInventory(next)}
          onTransferToStorage={(id, qty) => {
            setInventory((prev) => mergeItem(prev, id, -qty));
            const nextStore = mergeItem(sharedStorage, id, qty);
            setSharedStorage(nextStore);
            netRef.current.updateSharedStorage(nextStore);
          }}
          onTransferFromStorage={(id, qty) => {
            const nextStore = mergeItem(sharedStorage, id, -qty);
            setSharedStorage(nextStore);
            setInventory((prev) => mergeItem(prev, id, qty));
            netRef.current.updateSharedStorage(nextStore);
          }}
        />
      )}

      {modal === 'character' && (
        <CharacterModal
          appearance={appearance}
          nickname={nickname}
          onSave={(name, app) => {
            setNickname(name);
            setAppearance(app);
            netRef.current.sendAppearance(app);
            scheduleProfileSave({ nickname: name, appearance: app });
            showToast('Survivor profile saved.');
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'lobby' && (
        <MultiplayerLobbyModal
          initialView={lobbyInitView}
          connectionState={connState}
          connectionError={connError}
          publicRooms={publicRooms}
          activeSnapshot={snapshot}
          selfSocketId={selfSocketId}
          chat={chat}
          onClose={() => setModal(null)}
          onRefreshRooms={() => netRef.current.listRooms().then(setPublicRooms)}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onToggleReady={(r) => netRef.current.setReady(r)}
          onStartGame={async () => {
            if (snapshot?.phase === 'playing') {
              setModal(null);
              setScreen('playing');
              engineRef.current?.setMode('playing');
              return null;
            }
            const res = await netRef.current.startGame();
            return res.ok ? null : res.error || 'Could not start game.';
          }}
          onLeaveRoom={() => {
            netRef.current.leaveRoom();
            setSnapshot(null);
            if (screen === 'playing') handleLeaveGame();
          }}
          onSendChat={(text) => netRef.current.sendChat(text)}
        />
      )}

      {(modal === 'settings' || modal === 'pause' || modal === 'credits') && (
        <SettingsPauseModal
          mode={modal}
          settings={settings}
          players={snapshot?.players}
          roomCode={snapshot?.roomCode}
          onUpdateSettings={(next) => {
            setSettings(next);
            scheduleProfileSave({ settings: next });
          }}
          onEditTouchLayout={() => {
            setSettings((s) => ({ ...s, mobileControls: { ...s.mobileControls, showMobileControls: 'always' } }));
            setEditingTouch(true);
            if (screen === 'menu') handleQuickPlay();
          }}
          onResume={() => setModal(null)}
          onOpenSettings={() => setModal('settings')}
          onLeaveGame={handleLeaveGame}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <WildIslandApp />
    </AppErrorBoundary>
  );
}

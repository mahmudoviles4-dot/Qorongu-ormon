import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';
import { RoomManager, MAX_ROOM_PLAYERS, dist2D, sanitizeText, safeRoomCode } from './server/gameRooms.ts';
import { BuildingType, CharacterAppearance, InventorySlot, RoomSettings, Vec3 } from './src/shared/types.ts';
import { BUILDINGS, ITEMS } from './src/shared/items.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function buildAllowedOrigins(): string[] {
  const list: string[] = [];
  if (process.env.APP_URL) list.push(process.env.APP_URL.trim());
  if (process.env.ALLOWED_ORIGINS) {
    for (const part of process.env.ALLOWED_ORIGINS.split(',')) {
      if (part.trim()) list.push(part.trim());
    }
  }
  return list;
}

const allowedOrigins = buildAllowedOrigins();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (!isProduction) return cb(null, true);
        if (allowedOrigins.includes(origin)) return cb(null, true);
        // Allow same-origin cloud run / localhost previews
        if (origin.includes('run.app') || origin.includes('localhost') || origin.includes('127.0.0.1')) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  const roomManager = new RoomManager();
  const socketToRoom = new Map<string, string>();

  // REST API endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: roomManager.rooms.size,
      playersOnline: socketToRoom.size,
      maxPlayersPerRoom: MAX_ROOM_PLAYERS,
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  // Authoritative 10Hz room simulation loop
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.25, (now - lastTick) / 1000);
    lastTick = now;
    for (const room of roomManager.rooms.values()) {
      room.tick(
        dt,
        (event, payload) => io.to(room.roomCode).emit(event, payload),
        (socketId, event, payload) => io.to(socketId).emit(event, payload),
      );
    }
  }, 100);

  io.on('connection', (socket) => {
    const leaveCurrentRoom = () => {
      const code = socketToRoom.get(socket.id);
      if (!code) return;
      socketToRoom.delete(socket.id);
      socket.leave(code);
      const room = roomManager.getRoom(code);
      if (!room) return;
      const removed = room.removePlayer(socket.id);
      if (removed) {
        io.to(code).emit('player:left', { id: socket.id, hostId: room.hostId });
        room.saveToDisk();
      }
      io.emit('rooms:updated', roomManager.listPublicRooms());
    };

    socket.on('rooms:list', (ack?: (data: unknown) => void) => {
      if (typeof ack === 'function') ack({ rooms: roomManager.listPublicRooms() });
    });

    socket.on(
      'room:create',
      (
        payload: { name?: string; uid?: string; nickname?: string; photoURL?: string; appearance?: CharacterAppearance; settings?: Partial<RoomSettings>; instantPlay?: boolean },
        ack?: (res: unknown) => void,
      ) => {
        try {
          leaveCurrentRoom();
          const uid = sanitizeText(payload?.uid || socket.id, 80, socket.id);
          const nickname = sanitizeText(payload?.nickname || 'Survivor', 24, 'Survivor');
          const room = roomManager.createRoom(payload?.name || `${nickname}'s Island`, uid, payload?.settings || {});
          const player = room.addPlayer(socket.id, uid, nickname, payload?.appearance, payload?.photoURL);
          if (!player) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Could not add host player.' });
            return;
          }
          if (payload?.instantPlay) {
            room.phase = 'playing';
            player.ready = true;
          }
          socketToRoom.set(socket.id, room.roomCode);
          socket.join(room.roomCode);
          const snapshot = room.toSnapshot();
          io.emit('rooms:updated', roomManager.listPublicRooms());
          if (typeof ack === 'function') ack({ ok: true, snapshot, selfId: socket.id });
        } catch (err) {
          console.error('room:create error:', err);
          if (typeof ack === 'function') ack({ ok: false, error: 'Failed to create room.' });
        }
      },
    );

    socket.on(
      'room:join',
      (
        payload: { code: string; uid?: string; nickname?: string; photoURL?: string; appearance?: CharacterAppearance },
        ack?: (res: unknown) => void,
      ) => {
        const code = safeRoomCode(payload?.code);
        const room = roomManager.getRoom(code);
        if (!room) {
          if (typeof ack === 'function') ack({ ok: false, error: `Room "${code}" not found.` });
          return;
        }
        if (room.players.size >= room.settings.maxPlayers) {
          if (typeof ack === 'function') ack({ ok: false, error: `Room "${code}" is full (${room.settings.maxPlayers}/${room.settings.maxPlayers}).` });
          return;
        }
        leaveCurrentRoom();
        const uid = sanitizeText(payload?.uid || socket.id, 80, socket.id);
        const nickname = sanitizeText(payload?.nickname || 'Survivor', 24, 'Survivor');
        const player = room.addPlayer(socket.id, uid, nickname, payload?.appearance, payload?.photoURL);
        if (!player) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Room is full.' });
          return;
        }
        socketToRoom.set(socket.id, room.roomCode);
        socket.join(room.roomCode);
        socket.to(room.roomCode).emit('player:joined', player);
        io.emit('rooms:updated', roomManager.listPublicRooms());
        if (typeof ack === 'function') ack({ ok: true, snapshot: room.toSnapshot(), selfId: socket.id });
      },
    );

    socket.on('room:leave', (ack?: (res: unknown) => void) => {
      leaveCurrentRoom();
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:ready', (ready: boolean) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p) return;
      p.ready = !!ready;
      io.to(room.roomCode).emit('player:ready', { id: socket.id, ready: p.ready });
    });

    socket.on('room:start', (ack?: (res: unknown) => void) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Not in a room.' });
        return;
      }
      if (room.hostId !== socket.id) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Only the host can start the expedition.' });
        return;
      }
      room.phase = 'playing';
      room.pushEvent('The survivors awake near the wreckage. Survive the night.', 'mission');
      room.saveToDisk();
      io.to(room.roomCode).emit('room:started', { phase: 'playing', timeOfDay: room.timeOfDay });
      io.emit('rooms:updated', roomManager.listPublicRooms());
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:settings', (patch: Partial<RoomSettings>) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room || room.hostId !== socket.id) return;
      if (typeof patch.friendlyFire === 'boolean') room.settings.friendlyFire = patch.friendlyFire;
      if (patch.deathPenalty === 'keep' || patch.deathPenalty === 'drop_some' || patch.deathPenalty === 'drop_all') {
        room.settings.deathPenalty = patch.deathPenalty;
      }
      if (patch.difficulty === 'normal' || patch.difficulty === 'hard' || patch.difficulty === 'nightmare') {
        room.settings.difficulty = patch.difficulty;
      }
      room.dirtySave = true;
      io.to(room.roomCode).emit('room:settings', room.settings);
    });

    socket.on('player:appearance', (appearance: CharacterAppearance) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p || !appearance) return;
      p.appearance = appearance;
      io.to(room.roomCode).emit('player:appearance', { id: socket.id, appearance });
    });

    socket.on('player:move', (data) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room) return;
      if (room.updatePlayerTransform(socket.id, data)) {
        const p = room.players.get(socket.id)!;
        socket.to(room.roomCode).emit('player:moved', {
          id: p.id,
          pos: p.pos,
          yaw: p.yaw,
          pitch: p.pitch,
          anim: p.anim,
          heldItemId: p.heldItemId,
          flashlightOn: p.flashlightOn,
          health: p.health,
          downed: p.downed,
        });
      }
    });

    socket.on(
      'resource:hit',
      (payload: { resourceId: string; power?: number; hasKeycards?: string[]; hasElectronics?: number }, ack?: (res: unknown) => void) => {
        const code = socketToRoom.get(socket.id);
        const room = code ? roomManager.getRoom(code) : undefined;
        const p = room?.players.get(socket.id);
        if (!room || !p || p.downed) return;
        const node = room.resources.find((r) => r.id === payload?.resourceId);
        if (!node || node.depletedUntil > 0) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Resource unavailable.' });
          return;
        }
        if (dist2D(p.pos, node.pos) > 10.5) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Too far away.' });
          return;
        }

        // Handle special story interactables
        if (node.kind === 'clue_note' && node.clueId) {
          const isNew = !room.cluesFound.has(node.clueId);
          room.cluesFound.add(node.clueId);
          if (isNew) {
            room.advanceMission('m_crash_clues', 1);
            room.pushEvent(`${p.nickname} discovered an expedition clue log.`, 'mission');
          }
          io.to(room.roomCode).emit('story:updated', {
            cluesFound: Array.from(room.cluesFound),
            keycardsFound: Array.from(room.keycardsFound),
            powerRestored: room.powerRestored,
            bunkerUnlocked: room.bunkerUnlocked,
            missions: room.missions,
          });
          room.dirtySave = true;
          if (typeof ack === 'function') ack({ ok: true, clueId: node.clueId, loot: [{ itemId: 'research_dossier', qty: 1 }] });
          return;
        }

        if (node.kind === 'keycard' && node.clueId) {
          const isNew = !room.keycardsFound.has(node.clueId);
          room.keycardsFound.add(node.clueId);
          node.depletedUntil = Date.now() + 999_999_000;
          if (isNew) {
            room.advanceMission('m_keycards', 1);
            room.pushEvent(`${p.nickname} recovered ${ITEMS[node.clueId]?.name || 'Keycard'}!`, 'mission');
          }
          io.to(room.roomCode).emit('resource:updated', node);
          io.to(room.roomCode).emit('story:updated', {
            cluesFound: Array.from(room.cluesFound),
            keycardsFound: Array.from(room.keycardsFound),
            powerRestored: room.powerRestored,
            bunkerUnlocked: room.bunkerUnlocked,
            missions: room.missions,
          });
          room.dirtySave = true;
          if (typeof ack === 'function') ack({ ok: true, loot: [{ itemId: node.clueId, qty: 1 }] });
          return;
        }

        if (node.kind === 'generator') {
          if (room.powerRestored) {
            if (typeof ack === 'function') ack({ ok: true, message: 'Facility electrical grid is already active.' });
            return;
          }
          if ((payload.hasElectronics || 0) < 1) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Requires 1 Circuit Unit (salvage crates or research facility).' });
            return;
          }
          room.powerRestored = true;
          room.advanceMission('m_power', 1);
          room.pushEvent(`${p.nickname} restored the Research Facility electrical grid!`, 'mission');
          io.to(room.roomCode).emit('story:updated', {
            cluesFound: Array.from(room.cluesFound),
            keycardsFound: Array.from(room.keycardsFound),
            powerRestored: room.powerRestored,
            bunkerUnlocked: room.bunkerUnlocked,
            missions: room.missions,
          });
          room.saveToDisk();
          if (typeof ack === 'function') ack({ ok: true, consumeItem: 'electronics', message: 'Electrical grid restored! Bunker vault online.' });
          return;
        }

        if (node.kind === 'bunker_door') {
          const cards = new Set([...Array.from(room.keycardsFound), ...(payload.hasKeycards || [])]);
          if (room.bunkerUnlocked) {
            if (typeof ack === 'function') ack({ ok: true, message: 'Final Underground Facility is unlocked.' });
            return;
          }
          if (!room.powerRestored) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Grid offline. Restore power at the Research Facility generator first.' });
            return;
          }
          if (!cards.has('keycard_alpha') || !cards.has('keycard_omega')) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Requires both Lab Keycard A and Bunker Keycard B.' });
            return;
          }
          room.bunkerUnlocked = true;
          room.pushEvent('FINAL VAULT UNLOCKED! Truth of Project Eidolon revealed.', 'mission');
          io.to(room.roomCode).emit('story:updated', {
            cluesFound: Array.from(room.cluesFound),
            keycardsFound: Array.from(room.keycardsFound),
            powerRestored: room.powerRestored,
            bunkerUnlocked: room.bunkerUnlocked,
            missions: room.missions,
          });
          room.saveToDisk();
          if (typeof ack === 'function') ack({ ok: true, message: 'Vault seal disengaged! Evacuation beacon transmitting.' });
          return;
        }

        if (node.kind === 'fresh_water') {
          if (typeof ack === 'function') ack({ ok: true, loot: [{ itemId: 'clean_water', qty: 1 }] });
          return;
        }

        const power = Math.max(8, Math.min(45, Number(payload?.power || 15)));
        node.hp = Math.max(0, node.hp - power);
        const loot: { itemId: string; qty: number }[] = [];

        if (node.kind === 'palm_tree' || node.kind === 'jungle_tree' || node.kind === 'pine_tree') {
          loot.push({ itemId: 'wood', qty: node.hp === 0 ? 4 : 1 });
          if (Math.random() < 0.45) loot.push({ itemId: 'fiber', qty: 1 });
        } else if (node.kind === 'rock') {
          loot.push({ itemId: 'stone', qty: node.hp === 0 ? 4 : 1 });
        } else if (node.kind === 'iron_rock') {
          loot.push({ itemId: 'iron_ore', qty: node.hp === 0 ? 3 : 1 });
          loot.push({ itemId: 'stone', qty: 1 });
        } else if (node.kind === 'berry_bush') {
          loot.push({ itemId: 'berries', qty: 2 });
          loot.push({ itemId: 'fiber', qty: 1 });
        } else if (node.kind === 'poison_bush') {
          loot.push({ itemId: 'poison_berries', qty: 2 });
        } else if (node.kind === 'herb') {
          loot.push({ itemId: 'herb', qty: 2 });
        } else if (node.kind === 'scrap_pile') {
          loot.push({ itemId: 'iron_ore', qty: 2 });
          loot.push({ itemId: 'cloth', qty: 1 });
          if (Math.random() < 0.35) loot.push({ itemId: 'battery_cell', qty: 1 });
        } else if (node.kind === 'loot_crate') {
          loot.push({ itemId: 'cloth', qty: 2 });
          loot.push({ itemId: 'iron_ore', qty: 2 });
          loot.push({ itemId: Math.random() < 0.5 ? 'bandage' : 'clean_water', qty: 1 });
          if (Math.random() < 0.55) loot.push({ itemId: 'electronics', qty: 1 });
          if (Math.random() < 0.45) loot.push({ itemId: 'battery_cell', qty: 1 });
        }

        if (node.hp <= 0) {
          node.depletedUntil = Date.now() + 95_000;
          room.advanceMission('m_hunt', 1);
          io.to(room.roomCode).emit('missions:updated', room.missions);
        }
        room.dirtySave = true;
        io.to(room.roomCode).emit('resource:updated', node);
        if (typeof ack === 'function') ack({ ok: true, loot, depleted: node.hp <= 0 });
      },
    );

    socket.on('building:place', (payload: { type: BuildingType; pos: Vec3; rotY: number }, ack?: (res: unknown) => void) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p || p.downed) return;

      const check = roomManager.validateBuild(room, payload.pos, payload.type);
      if (!check.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: check.reason });
        return;
      }
      const def = BUILDINGS[payload.type];
      const building = {
        id: `bld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: payload.type,
        pos: { x: +payload.pos.x.toFixed(2), y: +payload.pos.y.toFixed(2), z: +payload.pos.z.toFixed(2) },
        rotY: Number.isFinite(Number(payload.rotY)) ? Number(payload.rotY) : 0,
        hp: def.hp,
        maxHp: def.hp,
        ownerId: p.uid,
        ownerName: p.nickname,
        createdAt: Date.now(),
        isOpen: false,
        storage: payload.type === 'storage' ? [] : undefined,
        fuel: payload.type === 'campfire' ? 100 : undefined,
      };
      room.buildings.push(building);
      if (payload.type === 'campfire' || payload.type === 'shelter') {
        room.advanceMission('m_first_camp', 1);
        io.to(room.roomCode).emit('missions:updated', room.missions);
      }
      room.dirtySave = true;
      room.saveToDisk();
      io.to(room.roomCode).emit('building:created', building);
      if (typeof ack === 'function') ack({ ok: true, building });
    });

    socket.on('building:toggle', (buildingId: string) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const b = room?.buildings.find((x) => x.id === buildingId);
      if (!room || !b || b.type !== 'door') return;
      b.isOpen = !b.isOpen;
      io.to(room.roomCode).emit('building:updated', b);
    });

    socket.on('combat:hit_entity', (payload: { kind: 'animal' | 'enemy' | 'player'; targetId: string; damage: number }, ack?: (res: unknown) => void) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p || p.downed) return;
      const dmg = Math.max(4, Math.min(60, Number(payload?.damage || 12)));

      if (payload.kind === 'animal') {
        const a = room.animals.find((x) => x.id === payload.targetId);
        if (!a || a.state === 'dead') return;
        a.hp = Math.max(0, a.hp - dmg);
        if (a.hp <= 0) {
          a.state = 'dead';
          a.respawnAt = Date.now() + 75_000;
          const loot =
            a.species === 'fish'
              ? [{ itemId: 'fish_raw', qty: 1 }]
              : a.species === 'bird'
                ? [{ itemId: 'raw_meat', qty: 1 }, { itemId: 'fiber', qty: 1 }]
                : a.species === 'bear'
                  ? [{ itemId: 'raw_meat', qty: 4 }, { itemId: 'hide', qty: 3 }, { itemId: 'bone', qty: 2 }]
                  : [{ itemId: 'raw_meat', qty: 2 }, { itemId: 'hide', qty: 2 }, { itemId: 'bone', qty: 1 }];
          room.advanceMission('m_hunt', 1);
          io.to(room.roomCode).emit('missions:updated', room.missions);
          if (typeof ack === 'function') ack({ ok: true, killed: true, loot });
        } else {
          if (typeof ack === 'function') ack({ ok: true, killed: false, hp: a.hp });
        }
        return;
      }

      if (payload.kind === 'enemy') {
        const e = room.enemies.find((x) => x.id === payload.targetId);
        if (!e || e.state === 'dead') return;
        e.hp = Math.max(0, e.hp - dmg);
        e.lastKnownPos = { ...p.pos };
        if (e.hp <= 0) {
          e.state = 'dead';
          e.respawnAt = Date.now() + 100_000;
          const loot = [
            { itemId: 'cloth', qty: 2 },
            { itemId: 'bone', qty: 2 },
            ...(e.species === 'mutant' ? [{ itemId: 'electronics', qty: 1 }, { itemId: 'medkit', qty: 1 }] : []),
          ];
          room.pushEvent(`${p.nickname} defeated a ${e.species.replace('_', ' ')}!`, 'info');
          if (typeof ack === 'function') ack({ ok: true, killed: true, loot });
        } else {
          if (typeof ack === 'function') ack({ ok: true, killed: false, hp: e.hp });
        }
        return;
      }

      if (payload.kind === 'player' && room.settings.friendlyFire) {
        const target = room.players.get(payload.targetId);
        if (!target || target.id === p.id) return;
        if (dist2D(p.pos, target.pos) > 8) return;
        io.to(target.id).emit('player:damaged', { amount: Math.round(dmg * 0.5), source: p.nickname, bleeding: true });
      }
    });

    socket.on('item:drop', (payload: { itemId: string; quantity: number; pos: Vec3 }) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p || !ITEMS[payload?.itemId]) return;
      const drop = {
        id: `drp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        itemId: payload.itemId,
        quantity: Math.max(1, Math.min(99, Number(payload.quantity || 1))),
        pos: { x: +payload.pos.x.toFixed(2), y: +payload.pos.y.toFixed(2), z: +payload.pos.z.toFixed(2) },
        droppedBy: p.nickname,
        createdAt: Date.now(),
      };
      room.droppedItems.push(drop);
      room.dirtySave = true;
      io.to(room.roomCode).emit('item:dropped', drop);
    });

    socket.on('item:pickup', (dropId: string, ack?: (res: unknown) => void) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room) return;
      const idx = room.droppedItems.findIndex((d) => d.id === dropId);
      if (idx === -1) {
        if (typeof ack === 'function') ack({ ok: false });
        return;
      }
      const [drop] = room.droppedItems.splice(idx, 1);
      room.dirtySave = true;
      io.to(room.roomCode).emit('item:picked', { id: drop.id });
      if (typeof ack === 'function') ack({ ok: true, itemId: drop.itemId, quantity: drop.quantity });
    });

    socket.on('storage:update', (slots: InventorySlot[]) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room || !Array.isArray(slots)) return;
      const sanitized = slots
        .filter((s) => s && ITEMS[s.itemId] && Number.isFinite(s.quantity) && s.quantity > 0)
        .slice(0, 32)
        .map((s) => ({ itemId: s.itemId, quantity: Math.min(99, Math.floor(s.quantity)) }));
      room.sharedStorage = sanitized;
      room.dirtySave = true;
      io.to(room.roomCode).emit('storage:updated', room.sharedStorage);
    });

    socket.on('player:revive', (targetSocketId: string, ack?: (res: unknown) => void) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const medic = room?.players.get(socket.id);
      const target = room?.players.get(targetSocketId);
      if (!room || !medic || !target || !target.downed || dist2D(medic.pos, target.pos) > 5.5) {
        if (typeof ack === 'function') ack({ ok: false });
        return;
      }
      target.downed = false;
      target.health = 45;
      io.to(target.id).emit('player:revived', { by: medic.nickname, health: 45 });
      room.pushEvent(`${medic.nickname} revived ${target.nickname}!`, 'info');
      io.to(room.roomCode).emit('chat:message', {
        id: `sys_${Date.now()}`,
        senderId: 'system',
        senderName: 'Island',
        text: `${medic.nickname} revived ${target.nickname}.`,
        time: Date.now(),
        system: true,
      });
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('chat:send', (textRaw: string) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      const p = room?.players.get(socket.id);
      if (!room || !p) return;
      const text = sanitizeText(textRaw, 180, '');
      if (!text) return;
      io.to(room.roomCode).emit('chat:message', {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        senderId: p.id,
        senderName: p.nickname,
        text,
        time: Date.now(),
      });
    });

    // WebRTC Proximity Voice Signaling Relay (room-scoped, size-capped & rate-limited)
    const voiceRates = new Map<string, { count: number; resetAt: number }>();
    socket.on('voice:signal', (payload: { to: string; signal: unknown }) => {
      const code = socketToRoom.get(socket.id);
      if (!code || !payload || typeof payload.to !== 'string' || payload.to === socket.id) return;
      const room = roomManager.getRoom(code);
      if (!room || !room.players.has(payload.to)) return;

      const now = Date.now();
      let bucket = voiceRates.get(socket.id);
      if (!bucket || now > bucket.resetAt) {
        bucket = { count: 0, resetAt: now + 2000 };
        voiceRates.set(socket.id, bucket);
      }
      if (++bucket.count > 80) return;

      const sig = payload.signal as { type?: string; sdp?: string; candidate?: unknown } | null;
      if (!sig || typeof sig !== 'object') return;
      if (sig.type !== 'offer' && sig.type !== 'answer' && sig.type !== 'candidate') return;
      let serializedLen = 0;
      try {
        serializedLen = JSON.stringify(sig).length;
      } catch {
        return;
      }
      if (serializedLen > 18000) return;

      io.to(payload.to).emit('voice:signal', { from: socket.id, signal: sig });
    });

    socket.on('voice:state', (payload: { enabled?: boolean; muted?: boolean }) => {
      const code = socketToRoom.get(socket.id);
      const room = code ? roomManager.getRoom(code) : undefined;
      if (!room || !payload || typeof payload !== 'object') return;
      socket.to(room.roomCode).emit('voice:state', {
        id: socket.id,
        enabled: !!payload.enabled,
        muted: !!payload.muted,
      });
    });

    socket.on('disconnect', () => {
      voiceRates.delete(socket.id);
      leaveCurrentRoom();
    });
  });

  // Mount Vite middleware in dev, static dist in prod
  const distPath = path.resolve(process.cwd(), 'dist');
  if (!isProduction && !fs.existsSync(path.join(distPath, 'index.html'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`WILD ISLAND: LOST authoritative server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

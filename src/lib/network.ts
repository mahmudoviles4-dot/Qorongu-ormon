import { io, Socket } from 'socket.io-client';
import {
  BuildingType,
  CharacterAppearance,
  ConnectionState,
  InventorySlot,
  PublicRoomListing,
  RoomSettings,
  Vec3,
  WorldStateSnapshot,
} from '../shared/types';

export class MultiplayerClient {
  socket: Socket | null = null;
  state: ConnectionState = 'offline';
  onStateChange?: (state: ConnectionState, error?: string) => void;

  connect(): Socket {
    if (this.socket?.connected) return this.socket;
    if (this.socket) {
      this.socket.connect();
      return this.socket;
    }

    this.setState('connecting');
    this.socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
      reconnectionDelayMax: 6000,
    });

    this.socket.on('connect', () => this.setState('connected'));
    this.socket.on('disconnect', () => this.setState('disconnected'));
    this.socket.on('connect_error', (err) => this.setState('reconnecting', err.message));
    this.socket.io.on('reconnect_attempt', () => this.setState('reconnecting'));
    this.socket.io.on('reconnect', () => this.setState('connected'));

    return this.socket;
  }

  private setState(s: ConnectionState, error?: string) {
    this.state = s;
    this.onStateChange?.(s, error);
  }

  disconnect() {
    this.socket?.disconnect();
    this.setState('offline');
  }

  listRooms(): Promise<PublicRoomListing[]> {
    return new Promise((resolve) => {
      const s = this.connect();
      s.emit('rooms:list', (res: { rooms?: PublicRoomListing[] }) => resolve(res?.rooms || []));
    });
  }

  createRoom(payload: {
    name: string;
    uid: string;
    nickname: string;
    photoURL?: string;
    appearance: CharacterAppearance;
    settings: Partial<RoomSettings>;
    instantPlay?: boolean;
  }): Promise<{ ok: boolean; snapshot?: WorldStateSnapshot; selfId?: string; error?: string }> {
    return new Promise((resolve) => {
      const s = this.connect();
      const timer = setTimeout(() => resolve({ ok: false, error: 'Server connection timed out.' }), 8000);
      s.emit('room:create', payload, (res: any) => {
        clearTimeout(timer);
        resolve(res || { ok: false, error: 'No response from server.' });
      });
    });
  }

  joinRoom(payload: {
    code: string;
    uid: string;
    nickname: string;
    photoURL?: string;
    appearance: CharacterAppearance;
  }): Promise<{ ok: boolean; snapshot?: WorldStateSnapshot; selfId?: string; error?: string }> {
    return new Promise((resolve) => {
      const s = this.connect();
      const timer = setTimeout(() => resolve({ ok: false, error: 'Server connection timed out.' }), 8000);
      s.emit('room:join', payload, (res: any) => {
        clearTimeout(timer);
        resolve(res || { ok: false, error: 'No response from server.' });
      });
    });
  }

  leaveRoom() {
    this.socket?.emit('room:leave');
  }

  setReady(ready: boolean) {
    this.socket?.emit('room:ready', ready);
  }

  startGame(): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket?.emit('room:start', (res: any) => resolve(res || { ok: false }));
    });
  }

  updateRoomSettings(patch: Partial<RoomSettings>) {
    this.socket?.emit('room:settings', patch);
  }

  sendTransform(payload: {
    pos: Vec3;
    yaw: number;
    pitch: number;
    anim: string;
    heldItemId: string;
    flashlightOn: boolean;
    health: number;
    downed: boolean;
  }) {
    if (!this.socket?.connected) return;
    this.socket.emit('player:move', payload);
  }

  hitResource(resourceId: string, power: number, hasKeycards: string[], hasElectronics: number): Promise<any> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'Offline' });
        return;
      }
      this.socket.emit('resource:hit', { resourceId, power, hasKeycards, hasElectronics }, resolve);
    });
  }

  placeBuilding(type: BuildingType, pos: Vec3, rotY: number): Promise<any> {
    return new Promise((resolve) => {
      if (!this.socket?.connected) {
        resolve({ ok: false, error: 'Not connected to multiplayer server.' });
        return;
      }
      this.socket.emit('building:place', { type, pos, rotY }, resolve);
    });
  }

  toggleDoor(buildingId: string) {
    this.socket?.emit('building:toggle', buildingId);
  }

  hitEntity(kind: 'animal' | 'enemy' | 'player', targetId: string, damage: number): Promise<any> {
    return new Promise((resolve) => {
      this.socket?.emit('combat:hit_entity', { kind, targetId, damage }, resolve);
    });
  }

  dropItem(itemId: string, quantity: number, pos: Vec3) {
    this.socket?.emit('item:drop', { itemId, quantity, pos });
  }

  pickupItem(dropId: string): Promise<any> {
    return new Promise((resolve) => {
      this.socket?.emit('item:pickup', dropId, resolve);
    });
  }

  updateSharedStorage(slots: InventorySlot[]) {
    this.socket?.emit('storage:update', slots);
  }

  revivePlayer(targetSocketId: string): Promise<any> {
    return new Promise((resolve) => {
      this.socket?.emit('player:revive', targetSocketId, resolve);
    });
  }

  sendChat(text: string) {
    this.socket?.emit('chat:send', text);
  }

  sendAppearance(appearance: CharacterAppearance) {
    this.socket?.emit('player:appearance', appearance);
  }

  sendVoiceSignal(to: string, signal: { type: 'offer' | 'answer' | 'candidate'; sdp?: string; candidate?: RTCIceCandidateInit }) {
    if (!this.socket?.connected) return;
    this.socket.emit('voice:signal', { to, signal });
  }

  sendVoiceState(enabled: boolean, muted: boolean) {
    if (!this.socket?.connected) return;
    this.socket.emit('voice:state', { enabled, muted });
  }
}

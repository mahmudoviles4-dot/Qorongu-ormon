import { Vec3 } from '../shared/types';

export interface VoiceSignalPayload {
  type: 'offer' | 'answer' | 'candidate';
  sdp?: string;
  candidate?: RTCIceCandidateInit;
}

export interface VoiceStatusSnapshot {
  enabled: boolean;
  muted: boolean;
  error: string | null;
  localSpeaking: boolean;
  connectedPeers: number;
  speakingPeerIds: string[];
}

interface RemotePeer {
  id: string;
  pc: RTCPeerConnection;
  stream: MediaStream | null;
  audioEl: HTMLAudioElement;
  sourceNode: MediaStreamAudioSourceNode | null;
  pannerNode: PannerNode | null;
  gainNode: GainNode | null;
  analyser: AnalyserNode | null;
  freqBuf: Uint8Array<ArrayBuffer> | null;
  speaking: boolean;
  makingOffer: boolean;
  pos: Vec3;
  remoteMuted: boolean;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export const VOICE_CONNECT_DIST = 68;
export const VOICE_DISCONNECT_DIST = 82;
export const VOICE_MAX_HEAR_DIST = 52;
export const VOICE_REF_DIST = 4;

/**
 * Real peer-to-peer WebRTC proximity voice chat with 3D HRTF spatial panning
 * and distance falloff, designed to scale smoothly for up to 16 players.
 */
export class ProximityVoiceManager {
  private selfId = '';
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localBuf: Uint8Array<ArrayBuffer> | null = null;

  private enabled = false;
  private muted = true;
  private error: string | null = null;
  private localSpeaking = false;

  private peers = new Map<string, RemotePeer>();
  private knownPositions = new Map<string, Vec3>();
  private remoteMuted = new Map<string, boolean>();
  private selfPos: Vec3 = { x: 0, y: 2, z: 122 };
  private selfYaw = Math.PI;
  private syncTimer: number | null = null;

  private sendSignal: (to: string, signal: VoiceSignalPayload) => void;
  private sendState: (enabled: boolean, muted: boolean) => void;
  private onStatus: (status: VoiceStatusSnapshot) => void;
  private disposed = false;

  constructor(opts: {
    sendSignal: (to: string, signal: VoiceSignalPayload) => void;
    sendState: (enabled: boolean, muted: boolean) => void;
    onStatus: (status: VoiceStatusSnapshot) => void;
  }) {
    this.sendSignal = opts.sendSignal;
    this.sendState = opts.sendState;
    this.onStatus = opts.onStatus;
    this.syncTimer = window.setInterval(() => this.tick(), 140);
  }

  public setSelfId(id: string) {
    this.selfId = id;
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.audioCtx = new Ctor();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  public async enableMic(): Promise<boolean> {
    if (this.disposed) return false;
    this.error = null;
    this.ensureAudioContext();

    if (!this.localStream) {
      if (!navigator.mediaDevices?.getUserMedia) {
        this.error = 'Microphone not supported in this browser.';
        this.emitStatus();
        return false;
      }
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (err: any) {
        this.error = err?.name === 'NotAllowedError'
          ? 'Microphone permission denied.'
          : 'Could not access microphone.';
        this.enabled = false;
        this.muted = true;
        this.emitStatus();
        return false;
      }

      const ctx = this.ensureAudioContext();
      if (ctx) {
        try {
          const src = ctx.createMediaStreamSource(this.localStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          this.localAnalyser = analyser;
          this.localBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        } catch {
          // Non-fatal: voice still works without level meter
        }
      }

      // Attach mic track to any already-connected peers
      const track = this.localStream.getAudioTracks()[0];
      if (track) {
        for (const peer of this.peers.values()) {
          const alreadyHas = peer.pc.getSenders().some((s) => s.track?.kind === 'audio');
          if (!alreadyHas) {
            peer.pc.addTrack(track, this.localStream);
            this.renegotiate(peer);
          }
        }
      }
    }

    this.enabled = true;
    this.muted = false;
    this.localStream.getAudioTracks().forEach((t) => { t.enabled = true; });
    this.sendState(true, false);
    this.emitStatus();
    return true;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
    }
    this.localSpeaking = false;
    this.sendState(this.enabled, this.muted);
    this.emitStatus();
  }

  public async toggleMic(): Promise<void> {
    if (!this.enabled) {
      await this.enableMic();
    } else {
      this.setMuted(!this.muted);
    }
  }

  public updatePositions(
    selfPos: Vec3,
    selfYaw: number,
    remotePlayers: { id: string; pos: Vec3 }[],
  ) {
    this.selfPos = selfPos;
    this.selfYaw = selfYaw;

    const liveIds = new Set<string>();
    for (const rp of remotePlayers) {
      if (!rp.id || rp.id === this.selfId) continue;
      liveIds.add(rp.id);
      this.knownPositions.set(rp.id, rp.pos);
      const existing = this.peers.get(rp.id);
      if (existing) existing.pos = rp.pos;
    }

    // Drop players who left the room
    for (const id of [...this.knownPositions.keys()]) {
      if (!liveIds.has(id)) {
        this.knownPositions.delete(id);
        this.removePeer(id);
      }
    }

    this.updateSpatialAudio();
  }

  public setRemoteVoiceState(id: string, _enabled: boolean, muted: boolean) {
    this.remoteMuted.set(id, muted);
    const peer = this.peers.get(id);
    if (peer) peer.remoteMuted = muted;
  }

  public removePlayer(id: string) {
    this.knownPositions.delete(id);
    this.remoteMuted.delete(id);
    this.removePeer(id);
    this.emitStatus();
  }

  public async handleSignal(from: string, signal: VoiceSignalPayload) {
    if (this.disposed || !from || from === this.selfId) return;
    let peer = this.peers.get(from);
    if (!peer) {
      peer = this.createPeer(from);
    }
    try {
      if (signal.type === 'offer' && signal.sdp) {
        const readyForOffer = !peer.makingOffer && peer.pc.signalingState === 'stable';
        const polite = this.selfId < from;
        if (!readyForOffer && !polite) return;
        await peer.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        if (peer.pc.localDescription?.sdp) {
          this.sendSignal(from, { type: 'answer', sdp: peer.pc.localDescription.sdp });
        }
      } else if (signal.type === 'answer' && signal.sdp) {
        if (peer.pc.signalingState === 'have-local-offer') {
          await peer.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
        }
      } else if (signal.type === 'candidate' && signal.candidate) {
        if (peer.pc.remoteDescription) {
          await peer.pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        }
      }
    } catch {
      // Ignore transient signaling races gracefully
    }
  }

  private createPeer(id: string): RemotePeer {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', '');
    audioEl.muted = true; // Web Audio graph outputs spatialized audio
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const peer: RemotePeer = {
      id,
      pc,
      stream: null,
      audioEl,
      sourceNode: null,
      pannerNode: null,
      gainNode: null,
      analyser: null,
      freqBuf: null,
      speaking: false,
      makingOffer: false,
      pos: this.knownPositions.get(id) || { ...this.selfPos },
      remoteMuted: this.remoteMuted.get(id) ?? false,
    };

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Receive-only so players without mics still hear teammates nearby
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // Fallback if browser disallows transceiver
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal(id, { type: 'candidate', candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams[0] || new MediaStream([e.track]);
      peer.stream = stream;
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});

      const ctx = this.ensureAudioContext();
      if (ctx && !peer.sourceNode) {
        try {
          const src = ctx.createMediaStreamSource(stream);
          const panner = ctx.createPanner();
          panner.panningModel = 'HRTF';
          panner.distanceModel = 'inverse';
          panner.refDistance = VOICE_REF_DIST;
          panner.maxDistance = VOICE_MAX_HEAR_DIST;
          panner.rolloffFactor = 1.35;

          const gain = ctx.createGain();
          gain.gain.value = 1;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;

          src.connect(analyser);
          src.connect(panner);
          panner.connect(gain);
          gain.connect(ctx.destination);

          peer.sourceNode = src;
          peer.pannerNode = panner;
          peer.gainNode = gain;
          peer.analyser = analyser;
          peer.freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          this.updateSpatialAudio();
        } catch {
          // If Web Audio graph fails, fall back to direct audio element
          audioEl.muted = false;
        }
      } else if (!ctx) {
        audioEl.muted = false;
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(id);
      }
      this.emitStatus();
    };

    this.peers.set(id, peer);
    return peer;
  }

  private async renegotiate(peer: RemotePeer) {
    if (this.selfId <= peer.id || peer.makingOffer) return;
    try {
      peer.makingOffer = true;
      const offer = await peer.pc.createOffer({ offerToReceiveAudio: true });
      await peer.pc.setLocalDescription(offer);
      if (peer.pc.localDescription?.sdp) {
        this.sendSignal(peer.id, { type: 'offer', sdp: peer.pc.localDescription.sdp });
      }
    } catch {
      // Ignore transient renegotiation errors
    } finally {
      peer.makingOffer = false;
    }
  }

  private removePeer(id: string) {
    const peer = this.peers.get(id);
    if (!peer) return;
    this.peers.delete(id);
    try { peer.sourceNode?.disconnect(); } catch {}
    try { peer.pannerNode?.disconnect(); } catch {}
    try { peer.gainNode?.disconnect(); } catch {}
    try { peer.pc.close(); } catch {}
    try {
      peer.audioEl.srcObject = null;
      peer.audioEl.remove();
    } catch {}
  }

  private updateSpatialAudio() {
    const ctx = this.audioCtx;
    if (ctx && ctx.listener) {
      const fx = -Math.sin(this.selfYaw);
      const fz = -Math.cos(this.selfYaw);
      const listener = ctx.listener;
      if (listener.positionX) {
        listener.positionX.value = this.selfPos.x;
        listener.positionY.value = this.selfPos.y + 1.65;
        listener.positionZ.value = this.selfPos.z;
        listener.forwardX.value = fx;
        listener.forwardY.value = 0;
        listener.forwardZ.value = fz;
        listener.upX.value = 0;
        listener.upY.value = 1;
        listener.upZ.value = 0;
      } else {
        listener.setPosition(this.selfPos.x, this.selfPos.y + 1.65, this.selfPos.z);
        listener.setOrientation(fx, 0, fz, 0, 1, 0);
      }
    }

    for (const peer of this.peers.values()) {
      const dist = Math.hypot(
        peer.pos.x - this.selfPos.x,
        peer.pos.y - this.selfPos.y,
        peer.pos.z - this.selfPos.z,
      );
      if (peer.pannerNode) {
        if (peer.pannerNode.positionX) {
          peer.pannerNode.positionX.value = peer.pos.x;
          peer.pannerNode.positionY.value = peer.pos.y + 1.65;
          peer.pannerNode.positionZ.value = peer.pos.z;
        } else {
          peer.pannerNode.setPosition(peer.pos.x, peer.pos.y + 1.65, peer.pos.z);
        }
      }
      if (peer.gainNode) {
        // Hard silence beyond MAX_HEAR_DIST so far players fade cleanly to zero
        const targetGain = dist >= VOICE_MAX_HEAR_DIST ? 0 : Math.min(1, Math.max(0, 1 - Math.max(0, dist - 28) / (VOICE_MAX_HEAR_DIST - 28)));
        peer.gainNode.gain.value = targetGain;
      } else {
        peer.audioEl.volume = dist >= VOICE_MAX_HEAR_DIST ? 0 : Math.max(0, 1 - dist / VOICE_MAX_HEAR_DIST);
      }
    }
  }

  private measureSpeaking(analyser: AnalyserNode | null, buf: Uint8Array<ArrayBuffer> | null): boolean {
    if (!analyser || !buf) return false;
    analyser.getByteFrequencyData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i];
    return (sum / buf.length) > 16;
  }

  private tick() {
    if (this.disposed || !this.selfId) return;

    // 1. Proximity mesh management (connect inside 68m, disconnect past 82m)
    for (const [id, pos] of this.knownPositions) {
      const dist = Math.hypot(pos.x - this.selfPos.x, pos.z - this.selfPos.z);
      const hasPeer = this.peers.has(id);
      if (!hasPeer && dist <= VOICE_CONNECT_DIST) {
        const peer = this.createPeer(id);
        if (this.selfId > id) {
          this.renegotiate(peer);
        }
      } else if (hasPeer && dist > VOICE_DISCONNECT_DIST) {
        this.removePeer(id);
      }
    }

    // 2. Speaking activity detection for local mic + nearby peers
    let changed = false;
    const nowLocalSpeaking = this.enabled && !this.muted && this.measureSpeaking(this.localAnalyser, this.localBuf);
    if (nowLocalSpeaking !== this.localSpeaking) {
      this.localSpeaking = nowLocalSpeaking;
      changed = true;
    }

    for (const peer of this.peers.values()) {
      const dist = Math.hypot(peer.pos.x - this.selfPos.x, peer.pos.z - this.selfPos.z);
      const speaking = !peer.remoteMuted && dist < VOICE_MAX_HEAR_DIST && this.measureSpeaking(peer.analyser, peer.freqBuf);
      if (speaking !== peer.speaking) {
        peer.speaking = speaking;
        changed = true;
      }
    }

    if (changed) this.emitStatus();
  }

  private emitStatus() {
    const speakingPeerIds: string[] = [];
    for (const peer of this.peers.values()) {
      if (peer.speaking) speakingPeerIds.push(peer.id);
    }
    this.onStatus({
      enabled: this.enabled,
      muted: this.muted,
      error: this.error,
      localSpeaking: this.localSpeaking,
      connectedPeers: this.peers.size,
      speakingPeerIds,
    });
  }

  public leaveRoom() {
    for (const id of [...this.peers.keys()]) this.removePeer(id);
    this.knownPositions.clear();
    this.remoteMuted.clear();
    this.emitStatus();
  }

  public dispose() {
    this.disposed = true;
    if (this.syncTimer !== null) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    this.leaveRoom();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}

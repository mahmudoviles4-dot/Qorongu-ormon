/**
 * Rich, zero-dependency Web Audio procedural survival & horror soundscape.
 * Multi-layered filtered noise + resonant synthesis for lifelike footsteps,
 * ocean surf, forest birds/crickets, campfire crackle, falling trees, splashes,
 * weapon swings, animal calls, heartbeat tension, and rolling thunder.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private fireGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  private birdTimer = 0;
  private crackleTimer = 0;
  private unlocked = false;

  unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.ambientGain.gain.value = 0.78;
      this.sfxGain.gain.value = 0.92;
      this.musicGain.gain.value = 0.42;

      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Brown/pinkish warm noise buffer (wind, ocean surf, thunder, thuds)
      const bufferSize = this.ctx.sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const out = this.noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = out[i];
        out[i] *= 3.0;
      }

      // Crisp white noise buffer (rain, grass rustle, sand crunch, fire hiss, splash)
      this.whiteNoiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const wout = this.whiteNoiseBuffer.getChannelData(0);
      for (let i = 0; i < wout.length; i++) {
        wout[i] = Math.random() * 2 - 1;
      }

      // Continuous howling wind layer
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 280;
      this.windFilter.Q.value = 0.9;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.08;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambientGain);
      windSrc.start();

      // Continuous rain hiss layer
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.whiteNoiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2200;
      rainFilter.Q.value = 0.55;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ambientGain);
      rainSrc.start();

      // Dynamic Ocean Surf rolling waves layer
      const surfSrc = this.ctx.createBufferSource();
      surfSrc.buffer = this.noiseBuffer;
      surfSrc.loop = true;
      this.surfFilter = this.ctx.createBiquadFilter();
      this.surfFilter.type = 'lowpass';
      this.surfFilter.frequency.value = 340;
      this.surfGain = this.ctx.createGain();
      this.surfGain.gain.value = 0.0;
      surfSrc.connect(this.surfFilter);
      this.surfFilter.connect(this.surfGain);
      this.surfGain.connect(this.ambientGain);
      surfSrc.start();

      // Warm Campfire hearth hiss layer
      const fireSrc = this.ctx.createBufferSource();
      fireSrc.buffer = this.noiseBuffer;
      fireSrc.loop = true;
      const fireFilter = this.ctx.createBiquadFilter();
      fireFilter.type = 'bandpass';
      fireFilter.frequency.value = 680;
      fireFilter.Q.value = 0.7;
      this.fireGain = this.ctx.createGain();
      this.fireGain.gain.value = 0;
      fireSrc.connect(fireFilter);
      fireFilter.connect(this.fireGain);
      this.fireGain.connect(this.ambientGain);
      fireSrc.start();

      // Subtle atmospheric horror drone
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sawtooth';
      this.droneOsc.frequency.value = 46;
      const df = this.ctx.createBiquadFilter();
      df.type = 'lowpass';
      df.frequency.value = 135;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.028;
      this.droneOsc.connect(df);
      df.connect(this.droneGain);
      this.droneGain.connect(this.musicGain);
      this.droneOsc.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  setVolumes(master: number, music: number, ambient: number, sfx: number) {
    if (!this.ctx) return;
    if (this.masterGain) this.masterGain.gain.value = master;
    if (this.musicGain) this.musicGain.gain.value = music;
    if (this.ambientGain) this.ambientGain.gain.value = ambient;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
  }

  updateAmbience(
    isNight: boolean,
    isSnow: boolean,
    inCave: boolean,
    rainIntensity: number,
    oceanProximity = 0.25,
    fireProximity = 0,
    dt = 0.016,
  ) {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.rainGain || !this.droneGain || !this.droneOsc) return;
    const t = this.ctx.currentTime;

    // Gusting wind envelope
    const gust = 0.8 + Math.sin(t * 0.43) * 0.22 + Math.sin(t * 1.1) * 0.1;
    const baseWind = isSnow ? 0.22 : inCave ? 0.05 : rainIntensity > 0.2 ? 0.16 : 0.085;
    this.windGain.gain.setTargetAtTime(baseWind * gust, t, 0.4);
    this.windFilter.frequency.setTargetAtTime((isSnow ? 640 : inCave ? 130 : 290) * (0.9 + gust * 0.2), t, 0.4);
    this.rainGain.gain.setTargetAtTime(inCave ? rainIntensity * 0.04 : rainIntensity * 0.22, t, 0.5);

    // Ocean surf slow rolling wave crest every ~7 seconds
    if (this.surfGain && this.surfFilter) {
      const wave = 0.38 + Math.max(0, Math.sin(t * 0.88)) * 0.62;
      const surfVol = inCave ? 0.02 : oceanProximity * 0.22 * wave;
      this.surfGain.gain.setTargetAtTime(surfVol, t, 0.35);
      this.surfFilter.frequency.setTargetAtTime(220 + wave * 380, t, 0.35);
    }

    // Campfire warmth & crackle pops
    if (this.fireGain) {
      this.fireGain.gain.setTargetAtTime(fireProximity * 0.11, t, 0.25);
      if (fireProximity > 0.15) {
        this.crackleTimer -= dt;
        if (this.crackleTimer <= 0) {
          this.crackleTimer = 0.08 + Math.random() * 0.42;
          this.playFireCrackle(fireProximity);
        }
      }
    }

    // Subtle horror drone
    this.droneGain.gain.setTargetAtTime(inCave ? 0.088 : isNight ? 0.056 : 0.018, t, 0.8);
    this.droneOsc.frequency.setTargetAtTime(inCave ? 37 : isNight ? 42 : 52, t, 1.2);

    // Daytime jungle birds / nighttime crickets
    if (!inCave && !isSnow && rainIntensity < 0.35) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        if (isNight) {
          this.birdTimer = 1.6 + Math.random() * 2.2;
          this.playCricketChirp();
        } else {
          this.birdTimer = 3.2 + Math.random() * 5.8;
          this.playBirdCall();
        }
      }
    }
  }

  private playNoiseBurst(freq: number, q: number, duration: number, volume: number, type: BiquadFilterType = 'bandpass', dest?: GainNode | null, white = true) {
    if (!this.ctx || !dest) return;
    const buf = white ? this.whiteNoiseBuffer : this.noiseBuffer;
    if (!buf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    const offset = Math.random() * Math.max(0.1, buf.duration - duration - 0.05);
    src.start(t, offset, duration + 0.02);
  }

  private playFireCrackle(prox: number) {
    this.playNoiseBurst(1800 + Math.random() * 2400, 3.0, 0.032, 0.06 * prox, 'highpass', this.ambientGain, true);
  }

  private playBirdCall() {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.ctx.currentTime;
    const base = 1650 + Math.random() * 1400;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const nt = t + i * (0.14 + Math.random() * 0.08);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, nt);
      osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.18), nt + 0.06);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, nt + 0.12);
      gain.gain.setValueAtTime(0.001, nt);
      gain.gain.linearRampToValueAtTime(0.032, nt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, nt + 0.13);
      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(nt);
      osc.stop(nt + 0.14);
    }
  }

  private playCricketChirp() {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.ctx.currentTime;
    const freq = 3850 + Math.random() * 450;
    for (let i = 0; i < 3; i++) {
      const nt = t + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, nt);
      gain.gain.setValueAtTime(0.001, nt);
      gain.gain.linearRampToValueAtTime(0.015, nt + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0006, nt + 0.042);
      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(nt);
      osc.stop(nt + 0.045);
    }
  }

  playFootstep(surface: 'sand' | 'grass' | 'snow' | 'stone' | 'wood' | 'water') {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;

    if (surface === 'water') {
      this.playNoiseBurst(950 * jitter, 1.0, 0.19, 0.13, 'bandpass', this.sfxGain, true);
      this.playNoiseBurst(380 * jitter, 0.8, 0.14, 0.09, 'lowpass', this.sfxGain, false);
      return;
    }

    // Sub heel weight thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = surface === 'wood' ? 'triangle' : 'sine';
    const base = surface === 'snow' ? 140 : surface === 'wood' ? 105 : surface === 'stone' ? 175 : surface === 'sand' ? 76 : 86;
    osc.frequency.setValueAtTime(base * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.075);
    gain.gain.setValueAtTime(surface === 'stone' ? 0.11 : 0.085, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);

    // Surface texture crunch/rustle
    if (surface === 'snow') {
      this.playNoiseBurst(1600 * jitter, 1.5, 0.13, 0.11, 'bandpass', this.sfxGain, true);
    } else if (surface === 'sand') {
      this.playNoiseBurst(2600 * jitter, 0.9, 0.11, 0.085, 'bandpass', this.sfxGain, true);
    } else if (surface === 'grass') {
      this.playNoiseBurst(1900 * jitter, 0.8, 0.1, 0.065, 'highpass', this.sfxGain, true);
    } else if (surface === 'stone') {
      this.playNoiseBurst(1250 * jitter, 2.2, 0.065, 0.08, 'bandpass', this.sfxGain, true);
    } else if (surface === 'wood') {
      this.playNoiseBurst(420 * jitter, 3.0, 0.08, 0.09, 'bandpass', this.sfxGain, true);
    }
  }

  playJump() {
    this.playNoiseBurst(720, 0.9, 0.12, 0.07, 'bandpass', this.sfxGain, true);
  }

  playLand(intensity = 0.5) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.18);
    gain.gain.setValueAtTime(0.14 + intensity * 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.22);
    this.playNoiseBurst(920, 0.7, 0.16, 0.09 + intensity * 0.12, 'lowpass', this.sfxGain, true);
  }

  playWaterSplash(intensity = 0.7) {
    this.playNoiseBurst(1200, 0.7, 0.34, 0.16 * intensity, 'bandpass', this.sfxGain, true);
    this.playNoiseBurst(420, 0.6, 0.28, 0.14 * intensity, 'lowpass', this.sfxGain, false);
  }

  playSwing() {
    if (!this.ctx || !this.sfxGain || !this.whiteNoiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(980, t);
    f.frequency.exponentialRampToValueAtTime(340, t + 0.14);
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 0.8, 0.18);
  }

  playTreeFall() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Wood creak & snapping fibres
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.linearRampToValueAtTime(64, t + 0.65);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 260;
    f.Q.value = 4.5;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    osc.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.75);
    // Air rush whoosh
    this.playNoiseBurst(520, 0.7, 0.55, 0.14, 'bandpass', this.sfxGain, false);
  }

  playFlashlightClick() {
    this.playNoiseBurst(3200, 4.0, 0.035, 0.09, 'highpass', this.sfxGain, true);
  }

  playHeartbeat() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const beat = (offset: number, freq: number, vol: number) => {
      if (!this.ctx || !this.sfxGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + offset);
      o.frequency.exponentialRampToValueAtTime(32, t + offset + 0.12);
      g.gain.setValueAtTime(vol, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.14);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t + offset);
      o.stop(t + offset + 0.16);
    };
    beat(0, 62, 0.22);
    beat(0.22, 54, 0.16);
  }

  playCrashWakeup() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Soft high-pitched crash ear-ringing that fades away as you regain consciousness
    const ring = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(3420, t);
    ring.frequency.exponentialRampToValueAtTime(2880, t + 3.6);
    rg.gain.setValueAtTime(0.001, t);
    rg.gain.linearRampToValueAtTime(0.042, t + 0.35);
    rg.gain.exponentialRampToValueAtTime(0.0005, t + 4.0);
    ring.connect(rg);
    rg.connect(this.sfxGain);
    ring.start(t);
    ring.stop(t + 4.1);
    // Low heavy impact gasp / breath
    this.playNoiseBurst(460, 1.1, 0.65, 0.11, 'bandpass', this.sfxGain, true);
    this.playHeartbeat();
  }

  playEquip() {
    this.playNoiseBurst(1400, 1.6, 0.08, 0.065, 'bandpass', this.sfxGain, true);
  }

  playAnimalCall(species: string) {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.ctx.currentTime;
    if (species === 'wolf') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(240, t);
      o.frequency.linearRampToValueAtTime(430, t + 0.55);
      o.frequency.linearRampToValueAtTime(360, t + 1.45);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 520;
      f.Q.value = 5;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
      o.connect(f);
      f.connect(g);
      g.connect(this.ambientGain);
      o.start(t);
      o.stop(t + 1.7);
    } else if (species === 'bear') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(92, t);
      o.frequency.linearRampToValueAtTime(62, t + 0.55);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 210;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      o.connect(f);
      f.connect(g);
      g.connect(this.ambientGain);
      o.start(t);
      o.stop(t + 0.68);
    }
  }

  playHit(kind: 'wood' | 'stone' | 'flesh' | 'build' | 'pickup' | 'ui') {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (kind === 'pickup' || kind === 'ui') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'ui' ? 520 : 620, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'ui' ? 420 : 880, t + 0.085);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.12);
    } else if (kind === 'build') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.14);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.17);
      this.playNoiseBurst(820, 2.4, 0.09, 0.12, 'bandpass', this.sfxGain, true);
    } else if (kind === 'stone') {
      // Crisp metallic pickaxe ring + gravel ricochet
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.08);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.12);
      this.playNoiseBurst(2800, 1.8, 0.09, 0.14, 'highpass', this.sfxGain, true);
    } else if (kind === 'wood') {
      // Resonant hollow bark knock + fibrous splinter crack
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 + Math.random() * 25, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.11);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
      this.playNoiseBurst(980, 1.4, 0.08, 0.15, 'bandpass', this.sfxGain, true);
    } else {
      // Heavy fleshy thump
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      const lf = this.ctx.createBiquadFilter();
      lf.type = 'lowpass';
      lf.frequency.value = 380;
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(lf);
      lf.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.14);
      this.playNoiseBurst(620, 1.2, 0.085, 0.12, 'lowpass', this.sfxGain, true);
    }
  }

  playScream() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Layered dissonant horror shriek + breathy noise hiss
    const freqs = [740, 775];
    for (const fq of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(fq, t);
      osc.frequency.exponentialRampToValueAtTime(220 + (fq - 740), t + 1.35);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1100, t);
      f.frequency.exponentialRampToValueAtTime(520, t + 1.3);
      f.Q.value = 4.5;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      osc.connect(f);
      f.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 1.5);
    }
    this.playNoiseBurst(1600, 1.8, 1.15, 0.14, 'bandpass', this.sfxGain, true);
  }

  playThunder() {
    if (!this.ctx || !this.ambientGain) return;
    // Distant sky crack + long rolling sub-bass rumble
    this.playNoiseBurst(1400, 0.8, 0.32, 0.28, 'highpass', this.ambientGain, true);
    this.playNoiseBurst(160, 0.7, 2.8, 0.42, 'lowpass', this.ambientGain, false);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 2.2);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 140;
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    osc.connect(f);
    f.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(t);
    osc.stop(t + 2.7);
  }
}

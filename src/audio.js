const FILES = {
  monsterScream: "audio/monster_scream.mp3",
  growl: "audio/growl.mp3",
  scream: "audio/scream.mp3",
  hurtScream: "audio/male_scream.mp3",
  breathing: "audio/breathing.mp3",
  door: "audio/door_creak.ogg",
  rat: "audio/rat.mp3",
  gunshot: "audio/gunshot.ogg",
};

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buffers = {};
    this.time = 0;
    this.started = false;
    this.env = { night: 0, storm: 0, fire: 0, health: 100, finale: false, shore: 0 };
    this.timers = { bird: 2, cricket: 1, fire: 0.2, heart: 0, owl: 8, titanBreath: 1.2, caveDrip: 2.5 };
    this.ambience = {};
    this.lowHealthGain = null;
    this.breathSource = null;
    this.breathGain = null;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.baseMasterGain = 0.68;
    this.master.gain.value = this.baseMasterGain;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.01;
    comp.release.value = 0.3;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.22;
    this.master.connect(comp);
    comp.connect(limiter);
    limiter.connect(this.ctx.destination);
    this.limiter = limiter;
    this.noise = this.makeNoiseBuffer(3.5);
    this.startAmbience();
    this.loadFiles();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.started = true;
  }

  async loadFiles() {
    await Promise.all(
      Object.entries(FILES).map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          this.buffers[key] = await this.ctx.decodeAudioData(arr);
        } catch {
          // Synthesized fallbacks cover missing files.
        }
      })
    );
  }

  makeNoiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 4 + white * 0.25;
    }
    return buffer;
  }

  startAmbience() {
    const ctx = this.ctx;
    const noise = this.noise;
    // Wind bed.
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    wind.connect(windFilter).connect(windGain).connect(this.master);
    wind.start();
    // Surf bed.
    const surf = ctx.createBufferSource();
    surf.buffer = noise;
    surf.loop = true;
    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = "lowpass";
    surfFilter.frequency.value = 760;
    surfFilter.Q.value = 0.4;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.09;
    const surfLfo = ctx.createOscillator();
    surfLfo.frequency.value = 0.09;
    const surfLfoGain = ctx.createGain();
    surfLfoGain.gain.value = 0.035;
    surfLfo.connect(surfLfoGain).connect(surfGain.gain);
    surf.connect(surfFilter).connect(surfGain).connect(this.master);
    surf.start();
    surfLfo.start();
    // Rain bed.
    const rain = ctx.createBufferSource();
    rain.buffer = noise;
    rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "highpass";
    rainFilter.frequency.value = 900;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.0;
    rain.connect(rainFilter).connect(rainGain).connect(this.master);
    rain.start();
    // Low drone that rises at night / in the finale.
    const drone = ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 48;
    const drone2 = ctx.createOscillator();
    drone2.type = "sine";
    drone2.frequency.value = 54;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.0;
    drone.connect(droneGain);
    drone2.connect(droneGain);
    droneGain.connect(this.master);
    drone.start();
    drone2.start();
    // Fire bed (the nearest campfire).
    const fire = ctx.createBufferSource();
    fire.buffer = noise;
    fire.loop = true;
    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = "bandpass";
    fireFilter.frequency.value = 620;
    fireFilter.Q.value = 0.5;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0.0;
    fire.connect(fireFilter).connect(fireGain).connect(this.master);
    fire.start();
    this.ambience = { windGain, surfGain, rainGain, droneGain, fireGain, windFilter, surfFilter };
  }

  setEnvironment(env) {
    this.env = { ...this.env, ...env };
  }

  duck(level = 0.16, hold = 0.28, recover = 1.1) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const g = this.master.gain;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.linearRampToValueAtTime(level, t + 0.04);
      g.setValueAtTime(level, t + hold);
      g.linearRampToValueAtTime(this.baseMasterGain ?? 0.68, t + hold + recover);
    } catch {}
  }

  update(dt) {
    if (!this.ctx || !this.ambience.windGain) return;
    this.time += dt;
    const e = this.env;
    const a = this.ambience;
    const night = clamp(e.night, 0, 1);
    const storm = clamp(e.storm, 0, 1);
    const fire = clamp(e.fire, 0, 1);
    const dread = clamp(e.dread || 0, 0, 1);
    const cave = clamp(e.cave || 0, 0, 1);
    a.windGain.gain.setTargetAtTime((0.035 + night * 0.045 + storm * 0.12 + dread * 0.03) * (1 - cave * 0.85), this.ctx.currentTime, 0.8);
    a.surfGain.gain.setTargetAtTime((0.07 + e.shore * 0.04) * (1 - cave * 0.92), this.ctx.currentTime, 1.2);
    a.rainGain.gain.setTargetAtTime(storm * 0.13 * (1 - cave), this.ctx.currentTime, 0.7);
    a.droneGain.gain.setTargetAtTime(night * 0.028 + (e.finale ? 0.03 : 0) + dread * 0.055 + cave * 0.045, this.ctx.currentTime, 1.4);
    a.fireGain.gain.setTargetAtTime(fire * 0.075, this.ctx.currentTime, 0.4);
    this.timers.caveDrip -= dt;
    if (this.timers.caveDrip <= 0) {
      this.timers.caveDrip = 2.8 + Math.random() * 6;
      if (cave > 0.45) this.caveDrip();
    }

    // Wildlife scheduling.
    this.timers.bird -= dt;
    if (this.timers.bird <= 0) {
      this.timers.bird = 3.5 + Math.random() * 6;
      if (night < 0.45 && Math.random() < 0.7) this.bird();
    }
    this.timers.cricket -= dt;
    if (this.timers.cricket <= 0) {
      this.timers.cricket = 0.45 + Math.random() * 1.6;
      if (night > 0.4) this.cricket();
    }
    this.timers.owl -= dt;
    if (this.timers.owl <= 0) {
      this.timers.owl = 14 + Math.random() * 22;
      if (night > 0.6) this.owl();
    }
    this.timers.fire -= dt;
    if (this.timers.fire <= 0) {
      this.timers.fire = 0.18 + Math.random() * 0.7;
      if (fire > 0.15) this.crackle(fire);
    }
    // Heartbeat. Fear outranks the clock.
    let heartRate = 0;
    if (e.health < 30) heartRate = 0.62;
    else if (dread > 0.28) heartRate = 0.98 - (clamp(dread - 0.28, 0, 0.72) / 0.72) * 0.4;
    else if (e.finale) heartRate = 0.78;
    else if (e.health < 55) heartRate = 1.05;
    if (heartRate > 0) {
      this.timers.heart -= dt;
      if (this.timers.heart <= 0) {
        this.timers.heart = heartRate;
        this.heartbeat(e.health < 30 || dread > 0.85 ? 0.2 : 0.11);
      }
    }
    // Her breathing, when she is close enough to hear.
    this.timers.titanBreath -= dt;
    if (this.timers.titanBreath <= 0) {
      this.timers.titanBreath = 3.4 - dread * 1.6 + Math.random() * 1.4;
      if (dread > 0.32) this.titanBreath(dread);
    }
    // Low-health breath bed.
    const wantBreath = e.health < 42;
    if (wantBreath && !this.breathSource) this.startBreathing();
    if (!wantBreath && this.breathSource) this.stopBreathing();
    if (this.breathGain) {
      this.breathGain.gain.setTargetAtTime(e.health < 22 ? 0.16 : 0.08, this.ctx.currentTime, 0.5);
    }
  }

  startBreathing() {
    if (!this.buffers.breathing || !this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.breathing;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    this.breathSource = src;
    this.breathGain = gain;
  }

  stopBreathing() {
    if (!this.breathSource) return;
    try {
      this.breathGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      this.breathSource.stop(this.ctx.currentTime + 1.4);
    } catch {}
    this.breathSource = null;
    this.breathGain = null;
  }

  // -----------------------------------------------------------------------
  // Helpers
  // -----------------------------------------------------------------------

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  tone({ freq = 440, to = null, dur = 0.2, gain = 0.08, type = "sine", delay = 0, pan = 0 }) {
    if (!this.ctx) return;
    const t = this.now() + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (p) {
      p.pan.value = pan;
      osc.connect(g).connect(p).connect(this.master);
    } else {
      osc.connect(g).connect(this.master);
    }
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noiseBurst({ dur = 0.15, gain = 0.08, filter = "lowpass", freq = 900, q = 0.7, delay = 0, pan = 0, rate = 1 }) {
    if (!this.ctx) return;
    const t = this.now() + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (p) {
      p.pan.value = pan;
      src.connect(f).connect(g).connect(p).connect(this.master);
    } else {
      src.connect(f).connect(g).connect(this.master);
    }
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  playBuffer(key, { gain = 0.4, rate = 1, delay = 0, filter = 0, pan = 0 } = {}) {
    if (!this.ctx || !this.buffers[key]) return false;
    const t = this.now() + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[key];
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    let node = src;
    if (filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = filter;
      node.connect(f);
      node = f;
    }
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (p) {
      p.pan.value = pan;
      node.connect(g).connect(p).connect(this.master);
    } else {
      node.connect(g).connect(this.master);
    }
    src.start(t);
    return true;
  }

  // -----------------------------------------------------------------------
  // Ambience bits
  // -----------------------------------------------------------------------

  bird() {
    if (!this.ctx) return;
    const base = 1700 + Math.random() * 1500;
    const pan = (Math.random() - 0.5) * 1.2;
    for (let i = 0; i < 3; i++) {
      this.tone({ freq: base + i * 180, to: base + 120 + i * 240, dur: 0.07, gain: 0.025, delay: i * 0.1, pan });
    }
  }

  cricket() {
    if (!this.ctx) return;
    const pan = (Math.random() - 0.5) * 1.2;
    for (let i = 0; i < 3; i++) {
      this.tone({ freq: 3600 + Math.random() * 500, dur: 0.025, gain: 0.012, delay: i * 0.06, pan, type: "triangle" });
    }
  }

  owl() {
    const pan = (Math.random() - 0.5) * 1.2;
    this.tone({ freq: 420, to: 340, dur: 0.5, gain: 0.035, pan });
    this.tone({ freq: 380, to: 300, dur: 0.6, gain: 0.028, delay: 0.8, pan });
  }

  crackle(proximity = 1) {
    this.noiseBurst({
      dur: 0.04 + Math.random() * 0.08,
      gain: 0.012 + Math.random() * 0.04 * proximity,
      filter: "bandpass",
      freq: 700 + Math.random() * 1600,
      q: 1.5,
      pan: (Math.random() - 0.5) * 0.8,
    });
  }

  heartbeat(strength = 0.15) {
    if (!this.ctx) return;
    this.tone({ freq: 58, to: 42, dur: 0.18, gain: strength, type: "sine" });
    this.tone({ freq: 48, to: 36, dur: 0.16, gain: strength * 0.6, delay: 0.19 });
  }

  // -----------------------------------------------------------------------
  // Player / UI sounds
  // -----------------------------------------------------------------------

  ui() {
    this.tone({ freq: 640, to: 780, dur: 0.06, gain: 0.025, type: "square" });
  }

  pickup() {
    this.tone({ freq: 520, to: 760, dur: 0.12, gain: 0.045 });
    this.tone({ freq: 900, to: 1200, dur: 0.1, gain: 0.03, delay: 0.05 });
  }

  craft() {
    this.noiseBurst({ dur: 0.2, gain: 0.12, filter: "bandpass", freq: 900, q: 0.8 });
    this.tone({ freq: 180, to: 90, dur: 0.3, gain: 0.08, type: "triangle" });
    this.tone({ freq: 660, dur: 0.09, gain: 0.035, delay: 0.12, type: "square" });
  }

  step(surface = "grass", sprint = false) {
    if (!this.ctx) return;
    const gain = sprint ? 0.085 : 0.055;
    if (surface === "sand") {
      this.noiseBurst({ dur: 0.2, gain, filter: "lowpass", freq: 520, q: 0.5 });
    } else if (surface === "water") {
      this.noiseBurst({ dur: 0.24, gain: gain * 1.2, filter: "bandpass", freq: 900, q: 0.7 });
      this.tone({ freq: 190, to: 120, dur: 0.12, gain: 0.03 });
    } else if (surface === "wood") {
      this.noiseBurst({ dur: 0.12, gain: gain * 1.2, filter: "bandpass", freq: 1400, q: 1.8 });
      this.tone({ freq: 150, to: 90, dur: 0.1, gain: 0.03, type: "triangle" });
    } else {
      this.noiseBurst({ dur: 0.14, gain, filter: "lowpass", freq: 1150, q: 0.6 });
      this.noiseBurst({ dur: 0.06, gain: gain * 0.5, filter: "highpass", freq: 1800, q: 0.5, delay: 0.02 });
    }
  }

  swing(kind = "hatchet") {
    const freq = kind === "spear" ? 760 : 620;
    this.noiseBurst({ dur: 0.14, gain: 0.055, filter: "bandpass", freq, q: 0.7 });
  }

  chop() {
    this.noiseBurst({ dur: 0.12, gain: 0.15, filter: "bandpass", freq: 750, q: 1.1 });
    this.tone({ freq: 120, to: 70, dur: 0.16, gain: 0.1, type: "triangle" });
    this.noiseBurst({ dur: 0.04, gain: 0.05, filter: "highpass", freq: 2400, delay: 0.02 });
  }

  hit() {
    this.noiseBurst({ dur: 0.1, gain: 0.16, filter: "lowpass", freq: 500, q: 0.8 });
    this.tone({ freq: 90, to: 55, dur: 0.16, gain: 0.1, type: "triangle" });
  }

  hurt() {
    this.tone({ freq: 85, to: 45, dur: 0.4, gain: 0.16, type: "sawtooth" });
    this.noiseBurst({ dur: 0.24, gain: 0.11, filter: "lowpass", freq: 400 });
    if (!this.playBuffer("hurtScream", { gain: 0.12, rate: 0.86, filter: 1200 })) {
      this.tone({ freq: 210, to: 120, dur: 0.3, gain: 0.04, type: "sawtooth" });
    }
  }

  drink() {
    for (let i = 0; i < 2; i++) {
      this.tone({ freq: 240 + i * 40, to: 130, dur: 0.16, gain: 0.06, delay: i * 0.2, type: "sine" });
      this.noiseBurst({ dur: 0.1, gain: 0.03, filter: "bandpass", freq: 500, delay: i * 0.2 });
    }
  }

  eat() {
    for (let i = 0; i < 3; i++) {
      this.noiseBurst({ dur: 0.08, gain: 0.055, filter: "bandpass", freq: 1300 + Math.random() * 600, q: 1.2, delay: i * 0.16 });
    }
  }

  build() {
    this.noiseBurst({ dur: 0.35, gain: 0.12, filter: "lowpass", freq: 600 });
    this.tone({ freq: 130, to: 80, dur: 0.3, gain: 0.06, type: "triangle" });
  }

  ignite() {
    this.noiseBurst({ dur: 0.5, gain: 0.13, filter: "bandpass", freq: 700, q: 0.5 });
    this.tone({ freq: 90, to: 160, dur: 0.5, gain: 0.04, type: "sawtooth" });
  }

  error() {
    this.tone({ freq: 180, to: 120, dur: 0.14, gain: 0.045, type: "square" });
  }

  beacon() {
    this.tone({ freq: 70, to: 55, dur: 2.4, gain: 0.12, type: "sawtooth" });
    this.tone({ freq: 140, to: 110, dur: 2.2, gain: 0.05, type: "triangle", delay: 0.3 });
    this.noiseBurst({ dur: 0.8, gain: 0.05, filter: "bandpass", freq: 1200, q: 0.4 });
  }

  boatHorn() {
    if (!this.ctx) return;
    for (let i = 0; i < 2; i++) {
      const t = this.now() + i * 1.5;
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(74, t);
      osc.frequency.linearRampToValueAtTime(68, t + 1.2);
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 380;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      osc.connect(f).connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 1.4);
    }
  }

  splash() {
    this.noiseBurst({ dur: 0.34, gain: 0.1, filter: "bandpass", freq: 750, q: 0.4 });
    this.noiseBurst({ dur: 0.2, gain: 0.06, filter: "highpass", freq: 1600, q: 0.5, delay: 0.04 });
    this.tone({ freq: 220, to: 90, dur: 0.18, gain: 0.04, type: "sine" });
  }

  swimStroke() {
    this.noiseBurst({ dur: 0.3, gain: 0.055, filter: "bandpass", freq: 520, q: 0.5 });
    this.noiseBurst({ dur: 0.16, gain: 0.035, filter: "bandpass", freq: 980, q: 0.6, delay: 0.1 });
  }

  jump() {
    this.noiseBurst({ dur: 0.18, gain: 0.05, filter: "bandpass", freq: 600, q: 0.7 });
    this.tone({ freq: 180, to: 260, dur: 0.16, gain: 0.025, type: "sine" });
  }

  land() {
    this.tone({ freq: 82, to: 36, dur: 0.22, gain: 0.09, type: "sine" });
    this.noiseBurst({ dur: 0.2, gain: 0.06, filter: "lowpass", freq: 240, q: 0.4 });
  }

  caveDrip() {
    const pan = (Math.random() - 0.5) * 1.4;
    this.tone({ freq: 900 + Math.random() * 700, to: 380, dur: 0.09, gain: 0.022, type: "sine", pan });
    this.noiseBurst({ dur: 0.06, gain: 0.012, filter: "highpass", freq: 2200, q: 0.5, pan, delay: 0.01 });
  }

  caveRumble() {
    this.tone({ freq: 38, to: 24, dur: 2.2, gain: 0.11, type: "sine" });
    this.noiseBurst({ dur: 2.0, gain: 0.06, filter: "lowpass", freq: 110, q: 0.5 });
  }

  thunder() {
    this.noiseBurst({ dur: 2.4, gain: 0.09, filter: "lowpass", freq: 160, q: 0.5 });
    this.tone({ freq: 42, to: 28, dur: 2.2, gain: 0.06, type: "sine" });
  }

  creak() {
    if (!this.playBuffer("door", { gain: 0.16, rate: 0.8 })) {
      this.tone({ freq: 160, to: 90, dur: 0.7, gain: 0.03, type: "sawtooth" });
    }
  }

  // -----------------------------------------------------------------------
  // Creatures
  // -----------------------------------------------------------------------

  crawlerScream(distance = 10, close = false) {
    const vol = clamp(1 - distance / 70, 0.08, 0.8) * (close ? 1.2 : 0.7);
    if (!this.playBuffer("monsterScream", { gain: vol, rate: 0.9 + Math.random() * 0.2, filter: distance > 25 ? 1500 : 0 })) {
      this.tone({ freq: 240, to: 80, dur: 0.8, gain: 0.08, type: "sawtooth" });
    }
  }

  titanRoar(distance = 20, pan = 0) {
    const closeness = clamp(1 - distance / 95, 0.12, 1);
    this.tone({ freq: 52, to: 27, dur: 3.1, gain: 0.22 * closeness, type: "sawtooth", pan });
    this.tone({ freq: 96, to: 46, dur: 2.5, gain: 0.11 * closeness, type: "square", delay: 0.08, pan });
    this.tone({ freq: 38, to: 23, dur: 3.3, gain: 0.13 * closeness, type: "sine", delay: 0.05, pan });
    this.noiseBurst({ dur: 2.6, gain: 0.12 * closeness, filter: "lowpass", freq: 270, q: 0.5, pan });
    if (!this.playBuffer("monsterScream", { gain: 0.44 * closeness, rate: 0.42, filter: 720, pan })) {
      this.noiseBurst({ dur: 1.6, gain: 0.16 * closeness, filter: "bandpass", freq: 420, q: 0.6, pan });
    }
  }

  titanStep(distance = 10, pan = 0) {
    const vol = clamp(1 - distance / 72, 0, 1);
    if (vol <= 0.02) return;
    this.tone({ freq: 56, to: 28, dur: 0.42, gain: 0.1 + vol * 0.17, type: "sine", pan });
    this.noiseBurst({ dur: 0.3, gain: 0.07 + vol * 0.1, filter: "lowpass", freq: 170, q: 0.4, pan });
    this.noiseBurst({ dur: 0.1, gain: vol * 0.05, filter: "highpass", freq: 1400, q: 0.5, pan, delay: 0.015 });
  }

  titanSnarl(distance = 12, pan = 0) {
    const vol = clamp(1 - distance / 50, 0.05, 0.75);
    if (!this.playBuffer("growl", { gain: vol * 0.7, rate: 0.5, filter: 900, pan })) {
      this.tone({ freq: 120, to: 55, dur: 0.9, gain: vol * 0.18, type: "sawtooth", pan });
    }
    this.noiseBurst({ dur: 0.55, gain: vol * 0.07, filter: "bandpass", freq: 620, q: 0.8, pan });
  }

  titanChargeScream(distance = 12, pan = 0) {
    const vol = clamp(1 - distance / 60, 0.08, 0.9);
    this.tone({ freq: 330, to: 58, dur: 1.15, gain: 0.15 * vol, type: "sawtooth", pan });
    this.tone({ freq: 640, to: 120, dur: 0.9, gain: 0.07 * vol, type: "square", delay: 0.03, pan });
    this.noiseBurst({ dur: 1.0, gain: 0.12 * vol, filter: "highpass", freq: 1100, q: 0.6, pan });
    if (!this.playBuffer("monsterScream", { gain: 0.4 * vol, rate: 0.72, filter: 1400, pan })) {
      this.noiseBurst({ dur: 0.8, gain: 0.15 * vol, filter: "bandpass", freq: 800, q: 0.5, pan });
    }
  }

  titanBite() {
    this.noiseBurst({ dur: 0.16, gain: 0.24, filter: "highpass", freq: 1200, q: 0.7 });
    this.tone({ freq: 190, to: 42, dur: 0.36, gain: 0.16, type: "sawtooth" });
    this.noiseBurst({ dur: 0.45, gain: 0.12, filter: "bandpass", freq: 520, q: 0.6, delay: 0.03 });
    this.playBuffer("growl", { gain: 0.35, rate: 0.8, filter: 1000 });
  }

  titanSlam(distance = 12, pan = 0) {
    const vol = clamp(1 - distance / 60, 0.1, 1);
    this.tone({ freq: 45, to: 22, dur: 1.15, gain: 0.2 + vol * 0.2, type: "sine", pan });
    this.noiseBurst({ dur: 1.1, gain: 0.14 + vol * 0.16, filter: "lowpass", freq: 130, q: 0.5, pan });
    this.noiseBurst({ dur: 0.3, gain: vol * 0.1, filter: "bandpass", freq: 900, q: 0.7, pan, delay: 0.02 });
    this.tone({ freq: 92, to: 38, dur: 0.55, gain: vol * 0.08, type: "square", delay: 0.02, pan });
  }

  titanRetreat(pan = 0) {
    this.titanRoar(42, pan);
    this.tone({ freq: 180, to: 42, dur: 2.8, gain: 0.1, type: "sawtooth", delay: 0.3, pan });
    this.noiseBurst({ dur: 2.4, gain: 0.07, filter: "lowpass", freq: 400, q: 0.4, delay: 0.2, pan });
  }

  titanBreath(level = 0.5) {
    const pan = (Math.random() - 0.5) * 1.1;
    const gain = 0.018 + level * 0.032;
    this.noiseBurst({ dur: 0.8 + Math.random() * 0.5, gain, filter: "bandpass", freq: 240 + Math.random() * 200, q: 0.55, pan });
    this.noiseBurst({ dur: 0.55, gain: gain * 0.8, filter: "bandpass", freq: 520 + Math.random() * 220, q: 0.5, pan, delay: 0.5 });
  }

  nightfallStinger() {
    this.noiseBurst({ dur: 2.6, gain: 0.07, filter: "bandpass", freq: 260, q: 0.8 });
    this.tone({ freq: 55, to: 41, dur: 3.2, gain: 0.12, type: "sine" });
    this.tone({ freq: 82.4, to: 61, dur: 2.8, gain: 0.07, type: "sawtooth", delay: 0.12 });
    this.tone({ freq: 880, to: 870, dur: 1.6, gain: 0.012, type: "sine", delay: 0.2 });
    this.tone({ freq: 932, to: 925, dur: 1.6, gain: 0.01, type: "sine", delay: 0.22 });
  }

  scareSting(kind = "crawler") {
    if (!this.ctx) return;
    const brood = kind === "brood";
    const tenant = kind === "tenant";
    const base = brood ? 72 : tenant ? 520 : 300;
    // Sub drop. It is felt more than heard on small speakers, so add a 70 Hz body.
    this.tone({ freq: brood ? 46 : 38, to: brood ? 18 : 24, dur: brood ? 1.5 : 1.0, gain: brood ? 0.34 : 0.25, type: "sine" });
    this.tone({ freq: 74, to: 38, dur: 0.75, gain: 0.16, type: "triangle", delay: 0.02 });
    // Detuned scream cluster.
    this.tone({ freq: base * 2.2, to: base * 0.55, dur: 0.72, gain: 0.16, type: "sawtooth", pan: -0.12 });
    this.tone({ freq: base * 2.23, to: base * 0.56, dur: 0.7, gain: 0.14, type: "square", pan: 0.12, delay: 0.012 });
    this.tone({ freq: base * 3.1, to: base * 0.8, dur: 0.5, gain: 0.08, type: "sawtooth", delay: 0.03, pan: 0.2 });
    // Harsh transient and a short ear-ring.
    this.noiseBurst({ dur: 0.32, gain: 0.19, filter: "highpass", freq: 2400, q: 0.6 });
    this.noiseBurst({ dur: 0.14, gain: 0.12, filter: "bandpass", freq: 5200, q: 0.9, delay: 0.015 });
    this.playBuffer("monsterScream", {
      gain: brood ? 0.52 : 0.36,
      rate: brood ? 0.4 : tenant ? 0.68 : 1.02,
      filter: brood ? 900 : 2100,
    });
    this.tone({ freq: 3100, to: 2850, dur: 2.2, gain: 0.018, type: "sine", delay: 0.2 });
  }

  doorHit(distance = 10, critical = false) {
    if (!this.ctx) return;
    const vol = clamp(1 - distance / 70, 0.18, 1);
    this.tone({ freq: critical ? 54 : 48, to: 20, dur: 0.9, gain: 0.24 + vol * 0.18, type: "sine" });
    this.noiseBurst({ dur: 0.7, gain: 0.1 + vol * 0.14, filter: "lowpass", freq: critical ? 190 : 140, q: 0.6 });
    this.noiseBurst({ dur: 0.2, gain: vol * 0.09, filter: "bandpass", freq: 1500, q: 0.8, delay: 0.01 });
    if (critical) {
      this.tone({ freq: 180, to: 90, dur: 0.5, gain: 0.07, type: "square", delay: 0.03 });
      this.tone({ freq: 140, to: 70, dur: 0.65, gain: 0.05, type: "sawtooth", delay: 0.12 });
    }
  }

  doorScrape(distance = 10, pan = 0) {
    const vol = clamp(1 - distance / 55, 0.12, 0.8);
    this.noiseBurst({ dur: 0.26, gain: vol * 0.12, filter: "bandpass", freq: 1250, q: 1.4, pan });
    this.noiseBurst({ dur: 0.18, gain: vol * 0.08, filter: "highpass", freq: 2800, q: 0.8, pan, delay: 0.04 });
    this.tone({ freq: 95, to: 58, dur: 0.28, gain: vol * 0.07, type: "sawtooth", pan });
  }

  ventScrape(distance = 8) {
    const vol = clamp(1 - distance / 45, 0.1, 0.7);
    this.noiseBurst({ dur: 0.34, gain: vol * 0.12, filter: "bandpass", freq: 720, q: 0.9 });
    this.noiseBurst({ dur: 0.16, gain: vol * 0.07, filter: "highpass", freq: 2300, q: 0.7, delay: 0.06 });
    this.tone({ freq: 130, to: 75, dur: 0.3, gain: vol * 0.06, type: "triangle" });
  }

  tenantDrain(pan = 0) {
    if (!this.ctx) return;
    this.tone({ freq: 62, to: 48, dur: 0.9, gain: 0.05, type: "sine", pan });
    this.tone({ freq: 62.8, to: 47.5, dur: 0.9, gain: 0.04, type: "triangle", pan, delay: 0.02 });
    this.noiseBurst({ dur: 0.18, gain: 0.035, filter: "highpass", freq: 3200, q: 0.6, pan, delay: Math.random() * 0.2 });
    this.tone({ freq: 2200, to: 1700, dur: 0.22, gain: 0.012, type: "sine", pan, delay: 0.06 });
  }

  breachAlarm() {
    if (!this.ctx) return;
    for (let i = 0; i < 4; i++) {
      this.tone({ freq: i % 2 ? 620 : 880, to: i % 2 ? 560 : 780, dur: 0.28, gain: 0.08, type: "square", delay: i * 0.34 });
    }
    this.tone({ freq: 42, to: 20, dur: 1.8, gain: 0.2, type: "sine" });
    this.noiseBurst({ dur: 1.2, gain: 0.12, filter: "lowpass", freq: 260, q: 0.5 });
  }

  crawlerHiss(distance = 8, pan = 0) {
    const vol = clamp(1 - distance / 34, 0.05, 0.42);
    this.noiseBurst({ dur: 0.3, gain: vol * 0.35, filter: "bandpass", freq: 1100, q: 0.9, pan });
    this.noiseBurst({ dur: 0.16, gain: vol * 0.25, filter: "highpass", freq: 2800, q: 0.6, pan, delay: 0.02 });
    this.tone({ freq: 210, to: 90, dur: 0.26, gain: vol * 0.2, type: "sawtooth", pan });
  }

  crawlerSkitter(distance = 12, pan = 0) {
    const vol = clamp(1 - distance / 32, 0.04, 0.32);
    // Fast wet taps, then a low click in the throat.
    for (let i = 0; i < 4; i++) {
      this.noiseBurst({
        dur: 0.035 + Math.random() * 0.03,
        gain: vol * (0.5 + Math.random() * 0.5),
        filter: "highpass",
        freq: 1700 + Math.random() * 1400,
        q: 0.8,
        pan,
        delay: i * 0.055 + Math.random() * 0.02,
      });
    }
    this.tone({ freq: 120, to: 78, dur: 0.16, gain: vol * 0.5, type: "triangle", pan });
    this.noiseBurst({ dur: 0.18, gain: vol * 0.3, filter: "bandpass", freq: 480, q: 0.6, pan, delay: 0.04 });
  }

  crawlerHurt(distance = 6) {
    const vol = clamp(1 - distance / 50, 0.1, 0.4);
    if (!this.playBuffer("growl", { gain: vol, rate: 1.25, filter: 2200 })) {
      this.tone({ freq: 150, to: 90, dur: 0.3, gain: 0.06, type: "sawtooth" });
    }
  }

  crawlerDeath(distance = 6) {
    const vol = clamp(1 - distance / 60, 0.12, 0.45);
    if (!this.playBuffer("monsterScream", { gain: vol, rate: 0.62, filter: 900 })) {
      this.tone({ freq: 180, to: 55, dur: 1.1, gain: 0.08, type: "sawtooth" });
    }
  }

  tenantWhisper(distance = 20) {
    const vol = clamp(1 - distance / 60, 0.05, 0.3);
    if (!this.playBuffer("growl", { gain: vol, rate: 0.45, filter: 700 })) {
      this.tone({ freq: 70, to: 58, dur: 1.2, gain: 0.035, type: "sine" });
    }
  }

  tenantVanish() {
    if (!this.playBuffer("scream", { gain: 0.16, rate: 0.72, filter: 1200 })) {
      this.tone({ freq: 300, to: 70, dur: 0.6, gain: 0.07, type: "sawtooth" });
    }
    this.noiseBurst({ dur: 0.6, gain: 0.06, filter: "bandpass", freq: 900, q: 0.3 });
  }

  death() {
    if (!this.playBuffer("scream", { gain: 0.2, rate: 0.8, filter: 1600 })) {
      this.tone({ freq: 180, to: 50, dur: 1.4, gain: 0.1, type: "sawtooth" });
    }
    this.tone({ freq: 58, to: 30, dur: 2, gain: 0.1, type: "sine" });
  }

  victory() {
    this.boatHorn();
    this.tone({ freq: 220, dur: 4, gain: 0.025, type: "sine", delay: 0.4 });
    this.tone({ freq: 277, dur: 4, gain: 0.018, type: "sine", delay: 0.7 });
    this.tone({ freq: 330, dur: 4, gain: 0.014, type: "sine", delay: 1.0 });
  }
}

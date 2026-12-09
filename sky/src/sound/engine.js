// Every sound on the site is synthesised here with the Web Audio API: no audio files.
// Browsers only allow sound after a click, tap or key press, so the engine unlocks on the first one.

const STORAGE_KEY = "dot-sky-2-sound";
const MASTER_GAIN = 0.9;
const AMBIENCE_GAIN = 0.135;
const TICK_GAP_MS = 35;
const SPARKLE_GAP_MS = 90;

const between = (min, max) => min + Math.random() * (max - min);
const vary = (amount) => 1 + (Math.random() * 2 - 1) * amount;
const clampPan = (pan) => Math.max(-1, Math.min(1, pan));

class SoundEngine {
  constructor() {
    this.context = null;
    this.output = null;
    this.noise = null;
    this.ambience = null;
    this.listeners = new Set();
    this.lastTick = 0;
    this.lastSparkle = 0;
    this.sparkleBus = null;
    this.fluttering = false;
    this.flutterTimer = 0;
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      this.enabled = true;
    }
    const unlock = () => this.unlock();
    for (const type of ["pointerdown", "keydown", "touchend"]) {
      window.addEventListener(type, unlock, { capture: true, passive: true });
    }
  }

  unlock() {
    if (!this.context) {
      try {
        const context = new AudioContext({ latencyHint: "interactive" });
        const output = context.createGain();
        output.gain.value = MASTER_GAIN;
        output.connect(context.destination);
        // Half a second of white noise, reused by every click and whoosh.
        const length = Math.floor(context.sampleRate * 0.5);
        const noise = context.createBuffer(1, length, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
        this.context = context;
        this.output = output;
        this.noise = noise;
      } catch {
        return;
      }
    }
    if (this.context.state !== "running") {
      this.context.resume().then(() => this.startAmbience());
    } else {
      this.startAmbience();
    }
  }

  ready() {
    return this.enabled && this.context && this.context.state === "running" && this.output ? this.context : null;
  }

  // A quiet bed of wind: slow-moving low noise with a breath of air on top.
  startAmbience() {
    const context = this.context;
    if (!context || !this.output) return;
    if (!this.ambience) {
      const length = Math.floor(context.sampleRate * 6);
      const buffer = context.createBuffer(2, length, context.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const samples = buffer.getChannelData(channel);
        let value = 0;
        for (let i = 0; i < length; i++) {
          value = (value + 0.02 * (Math.random() * 2 - 1)) / 1.02;
          samples[i] = value * 3.5;
        }
        // Remove the jump between the last and first sample so the loop is seamless.
        const jump = samples[length - 1] - samples[0];
        for (let i = 0; i < length; i++) samples[i] -= (jump * i) / length;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const low = context.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 420;
      low.Q.value = 0.3;
      const lowGain = context.createGain();
      lowGain.gain.value = 0.55;

      const air = context.createBiquadFilter();
      air.type = "bandpass";
      air.frequency.value = 1100;
      air.Q.value = 0.35;
      const airGain = context.createGain();
      airGain.gain.value = 0.2;

      const gust = context.createOscillator();
      gust.frequency.value = 0.07;
      const gustDepth = context.createGain();
      gustDepth.gain.value = 0.12;
      gust.connect(gustDepth).connect(airGain.gain);

      const sweep = context.createOscillator();
      sweep.frequency.value = 0.031;
      const sweepDepth = context.createGain();
      sweepDepth.gain.value = 120;
      sweep.connect(sweepDepth).connect(low.frequency);

      const bed = context.createGain();
      bed.gain.value = 0;
      source.connect(low).connect(lowGain).connect(bed);
      source.connect(air).connect(airGain).connect(bed);
      bed.connect(this.output);
      source.start();
      gust.start();
      sweep.start();
      this.ambience = bed;
      document.addEventListener("visibilitychange", () => this.fadeAmbience());
    }
    this.fadeAmbience();
  }

  fadeAmbience() {
    if (!this.context || !this.ambience) return;
    const audible = this.enabled && !document.hidden;
    const now = this.context.currentTime;
    this.ambience.gain.cancelScheduledValues(now);
    this.ambience.gain.setTargetAtTime(audible ? AMBIENCE_GAIN : 0, now, audible ? 2.2 : 0.4);
  }

  // Fast rise, exponential fall. Returns the time by which the sound is silent.
  envelope(param, at, peak, attack, decay) {
    param.setValueAtTime(0, at);
    param.linearRampToValueAtTime(peak, at + attack);
    param.setTargetAtTime(0, at + attack, decay);
    return at + attack + decay * 8;
  }

  tones(context, destination, at, partials, attack) {
    for (const partial of partials) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = partial.frequency;
      const gain = context.createGain();
      gain.gain.value = 0;
      const end = this.envelope(gain.gain, at, partial.peak, attack, partial.decay);
      oscillator.connect(gain).connect(destination);
      oscillator.start(at);
      oscillator.stop(end);
    }
  }

  noiseBurst(context, destination, at, { type, frequency, q, peak, attack, decay }) {
    if (!this.noise) return;
    const gain = context.createGain();
    gain.gain.value = 0;
    const end = this.envelope(gain.gain, at, peak, attack, decay);
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = Math.min(frequency, context.sampleRate * 0.45);
    filter.Q.value = q;
    source.connect(gain).connect(filter).connect(destination);
    source.start(at, Math.random() * 0.4, end - at + 0.005);
  }

  // The small "tk" heard on hover and on every switch. pan: -1 left to 1 right.
  tick(pan = 0) {
    const context = this.ready();
    if (!context) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTick < TICK_GAP_MS) return;
    this.lastTick = nowMs;

    const at = context.currentTime;
    const pitch = vary(0.045);
    const colour = vary(0.1);
    const gain = context.createGain();
    gain.gain.value = 0.355;
    const panner = context.createStereoPanner();
    panner.pan.value = clampPan(pan);
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = Math.min(9000 * colour, context.sampleRate * 0.45);
    tone.Q.value = -3;
    tone.connect(gain).connect(panner).connect(this.output);

    this.noiseBurst(context, tone, at, {
      type: "bandpass",
      frequency: 3600 * colour,
      q: 0.7,
      peak: 1,
      attack: 0.00008,
      decay: 0.00045,
    });
    this.tones(
      context,
      tone,
      at,
      [
        { frequency: 2750 * pitch, peak: 0.05, decay: 0.0022 },
        { frequency: 4620 * pitch, peak: 0.035, decay: 0.0015 },
        { frequency: 1240 * pitch, peak: 0.03, decay: 0.002 },
      ],
      0.0002,
    );
    this.noiseBurst(context, tone, at + 0.0012 + Math.random() * 0.0008, {
      type: "bandpass",
      frequency: 5000 * colour,
      q: 1,
      peak: 0.35,
      attack: 0.0001,
      decay: 0.00025,
    });
  }

  // Ticks from wherever the element sits on screen, so the sound follows the pointer.
  tickAt(element) {
    if (!element) return this.tick();
    const rect = element.getBoundingClientRect();
    const centre = (rect.left + rect.width / 2) / window.innerWidth;
    this.tick((centre * 2 - 1) * 0.7);
  }

  // A sweep of tiny high pings, left to right, as the characters re-form into a new drawing.
  sparkle() {
    const context = this.ready();
    if (!context || !this.output) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSparkle < SPARKLE_GAP_MS) return;
    const level = nowMs - this.lastSparkle < 400 ? 0.6 : 1;
    this.lastSparkle = nowMs;

    const at = context.currentTime + 0.01;
    const old = this.sparkleBus;
    if (old) {
      old.gain.setTargetAtTime(0, at, 0.012);
      window.setTimeout(() => old.disconnect(), 300);
    }
    const bus = context.createGain();
    bus.gain.value = 0.07 * level;
    bus.connect(this.output);
    this.sparkleBus = bus;

    for (let i = 0; i < 70; i++) {
      // Two randoms averaged: most pings land mid-sweep.
      const position = (Math.random() + Math.random()) / 2;
      const start = at + position * 0.62;
      const oscillator = context.createOscillator();
      oscillator.frequency.value = between(3800, 9500);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(between(0.15, 0.4), start + 0.0004);
      gain.gain.setTargetAtTime(0, start + 0.0004, between(0.0008, 0.002));
      const panner = context.createStereoPanner();
      panner.pan.value = clampPan(-0.7 + position * 1.4);
      oscillator.connect(gain).connect(panner).connect(bus);
      oscillator.start(start);
      oscillator.stop(start + 0.02);
    }
  }

  // A soft whoosh for arriving at (rising) or leaving (falling) the hello screen.
  air(rising) {
    const context = this.ready();
    if (!context || !this.noise || !this.output) return;
    const at = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(rising ? 500 : 1800, at);
    filter.frequency.exponentialRampToValueAtTime(rising ? 1800 : 450, at + 0.9);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.055, at + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
    source.connect(filter).connect(gain).connect(this.output);
    source.start(at);
    source.stop(at + 1.2);
  }

  // Paper flapping in the wind, while the pointer rests on the logo.
  startFlutter(pan = -0.6) {
    const context = this.ready();
    if (!context || !this.output || this.fluttering) return;
    this.fluttering = true;
    const gain = context.createGain();
    gain.gain.value = 0.2;
    const panner = context.createStereoPanner();
    panner.pan.value = clampPan(pan);
    gain.connect(panner).connect(this.output);
    let next = context.currentTime + 0.02;
    const schedule = () => {
      if (!this.fluttering || !this.enabled) return this.stopFlutter();
      while (next < context.currentTime + 0.25) {
        const strength = between(0.45, 1);
        this.noiseBurst(context, gain, next, {
          type: "bandpass",
          frequency: 1700 * vary(0.2),
          q: 0.9,
          peak: strength,
          attack: 0.004,
          decay: 0.016,
        });
        this.noiseBurst(context, gain, next + 0.006, {
          type: "lowpass",
          frequency: 420,
          q: -3,
          peak: strength * 0.5,
          attack: 0.003,
          decay: 0.02,
        });
        next += between(0.085, 0.13);
      }
      this.flutterTimer = window.setTimeout(schedule, 100);
    };
    schedule();
  }

  stopFlutter() {
    this.fluttering = false;
    window.clearTimeout(this.flutterTimer);
  }

  // A ball dropping on grass: three thumps, each softer.
  bounce(pan = 0) {
    const context = this.ready();
    if (!context || !this.output) return;
    const gain = this.ballOutput(context, pan);
    const hits = [
      { delay: 0, strength: 1 },
      { delay: 0.19, strength: 0.45 },
      { delay: 0.32, strength: 0.2 },
    ];
    for (const hit of hits) this.thumpAt(context, gain, context.currentTime + 0.01 + hit.delay, hit.strength);
  }

  // One landing, as hard as the ball came down (0 to 1). The ball calls this each time it lands.
  thump(pan = 0, strength = 1) {
    const context = this.ready();
    if (!context || !this.output) return;
    this.thumpAt(context, this.ballOutput(context, pan), context.currentTime + 0.005, Math.max(0.05, Math.min(1, strength)));
  }

  ballOutput(context, pan) {
    const gain = context.createGain();
    gain.gain.value = 0.3;
    const panner = context.createStereoPanner();
    panner.pan.value = clampPan(pan * 0.6);
    gain.connect(panner).connect(this.output);
    return gain;
  }

  thumpAt(context, gain, at, strength) {
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(210, at);
    oscillator.frequency.setTargetAtTime(95, at, 0.02);
    const body = context.createGain();
    body.gain.value = 0;
    const end = this.envelope(body.gain, at, 0.6 * strength, 0.002, 0.05);
    oscillator.connect(body).connect(gain);
    oscillator.start(at);
    oscillator.stop(end);
    this.noiseBurst(context, gain, at, {
      type: "bandpass",
      frequency: 900,
      q: 1.2,
      peak: 0.5 * strength,
      attack: 0.0003,
      decay: 0.008,
    });
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      // Private mode: the choice just won't be remembered.
    }
    this.fadeAmbience();
    this.listeners.forEach((listener) => listener(enabled));
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

let engine = null;

export function sound() {
  engine ??= new SoundEngine();
  return engine;
}

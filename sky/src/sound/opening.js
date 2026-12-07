// The sounds played once, as the visitor enters. Built from the engine's own parts, so they
// sit in the same world as the ticks and sparkles: air, paper and a few high pings.

const RUNNING_WAIT_MS = 600;

// The audio context starts on the entering press but can take a moment to report "running".
function whenRunning(engine, play) {
  const started = performance.now();
  const attempt = () => {
    const context = engine.ready();
    if (context) play(context);
    else if (engine.enabled && performance.now() - started < RUNNING_WAIT_MS) window.setTimeout(attempt, 20);
  };
  attempt();
}

// Filtered noise that slides in pitch and across the speakers: wind passing.
function sweep(engine, context, at, { from, to, seconds, peak, panFrom = 0, panTo = 0 }) {
  if (!engine.noise) return;
  const source = context.createBufferSource();
  source.buffer = engine.noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + seconds * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  const panner = context.createStereoPanner();
  panner.pan.setValueAtTime(panFrom, at);
  panner.pan.linearRampToValueAtTime(panTo, at + seconds);
  source.connect(filter).connect(gain).connect(panner).connect(engine.output);
  source.start(at);
  source.stop(at + seconds + 0.05);
}

// A few soft bell tones, one after another.
function chime(engine, context, at, frequencies, gap, level) {
  const bus = context.createGain();
  bus.gain.value = level;
  bus.connect(engine.output);
  frequencies.forEach((frequency, index) => {
    engine.tones(
      context,
      bus,
      at + index * gap,
      [
        { frequency, peak: 0.5, decay: 0.22 },
        { frequency: frequency * 2.01, peak: 0.14, decay: 0.12 },
        { frequency: frequency * 3.02, peak: 0.05, decay: 0.07 },
      ],
      0.004,
    );
  });
}

// Opening A: air rises, four notes climb, then the sparkle as the drawing forms.
function arrival(engine, context) {
  const at = context.currentTime + 0.02;
  sweep(engine, context, at, { from: 380, to: 2300, seconds: 1.4, peak: 0.07 });
  chime(engine, context, at + 0.16, [659.25, 830.61, 987.77, 1318.51], 0.11, 0.09);
  window.setTimeout(() => engine.sparkle(), 380);
}

// Opening B: paper flaps as the plane winds up, a long pass of wind from left to right,
// then the notes and the sparkle once the sky has come down.
function takeoff(engine, context) {
  const at = context.currentTime + 0.02;
  const flaps = context.createGain();
  flaps.gain.value = 0.26;
  flaps.connect(engine.output);
  [0, 0.1, 0.19, 0.27, 0.34, 0.4, 0.45].forEach((delay, index) => {
    engine.noiseBurst(context, flaps, at + delay, {
      type: "bandpass",
      frequency: 1500 + index * 140,
      q: 0.9,
      peak: 0.5 + index * 0.07,
      attack: 0.004,
      decay: 0.015,
    });
  });
  engine.tones(context, engine.output, at, [{ frequency: 92, peak: 0.12, decay: 0.12 }], 0.01);
  sweep(engine, context, at + 0.3, { from: 260, to: 3400, seconds: 1.7, peak: 0.1, panFrom: -0.7, panTo: 0.8 });
  chime(engine, context, at + 1.3, [587.33, 739.99, 880, 1174.66], 0.1, 0.09);
  window.setTimeout(() => engine.sparkle(), 1350);
}

export function playOpening(engine, variant) {
  whenRunning(engine, (context) => {
    if (variant === "b") takeoff(engine, context);
    else arrival(engine, context);
    document.documentElement.dataset.opening = variant;
  });
}

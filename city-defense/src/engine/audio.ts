// Procedural audio — no asset files. Everything is synthesised with Web
// Audio oscillators and noise buffers. Keeps the deployment a single
// static bundle and sidesteps the "I can't install Node locally" problem.
//
// Browsers require a user gesture before AudioContext can play. We create
// the context lazily on first play() call that happens after any pointer
// or key event has fired, and silently drop earlier calls.

type SfxKind =
  | 'build'        // short wood-knock on placement
  | 'hit'          // combat hit, dampened thud
  | 'death'        // enemy dies, deeper thud with a tail
  | 'horn'         // low horn, blown on phase flip to siege
  | 'coin'         // short bell, taxes collected / request accepted
  | 'event'        // soft chime, random event / milestone fires
  | 'alert';       // urgent ping, game-over or revolt

let ctx: AudioContext | null = null;
let gestureSeen = false;
let masterGain: GainNode | null = null;
let masterMute = false;

export function markUserGesture(): void {
  gestureSeen = true;
}

function getCtx(): AudioContext | null {
  if (!gestureSeen) return null;
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = masterMute ? 0 : 0.5;
    masterGain.connect(ctx.destination);
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(mute: boolean): void {
  masterMute = mute;
  if (masterGain) masterGain.gain.value = mute ? 0 : 0.5;
}

export function isMuted(): boolean { return masterMute; }

export function play(kind: SfxKind): void {
  const c = getCtx();
  if (!c || !masterGain) return;
  // Rate-limit: a single kind can only fire so many times per second,
  // otherwise a big battle becomes a wall of noise. Horn and alert are
  // one-shots that should never get dropped.
  const now = c.currentTime;
  const MIN_GAP: Record<SfxKind, number> = {
    build: 0.08, hit: 0.07, death: 0.12, coin: 0.15, event: 0.3,
    horn: 0, alert: 0,
  };
  const last = lastPlayedAt[kind] ?? -Infinity;
  if (now - last < MIN_GAP[kind]) return;
  lastPlayedAt[kind] = now;

  switch (kind) {
    case 'build':  return hammer(c, masterGain, now);
    case 'hit':    return thud(c, masterGain, now, 180, 0.08);
    case 'death':  return thud(c, masterGain, now, 90, 0.22);
    case 'horn':   return horn(c, masterGain, now);
    case 'coin':   return bell(c, masterGain, now, 1800);
    case 'event':  return bell(c, masterGain, now, 920);
    case 'alert':  return alert(c, masterGain, now);
  }
}

const lastPlayedAt: Partial<Record<SfxKind, number>> = {};

// ─── Primitives ────────────────────────────────────────────────────────────

function hammer(c: AudioContext, dest: AudioNode, t0: number): void {
  // Short noise burst through a bandpass — knock on wood.
  const src = whiteNoise(c, 0.12);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1400;
  bp.Q.value = 6;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0, t0);
  g.gain.linearRampToValueAtTime(0.7, t0 + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
  src.connect(bp).connect(g).connect(dest);
  src.start(t0);
  src.stop(t0 + 0.14);
}

function thud(c: AudioContext, dest: AudioNode, t0: number, freq: number, dur: number): void {
  // Sine pulse at low freq, short envelope — body impact.
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.4, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.45, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function horn(c: AudioContext, dest: AudioNode, t0: number): void {
  // Low sawtooth + sine, slow attack, long sustain, slight vibrato.
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.28, t0 + 0.12);
  g.gain.setValueAtTime(0.28, t0 + 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.5);

  const osc1 = c.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.value = 110;
  const osc2 = c.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = 165;

  // Vibrato
  const lfo = c.createOscillator();
  lfo.frequency.value = 5;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 3;
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);
  lfoGain.connect(osc2.frequency);

  osc1.connect(g);
  osc2.connect(g);
  g.connect(dest);

  osc1.start(t0); osc2.start(t0); lfo.start(t0);
  osc1.stop(t0 + 1.6); osc2.stop(t0 + 1.6); lfo.stop(t0 + 1.6);
}

function bell(c: AudioContext, dest: AudioNode, t0: number, freq: number): void {
  // Two sine partials — small bell / chime.
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.3, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);

  const o1 = c.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = freq;
  const o2 = c.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = freq * 2.4;
  const o2g = c.createGain();
  o2g.gain.value = 0.3;

  o1.connect(g);
  o2.connect(o2g).connect(g);
  g.connect(dest);

  o1.start(t0); o2.start(t0);
  o1.stop(t0 + 0.75); o2.stop(t0 + 0.75);
}

function alert(c: AudioContext, dest: AudioNode, t0: number): void {
  // Two-note descending alert.
  bell(c, dest, t0, 1200);
  bell(c, dest, t0 + 0.18, 900);
}

function whiteNoise(c: AudioContext, duration: number): AudioBufferSourceNode {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

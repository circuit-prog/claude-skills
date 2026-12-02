// Transient visual effects — flashes, projectile arcs, smoke puffs. These
// don't exist in the simulation (no HP, no behaviour), only on screen, and
// they expire after a short lifetime. Renderer draws them; systems push to
// them when something visually significant happens.

import type { World } from '../world/world.ts';
import { play } from '../engine/audio.ts';

export type EffectKind = 'hit' | 'death' | 'arrow' | 'smoke' | 'spawn';

export interface Effect {
  kind: EffectKind;
  x: number;         // world tile (fractional ok for arrows)
  y: number;
  // Arrow-only: destination tile. Draws a line from (x,y) → (tx,ty).
  tx?: number;
  ty?: number;
  age: number;       // ticks since spawn
  life: number;      // total ticks before removal
  // Optional per-effect data
  color?: string;
}

// Effects live in a module-level ring buffer rather than on World so they
// don't bloat saves or need serialisation.
const MAX_EFFECTS = 128;
const effects: Effect[] = [];

export function spawnEffect(e: Omit<Effect, 'age'>): void {
  effects.push({ ...e, age: 0 });
  if (effects.length > MAX_EFFECTS) effects.shift();
}

export function advanceEffects(): void {
  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i]!.age += 1;
    if (effects[i]!.age >= effects[i]!.life) effects.splice(i, 1);
  }
}

export function allEffects(): readonly Effect[] {
  return effects;
}

// Convenience spawners — called by combat / construction / enemy systems.

export function hitFlash(x: number, y: number): void {
  spawnEffect({ kind: 'hit', x, y, life: 6, color: '#ffe080' });
  play('hit');
}

export function deathBurst(x: number, y: number): void {
  spawnEffect({ kind: 'death', x, y, life: 14, color: '#c04040' });
  spawnEffect({ kind: 'smoke', x, y, life: 24 });
  play('death');
}

export function arrowShot(fromX: number, fromY: number, toX: number, toY: number): void {
  spawnEffect({ kind: 'arrow', x: fromX, y: fromY, tx: toX, ty: toY, life: 4 });
}

export function spawnBurst(x: number, y: number): void {
  spawnEffect({ kind: 'spawn', x, y, life: 20, color: '#80c080' });
}

// Called on reset (restart / load) to clear leftover effects from the
// previous campaign.
export function clearEffects(_world: World): void {
  effects.length = 0;
}

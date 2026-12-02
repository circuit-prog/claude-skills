import type { World } from '../world/world.ts';
import { advanceTick } from '../engine/time.ts';
import { advanceConstruction } from './construction.ts';
import { produceResourcesTick, consumeFoodDay } from './food.ts';
import { collectTaxesDay } from './economy.ts';
import { updateHomelessDay } from './population.ts';
import { processSoldierUpkeepDay } from './recruitment.ts';
import { updateNotablesDay } from './notables.ts';
import { advanceRequestsDay } from './requests.ts';
import { updateMoraleDay, updateRevoltDay } from './morale.ts';
import { maybeStartSiege } from './siege.ts';
import { spawnWavesDay, advanceEnemiesTick } from './enemy.ts';
import { advanceSoldiersTick } from './military.ts';
import { maybeFireMilestoneDay } from './milestones.ts';
import { advanceEventsDay } from './events.ts';
import { evaluateEndConditions } from './victory.ts';
import { advanceEffects } from './effects.ts';

// One simulation tick. The loop calls this at CONFIG.tickMs cadence.
// Per-day systems fire only when the tick rolls the calendar.
export function simulate(world: World): void {
  if (world.gameOver) return;

  const { dayRolled } = advanceTick(world);

  // Per-tick (smooth) systems
  advanceConstruction(world);
  produceResourcesTick(world);
  advanceEnemiesTick(world);
  advanceSoldiersTick(world);
  advanceEffects();

  if (dayRolled) {
    // Order: milestone (act-break narration + scripted triggers like the
    // relief morale boost) → siege flip → wave spawn → housing → food →
    // economy → upkeep/desertion → notables → requests → morale → revolt
    // → victory.
    maybeFireMilestoneDay(world);
    maybeStartSiege(world);
    spawnWavesDay(world);
    updateHomelessDay(world);
    consumeFoodDay(world);
    collectTaxesDay(world);
    processSoldierUpkeepDay(world);
    updateNotablesDay(world);
    advanceRequestsDay(world);
    // Random events roll AFTER requests so the inbox is the everyday
    // governance loop and events are the dramatic interruptions on top.
    advanceEventsDay(world);
    updateMoraleDay(world);
    updateRevoltDay(world);
    evaluateEndConditions(world);
  }
}

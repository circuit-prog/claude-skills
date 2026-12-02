import type { BuildingKind, NotableRole, NotableTrait, UnitKind, EnemyKind, EnemyFaction } from '../ecs/components.ts';

// ─── Effect DSL ────────────────────────────────────────────────────────────
// Declarative effects so events stay JSON-authorable. systems/events.ts owns
// the dispatch table that maps each `kind` to its mutation on World.

export type EventEffect =
  | { kind: 'food'; delta: number }
  | { kind: 'gold'; delta: number }
  | { kind: 'wood'; delta: number }
  | { kind: 'stone'; delta: number }
  | { kind: 'morale'; delta: number }
  | { kind: 'population'; delta: number }
  | { kind: 'loyalty-role'; role: NotableRole; delta: number }
  | { kind: 'loyalty-trait'; trait: NotableTrait; delta: number }
  | { kind: 'loyalty-all'; delta: number }
  | { kind: 'spawn-enemies'; enemy: EnemyKind; count: number; faction?: EnemyFaction; edge?: 'north' | 'south' | 'east' | 'west' }
  | { kind: 'damage-random-wall'; amount: number; count?: number }
  | { kind: 'damage-keep'; amount: number }
  | { kind: 'spawn-soldiers'; unit: UnitKind; count: number; loyalty?: number }
  | { kind: 'queue-followup'; defId: string; afterDays: number };

export interface ChoiceCost {
  gold?: number;
  food?: number;
  wood?: number;
  stone?: number;
}

export interface EventChoice {
  label: string;
  cost?: ChoiceCost;
  effects: EventEffect[];
}

export interface EventPreconditions {
  minDay?: number;
  maxDay?: number;
  phase?: 'preparation' | 'siege' | 'any';
  minMorale?: number;
  maxMorale?: number;
  hasBuilding?: BuildingKind;
  needsNotableRole?: NotableRole;
}

export type EventCategory = 'economic' | 'military' | 'political' | 'weather' | 'chained';

export interface EventDef {
  id: string;
  category: EventCategory;
  weight: number;
  title: string;
  body: string;
  preconditions?: EventPreconditions;
  cooldownDays?: number;
  choices: EventChoice[];
  /** When true, never rolled randomly — only fires via queued follow-up. */
  followUpOnly?: boolean;
}

// ─── Catalogue ─────────────────────────────────────────────────────────────
//
// ~27 events across all categories. Designed to be extended — adding entries
// here automatically makes them eligible for the random roller.

export const EVENTS: EventDef[] = [
  // ── Economic ───────────────────────────────────────────────────────────
  {
    id: 'plague-outbreak',
    category: 'economic', weight: 8,
    title: 'Plague in the Slums',
    body: 'Black sores fester in the slums. The priests burn incense, the watch burns bedding. The houses send their children away. What do you do?',
    preconditions: { phase: 'any', minDay: 20 }, cooldownDays: 40,
    choices: [
      { label: 'Quarantine the streets (-60 food, -10 morale)',
        cost: { food: 60 }, effects: [{ kind: 'morale', delta: -10 }] },
      { label: 'Let it pass through the slums (-30 population, -5 morale)',
        effects: [{ kind: 'population', delta: -30 }, { kind: 'morale', delta: -5 }] },
      { label: 'Pray and trust the Saints (-15 morale, +loyalty to pious)',
        effects: [{ kind: 'morale', delta: -15 }, { kind: 'loyalty-trait', trait: 'pious', delta: 8 }] },
    ],
  },
  {
    id: 'drought',
    category: 'economic', weight: 6,
    title: 'A Failed Harvest',
    body: 'The summer was dry. Farms outside the walls return half their expected yield. The granaries hold what they hold.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 60,
    choices: [
      { label: 'Acknowledge the loss', effects: [{ kind: 'food', delta: -120 }] },
      { label: 'Buy emergency grain (-150 gold, +50 food)',
        cost: { gold: 150 }, effects: [{ kind: 'food', delta: 50 }] },
    ],
  },
  {
    id: 'bumper-harvest',
    category: 'economic', weight: 5,
    title: 'A Bountiful Field',
    body: 'A late-summer storm dropped just enough rain. The wheatfields north of the river deliver three bushels for every two expected.',
    preconditions: { phase: 'any', minDay: 10 }, cooldownDays: 60,
    choices: [
      { label: 'Take it (+220 food)', effects: [{ kind: 'food', delta: 220 }] },
      { label: 'Sell the surplus (+120 gold, +90 food)',
        effects: [{ kind: 'gold', delta: 120 }, { kind: 'food', delta: 90 }] },
    ],
  },
  {
    id: 'merchant-caravan',
    category: 'economic', weight: 6,
    title: 'A Caravan from the South',
    body: 'A merchant train slips through the besieger\'s pickets. They offer salt and dried fish, but they want gold up front.',
    preconditions: { phase: 'any', minDay: 5 }, cooldownDays: 35,
    choices: [
      { label: 'Pay their price (-100 gold, +180 food)',
        cost: { gold: 100 }, effects: [{ kind: 'food', delta: 180 }] },
      { label: 'Pay generously (-180 gold, +200 food, +loyalty merchants)',
        cost: { gold: 180 }, effects: [{ kind: 'food', delta: 200 }, { kind: 'loyalty-role', role: 'merchant', delta: 8 }] },
      { label: 'Send them on their way',
        effects: [{ kind: 'loyalty-role', role: 'merchant', delta: -3 }] },
    ],
  },
  {
    id: 'tax-evasion-scandal',
    category: 'economic', weight: 4,
    title: 'A Ledger Goes Missing',
    body: 'The collector\'s books are short. Three of the noble houses are caught funnelling silver through a back-alley counting house.',
    preconditions: { phase: 'any', minDay: 25 }, cooldownDays: 50,
    choices: [
      { label: 'Hang the collector (+30 gold, -loyalty merchants, -5 morale)',
        effects: [{ kind: 'gold', delta: 30 }, { kind: 'loyalty-role', role: 'merchant', delta: -5 }, { kind: 'morale', delta: -5 }] },
      { label: 'Quiet pardon (+60 gold, -loyalty advisors)',
        effects: [{ kind: 'gold', delta: 60 }, { kind: 'loyalty-role', role: 'advisor', delta: -10 }] },
      { label: 'Public trial (-10 gold, +loyalty everyone)',
        effects: [{ kind: 'gold', delta: -10 }, { kind: 'loyalty-all', delta: 4 }] },
    ],
  },
  {
    id: 'fire-in-market',
    category: 'economic', weight: 4,
    title: 'Fire on Market Street',
    body: 'A merchant\'s lamp is upset in the night. Half the central market burns. The fire-watch saved the granary.',
    preconditions: { phase: 'any', minDay: 15 }, cooldownDays: 60,
    choices: [
      { label: 'Compensate the merchants (-80 gold, +loyalty merchants)',
        cost: { gold: 80 }, effects: [{ kind: 'loyalty-role', role: 'merchant', delta: 12 }] },
      { label: 'Cite the city ordinance (-loyalty merchants, -5 morale)',
        effects: [{ kind: 'loyalty-role', role: 'merchant', delta: -8 }, { kind: 'morale', delta: -5 }] },
    ],
  },
  {
    id: 'iron-strike',
    category: 'economic', weight: 4,
    title: 'The Ironmongers Refuse',
    body: 'The smiths\' guild halts work over the price of charcoal. Wall repairs slow. The captain is purple with rage.',
    preconditions: { phase: 'any', minDay: 40 }, cooldownDays: 40,
    choices: [
      { label: 'Meet their price (-60 gold, +loyalty craftsmen)',
        cost: { gold: 60 }, effects: [{ kind: 'loyalty-role', role: 'craftsman', delta: 10 }] },
      { label: 'Break the strike (-loyalty craftsmen, +30 stone)',
        effects: [{ kind: 'loyalty-role', role: 'craftsman', delta: -12 }, { kind: 'stone', delta: 30 }] },
    ],
  },
  {
    id: 'lost-shipment',
    category: 'economic', weight: 4,
    title: 'A Shipment Lost on the Road',
    body: 'A stone shipment from the quarry was waylaid in the hills. The drovers came back with nothing but bruises.',
    preconditions: { phase: 'any', minDay: 10 }, cooldownDays: 45,
    choices: [
      { label: 'Send the watch to recover it (+30 stone, -5 morale)',
        effects: [{ kind: 'stone', delta: 30 }, { kind: 'morale', delta: -5 }] },
      { label: 'Write it off', effects: [{ kind: 'stone', delta: -50 }] },
    ],
  },
  {
    id: 'windfall-treasure',
    category: 'economic', weight: 3,
    title: 'A Forgotten Vault',
    body: 'Workers shoring up a tower foundation uncover an old strongbox. Inside: tarnished silver, three rings, and a deed long forgotten.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 80,
    choices: [
      { label: 'To the treasury (+200 gold)', effects: [{ kind: 'gold', delta: 200 }] },
      { label: 'Distribute to the garrison (-loyalty nobles, +loyalty sergeants)',
        effects: [{ kind: 'loyalty-role', role: 'sergeant', delta: 14 }, { kind: 'loyalty-role', role: 'noble', delta: -6 }] },
    ],
  },

  // ── Military ───────────────────────────────────────────────────────────
  {
    id: 'defector',
    category: 'military', weight: 5,
    title: 'A Defector at the Postern Gate',
    body: 'A soldier in unfamiliar livery walks unarmed up to the postern gate. He says his pay is six weeks late and offers his sword.',
    preconditions: { phase: 'siege', minDay: 40 }, cooldownDays: 30,
    choices: [
      { label: 'Take him on (+1 mercenary at low loyalty)',
        effects: [{ kind: 'spawn-soldiers', unit: 'mercenary', count: 1, loyalty: 40 }] },
      { label: 'Drive him off (-3 morale)',
        effects: [{ kind: 'morale', delta: -3 }] },
      { label: 'Hang him from the wall (-5 morale, +loyalty cruel notables)',
        effects: [{ kind: 'morale', delta: -5 }, { kind: 'loyalty-trait', trait: 'cruel', delta: 6 }] },
    ],
  },
  {
    id: 'secret-tunnel',
    category: 'military', weight: 4,
    title: 'A Tunnel Beneath the Western Wall',
    body: 'A miner reports the besiegers are digging. The tunnel head is plainly heading for your western tower.',
    preconditions: { phase: 'siege', minDay: 60 }, cooldownDays: 40,
    choices: [
      { label: 'Counter-mine (-20 wood, -30 stone, no damage)',
        cost: { wood: 20, stone: 30 }, effects: [] },
      { label: 'Reinforce the wall above (-15 stone, partial damage)',
        cost: { stone: 15 }, effects: [{ kind: 'damage-random-wall', amount: 60, count: 1 }] },
      { label: 'Do nothing — let them come up where you can see them',
        effects: [{ kind: 'damage-random-wall', amount: 120, count: 1 }, { kind: 'spawn-enemies', enemy: 'soldier', count: 4 }] },
    ],
  },
  {
    id: 'parley-offer',
    category: 'military', weight: 3,
    title: 'A White Flag at the Gate',
    body: 'An envoy under truce-cloth offers terms. Open the gates, pay tribute, and the army marches away. The houses watch you closely.',
    preconditions: { phase: 'siege', minDay: 70 }, cooldownDays: 90,
    choices: [
      { label: 'Pay the tribute (-300 gold, no enemies for 10 days)',
        cost: { gold: 300 }, effects: [{ kind: 'morale', delta: 8 }] },
      { label: 'Refuse with honour (+8 morale, +loyalty brave notables)',
        effects: [{ kind: 'morale', delta: 8 }, { kind: 'loyalty-trait', trait: 'brave', delta: 6 }] },
      { label: 'Insult the envoy (-5 morale, +1 wave of enemies)',
        effects: [{ kind: 'morale', delta: -5 }, { kind: 'spawn-enemies', enemy: 'champion', count: 1 }] },
    ],
  },
  {
    id: 'wall-collapse',
    category: 'military', weight: 5,
    title: 'A Section of Wall Crumbles',
    body: 'Rain and sappers have worked at the foundation. A section of the curtain wall sags overnight. Stones lie in the moat.',
    preconditions: { phase: 'any', minDay: 50 }, cooldownDays: 30,
    choices: [
      { label: 'Patch it now (-40 stone, -10 wood)',
        cost: { stone: 40, wood: 10 }, effects: [] },
      { label: 'Patch later — the besiegers haven\'t noticed yet',
        effects: [{ kind: 'damage-random-wall', amount: 80, count: 1 }] },
    ],
  },
  {
    id: 'captured-spy',
    category: 'military', weight: 4,
    title: 'A Stranger in the Tavern',
    body: 'A man with too-clean hands buys too many drinks. The watch finds maps of the wall-walks sewn into his cloak.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 30,
    choices: [
      { label: 'Hang him at dawn (+loyalty cruel, -3 morale)',
        effects: [{ kind: 'loyalty-trait', trait: 'cruel', delta: 6 }, { kind: 'morale', delta: -3 }] },
      { label: 'Interrogate first (+20 gold, then hang)',
        effects: [{ kind: 'gold', delta: 20 }, { kind: 'morale', delta: -2 }] },
      { label: 'Turn him — false maps go back over the wall',
        effects: [{ kind: 'queue-followup', defId: 'spy-bears-fruit', afterDays: 7 }] },
    ],
  },
  {
    id: 'mercenary-mutiny',
    category: 'military', weight: 4,
    title: 'Discontent in the Mercenary Camp',
    body: 'A sergeant reports the mercenary captains are talking in low voices. Three have gone over the wall in the last week.',
    preconditions: { phase: 'siege', minDay: 50 }, cooldownDays: 30,
    choices: [
      { label: 'Pay a bonus (-80 gold, +loyalty)',
        cost: { gold: 80 }, effects: [] },
      { label: 'Hang the ringleaders (-loyalty all, +loyalty cruel)',
        effects: [{ kind: 'loyalty-all', delta: -5 }, { kind: 'loyalty-trait', trait: 'cruel', delta: 4 }] },
    ],
  },
  {
    id: 'supply-cache',
    category: 'military', weight: 5,
    title: 'A Cache in the Old Armoury',
    body: 'A clerk finds an old armoury chest in a forgotten storehouse. Crossbow bolts, helmet straps, three barrels of oil.',
    preconditions: { phase: 'any', minDay: 5 }, cooldownDays: 40,
    choices: [
      { label: 'Take inventory (+30 wood, +20 stone)',
        effects: [{ kind: 'wood', delta: 30 }, { kind: 'stone', delta: 20 }] },
    ],
  },
  {
    id: 'ambush-opportunity',
    category: 'military', weight: 3,
    title: 'Foragers in the Open',
    body: 'Scouts report a foraging party of besiegers a mile from the postern, lightly guarded. A quick sally could bloody them.',
    preconditions: { phase: 'siege', minDay: 45 }, cooldownDays: 25,
    choices: [
      { label: 'Sally out (+30 morale, may lose soldiers)',
        effects: [{ kind: 'morale', delta: 30 }, { kind: 'loyalty-trait', trait: 'brave', delta: 4 }] },
      { label: 'Hold the wall (no risk, no reward)', effects: [] },
    ],
  },
  {
    id: 'tunnel-collapse',
    category: 'military', weight: 3,
    title: 'A Tower Settles',
    body: 'The besiegers fired their tunnel — a tower at the south corner sinks two feet and the merlons crack.',
    preconditions: { phase: 'siege', minDay: 80 }, cooldownDays: 40,
    choices: [
      { label: 'Curse, and pay the masons (-50 stone)',
        cost: { stone: 50 }, effects: [{ kind: 'damage-random-wall', amount: 40, count: 2 }] },
      { label: 'Abandon the tower for now',
        effects: [{ kind: 'damage-random-wall', amount: 250, count: 1 }] },
    ],
  },

  // ── Political ──────────────────────────────────────────────────────────
  {
    id: 'noble-feud',
    category: 'political', weight: 5,
    title: 'Two Houses, Old Blood',
    body: 'Two noble heads come before you with drawn knives. The grudge is older than the city wall and now spills into the streets.',
    preconditions: { phase: 'any', minDay: 20 }, cooldownDays: 35,
    choices: [
      { label: 'Side with the ambitious house (+loyalty ambitious, -loyalty loyal)',
        effects: [{ kind: 'loyalty-trait', trait: 'ambitious', delta: 10 }, { kind: 'loyalty-trait', trait: 'loyal', delta: -4 }] },
      { label: 'Side with the loyal house (-loyalty ambitious, +loyalty loyal)',
        effects: [{ kind: 'loyalty-trait', trait: 'loyal', delta: 10 }, { kind: 'loyalty-trait', trait: 'ambitious', delta: -4 }] },
      { label: 'Refuse to choose (-loyalty all nobles)',
        effects: [{ kind: 'loyalty-role', role: 'noble', delta: -6 }] },
    ],
  },
  {
    id: 'religious-uprising',
    category: 'political', weight: 4,
    title: 'A Sermon Goes Too Far',
    body: 'The high priest preaches that the siege is divine punishment. Penitents march barefoot through the streets, weeping.',
    preconditions: { phase: 'any', minDay: 60 }, cooldownDays: 50,
    choices: [
      { label: 'Endorse the sermon (+loyalty pious, -loyalty ambitious)',
        effects: [{ kind: 'loyalty-trait', trait: 'pious', delta: 8 }, { kind: 'loyalty-trait', trait: 'ambitious', delta: -4 }] },
      { label: 'Silence the priest (-loyalty pious, -10 morale)',
        effects: [{ kind: 'loyalty-trait', trait: 'pious', delta: -12 }, { kind: 'morale', delta: -10 }] },
      { label: 'Build a new chapel (-40 wood, -30 stone, +15 morale)',
        cost: { wood: 40, stone: 30 }, effects: [{ kind: 'morale', delta: 15 }] },
    ],
  },
  {
    id: 'peasant-petition',
    category: 'political', weight: 5,
    title: 'A Petition From the Streets',
    body: 'A delegation of journeymen and farmwives ask for bread relief — twenty loaves a household, paid from the city stores.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 30,
    choices: [
      { label: 'Grant the bread (-90 food, +10 morale)',
        cost: { food: 90 }, effects: [{ kind: 'morale', delta: 10 }] },
      { label: 'Refuse — there isn\'t enough (-7 morale)',
        effects: [{ kind: 'morale', delta: -7 }] },
    ],
  },
  {
    id: 'festival-of-saints',
    category: 'political', weight: 4,
    title: 'The Feast of Saints',
    body: 'The priests ask for the festival as the calendar demands. Two days of bread, wine, and bonfires in the squares.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 60,
    choices: [
      { label: 'Celebrate (-50 food, -30 gold, +18 morale)',
        cost: { food: 50, gold: 30 }, effects: [{ kind: 'morale', delta: 18 }] },
      { label: 'Cancel it (-8 morale, -loyalty pious)',
        effects: [{ kind: 'morale', delta: -8 }, { kind: 'loyalty-trait', trait: 'pious', delta: -8 }] },
    ],
  },
  {
    id: 'amnesty-debate',
    category: 'political', weight: 3,
    title: 'The Prisoners in the Cells',
    body: 'The gaol is overflowing — thieves, debtors, two suspected spies. Your advisor asks what to do.',
    preconditions: { phase: 'any', minDay: 40 }, cooldownDays: 60,
    choices: [
      { label: 'Amnesty all (+5 morale, +1 peasant levy)',
        effects: [{ kind: 'morale', delta: 5 }, { kind: 'spawn-soldiers', unit: 'peasant-levy', count: 1 }] },
      { label: 'Conscript the able (+3 peasant levies, -loyalty pious)',
        effects: [{ kind: 'spawn-soldiers', unit: 'peasant-levy', count: 3, loyalty: 50 }, { kind: 'loyalty-trait', trait: 'pious', delta: -4 }] },
      { label: 'Hang them all (+loyalty cruel, -10 morale)',
        effects: [{ kind: 'loyalty-trait', trait: 'cruel', delta: 8 }, { kind: 'morale', delta: -10 }] },
    ],
  },

  // ── Weather ────────────────────────────────────────────────────────────
  {
    id: 'hard-frost',
    category: 'weather', weight: 5,
    title: 'A Killing Frost',
    body: 'Three nights of frost. The farms outside are blackened. The granary holds.',
    preconditions: { phase: 'any', minDay: 80 }, cooldownDays: 60,
    choices: [
      { label: 'Acknowledge the loss', effects: [{ kind: 'food', delta: -80 }] },
    ],
  },
  {
    id: 'flood',
    category: 'weather', weight: 4,
    title: 'The River Rises',
    body: 'The spring melt comes early and the river jumps its banks. The mill is wrecked. The besiegers are flooded too — their camp moves a half-mile back.',
    preconditions: { phase: 'any', minDay: 40 }, cooldownDays: 80,
    choices: [
      { label: 'Endure it',
        effects: [{ kind: 'food', delta: -40 }, { kind: 'morale', delta: 6 }] },
    ],
  },
  {
    id: 'plague-of-rats',
    category: 'weather', weight: 3,
    title: 'Rats in the Granary',
    body: 'A bad year for rats. The granary loses three barrels in a night.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 50,
    choices: [
      { label: 'Pay ratcatchers (-15 gold)',
        cost: { gold: 15 }, effects: [{ kind: 'food', delta: -30 }] },
      { label: 'Do nothing', effects: [{ kind: 'food', delta: -80 }] },
    ],
  },

  // ── Chained mini-storyline: The Spy Among Us ────────────────────────────
  {
    id: 'spy-bears-fruit',
    category: 'chained', weight: 0,
    followUpOnly: true,
    title: 'False Maps Bear Fruit',
    body: 'The maps you fed the spy worked. The enemy attacked the wrong tower and lost a wagon of siege gear scrambling away. The garrison is heartened.',
    choices: [
      { label: 'Drinks for the watch',
        effects: [{ kind: 'morale', delta: 12 }, { kind: 'loyalty-role', role: 'sergeant', delta: 8 }, { kind: 'wood', delta: 30 }] },
    ],
  },
  {
    id: 'noble-feud-aftermath',
    category: 'chained', weight: 0,
    followUpOnly: true,
    title: 'Blood Settles',
    body: 'Two weeks after the feud was settled, the wounded house quietly liquidates its town holdings. The treasury sees the windfall — and the noble loses friends.',
    choices: [
      { label: 'Take the gold (+120 gold, -loyalty nobles)',
        effects: [{ kind: 'gold', delta: 120 }, { kind: 'loyalty-role', role: 'noble', delta: -6 }] },
    ],
  },

  // ── Second batch: 22 more events taking the catalogue from 28 to 50 ─────

  // Economic
  {
    id: 'bumper-harvest-east',
    category: 'economic', weight: 7,
    title: 'A Bumper Harvest',
    body: 'The farmers along the eastern track bring in sheaf after sheaf. The granaries overflow. The miller sends word: more grain than he can store.',
    preconditions: { phase: 'any' }, cooldownDays: 60,
    choices: [
      { label: 'Store it all (+180 food)',
        effects: [{ kind: 'food', delta: 180 }] },
      { label: 'Sell the surplus (+80 food, +60 gold)',
        effects: [{ kind: 'food', delta: 80 }, { kind: 'gold', delta: 60 }] },
      { label: 'Feast the citizens (+100 food, +8 morale)',
        effects: [{ kind: 'food', delta: 100 }, { kind: 'morale', delta: 8 }] },
    ],
  },
  {
    id: 'grain-caravan',
    category: 'economic', weight: 6,
    title: 'A Caravan at the Gate',
    body: 'Three wagons of grain and a cold-eyed merchant who wants the going rate — double it, actually, for haste.',
    preconditions: { phase: 'any', minDay: 15 }, cooldownDays: 35,
    choices: [
      { label: 'Pay in full (-120 gold, +160 food)',
        cost: { gold: 120 }, effects: [{ kind: 'food', delta: 160 }] },
      { label: 'Haggle hard (-60 gold, +80 food, -loyalty merchants)',
        cost: { gold: 60 }, effects: [{ kind: 'food', delta: 80 }, { kind: 'loyalty-role', role: 'merchant', delta: -5 }] },
      { label: 'Turn them away (-4 morale)',
        effects: [{ kind: 'morale', delta: -4 }] },
    ],
  },
  {
    id: 'timber-contract',
    category: 'economic', weight: 6,
    title: 'Timber from the Westwood',
    body: 'A forester offers a wagonload of seasoned oak — enough to shore up any wall. He wants coin or a long-term billet.',
    preconditions: { phase: 'any' }, cooldownDays: 35,
    choices: [
      { label: 'Buy outright (-90 gold, +80 wood)',
        cost: { gold: 90 }, effects: [{ kind: 'wood', delta: 80 }] },
      { label: 'Billet him and his family (-20 food, +100 wood, -3 morale)',
        cost: { food: 20 }, effects: [{ kind: 'wood', delta: 100 }, { kind: 'morale', delta: -3 }] },
    ],
  },
  {
    id: 'quarry-collapse',
    category: 'economic', weight: 5,
    title: 'Collapse at the Quarry',
    body: 'A gallery in the south-west quarry has fallen in. Three labourers dead, the rest refuse to work until the shoring is replaced.',
    preconditions: { phase: 'any', minDay: 10 }, cooldownDays: 60,
    choices: [
      { label: 'Fund new timbers (-40 wood, -3 population)',
        cost: { wood: 40 }, effects: [{ kind: 'population', delta: -3 }] },
      { label: 'Force the men back (-8 morale, -3 population)',
        effects: [{ kind: 'morale', delta: -8 }, { kind: 'population', delta: -3 }] },
      { label: 'Abandon the gallery (-40 stone, -3 population)',
        effects: [{ kind: 'stone', delta: -40 }, { kind: 'population', delta: -3 }] },
    ],
  },
  {
    id: 'guild-strike',
    category: 'economic', weight: 5,
    title: 'The Craftsmen Down Tools',
    body: 'The craftsmen\'s guild walks out over the new taxes. Hammers silent. The barracks commander wants to know who will mend the breastplates.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 40,
    choices: [
      { label: 'Concede on the taxes (-80 gold, +6 morale)',
        cost: { gold: 80 }, effects: [{ kind: 'morale', delta: 6 }] },
      { label: 'Break the strike (-10 morale, -5 population)',
        effects: [{ kind: 'morale', delta: -10 }, { kind: 'population', delta: -5 }] },
      { label: 'Negotiate (-40 gold, +3 morale)',
        cost: { gold: 40 }, effects: [{ kind: 'morale', delta: 3 }] },
    ],
  },

  // Military
  {
    id: 'defector-at-the-gate',
    category: 'military', weight: 6,
    title: 'A Deserter at the Postern',
    body: 'A sergeant from the enemy host crawls to the gate in the small hours, bleeding and desperate. He offers numbers, formations, the names of their captains.',
    preconditions: { phase: 'siege' }, cooldownDays: 60,
    choices: [
      { label: 'Trust him; share drink (+8 morale, +loyalty sergeant)',
        effects: [{ kind: 'morale', delta: 8 }, { kind: 'loyalty-role', role: 'sergeant', delta: 6 }] },
      { label: 'Hold him in the keep (-10 food, +loyalty captain)',
        cost: { food: 10 }, effects: [{ kind: 'loyalty-role', role: 'captain', delta: 6 }] },
      { label: 'Hang him as a spy (-6 morale)',
        effects: [{ kind: 'morale', delta: -6 }] },
    ],
  },
  {
    id: 'tunnel-discovered',
    category: 'military', weight: 5,
    title: 'A Tunnel Beneath the Wall',
    body: 'The night watch finds it by candle-flame bending — a tunnel worked up under the north wall. The sappers are still at the end of it.',
    preconditions: { phase: 'siege', hasBuilding: 'wall' }, cooldownDays: 60,
    choices: [
      { label: 'Collapse it on them (-20 stone, +8 morale)',
        cost: { stone: 20 }, effects: [{ kind: 'morale', delta: 8 }] },
      { label: 'Fight them in the dark (+10 morale, -4 population)',
        effects: [{ kind: 'morale', delta: 10 }, { kind: 'population', delta: -4 }] },
      { label: 'Flood the tunnel (-30 wood)',
        cost: { wood: 30 }, effects: [{ kind: 'morale', delta: 4 }] },
    ],
  },
  {
    id: 'parley-request',
    category: 'military', weight: 5,
    title: 'A Herald Under White Cloth',
    body: 'The enemy sends a herald. His lord offers safe conduct and favourable terms — the city intact, your person honoured — if you open the gates.',
    preconditions: { phase: 'siege', minDay: 90 }, cooldownDays: 60,
    choices: [
      { label: 'Refuse him with scorn (+12 morale, -loyalty merchants)',
        effects: [{ kind: 'morale', delta: 12 }, { kind: 'loyalty-role', role: 'merchant', delta: -8 }] },
      { label: 'Send him back with gifts (-40 gold)',
        cost: { gold: 40 }, effects: [{ kind: 'loyalty-role', role: 'merchant', delta: 4 }] },
      { label: 'Delay — "we will consider"',
        effects: [{ kind: 'queue-followup', defId: 'parley-delay-reply', afterDays: 4 }] },
    ],
  },
  {
    id: 'parley-delay-reply',
    category: 'chained', weight: 0, followUpOnly: true,
    title: 'The Herald Returns',
    body: 'He will not be put off a second time. He wants an answer, or he goes back with word of weakness.',
    choices: [
      { label: 'Refuse and send him on his way (+6 morale)',
        effects: [{ kind: 'morale', delta: 6 }] },
      { label: 'Yield — surrender terms accepted',
        effects: [{ kind: 'morale', delta: -40 }, { kind: 'loyalty-all', delta: -15 }] },
    ],
  },
  {
    id: 'wall-collapse-neglect',
    category: 'military', weight: 4,
    title: 'A Section of Wall Falls',
    body: 'The south-east wall has been undermined by rain and neglect. A whole section leans outward overnight.',
    preconditions: { phase: 'any', hasBuilding: 'wall', minDay: 40 }, cooldownDays: 80,
    choices: [
      { label: 'Call out the corvée (-30 stone, -20 wood)',
        cost: { stone: 30, wood: 20 }, effects: [] },
      { label: 'Patch it with timber (-40 wood, -2 morale)',
        cost: { wood: 40 }, effects: [{ kind: 'morale', delta: -2 }] },
      { label: 'Leave it — nobody is besieging yet (-5 morale)',
        effects: [{ kind: 'damage-random-wall', amount: 25, count: 2 }, { kind: 'morale', delta: -5 }] },
    ],
  },
  {
    id: 'scouts-report',
    category: 'military', weight: 7,
    title: 'Scouts Return from the North Road',
    body: 'Three riders back from the north: campfires on the ridge. They counted two hundred, or three, or six — nobody agrees.',
    preconditions: { phase: 'preparation', minDay: 10 }, cooldownDays: 20,
    choices: [
      { label: 'Reward them (-20 gold, +5 morale)',
        cost: { gold: 20 }, effects: [{ kind: 'morale', delta: 5 }] },
      { label: 'Send them out again (-10 food)',
        cost: { food: 10 }, effects: [{ kind: 'loyalty-role', role: 'captain', delta: 3 }] },
    ],
  },
  {
    id: 'captain-wounded',
    category: 'military', weight: 4,
    title: 'The Captain is Wounded',
    body: 'A crossbow bolt from a sortie — nothing fatal, but the captain cannot ride for a fortnight. Who commands?',
    preconditions: { phase: 'siege', needsNotableRole: 'captain' }, cooldownDays: 80,
    choices: [
      { label: 'Elevate a sergeant (-5 morale, +loyalty sergeant)',
        effects: [{ kind: 'morale', delta: -5 }, { kind: 'loyalty-role', role: 'sergeant', delta: 10 }] },
      { label: 'Command yourself (-8 morale)',
        effects: [{ kind: 'morale', delta: -8 }] },
    ],
  },
  {
    id: 'volunteers-arrive',
    category: 'military', weight: 5,
    title: 'Farmers at the Gate with Pitchforks',
    body: 'A dozen farmers from the eastern orchards, come to help. Their land is already burned.',
    preconditions: { phase: 'siege' }, cooldownDays: 50,
    choices: [
      { label: 'Arm them (-15 wood, +8 levy)',
        cost: { wood: 15 }, effects: [{ kind: 'spawn-soldiers', unit: 'peasant-levy', count: 8 }] },
      { label: 'Send them home (-4 morale)',
        effects: [{ kind: 'morale', delta: -4 }] },
    ],
  },

  // Political
  {
    id: 'bastard-son',
    category: 'political', weight: 4,
    title: 'A Bastard Claims the House',
    body: 'A young man in rough traveling clothes presents himself at the gate. He bears the ring of one of the city\'s nobles — dead fifteen years. He wants recognition.',
    preconditions: { phase: 'any', minDay: 30 }, cooldownDays: 70,
    choices: [
      { label: 'Recognize the claim (+loyalty nobles, -4 morale)',
        effects: [{ kind: 'loyalty-role', role: 'noble', delta: 8 }, { kind: 'morale', delta: -4 }] },
      { label: 'Deny him (-loyalty nobles if ambitious)',
        effects: [{ kind: 'loyalty-trait', trait: 'ambitious', delta: -6 }] },
      { label: 'Give him silver and send him on (-40 gold)',
        cost: { gold: 40 }, effects: [] },
    ],
  },
  {
    id: 'priest-vision',
    category: 'political', weight: 4,
    title: 'The Priest Dreams',
    body: 'An old priest wakes shouting — a vision of a black bird above the keep, and the walls running wet. The city is listening.',
    preconditions: { phase: 'any', minDay: 20, hasBuilding: 'chapel' }, cooldownDays: 60,
    choices: [
      { label: 'Call a day of prayer (-15 food, +6 morale, +loyalty pious)',
        cost: { food: 15 }, effects: [{ kind: 'morale', delta: 6 }, { kind: 'loyalty-trait', trait: 'pious', delta: 6 }] },
      { label: 'Dismiss it as drink (-6 morale, -loyalty pious)',
        effects: [{ kind: 'morale', delta: -6 }, { kind: 'loyalty-trait', trait: 'pious', delta: -8 }] },
    ],
  },
  {
    id: 'merchant-bribe',
    category: 'political', weight: 4,
    title: 'A Bag of Silver, Quietly',
    body: 'A merchant leaves a weighted purse in the antechamber. The attendant says he asked nothing in return. The attendant is lying.',
    preconditions: { phase: 'any', needsNotableRole: 'merchant' }, cooldownDays: 60,
    choices: [
      { label: 'Keep the silver (+60 gold, -6 morale if it leaks)',
        effects: [{ kind: 'gold', delta: 60 }, { kind: 'loyalty-role', role: 'merchant', delta: 4 }] },
      { label: 'Return it publicly (+8 morale)',
        effects: [{ kind: 'morale', delta: 8 }, { kind: 'loyalty-role', role: 'merchant', delta: -6 }] },
    ],
  },
  {
    id: 'festival-petition',
    category: 'political', weight: 5,
    title: 'Petition for the Spring Festival',
    body: 'The guilds petition for the festival to go ahead despite the shadow on the north road. "A week of bells and cakes, lord. The city needs it."',
    preconditions: { phase: 'preparation', minDay: 15 }, cooldownDays: 60,
    choices: [
      { label: 'Grant it (-50 food, -30 gold, +12 morale)',
        cost: { food: 50, gold: 30 }, effects: [{ kind: 'morale', delta: 12 }] },
      { label: 'Postpone (-3 morale)',
        effects: [{ kind: 'morale', delta: -3 }] },
      { label: 'Forbid it (-8 morale, -loyalty pious)',
        effects: [{ kind: 'morale', delta: -8 }, { kind: 'loyalty-trait', trait: 'pious', delta: -6 }] },
    ],
  },

  // Weather
  {
    id: 'storm-breaks',
    category: 'weather', weight: 5,
    title: 'A Storm from the Sea',
    body: 'Three days of wind and lashing rain. Roofs tear, farmers cannot gather, and a watchtower loses its upper course.',
    preconditions: { phase: 'any', minDay: 20 }, cooldownDays: 70,
    choices: [
      { label: 'Repair with timber (-30 wood)',
        cost: { wood: 30 }, effects: [] },
      { label: 'Endure it (-20 food, -5 morale)',
        effects: [{ kind: 'food', delta: -20 }, { kind: 'morale', delta: -5 }] },
    ],
  },
  {
    id: 'early-frost',
    category: 'weather', weight: 4,
    title: 'An Early Frost',
    body: 'Winter arrives weeks early. The last of the orchard crop is on the trees, blackening.',
    preconditions: { phase: 'any', minDay: 60 }, cooldownDays: 180,
    choices: [
      { label: 'Rush the harvest (-30 gold wages, +40 food)',
        cost: { gold: 30 }, effects: [{ kind: 'food', delta: 40 }] },
      { label: 'Accept the loss (-60 food, -4 morale)',
        effects: [{ kind: 'food', delta: -60 }, { kind: 'morale', delta: -4 }] },
    ],
  },
  {
    id: 'flood-the-river',
    category: 'weather', weight: 4,
    title: 'The River is Up',
    body: 'Spring melt has the river over its banks. The bridge road is submerged. The northern slums take water.',
    preconditions: { phase: 'any', minDay: 15 }, cooldownDays: 120,
    choices: [
      { label: 'Evacuate to the city (+8 homeless, -4 morale)',
        effects: [{ kind: 'population', delta: -2 }, { kind: 'morale', delta: -4 }] },
      { label: 'Fortify the dikes (-30 stone, -20 wood)',
        cost: { stone: 30, wood: 20 }, effects: [{ kind: 'morale', delta: 3 }] },
    ],
  },

  // Chained: Prince Hostage arc (3 events)
  {
    id: 'hostage-prince-offered',
    category: 'chained', weight: 3,
    title: 'A Prince in a Grey Cloak',
    body: 'A rival lord\'s youngest son has been smuggled out of the enemy camp by a sympathetic household knight. He is here — exhausted, frightened, worth a kingdom to his father. The knight wants coin and safe passage. Then what?',
    preconditions: { phase: 'siege', minDay: 90 }, cooldownDays: 999,
    choices: [
      { label: 'Ransom him publicly (-10 food for his keeping)',
        cost: { food: 10 }, effects: [{ kind: 'queue-followup', defId: 'hostage-prince-ransom', afterDays: 12 }] },
      { label: 'Turn him away (-6 morale, -4 loyalty sergeant)',
        effects: [{ kind: 'morale', delta: -6 }, { kind: 'loyalty-role', role: 'sergeant', delta: -4 }] },
      { label: 'Kill him and send the head (+15 morale, -12 loyalty pious)',
        effects: [{ kind: 'morale', delta: 15 }, { kind: 'loyalty-trait', trait: 'pious', delta: -12 }] },
    ],
  },
  {
    id: 'hostage-prince-ransom',
    category: 'chained', weight: 0, followUpOnly: true,
    title: 'The Father Answers',
    body: 'A chest of gold and a withdrawal of the eastern wing of the enemy army. The prince goes home. The siege lightens.',
    choices: [
      { label: 'Accept the terms (+300 gold, +15 morale, enemy weakened)',
        effects: [{ kind: 'gold', delta: 300 }, { kind: 'morale', delta: 15 }] },
    ],
  },
  {
    id: 'hostage-prince-rescue',
    category: 'chained', weight: 0, followUpOnly: true,
    title: 'A Rescue in the Dark',
    body: 'A dozen enemy soldiers slip in by rope ladder. They come for the prince.',
    choices: [
      { label: 'Fight them off (+8 morale)',
        effects: [{ kind: 'spawn-enemies', enemy: 'raider', count: 4, faction: 'raiders' }, { kind: 'morale', delta: 8 }] },
    ],
  },
];

export function findEvent(id: string): EventDef | undefined {
  return EVENTS.find((e) => e.id === id);
}

export function rolledEvents(): EventDef[] {
  return EVENTS.filter((e) => !e.followUpOnly);
}

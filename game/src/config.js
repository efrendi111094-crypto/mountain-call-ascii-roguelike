// config.js — every fixed number and name in Mountain Call.
// One place holds the tuning so the rest of the game can stay about rules.

// Canvas grid: the whole pass is drawn at once, so the map reads at a glance.
export const CELL_W = 12;
export const CELL_H = 18;
export const COLS = 106; // 1280 px wide
export const ROWS = 44; // 800 px tall
export const MAP_X = 1;
export const MAP_Y = 2;
export const HUD_X = 62;
export const LOG_Y = 37;

// The pass: 9 regions in a 3x3 grid. Each region is a room; corridors join neighbours.
export const REGION_W = 18;
export const REGION_H = 10;
export const GAP = 2; // corridor gap between regions
export const MAP_W = REGION_W * 3 + GAP * 2; // 58
export const MAP_H = REGION_H * 3 + GAP * 2; // 34

export const REGIONS = [
  { name: 'Trailhead', terrain: 'pine', desc: 'where the climb begins' },
  { name: 'Pine Gate', terrain: 'pine', desc: 'tall pines, soft snow' },
  { name: 'Scree Slope', terrain: 'scree', desc: 'loose stone underfoot' },
  { name: "Hermit's Hollow", terrain: 'pine', desc: 'smoke rises from a hut' },
  { name: 'Frozen Tarn', terrain: 'ice', desc: 'a lake locked in ice' },
  { name: 'Wolf Den', terrain: 'scree', desc: 'bones picked clean' },
  { name: 'Ice Caves', terrain: 'cave', desc: 'dark as a held breath' },
  { name: 'Windy Ridge', terrain: 'wind', desc: 'the wind cuts like a knife' },
  { name: 'The Summit', terrain: 'peak', desc: 'the mountain answers' },
];

// One quest per seed, picked by seed % 3. Each names its target region.
export const QUESTS = [
  {
    id: 'relic',
    verb: 'Recover the Sun Relic',
    targetRegion: 8, // The Summit
    targetName: 'the Sun Relic',
    clue: 'the Sun Relic sleeps beneath the Summit, frozen in blue ice',
    done: 'You freed the Sun Relic from the ice.',
  },
  {
    id: 'curse',
    verb: 'Break the Frost Curse',
    targetRegion: 6, // Ice Caves
    targetName: 'the Frost Shrine',
    clue: 'the Frost Shrine waits in the Ice Caves — only a charm breaks it',
    done: 'The Frost Curse shatters like thin ice.',
  },
  {
    id: 'beast',
    verb: 'Drive out the Stone Beast',
    targetRegion: 5, // Wolf Den
    targetName: 'the Stone Beast',
    clue: 'the Stone Beast nests in the Wolf Den, old as the mountain',
    done: 'The Stone Beast is driven from the pass.',
  },
];

// 12 enemy kinds. windUp: the foe telegraphs its big hit one turn ahead —
// the ordinary encounter's real tactical choice lives in that telegraph.
export const ENEMIES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 4, dmg: 2, color: '#b8c4d4', windUp: true, windUpDmg: 4, desc: 'crouches, then lunges' },
  goat: { glyph: 'g', name: 'Mountain Goat', hp: 3, dmg: 1, color: '#d8cbb0', desc: 'charges in a straight line' },
  bandit: { glyph: 'b', name: 'Bandit', hp: 5, dmg: 2, color: '#d48a6a', desc: 'steals a ration when it hits' },
  sprite: { glyph: 's', name: 'Ice Sprite', hp: 3, dmg: 1, color: '#9fd8ff', ranged: 3, desc: 'hurls frost from afar' },
  crab: { glyph: 'c', name: 'Rock Crab', hp: 6, dmg: 1, color: '#c9a38a', desc: 'slow, armoured, stubborn' },
  owl: { glyph: 'o', name: 'Snow Owl', hp: 2, dmg: 1, color: '#f0f0e8', desc: 'dives out of the dark' },
  bat: { glyph: 'B', name: 'Cave Bat', hp: 2, dmg: 1, color: '#8a7fb8', fast: true, desc: 'moves twice a turn' },
  wraith: { glyph: 'W', name: 'Frost Wraith', hp: 5, dmg: 2, color: '#aef2e2', drain: true, desc: 'its touch drains your strength' },
  eagle: { glyph: 'E', name: 'Cliff Eagle', hp: 3, dmg: 2, color: '#e8d27a', desc: 'swoops from above' },
  troll: { glyph: 't', name: 'Stone Troll', hp: 10, dmg: 3, color: '#9aa08a', desc: 'blocks the narrow pass' },
  snake: { glyph: 'n', name: 'Snow Snake', hp: 2, dmg: 1, color: '#7ac98a', venom: true, desc: 'its bite poisons' },
  beast: { glyph: 'X', name: 'Stone Beast', hp: 12, dmg: 3, color: '#e86a5a', windUp: true, windUpDmg: 6, boss: true, desc: 'the mountain made flesh' },
};

// 18 gear kinds. Some gate danger (lantern, rope, cloak, crampons, pickaxe,
// charm); some are weapons; the rest are consumables with a key to use.
export const GEAR = {
  crampons: { glyph: 'C', name: 'Crampons', kind: 'gate', desc: 'grip the ice — no more sliding' },
  lantern: { glyph: 'L', name: 'Lantern', kind: 'gate', desc: 'lights the Ice Caves' },
  rope: { glyph: 'o', name: 'Rope', kind: 'gate', desc: 'climbs the Summit cliff' },
  cloak: { glyph: '[', name: 'Warm Cloak', kind: 'gate', desc: 'turns the Ridge wind' },
  pickaxe: { glyph: 'P', name: 'Pickaxe', kind: 'gate', desc: 'breaks the ice on the Relic' },
  charm: { glyph: '*', name: 'Sun Charm', kind: 'gate', desc: 'breaks the Frost Curse' },
  snowshoes: { glyph: 'S', name: 'Snowshoes', kind: 'passive', desc: 'deep snow costs no extra turn' },
  spikes: { glyph: '^', name: 'Climbing Spikes', kind: 'passive', desc: '+1 damage on the high ground' },
  sword: { glyph: '/', name: 'Iron Sword', kind: 'weapon', dmg: 3, desc: '+3 damage, close in' },
  bow: { glyph: ')', name: 'Hunter Bow', kind: 'weapon', dmg: 2, desc: 'press F to shoot up to 5 tiles' },
  shield: { glyph: ']', name: 'Wood Shield', kind: 'passive', desc: 'blocks 1 damage from every hit' },
  map: { glyph: 'M', name: 'Old Map', kind: 'passive', desc: 'the whole pass stays lit' },
  compass: { glyph: '+', name: 'Compass', kind: 'passive', desc: 'always points at your quest' },
  flint: { glyph: 'f', name: 'Flint', kind: 'passive', desc: 'your torch never goes out' },
  torch: { glyph: 'T', name: 'Torch', kind: 'use', key: 't', desc: 'press T: scares a wolf away' },
  herbs: { glyph: '!', name: 'Healing Herbs', kind: 'use', key: 'h', desc: 'press H: heal 5 HP' },
  antidote: { glyph: 'a', name: 'Antidote', kind: 'use', key: 'a', desc: 'press A: cures venom' },
  rations: { glyph: 'r', name: 'Rations', kind: 'use', key: 'r', desc: 'press R: heal 3 HP' },
};

export const PLAYER_MAX_HP = 20;
export const PLAYER_BASE_DMG = 1;
export const BOW_RANGE = 5;
export const VIEW_RADIUS_DARK = 3;
export const VIEW_RADIUS_LIT = 9;

// Tile glyphs on the map.
export const TILE = {
  wall: '#',
  floor: '.',
  pine: 'T',
  snow: '*',
  ice: '=',
  water: '~',
  cliff: 'A',
  rubble: '%',
  shrine: '&',
  relic: '$',
  hut: 'H',
  door: '+',
};

export const COLORS = {
  bg: '#0d1420',
  panel: '#111a2a',
  panelEdge: '#2c3d5a',
  floor: '#3a4658',
  floorDim: '#232c3d',
  wall: '#6b7a92',
  snow: '#dfe9f7',
  pine: '#5da86a',
  ice: '#9fd8ff',
  water: '#4a7fb8',
  cliff: '#c9a35a',
  rubble: '#8a7a68',
  shrine: '#aef2e2',
  relic: '#ffd94a',
  hut: '#d48a6a',
  player: '#ffd94a',
  text: '#d7e0ee',
  dim: '#7d8aa3',
  gold: '#ffd94a',
  red: '#e86a5a',
  green: '#7ac98a',
  amber: '#e8a34a',
  title: '#ffd94a',
};

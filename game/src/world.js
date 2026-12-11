// world.js — builds the seeded mountain pass: nine connected regions,
// their terrain, the gear scattered through them, the foes that guard it,
// the hermit who knows the true clue, and the quest's target.
// Also the pathfinder the foes (and the screenshot stager) walk with.

import { createRandom } from './random.js';
import { ENEMIES, GEAR, MAP_H, MAP_W, QUESTS, REGIONS, REGION_H, REGION_W, GAP, TILE } from './config.js';

export function regionOrigin(i) {
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x: col * (REGION_W + GAP), y: row * (REGION_H + GAP) };
}

export function regionAt(x, y) {
  const col = Math.floor(x / (REGION_W + GAP));
  const row = Math.floor(y / (REGION_H + GAP));
  if (col < 0 || col > 2 || row < 0 || row > 2) return -1;
  const ox = col * (REGION_W + GAP);
  const oy = row * (REGION_H + GAP);
  if (x < ox || x >= ox + REGION_W || y < oy || y >= oy + REGION_H) return -1;
  return row * 3 + col;
}

export function regionCenter(i) {
  const o = regionOrigin(i);
  return { x: o.x + Math.floor(REGION_W / 2), y: o.y + Math.floor(REGION_H / 2) };
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const quest = QUESTS[seed % QUESTS.length];
  // tiles[y][x]: { ch, color, solid, region }
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) row.push({ ch: ' ', color: '#000000', solid: true, region: -1 });
    tiles.push(row);
  }

  // Carve the nine region rooms out of the rock.
  for (let i = 0; i < 9; i++) {
    const o = regionOrigin(i);
    for (let y = o.y; y < o.y + REGION_H; y++) {
      for (let x = o.x; x < o.x + REGION_W; x++) {
        tiles[y][x] = { ch: TILE.floor, color: '#3a4658', solid: false, region: i };
      }
    }
    // Room walls: the outer ring stays rock.
    for (let x = o.x; x < o.x + REGION_W; x++) {
      tiles[o.y][x] = { ch: TILE.wall, color: '#6b7a92', solid: true, region: i };
      tiles[o.y + REGION_H - 1][x] = { ch: TILE.wall, color: '#6b7a92', solid: true, region: i };
    }
    for (let y = o.y; y < o.y + REGION_H; y++) {
      tiles[y][o.x] = { ch: TILE.wall, color: '#6b7a92', solid: true, region: i };
      tiles[y][o.x + REGION_W - 1] = { ch: TILE.wall, color: '#6b7a92', solid: true, region: i };
    }
  }

  // Corridors join neighbours (right and down), cut through the gaps.
  const corridors = [];
  function carveCorridor(x1, y1, x2, y2) {
    let x = x1;
    let y = y1;
    const path = [];
    while (x !== x2) {
      tiles[y][x] = { ch: TILE.floor, color: '#3a4658', solid: false, region: regionAt(x, y) };
      path.push({ x, y });
      x += Math.sign(x2 - x);
    }
    while (y !== y2) {
      tiles[y][x] = { ch: TILE.floor, color: '#3a4658', solid: false, region: regionAt(x, y) };
      path.push({ x, y });
      y += Math.sign(y2 - y);
    }
    tiles[y][x] = { ch: TILE.floor, color: '#3a4658', solid: false, region: regionAt(x, y) };
    path.push({ x, y });
    return path;
  }
  for (let i = 0; i < 9; i++) {
    const c = regionCenter(i);
    if (i % 3 < 2) {
      const n = regionCenter(i + 1);
      const a = { x: regionOrigin(i).x + REGION_W - 1, y: c.y };
      const b = { x: regionOrigin(i + 1).x, y: n.y };
      tiles[a.y][a.x] = { ch: TILE.door, color: '#c9a35a', solid: false, region: i };
      tiles[b.y][b.x] = { ch: TILE.door, color: '#c9a35a', solid: false, region: i + 1 };
      corridors.push(carveCorridor(a.x + 1, a.y, b.x - 1, b.y));
    }
    if (i < 6) {
      const n = regionCenter(i + 3);
      const a = { x: c.x, y: regionOrigin(i).y + REGION_H - 1 };
      const b = { x: n.x, y: regionOrigin(i + 3).y };
      tiles[a.y][a.x] = { ch: TILE.door, color: '#c9a35a', solid: false, region: i };
      tiles[b.y][b.x] = { ch: TILE.door, color: '#c9a35a', solid: false, region: i + 3 };
      corridors.push(carveCorridor(a.x, a.y + 1, b.x, b.y - 1));
    }
  }

  // Terrain dressing per region, seeded.
  const terrainByRegion = REGIONS.map((r) => r.terrain);
  for (let i = 0; i < 9; i++) {
    const o = regionOrigin(i);
    const terrain = terrainByRegion[i];
    const spots = 6 + rng.int(6);
    for (let s = 0; s < spots; s++) {
      const x = o.x + 1 + rng.int(REGION_W - 2);
      const y = o.y + 1 + rng.int(REGION_H - 2);
      const t = tiles[y][x];
      if (t.solid || t.ch !== TILE.floor) continue;
      // A region's centre stays open: the return-leg check walks through it.
      if (x === o.x + Math.floor(REGION_W / 2) && y === o.y + Math.floor(REGION_H / 2)) continue;
      if (terrain === 'pine') { t.ch = TILE.pine; t.color = '#5da86a'; }
      else if (terrain === 'scree') { t.ch = TILE.wall; t.color = '#7a7468'; t.solid = true; }
      else if (terrain === 'ice') { t.ch = TILE.ice; t.color = '#9fd8ff'; }
      else if (terrain === 'cave') { t.ch = TILE.wall; t.color = '#4a4458'; t.solid = true; }
      else if (terrain === 'wind') { t.ch = TILE.snow; t.color = '#dfe9f7'; }
      else if (terrain === 'peak') { t.ch = TILE.snow; t.color = '#eef3fb'; }
    }
    // A frozen tarn pool in region 5, a cliff ledge in region 9.
    if (i === 4) {
      for (let y = o.y + 3; y < o.y + 6; y++) {
        for (let x = o.x + 5; x < o.x + 12; x++) {
          const t = tiles[y][x];
          if (!t.solid) { t.ch = TILE.ice; t.color = '#9fd8ff'; }
        }
      }
    }
    if (i === 8) {
      for (let x = o.x + 1; x < o.x + REGION_W - 1; x++) {
        const t = tiles[o.y + 2][x];
        if (!t.solid) { t.ch = TILE.cliff; t.color = '#c9a35a'; t.solid = true; }
      }
    }
  }

  // The hermit's hut in region 4 (Hermit's Hollow), and the hermit himself.
  const hollow = regionOrigin(3);
  tiles[hollow.y + 2][hollow.x + 2] = { ch: TILE.hut, color: '#d48a6a', solid: true, region: 3 };
  tiles[hollow.y + 2][hollow.x + 3] = { ch: TILE.hut, color: '#d48a6a', solid: true, region: 3 };

  // The quest target: relic on the Summit, shrine in the Ice Caves, beast in the Wolf Den.
  let questTarget = null;
  if (quest.id === 'relic') {
    const c = regionCenter(8);
    tiles[c.y + 2][c.x] = { ch: TILE.relic, color: '#ffd94a', solid: false, region: 8 };
    questTarget = { x: c.x, y: c.y + 2, kind: 'relic' };
  } else if (quest.id === 'curse') {
    const c = regionCenter(6);
    tiles[c.y][c.x] = { ch: TILE.shrine, color: '#aef2e2', solid: false, region: 6 };
    questTarget = { x: c.x, y: c.y, kind: 'shrine' };
  }

  const world = {
    seed, rng, quest, tiles, corridors,
    items: [], // {x,y,kind}
    enemies: [], // {x,y,type,hp,maxHp,windUp,poisoned}
    hermit: { x: hollow.x + 4, y: hollow.y + 2, met: false },
    questTarget,
    changed: false, // the pass changed behind you (set on the return leg)
    storm: false,
  };

  function freeSpot(region) {
    const o = regionOrigin(region);
    for (let tries = 0; tries < 40; tries++) {
      const x = o.x + 1 + rng.int(REGION_W - 2);
      const y = o.y + 1 + rng.int(REGION_H - 2);
      const t = tiles[y][x];
      if (t.solid || t.ch !== TILE.floor) continue;
      if (world.items.some((it) => it.x === x && it.y === y)) continue;
      if (world.enemies.some((e) => e.x === x && e.y === y)) continue;
      if (questTarget && questTarget.x === x && questTarget.y === y) continue;
      return { x, y };
    }
    return null;
  }

  // Scatter the 18 gear kinds through the pass — the early regions hold the
  // tools the later regions demand, so gear shapes every decision.
  const gearOrder = [
    ['crampons', 4], ['lantern', 1], ['rope', 2], ['cloak', 5], ['pickaxe', 3],
    ['charm', 0], ['snowshoes', 1], ['spikes', 7], ['sword', 2], ['bow', 4],
    ['shield', 5], ['map', 0], ['compass', 3], ['flint', 6], ['torch', 1],
    ['herbs', 0], ['herbs', 5], ['antidote', 6], ['rations', 2], ['rations', 7],
    ['torch', 4], ['herbs', 8],
  ];
  for (const [kind, region] of gearOrder) {
    const spot = freeSpot(region);
    if (spot) world.items.push({ x: spot.x, y: spot.y, kind });
  }

  // Foes: one or two per region, seeded kinds, the boss in its lair.
  const foeTable = [
    ['goat', 'snake'], ['wolf', 'goat'], ['crab', 'goat'], ['bandit', 'owl'],
    ['sprite', 'crab'], ['wolf', 'troll'], ['bat', 'wraith'], ['eagle', 'owl'],
    ['wraith', 'sprite'],
  ];
  for (let i = 0; i < 9; i++) {
    for (const type of foeTable[i]) {
      const spot = freeSpot(i);
      if (!spot) continue;
      const def = ENEMIES[type];
      world.enemies.push({ x: spot.x, y: spot.y, type, hp: def.hp, maxHp: def.hp, windUp: false, poisoned: 0 });
    }
  }
  // Extra wanderers so ordinary encounters keep coming.
  for (let k = 0; k < 5; k++) {
    const region = 1 + rng.int(8);
    const spot = freeSpot(region);
    if (!spot) continue;
    const type = rng.pick(['wolf', 'goat', 'owl', 'bat', 'snake']);
    const def = ENEMIES[type];
    world.enemies.push({ x: spot.x, y: spot.y, type, hp: def.hp, maxHp: def.hp, windUp: false, poisoned: 0 });
  }
  if (quest.id === 'beast') {
    const c = regionCenter(5);
    const def = ENEMIES.beast;
    world.enemies.push({ x: c.x, y: c.y, type: 'beast', hp: def.hp, maxHp: def.hp, windUp: false, poisoned: 0 });
    questTarget = { x: c.x, y: c.y, kind: 'beast' };
    world.questTarget = questTarget;
  }

  return world;
}

// Breadth-first path through open tiles. Foes chase with it; the screenshot
// stager walks the player with it. Returns a list of steps, or null.
export function findPath(world, x0, y0, x1, y1) {
  const key = (x, y) => y * MAP_W + x;
  const prev = new Map();
  const seen = new Set([key(x0, y0)]);
  const queue = [{ x: x0, y: y0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === x1 && cur.y === y1) {
      const path = [];
      let k = key(x1, y1);
      let node = { x: x1, y: y1 };
      while (!(node.x === x0 && node.y === y0)) {
        path.unshift(node);
        node = prev.get(k);
        k = key(node.x, node.y);
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (seen.has(key(nx, ny))) continue;
      if (world.tiles[ny][nx].solid) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function isOpen(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  return !world.tiles[y][x].solid;
}

export function enemyAt(world, x, y) {
  return world.enemies.find((e) => e.x === x && e.y === y && e.hp > 0) ?? null;
}

export function itemAt(world, x, y) {
  return world.items.find((it) => it.x === x && it.y === y) ?? null;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
  return world.tiles[y][x];
}

// The hermit's true clue: the one hint the seed guarantees is honest.
export function hermitClue(world) {
  return `The hermit leans close: "${world.quest.clue}."`;
}

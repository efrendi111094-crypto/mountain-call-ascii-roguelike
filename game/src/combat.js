// combat.js — what a turn of fighting looks like.
// Every foe acts once a turn: it telegraphs, chases, or strikes. The wolf
// and the Stone Beast crouch first (windUp) and lunge next turn — the
// telegraph IS the tactical choice: hit it now and break the lunge, step
// aside so it whiffs, or scare it off with a torch.

import { ENEMIES, TILE, REGION_W, REGION_H } from './config.js';
import { enemyAt, findPath, isOpen, regionCenter, regionOrigin, tileAt } from './world.js';

// Every region centre reachable from the Trailhead over open tiles?
// A cliff counts as passable: a rope climbs it, so it never cuts a region off.
function allRegionsReachable(world) {
  const passable = (x, y) => {
    const t = tileAt(world, x, y);
    return !!t && (!t.solid || t.ch === TILE.cliff);
  };
  const start = regionCenter(0);
  const seen = new Set();
  const queue = [start];
  seen.add(start.y * 1000 + start.x);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!passable(nx, ny)) continue;
      const k = ny * 1000 + nx;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  for (let i = 0; i < 9; i++) {
    const c = regionCenter(i);
    if (!seen.has(c.y * 1000 + c.x)) return false;
  }
  return true;
}

export function damageToPlayer(state, amount, source) {
  let dmg = amount;
  if (state.gear.includes('shield')) dmg = Math.max(0, dmg - 1);
  state.player.hp -= dmg;
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.outcome = { won: false, cause: `slain by ${source}`, turns: state.turns, kills: state.kills };
  }
  return dmg;
}

// The player's bump attack against the foe on (x, y).
export function playerAttack(state, foe) {
  const def = ENEMIES[foe.type];
  let dmg = 1;
  if (state.gear.includes('sword')) dmg += 3;
  if (state.gear.includes('spikes') && state.player.y < 12) dmg += 1; // high ground
  foe.hp -= dmg;
  let msg = `You hit the ${def.name} for ${dmg}.`;
  if (foe.windUp) {
    foe.windUp = false;
    msg += ` Its lunge is broken!`;
  }
  if (foe.hp <= 0) {
    state.kills += 1;
    msg = `You slay the ${def.name}!`;
    if (foe.type === 'beast') {
      state.questDone = true;
      msg += ` ${state.world.quest.done} Now get back to the Trailhead!`;
      triggerReturnChange(state);
    }
    if (foe.type === 'bandit') {
      // A slain bandit drops what it stole.
      state.world.items.push({ x: foe.x, y: foe.y, kind: state.world.rng.chance(0.5) ? 'rations' : 'herbs' });
    }
  }
  state.log.push(msg);
  return msg;
}

// Shoot the bow: the nearest foe in the facing direction, up to 5 tiles.
export function playerShoot(state) {
  if (!state.gear.includes('bow')) {
    state.log.push('You have no bow. Find the Hunter Bow first.');
    return false;
  }
  const { x, y } = state.player;
  const [dx, dy] = state.facing;
  for (let d = 1; d <= 5; d++) {
    const tx = x + dx * d;
    const ty = y + dy * d;
    const t = tileAt(state.world, tx, ty);
    if (!t || t.solid) { state.log.push('Your arrow thuds into rock.'); return true; }
    const foe = enemyAt(state.world, tx, ty);
    if (foe) {
      const def = ENEMIES[foe.type];
      foe.hp -= 2;
      if (foe.windUp) foe.windUp = false;
      state.log.push(foe.hp <= 0 ? `Your arrow fells the ${def.name}!` : `Your arrow hits the ${def.name} for 2.`);
      if (foe.hp <= 0) {
        state.kills += 1;
        if (foe.type === 'beast') {
          state.questDone = true;
          state.log.push(`${state.world.quest.done} Now get back to the Trailhead!`);
          triggerReturnChange(state);
        }
      }
      return true;
    }
  }
  state.log.push('Your arrow flies into the snow. Nothing there.');
  return true;
}

// Throw a torch at an adjacent wolf: it flees two tiles and will not return.
export function playerThrowTorch(state) {
  if (!state.gear.includes('torch')) {
    state.log.push('You have no torch to throw.');
    return false;
  }
  const { x, y } = state.player;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const foe = enemyAt(state.world, x + dx, y + dy);
    if (foe && foe.type === 'wolf') {
      // The wolf bolts away from the flame.
      for (let step = 0; step < 3; step++) {
        const nx = foe.x + dx;
        const ny = foe.y + dy;
        if (!isOpen(state.world, nx, ny) || enemyAt(state.world, nx, ny)) break;
        foe.x = nx;
        foe.y = ny;
      }
      foe.windUp = false;
      state.gear.splice(state.gear.indexOf('torch'), 1);
      state.log.push('You hurl the torch — the wolf yelps and flees into the pines!');
      return true;
    }
  }
  state.log.push('No wolf close enough to scare. Save the torch.');
  return false;
}

function foeStepToward(state, foe) {
  const p = state.player;
  const path = findPath(state.world, foe.x, foe.y, p.x, p.y);
  if (!path || path.length === 0) return false;
  const step = path[0];
  if (step.x === p.x && step.y === p.y) return false; // already adjacent
  if (enemyAt(state.world, step.x, step.y)) return false;
  foe.x = step.x;
  foe.y = step.y;
  return true;
}

function foeStrike(state, foe) {
  const def = ENEMIES[foe.type];
  let dmg = def.dmg;
  if (foe.windUp) {
    dmg = def.windUpDmg;
    foe.windUp = false;
    state.log.push(`The ${def.name} LUNGES for ${dmg}!`);
  } else {
    state.log.push(`The ${def.name} hits you for ${dmg}.`);
  }
  const dealt = damageToPlayer(state, dmg, `a ${def.name}`);
  if (def.drain && state.player.hp > 0) {
    state.player.maxHp = Math.max(5, state.player.maxHp - 1);
    state.log.push('Its cold touch drains your strength! Max HP down.');
  }
  if (def.venom && state.player.hp > 0 && !state.player.poisoned) {
    state.player.poisoned = 3;
    state.log.push('Venom burns in the wound! Press A for antidote.');
  }
  if (foe.type === 'bandit' && state.gear.includes('rations')) {
    state.gear.splice(state.gear.indexOf('rations'), 1);
    state.log.push('The bandit snatches your rations!');
  }
  return dealt;
}

// One foe's turn. Called for every living foe after the player's move.
export function foeTurn(state, foe) {
  if (foe.hp <= 0 || state.outcome) return;
  const def = ENEMIES[foe.type];
  const p = state.player;
  const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);

  // The telegraph: a winding-up foe lunges if it can reach you, else waits.
  if (foe.windUp) {
    if (dist <= 2) {
      // Lunge: close the gap, then strike hard.
      const path = findPath(state.world, foe.x, foe.y, p.x, p.y);
      if (path && path.length > 1) {
        const step = path[Math.min(1, path.length - 2)];
        if (!enemyAt(state.world, step.x, step.y)) { foe.x = step.x; foe.y = step.y; }
      }
      foeStrike(state, foe);
    } else {
      state.log.push(`The ${def.name} crouches lower, watching you...`);
    }
    return;
  }

  // Ranged foe: frost from afar.
  if (def.ranged && dist <= def.ranged && dist > 1) {
    state.log.push(`The ${def.name} hurls frost at you for ${def.dmg}.`);
    damageToPlayer(state, def.dmg, `an ${def.name}`);
    return;
  }

  // Adjacent: strike — or, for the wolf and the beast, crouch first.
  if (dist === 1) {
    if (def.windUp && state.world.rng.chance(0.5)) {
      foe.windUp = true;
      state.log.push(`The ${def.name} CROUCHES — it will lunge next turn! Attack now, step aside, or throw a torch!`);
    } else {
      foeStrike(state, foe);
    }
    return;
  }

  // Otherwise close in, if you are near enough to smell.
  if (dist <= 7) {
    foeStepToward(state, foe);
    const d2 = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (d2 === 1 && def.fast) foeStrike(state, foe);
    return;
  }

  // Too far: wander.
  if (state.world.rng.chance(0.4)) {
    const [dx, dy] = state.world.rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (isOpen(state.world, nx, ny) && !enemyAt(state.world, nx, ny)) {
      foe.x = nx;
      foe.y = ny;
    }
  }
}

// The mountain answers your triumph: the pass changes behind you.
// Called once, the moment the quest is done.
export function triggerReturnChange(state) {
  const world = state.world;
  if (world.changed) return;
  world.changed = true;
  world.storm = true;
  state.log.push('THE MOUNTAIN ANSWERS: an avalanche thunders behind you! The pass has changed!');
  // Rubble blocks two corridors you came through — but never a corridor the
  // pass cannot do without: after each block, every region must still be
  // reachable from the Trailhead, or the run could never be won.
  const order = [...world.corridors.keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = world.rng.int(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const blocked = [];
  for (const ci of order) {
    if (blocked.length >= 2) break;
    const corridor = world.corridors[ci];
    const mid = corridor[Math.floor(corridor.length / 2)];
    if (!mid) continue;
    const t = world.tiles[mid.y][mid.x];
    const was = { ch: t.ch, color: t.color, solid: t.solid };
    t.ch = TILE.rubble;
    t.color = '#8a7a68';
    t.solid = true;
    if (allRegionsReachable(world)) {
      blocked.push(mid);
    } else {
      t.ch = was.ch;
      t.color = was.color;
      t.solid = was.solid;
    }
  }
  state.rubbleBlocked = blocked;
  // Fresh foes pour onto the changed pass.
  const spawnKinds = ['wolf', 'wraith', 'bat', 'bandit'];
  let spawned = 0;
  for (let i = 0; i < 4; i++) {
    const region = 3 + world.rng.int(5);
    const o = regionOrigin(region);
    for (let tries = 0; tries < 20 && spawned < 4; tries++) {
      const x = o.x + 1 + world.rng.int(16);
      const y = o.y + 1 + world.rng.int(8);
      if (!isOpen(world, x, y) || enemyAt(world, x, y)) continue;
      if (Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 4) continue;
      const type = spawnKinds[i];
      const def = ENEMIES[type];
      world.enemies.push({ x, y, type, hp: def.hp, maxHp: def.hp, windUp: false, poisoned: 0 });
      spawned++;
      break;
    }
  }
  state.log.push(`${spawned} new foes prowl the changed pass. The storm howls. Find your way home.`);
}

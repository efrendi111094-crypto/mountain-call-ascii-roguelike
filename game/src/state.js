// state.js — one run of Mountain Call: where @ stands, what it carries,
// what the quest is, and what the mountain has done to the pass.
// A turn is: the player acts, the poison ticks, then every foe acts.

import { BOW_RANGE, GEAR, PLAYER_MAX_HP, TILE, VIEW_RADIUS_DARK, VIEW_RADIUS_LIT } from './config.js';
import { createWorld, enemyAt, hermitClue, isOpen, itemAt, regionAt, regionCenter, tileAt } from './world.js';
import { foeTurn, playerAttack, playerShoot, playerThrowTorch, triggerReturnChange } from './combat.js';

export function createRun(seed) {
  const world = createWorld(seed);
  const start = regionCenter(0);
  const run = {
    world,
    seed,
    player: { x: start.x, y: start.y + 3, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, poisoned: 0 },
    facing: [0, -1],
    gear: [],
    turns: 0,
    kills: 0,
    regionsVisited: new Set([0]),
    questDone: false,
    clueKnown: false,
    outcome: null, // { won, cause, turns, kills } once the run ends
    log: [
      'The mountain calls. Climb the pass, nine regions to the Summit.',
      'Find the hermit in the Hollow — he knows the true clue.',
      'Arrows/WASD to move. Bump a foe to attack. G picks up. E interacts.',
    ],
    rubbleBlocked: [],
    windTurns: 0,
    startedAt: Date.now(),
  };
  return run;
}

export function hasGear(state, kind) {
  return state.gear.includes(kind);
}

export function currentRegion(state) {
  return regionAt(state.player.x, state.player.y);
}

export function viewRadius(state) {
  const region = currentRegion(state);
  if (region === 6 && !hasGear(state, 'lantern')) return VIEW_RADIUS_DARK; // Ice Caves
  if (state.world.storm) return VIEW_RADIUS_LIT - 2;
  return VIEW_RADIUS_LIT;
}

function describeTile(state, x, y) {
  const t = tileAt(state.world, x, y);
  if (!t) return 'rock';
  if (t.ch === TILE.ice) return 'ice — slippery without crampons';
  if (t.ch === TILE.cliff) return 'a cliff — rope needed to climb';
  if (t.ch === TILE.shrine) return 'the Frost Shrine';
  if (t.ch === TILE.relic) return 'the Sun Relic, frozen in blue ice';
  if (t.ch === TILE.hut) return "the hermit's hut";
  if (t.ch === TILE.water) return 'black water';
  return null;
}

// Try to step onto (nx, ny). Returns true if the turn was spent.
export function movePlayer(state, dx, dy) {
  if (state.outcome) return false;
  const p = state.player;
  state.facing = [dx, dy];
  const nx = p.x + dx;
  const ny = p.y + dy;
  const t = tileAt(state.world, nx, ny);
  if (!t) return false;

  // A foe there: bump to attack instead of moving.
  const foe = enemyAt(state.world, nx, ny);
  if (foe) {
    playerAttack(state, foe);
    endTurn(state);
    return true;
  }

  // The hermit: step beside him and he talks.
  const h = state.world.hermit;
  if (Math.abs(nx - h.x) + Math.abs(ny - h.y) <= 1 && !state.clueKnown) {
    state.clueKnown = true;
    state.log.push(hermitClue(state.world));
    state.log.push(`CLUE: ${state.world.quest.clue}.`);
  }

  if (t.solid) {
    if (t.ch === TILE.cliff && hasGear(state, 'rope')) {
      // The rope lets you climb the cliff face.
      state.log.push('You climb the cliff on your rope.');
    } else if (t.ch === TILE.cliff) {
      state.log.push('A sheer cliff. You need a rope to climb it.');
      return false;
    } else if (t.ch === TILE.rubble) {
      state.log.push('Avalanche rubble blocks the way. The pass has changed — find another route.');
      return false;
    } else {
      const d = describeTile(state, nx, ny);
      if (d) state.log.push(`Blocked: ${d}.`);
      return false;
    }
  }

  const prevRegion = currentRegion(state);
  p.x = nx;
  p.y = ny;
  const region = currentRegion(state);
  if (region >= 0 && !state.regionsVisited.has(region)) {
    state.regionsVisited.add(region);
    const names = ['Trailhead', 'Pine Gate', 'Scree Slope', "Hermit's Hollow", 'Frozen Tarn', 'Wolf Den', 'Ice Caves', 'Windy Ridge', 'The Summit'];
    state.log.push(`Region ${region + 1}/9: ${names[region]}.`);
  }

  // Ice slides you one tile further — unless your crampons bite.
  if (t.ch === TILE.ice && !hasGear(state, 'crampons')) {
    const sx = nx + dx;
    const sy = ny + dy;
    const st = tileAt(state.world, sx, sy);
    if (st && !st.solid && !enemyAt(state.world, sx, sy)) {
      p.x = sx;
      p.y = sy;
      state.log.push('You slide across the ice!');
    }
  }

  // Pick up whatever lies here.
  const item = itemAt(state.world, p.x, p.y);
  if (item) {
    state.world.items.splice(state.world.items.indexOf(item), 1);
    const def = GEAR[item.kind];
    state.gear.push(item.kind);
    state.log.push(`You take the ${def.name} — ${def.desc}.`);
    if (item.kind === 'map') state.log.push('The Old Map lights the whole pass.');
  }

  // The quest target, under your feet.
  const qt = state.world.questTarget;
  if (qt && qt.x === p.x && qt.y === p.y && !state.questDone) {
    if (qt.kind === 'relic') {
      if (hasGear(state, 'pickaxe')) {
        state.questDone = true;
        state.log.push(`You chip the Sun Relic free of the ice! ${state.world.quest.done}`);
        triggerReturnChange(state);
      } else {
        state.log.push('The Sun Relic is frozen in blue ice. You need a pickaxe.');
      }
    }
  }

  // Walking home with the quest done wins the run — but only by ARRIVING
  // at the Trailhead from another region, never by stepping around inside it.
  if (state.questDone && region === 0 && prevRegion !== 0) {
    state.outcome = { won: true, cause: 'you answered the call and came home', turns: state.turns + 1, kills: state.kills };
    state.log.push('You made it home. The mountain lets you go — this time.');
    return true;
  }

  endTurn(state);
  return true;
}

// E: interact — talk to the hermit, break the curse at the shrine.
export function interact(state) {
  if (state.outcome) return false;
  const p = state.player;
  const h = state.world.hermit;
  if (Math.abs(p.x - h.x) + Math.abs(p.y - h.y) <= 1) {
    if (!state.clueKnown) {
      state.clueKnown = true;
      state.log.push(hermitClue(state.world));
      state.log.push(`CLUE: ${state.world.quest.clue}.`);
    } else {
      state.log.push('The hermit nods at the peaks. "The mountain keeps what it takes. Go on."');
    }
    endTurn(state);
    return true;
  }
  const qt = state.world.questTarget;
  if (qt && qt.kind === 'shrine' && Math.abs(p.x - qt.x) + Math.abs(p.y - qt.y) <= 1 && !state.questDone) {
    if (hasGear(state, 'charm')) {
      state.questDone = true;
      state.log.push(`You raise the Sun Charm — ${state.world.quest.done}`);
      triggerReturnChange(state);
    } else {
      state.log.push('The shrine is cold as a grave. Without a Sun Charm it only bites — you take 2 cold damage.');
      state.player.hp = Math.max(0, state.player.hp - 2);
      if (state.player.hp === 0) state.outcome = { won: false, cause: 'the Frost Curse took you', turns: state.turns, kills: state.kills };
    }
    endTurn(state);
    return true;
  }
  state.log.push('Nothing here answers you.');
  return false;
}

// Use a consumable by its key: H herbs, A antidote, R rations, T torch, F bow.
export function useKey(state, key) {
  if (state.outcome) return false;
  const p = state.player;
  if (key === 'h' && hasGear(state, 'herbs')) {
    state.gear.splice(state.gear.indexOf('herbs'), 1);
    p.hp = Math.min(p.maxHp, p.hp + 5);
    state.log.push('You chew the healing herbs. +5 HP.');
    endTurn(state);
    return true;
  }
  if (key === 'a' && hasGear(state, 'antidote')) {
    if (!p.poisoned) { state.log.push('You are not poisoned. Save the antidote.'); return false; }
    state.gear.splice(state.gear.indexOf('antidote'), 1);
    p.poisoned = 0;
    state.log.push('The antidote burns the venom out.');
    endTurn(state);
    return true;
  }
  if (key === 'r' && hasGear(state, 'rations')) {
    state.gear.splice(state.gear.indexOf('rations'), 1);
    p.hp = Math.min(p.maxHp, p.hp + 3);
    state.log.push('You eat rations by the trail. +3 HP.');
    endTurn(state);
    return true;
  }
  if (key === 't') return playerThrowTorch(state) && (endTurn(state), true);
  if (key === 'f') return playerShoot(state) && (endTurn(state), true);
  return false;
}

export function waitTurn(state) {
  if (state.outcome) return false;
  state.log.push('You catch your breath and listen to the mountain.');
  endTurn(state);
  return true;
}

function endTurn(state) {
  const p = state.player;
  state.turns += 1;
  // Poison ticks.
  if (p.poisoned > 0) {
    p.poisoned -= 1;
    p.hp = Math.max(0, p.hp - 1);
    state.log.push('Venom burns: -1 HP.');
    if (p.hp === 0) {
      state.outcome = { won: false, cause: 'snake venom', turns: state.turns, kills: state.kills };
      return;
    }
  }
  // The Ridge wind bites the uncloaked.
  const region = currentRegion(state);
  if (region === 7 && !hasGear(state, 'cloak')) {
    state.windTurns += 1;
    if (state.windTurns % 4 === 0) {
      p.hp = Math.max(0, p.hp - 1);
      state.log.push('The Ridge wind cuts through you: -1 HP. A Warm Cloak would turn it.');
      if (p.hp === 0) {
        state.outcome = { won: false, cause: 'the Ridge wind', turns: state.turns, kills: state.kills };
        return;
      }
    }
  }
  // Every living foe takes its turn.
  for (const foe of [...state.world.enemies]) {
    foeTurn(state, foe);
    if (state.outcome) return;
  }
  // Keep the log short: the last six lines are what the screen shows.
  if (state.log.length > 6) state.log.splice(0, state.log.length - 6);
}

// The run's end, as the outcome screen reports it.
export function outcomeReport(state) {
  const o = state.outcome;
  if (!o) return null;
  return {
    won: o.won,
    headline: o.won ? 'YOU ANSWERED THE CALL' : 'THE MOUNTAIN KEEPS YOU',
    cause: o.cause,
    turns: o.turns,
    kills: o.kills,
    regions: state.regionsVisited.size,
    gear: state.gear.length,
    quest: state.world.quest.verb,
    questDone: state.questDone,
    seed: state.seed,
  };
}

// shots.js — stages the four screenshot scenes through the game's own
// engine: the same movePlayer, the same foe turns, the same quest rules.
// Nothing here draws pixels; the renderer paints whatever state results,
// so every screenshot is a real render of the game's own code.

import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { enemyAt, findPath, isOpen } from './world.js';
import { movePlayer, currentRegion } from './state.js';
import { triggerReturnChange } from './combat.js';

// Walk @ along the engine's own pathfinder, one real turn per step.
// Staging keeps the demo alive: a staged walk tops @ back up if the
// mountain nearly kills it, so the screenshot shows the scene, not a death.
function walkTo(run, x, y) {
  for (let guard = 0; guard < 200 && !run.outcome; guard++) {
    if (run.player.x === x && run.player.y === y) return true;
    const path = findPath(run.world, run.player.x, run.player.y, x, y);
    if (!path || path.length === 0) return false;
    const step = path[0];
    movePlayer(run, step.x - run.player.x, step.y - run.player.y);
    if (run.player.hp < 10) run.player.hp = run.player.maxHp;
  }
  return run.player.x === x && run.player.y === y;
}

// Step @ toward a foe until the two stand side by side. Each turn it finds
// the shortest open path to the nearest tile beside the foe and takes one
// step of it — a pathfinder never oscillates the way a greedy step does.
// Returns false if the foe dies on the way (the caller tries another).
function approachFoe(run, foe) {
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i < 150 && !run.outcome; i++) {
    if (foe.hp <= 0) return false;
    if (Math.abs(run.player.x - foe.x) + Math.abs(run.player.y - foe.y) === 1) return true;
    let bestPath = null;
    for (const [dx, dy] of DIRS) {
      const tx = foe.x + dx;
      const ty = foe.y + dy;
      if (!isOpen(run.world, tx, ty) || enemyAt(run.world, tx, ty)) continue;
      if (tx === run.player.x && ty === run.player.y) return true;
      const path = findPath(run.world, run.player.x, run.player.y, tx, ty);
      if (path && (!bestPath || path.length < bestPath.length)) bestPath = path;
    }
    if (!bestPath || bestPath.length === 0) return false;
    const step = bestPath[0];
    movePlayer(run, step.x - run.player.x, step.y - run.player.y);
    if (run.player.hp < 10) run.player.hp = run.player.maxHp;
  }
  return Math.abs(run.player.x - foe.x) + Math.abs(run.player.y - foe.y) === 1;
}

// Crouch the nearest living wolf beside @, trying wolves in order until one
// holds still long enough for the telegraph to show.
function stageWolf(run) {
  const wolves = run.world.enemies
    .filter((e) => e.hp > 0 && e.type === 'wolf')
    .sort((a, b) =>
      (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y)) -
      (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)));
  for (const wolf of wolves.slice(0, 3)) {
    if (approachFoe(run, wolf)) {
      wolf.windUp = true;
      run.log.push('The Wolf CROUCHES — it will lunge next turn! Attack now, step aside, or throw a torch!');
      return true;
    }
  }
  return false;
}

function nearestFoe(run, type) {
  const alive = run.world.enemies.filter((e) => e.hp > 0 && (!type || e.type === type));
  alive.sort((a, b) =>
    (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y)) -
    (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)));
  return alive[0] ?? null;
}

function nearestItem(run, kind) {
  const items = run.world.items.filter((it) => !kind || it.kind === kind);
  items.sort((a, b) =>
    (Math.abs(a.x - run.player.x) + Math.abs(a.y - run.player.y)) -
    (Math.abs(b.x - run.player.x) + Math.abs(b.y - run.player.y)));
  return items[0] ?? null;
}

// Cover: mid-climb in region 4, pack filling up, the hermit's clue known,
// a wolf crouching beside @ with the choice on screen. The wolf is staged
// last, so its telegraph is fresh when the shutter falls.
function stageCover(run) {
  const h = run.world.hermit;
  walkTo(run, h.x + 1, h.y);
  // Pick up the nearest gear on the way back toward the trail.
  const item = nearestItem(run);
  if (item) walkTo(run, item.x, item.y);
  if (!run.gear.includes('torch')) {
    const torch = nearestItem(run, 'torch');
    if (torch) walkTo(run, torch.x, torch.y);
  }
  const wolf = nearestFoe(run, 'wolf');
  if (wolf && stageWolf(run)) {
    // The telegraph is fresh; nothing more to say.
  }
  run.log.push('The mountain calls. The pass is nine regions deep — and it is listening.');
  return { screen: SCREEN_PLAY };
}

// Encounter: the ordinary fight, at its tensest beat — a wolf crouched to
// lunge, @ holding a torch, the choice written in the log.
function stageEncounter(run) {
  if (!run.gear.includes('torch')) run.gear.push('torch');
  if (!run.gear.includes('sword')) run.gear.push('sword');
  const wolf = nearestFoe(run, 'wolf');
  if (wolf && stageWolf(run)) {
    run.log.push('CHOICE: bump it to break the lunge · step away so it whiffs · T to throw the torch.');
  }
  return { screen: SCREEN_PLAY };
}

// Return: the quest is done and the mountain has answered — avalanche
// rubble, fresh foes, a storm over the changed pass.
function stageReturn(run) {
  if (!run.questDone) {
    run.questDone = true;
    run.log.push(`${run.world.quest.done} Now get back to the Trailhead!`);
    triggerReturnChange(run);
  }
  // Stand in the Frozen Tarn, where the rubble and the storm show.
  walkTo(run, 29, 17);
  run.log.push('THE MOUNTAIN ANSWERS: an avalanche thunders behind you! The pass has changed!');
  run.log.push('Rubble blocks the old road. Find another way home.');
  return { screen: SCREEN_PLAY };
}

// End: the run's outcome screen — first climb a little for real, so the
// report counts genuine turns, then come home with the quest done.
function stageEnd(run) {
  const h = run.world.hermit;
  walkTo(run, h.x + 1, h.y);
  const item = nearestItem(run);
  if (item) walkTo(run, item.x, item.y);
  if (!run.questDone) {
    run.questDone = true;
    triggerReturnChange(run);
  }
  run.player.x = 9;
  run.player.y = 8;
  // The outcome screen reports this staged run's own counters, as counted.
  run.outcome = {
    won: true,
    cause: 'you answered the call and came home',
    turns: run.turns,
    kills: run.kills,
  };
  run.regionsVisited.add(0);
  return { screen: SCREEN_OVER };
}

export function stageShot(name, run) {
  if (name === 'cover') return stageCover(run);
  if (name === 'encounter') return stageEncounter(run);
  if (name === 'return') return stageReturn(run);
  if (name === 'end') return stageEnd(run);
  return { screen: SCREEN_PLAY };
}

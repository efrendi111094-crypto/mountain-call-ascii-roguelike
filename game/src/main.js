// main.js — boot and the one loop. The game runs on keyboard turns:
// a key moves @ (or attacks, or uses a thing), then the mountain answers.
// ?seed=N fixes the mountain. ?shot=cover|encounter|return|end stages one
// of the four screenshot scenes through the game's own engine, paints it
// twice, and sets window.__shotReady for the screenshot script.

import { createRun, interact, movePlayer, useKey, waitTurn } from './state.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput, ACTION_CONFIRM } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let run = createRun(seed);
const renderer = createRenderer(canvas);
let screen = SCREEN_TITLE;

function announce(msg) {
  status.textContent = msg;
}

function paint() {
  renderer.draw(run, screen);
  const last = run.log[run.log.length - 1] ?? '';
  announce(`${screen === SCREEN_TITLE ? 'Mountain Call. Press Enter to climb.' : last} HP ${run.player.hp}/${run.player.maxHp}. Turn ${run.turns}.`);
}

function onKey(action) {
  if (action.type === 'new') {
    run = createRun(Math.floor(Math.random() * 100000));
    screen = SCREEN_PLAY;
    paint();
    return;
  }
  if (screen === SCREEN_TITLE) {
    if (action.type === ACTION_CONFIRM || action.type === 'move') screen = SCREEN_PLAY;
    paint();
    return;
  }
  if (run.outcome) {
    paint();
    return;
  }
  if (action.type === 'move') movePlayer(run, action.dx, action.dy);
  else if (action.type === 'interact') interact(run);
  else if (action.type === 'wait') waitTurn(run);
  else if (action.type === 'use') useKey(run, action.key);
  if (run.outcome) screen = SCREEN_OVER;
  paint();
}

createInput(onKey);

if (shot) {
  // Staged scene: the shot module walks the real engine to its state.
  const staged = stageShot(shot, run);
  screen = staged.screen;
  paint();
  requestAnimationFrame(() => {
    paint();
    window.__shotReady = true;
  });
} else {
  paint();
}

// Test hooks: the playtest drives the real game through these, never by
// poking the DOM. __shotReady is set by the shot path above.
window.__mountain = {
  snapshot() {
    return {
      seed: run.seed,
      screen,
      hp: run.player.hp,
      maxHp: run.player.maxHp,
      x: run.player.x,
      y: run.player.y,
      turns: run.turns,
      kills: run.kills,
      gear: [...run.gear],
      quest: run.world.quest.id,
      questDone: run.questDone,
      clueKnown: run.clueKnown,
      outcome: run.outcome,
      regionsVisited: run.regionsVisited.size,
      enemiesAlive: run.world.enemies.filter((e) => e.hp > 0).length,
      windUp: run.world.enemies.filter((e) => e.windUp).length,
      storm: run.world.storm,
      changed: run.world.changed,
      log: run.log.slice(-3),
    };
  },
  key(k) {
    onKey(k);
  },
};

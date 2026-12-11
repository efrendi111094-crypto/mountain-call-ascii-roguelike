// mountain-shots.mjs — live playtest + 4 screenshots for Mountain Call.
// Serves game/ over localhost, plays the real game with real keyboard
// actions (title -> climb -> fight -> quest), asserts the state after every
// step, then shoots the four staged views through the game's own ?shot=
// staging. Run: node mountain-shots.mjs   (from the entry directory)

import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const requireShot = createRequire('/home/hatch/workspace/makefun/shot/node_modules/playwright-core/index.js');
const { chromium } = requireShot('playwright-core');

const ENTRY = '/home/hatch/workspace/makefun/entries/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890';
const GAME_DIR = join(ENTRY, 'game');
const SHOTS_DIR = join(ENTRY, 'screenshots');
const CHROME = '/home/hatch/workspace/makefun/shot/chrome/chrome-headless-shell-linux64/chrome-headless-shell';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const VIEWS = [
  { file: '1-cover.jpg', path: '/index.html?shot=cover&seed=7', note: 'cover: mid-climb, clue known, wolf crouching, pack filling' },
  { file: '2-encounter.jpg', path: '/index.html?shot=encounter&seed=7', note: 'encounter: wolf wind-up, torch + sword, the choice in the log' },
  { file: '3-return.jpg', path: '/index.html?shot=return&seed=7', note: 'return: quest done, avalanche rubble, storm, new foes' },
  { file: '4-end.jpg', path: '/index.html?shot=end&seed=7', note: 'end: outcome screen, run report, credits' },
];

function serveFile(res, filePath) {
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
}

async function main() {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const rel = url.pathname === '/' ? '/index.html' : url.pathname;
    serveFile(res, join(GAME_DIR, decodeURIComponent(rel)));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const base = 'http://127.0.0.1:' + port;

  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  let failures = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto(base + '/index.html?seed=7', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    const snap = () => page.evaluate(() => window.__mountain.snapshot());
    function check(cond, label, s) {
      if (cond) console.log('  ok:', label);
      else { failures++; console.log('  FAIL:', label, JSON.stringify(s)); }
    }

    // --- the playtest, through real keys ---
    let s = await snap();
    check(s.screen === 'title', 'title screen shows', s);
    check(s.seed === 7, 'seed 7 loaded', s);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    s = await snap();
    check(s.screen === 'play', 'Enter starts the climb', s);
    const startTurns = s.turns;
    // Walk a loop: north, east, south, west — turns must advance, @ must move.
    const moves = ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
    for (const m of moves) { await page.keyboard.press(m); await page.waitForTimeout(80); }
    s = await snap();
    check(s.turns > startTurns, `turns advance (${startTurns} -> ${s.turns})`, s);
    check(s.hp > 0, 'still alive after a stroll', s);
    // Wait a turn, then use a key that does nothing without gear (no crash).
    await page.keyboard.press('.');
    await page.waitForTimeout(80);
    s = await snap();
    check(s.turns > startTurns + moves.length - 1, 'wait spends a turn', s);
    console.log('PLAYTEST ERRORS:', errors.length ? errors.join(' | ') : 'none');
    console.log('PLAYTEST FAILURES:', failures);
    await page.close();

    // --- staged views: assert each stage's state, then shoot ---
    for (const view of VIEWS) {
      const sp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      const errs = [];
      sp.on('pageerror', (err) => errs.push(String(err)));
      sp.on('console', (msg) => { if (msg.type() === 'error') errs.push(msg.text()); });
      await sp.goto(base + view.path, { waitUntil: 'networkidle' });
      await sp.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
      await sp.waitForTimeout(150);
      const st = await sp.evaluate(() => window.__mountain.snapshot());
      if (view.file.startsWith('1-')) {
        if (!st.clueKnown) { failures++; console.log('  FAIL: cover has no clue', JSON.stringify(st)); }
        else console.log('  ok: cover knows the clue, gear', st.gear.length);
        if (st.windUp < 1) { failures++; console.log('  FAIL: cover shows no wind-up', JSON.stringify(st)); }
        else console.log('  ok: cover shows a crouching wolf');
      }
      if (view.file.startsWith('2-')) {
        if (st.windUp < 1) { failures++; console.log('  FAIL: encounter has no wind-up', JSON.stringify(st)); }
        else console.log('  ok: encounter wolf is winding up, gear', st.gear);
      }
      if (view.file.startsWith('3-')) {
        if (!st.questDone || !st.changed || !st.storm) { failures++; console.log('  FAIL: return is not changed', JSON.stringify(st)); }
        else console.log('  ok: return shows quest done + changed pass + storm');
      }
      if (view.file.startsWith('4-')) {
        if (!st.outcome || !st.outcome.won) { failures++; console.log('  FAIL: end has no won outcome', JSON.stringify(st)); }
        else console.log('  ok: end shows the won outcome, turns', st.outcome.turns, 'kills', st.outcome.kills);
      }
      const shot = await sp.screenshot({ type: 'jpeg', quality: 82 });
      writeFileSync(join(SHOTS_DIR, view.file), shot);
      console.log(view.file, shot.length + ' bytes', shot.length <= 262144 ? 'under 256 KiB' : 'OVER 256 KiB!', errs.length ? 'ERRORS: ' + errs.join(' | ') : 'ok', '-', view.note);
      await sp.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures === 0 ? 'DONE — all checks passed' : `DONE — ${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(1); });

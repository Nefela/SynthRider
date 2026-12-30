import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/lib/node_modules/playwright');

const SHOTS = new URL('./shots/', import.meta.url).pathname;
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
};

const browser = await chromium.launch({
  executablePath: '/opt/playwright-browsers/chromium-1187/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));

await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });
await page.click('#boot');
await page.waitForTimeout(200);

// --- joystick zone + multi-touch nitro ---
await page.click('#btn-start');
await page.waitForTimeout(300);
await page.mouse.move(200, 100);
await page.mouse.down();
await page.waitForTimeout(100);
const topZone = await page.evaluate(() => window.__game.game.input.axis);
const joyTop = await page.evaluate(() => document.getElementById('joystick').classList.contains('hidden'));
check('top third ignores steering', topZone === 0 && joyTop === true);
await page.mouse.up();
await page.mouse.move(200, 760);
await page.mouse.down();
await page.waitForTimeout(100);
const joyOn = await page.evaluate(() => !document.getElementById('joystick').classList.contains('hidden'));
check('joystick appears in bottom third', joyOn);
await page.mouse.move(260, 760);
await page.waitForTimeout(100);
const axisRight = await page.evaluate(() => window.__game.game.input.axis);
check('joystick drag steers right', axisRight > 0.3, `axis=${axisRight.toFixed(2)}`);
await page.evaluate(() => { window.__game.game.nitro = 1; });
await page.evaluate(() => {
  document.getElementById('btn-nitro').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 99, bubbles: true }));
});
await page.waitForTimeout(150);
const multi = await page.evaluate(() => ({ nitro: window.__game.game.nitroActive, axis: window.__game.game.input.axis }));
check('nitro + joystick multi-touch keeps steering', multi.nitro === true && multi.axis > 0.3, JSON.stringify(multi));
await page.mouse.up();
await page.evaluate(() => window.__game.game.quit());
await page.waitForTimeout(200);

// --- autopilot drive to first checkpoint (up to 2 attempts, random traffic) ---
await page.evaluate(() => {
  const g = window.__game.game;
  const inp = window.__game.input;
  const lanes = [-3.2, 0, 3.2];
  const half = (c) => (c.w + 1.9) / 2 + 0.5;
  const nearestAhead = (cand) => {
    let m = Infinity;
    for (const c of g.traffic.cars) {
      if (Math.abs(c.x - cand) < half(c) && c.z > -5) m = Math.min(m, c.z);
    }
    return m;
  };
  const sideClear = (cand) => !g.traffic.cars.some((c) => c.z > -10 && c.z < 25 && Math.abs(c.x - cand) < half(c));
  window.__t = 0;
  window.__bot = setInterval(() => {
    if (g.phase !== 'running') return;
    const cur = lanes.reduce((a, b) => (Math.abs(b - g.playerX) < Math.abs(a - g.playerX) ? b : a));
    const curNa = nearestAhead(cur);
    if (curNa < 70) {
      let best = cur;
      let bv = curNa;
      for (const l of lanes) {
        if (!sideClear(l)) continue;
        const v = nearestAhead(l);
        if (v > bv + 10) { bv = v; best = l; }
      }
      window.__t = best;
    } else if (sideClear(window.__t)) {
      // keep committed target
    } else {
      window.__t = cur;
    }
    inp.state.axis = Math.max(-1, Math.min(1, (window.__t - g.playerX) / 2));
  }, 30);
});
let reached = false;
let liveVolts = 0;
for (let attempt = 0; attempt < 2 && !reached; attempt++) {
  if (attempt === 0) await page.click('#btn-start');
  else await page.click('#btn-retry');
  await page.waitForTimeout(300);
  for (let i = 0; i < 160; i++) {
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => ({
      phase: window.__game.game.phase,
      volts: window.__game.game.economy.pendingVolts(window.__game.game.voltRate()),
    }));
    liveVolts = Math.max(liveVolts, st.volts);
    if (st.phase === 'checkpoint') { reached = true; break; }
    if (st.phase === 'crashing' || st.phase === 'results') break;
  }
}
await page.evaluate(() => clearInterval(window.__bot));
check('autopilot reaches first checkpoint', reached);
check('volts accumulate live during run', liveVolts > 0, `volts=${liveVolts}`);
await page.screenshot({ path: SHOTS + '20-autopilot-checkpoint.png' });
if (reached) {
  await page.click('#btn-bank');
  await page.waitForTimeout(300);
}
const ghostSaved = await page.evaluate(() => !!window.__game.game.save.ghost);
check('ghost recorded from run', ghostSaved);

// --- ghost mode ---
await page.click('#btn-menu');
await page.waitForTimeout(150);
await page.click('#btn-ghost');
await page.waitForTimeout(600);
const ghostMode = await page.evaluate(() => ({ ghost: window.__game.game.ghost, samples: (window.__game.game.ghostSamples || []).length }));
check('ghost mode replays previous run', ghostMode.ghost === true && ghostMode.samples > 10, JSON.stringify(ghostMode));
await page.screenshot({ path: SHOTS + '21-ghost.png' });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

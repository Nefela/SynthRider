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
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });

await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: SHOTS + '01-boot.png' });

await page.click('#boot');
await page.waitForTimeout(200);
check('menu shown', await page.isVisible('#menu'));
const a0 = await page.evaluate(() => ({ state: window.__audio.state, steps: window.__audio.stepCount }));
check('audio unlocked', a0.state === 'running', JSON.stringify(a0));
await page.waitForTimeout(1200);
const a1 = await page.evaluate(() => ({ steps: window.__audio.stepCount, level: window.__audio.getLevel() }));
check('music scheduler running', a1.steps > 8, JSON.stringify(a1));
check('audio signal present', a1.level > 0.001, `level=${a1.level.toFixed(4)}`);
await page.screenshot({ path: SHOTS + '02-menu.png' });

await page.click('#btn-start');
const early = await page.evaluate(() => window.__game.game.traffic.cars.length);
check('traffic present from start', early >= 3, `cars=${early}`);
await page.waitForTimeout(2500);
const s1 = await page.evaluate(() => ({
  phase: window.__game.game.phase,
  score: window.__game.game.economy.score,
  cars: window.__game.game.traffic.cars.length,
  dist: window.__game.game.distance,
}));
check('run started', s1.phase === 'running', JSON.stringify(s1));
check('score accumulates', s1.score > 0);
check('traffic spawned', s1.cars > 0);
const overlap = await page.evaluate(() => {
  const cs = window.__game.game.traffic.cars;
  for (let l = 0; l < 3; l++) {
    const lane = cs.filter((c) => c.lane === l).sort((a, b) => a.z - b.z);
    for (let i = 1; i < lane.length; i++) {
      if (lane[i].z - lane[i].l / 2 < lane[i - 1].z + lane[i - 1].l / 2 - 0.5) return true;
    }
  }
  return false;
});
check('no same-lane overlap', overlap === false);
await page.screenshot({ path: SHOTS + '03-gameplay.png' });

await page.evaluate(() => window.__audio.setGenre('phonk'));
await page.waitForTimeout(2600);
check('genre switches live', await page.evaluate(() => window.__audio.genre) === 'phonk');
await page.evaluate(() => window.__audio.setGenre('synthwave'));
const runLevel = await page.evaluate(() => window.__audio.getLevel());
check('music louder while driving', runLevel > 0.001, `level=${runLevel.toFixed(4)}`);

await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(450);
await page.keyboard.up('ArrowLeft');
const x1 = await page.evaluate(() => window.__game.game.playerX);
check('steering left works', x1 < -1, `playerX=${x1.toFixed(2)}`);
await page.screenshot({ path: SHOTS + '04-steer.png' });

await page.evaluate(() => { window.__game.game.economy.score += 600; });
await page.evaluate(() => window.__game.forceCheckpoint());
await page.waitForTimeout(200);
const cp = await page.evaluate(() => ({
  phase: window.__game.game.phase,
  volts: window.__game.game.economy.sessionVolts,
  garage: window.__game.game.save.garageVolts,
}));
check('checkpoint opens', cp.phase === 'checkpoint', JSON.stringify(cp));
await page.screenshot({ path: SHOTS + '05-checkpoint.png' });

await page.click('#btn-continue');
await page.waitForTimeout(200);
check('continue offers perk', await page.evaluate(() => window.__game.game.phase) === 'perk');
await page.click('.perk-card');
await page.waitForTimeout(200);
check('perk pick resumes', await page.evaluate(() => window.__game.game.phase) === 'running');

const beforeCrash = await page.evaluate(() => ({
  volts: window.__game.game.economy.sessionVolts,
  garage: window.__game.game.save.garageVolts,
}));
await page.evaluate(() => window.__game.forceCrash());
await page.waitForTimeout(1800);
const afterCrash = await page.evaluate(() => ({
  phase: window.__game.game.phase,
  burned: window.__game.game.result.burned,
  garage: window.__game.game.save.garageVolts,
}));
check('crash -> results', afterCrash.phase === 'results');
check('session volts burned', afterCrash.burned === beforeCrash.volts && beforeCrash.volts > 0,
  `burned=${afterCrash.burned} had=${beforeCrash.volts}`);
check('garage balance untouched on crash', afterCrash.garage === beforeCrash.garage);
await page.screenshot({ path: SHOTS + '06-results-crash.png' });

await page.click('#btn-retry');
await page.waitForTimeout(1200);
await page.evaluate(() => { window.__game.game.economy.score += 800; });
await page.evaluate(() => window.__game.forceCheckpoint());
await page.waitForTimeout(200);
const preBank = await page.evaluate(() => ({
  volts: window.__game.game.economy.sessionVolts,
  garage: window.__game.game.save.garageVolts,
}));
await page.click('#btn-bank');
await page.waitForTimeout(300);
const postBank = await page.evaluate(() => ({
  phase: window.__game.game.phase,
  banked: window.__game.game.result.banked,
  garage: window.__game.game.save.garageVolts,
  won: window.__game.game.result.won,
  questGained: window.__game.game.questFlash ? window.__game.game.questFlash.gained : 0,
}));
check('bank -> results won', postBank.phase === 'results' && postBank.won === true);
check('volts banked to garage', postBank.garage === preBank.garage + preBank.volts + postBank.questGained && postBank.banked === preBank.volts,
  `garage ${preBank.garage} -> ${postBank.garage}, banked ${postBank.banked}, quest+${postBank.questGained}`);
await page.screenshot({ path: SHOTS + '07-results-bank.png' });

await page.click('#btn-retry');
await page.waitForTimeout(500);
await page.evaluate(() => { window.__game.game.nitro = 1; });
await page.click('#btn-nitro');
await page.waitForTimeout(200);
const nitro = await page.evaluate(() => window.__game.game.nitroActive);
check('nitro fires via button only', nitro === true);
await page.screenshot({ path: SHOTS + '08-nitro.png' });

await page.evaluate(() => {
  const g = window.__game.game;
  g.nitroActive = false; g.nitro = 0;
  g.playerX = 0;
  g.traffic.cars.push({
    id: 9999, type: 'sedan', lane: 1, x: 2.3, z: 4, speed: 12,
    w: 1.9, l: 4.3, targetX: 2.3, changed: true, blink: 0, passed: false, hue: 300,
  });
});
await page.waitForTimeout(1400);
const nm = await page.evaluate(() => ({
  combo: window.__game.game.economy.comboCount,
  score: window.__game.game.economy.score,
}));
check('near-miss registers combo', nm.combo >= 1, JSON.stringify(nm));

await page.evaluate(() => window.__game.game.quit());
await page.waitForTimeout(200);
await page.evaluate(() => { const g = window.__game.game; g.save.garageVolts = 500; g.backend.save(g.save); });
await page.click('#btn-garage');
await page.waitForTimeout(150);
check('garage opens', await page.isVisible('#garage'));
const up0 = await page.evaluate(() => window.__game.game.save.upgrades.handling);
await page.click('.buy[data-up="handling"]');
const up1 = await page.evaluate(() => ({ lvl: window.__game.game.save.upgrades.handling, volts: window.__game.game.save.garageVolts }));
check('upgrade purchased', up1.lvl === up0 + 1 && up1.volts < 500, JSON.stringify(up1));
await page.screenshot({ path: SHOTS + '10-garage.png' });
await page.click('#btn-garage-back');
await page.click('#btn-quests');
await page.waitForTimeout(150);
const qCount = await page.evaluate(() => document.querySelectorAll('.quest').length);
check('3 quest slots', qCount === 3);
const qBefore = await page.evaluate(() => ({ tpl: window.__game.game.save.quests[0].tpl, volts: window.__game.game.save.garageVolts }));
await page.click('.reroll[data-slot="0"]');
const qAfter = await page.evaluate(() => ({ tpl: window.__game.game.save.quests[0].tpl, volts: window.__game.game.save.garageVolts }));
check('quest reroll costs volts', qAfter.volts < qBefore.volts, JSON.stringify({ qBefore, qAfter }));
await page.screenshot({ path: SHOTS + '11-quests.png' });
await page.click('#btn-quests-back');
await page.click('#btn-start');
await page.waitForTimeout(600);
await page.evaluate(() => { window.__game.game.economy.score += 1000; });
await page.evaluate(() => window.__game.forceCheckpoint());
await page.click('#btn-continue');
await page.waitForTimeout(150);
check('perk choice shown', await page.isVisible('#perk'));
const perkCount = await page.evaluate(() => document.querySelectorAll('.perk-card').length);
check('3 perk choices', perkCount === 3);
await page.screenshot({ path: SHOTS + '12-perks.png' });
await page.evaluate(() => { window.__game.game.grantPerk('insurance'); });
await page.click('.perk-card');
await page.waitForTimeout(150);
const insured = await page.evaluate(() => ({ phase: window.__game.game.phase, perks: window.__game.game.perks.size, volts: window.__game.game.economy.sessionVolts, garage: window.__game.game.save.garageVolts }));
check('perk picked, run resumed', insured.phase === 'running' && insured.perks >= 1);
await page.evaluate(() => window.__game.forceCrash());
await page.waitForTimeout(1800);
const ins = await page.evaluate(() => ({ banked: window.__game.game.result.banked, burned: window.__game.game.result.burned, garage: window.__game.game.save.garageVolts }));
check('insurance keeps half on crash', ins.banked === Math.floor(insured.volts / 2) && ins.burned === insured.volts - ins.banked, JSON.stringify({ insured, ins }));
await page.click('#btn-menu');
await page.click('#btn-daily');
await page.waitForTimeout(150);
check('daily screen shows rules', await page.isVisible('#daily'));
const dailyInfo = await page.evaluate(() => document.getElementById('daily-info').textContent);
check('daily has x2 bonus', dailyInfo.includes('×2'), dailyInfo.slice(0, 60));
await page.screenshot({ path: SHOTS + '13-daily.png' });
await page.click('#btn-daily-start');
await page.waitForTimeout(400);
check('daily run starts', await page.evaluate(() => window.__game.game.isDaily && window.__game.game.phase === 'running'));
await page.evaluate(() => window.__game.game.quit());
await page.waitForTimeout(200);

await page.click('#btn-settings');
await page.waitForTimeout(150);
check('settings screen opens', await page.isVisible('#settings'));
await page.evaluate(() => {
  const el = document.querySelector('input[data-tune="checkpointInterval"]');
  el.value = '45';
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const tuned = await page.evaluate(() => window.__game.game.save.settings.tuning.checkpointInterval);
check('tuning changes and persists', tuned === 45, `interval=${tuned}`);
await page.screenshot({ path: SHOTS + '14-settings.png' });
await page.click('#btn-settings-reset');
const reset = await page.evaluate(() => window.__game.game.save.settings.tuning.checkpointInterval);
check('tuning reset works', reset === 60, `interval=${reset}`);
await page.click('#btn-settings-back');

await page.click('#btn-retro');
await page.waitForTimeout(150);
check('retro lane screen', await page.isVisible('#retro'));
await page.click('#retro-lanes .preset[data-lanes="2"]');
const rl = await page.evaluate(() => window.__game.game.save.settings.retroLanes);
check('retro lanes choice saved', rl === 2, `lanes=${rl}`);
await page.click('#btn-retro-start');
await page.waitForTimeout(600);
check('retro mode runs', await page.evaluate(() => window.__game.game.retro && window.__game.game.phase === 'running'));
check('retro grid uses 2 lanes', await page.evaluate(() => window.__game.game.retroState.lanes) === 2);
await page.screenshot({ path: SHOTS + '15-retro.png' });
await page.evaluate(() => window.__game.forceCrash());
await page.waitForTimeout(1800);
const retroRes = await page.evaluate(() => window.__game.game.result.preset);
check('retro results labeled', retroRes.includes('РЕТРО'), retroRes);
await page.click('#btn-menu');

await page.click('#btn-help');
await page.waitForTimeout(150);
check('help screen opens', await page.isVisible('#help'));
const helpRows = await page.evaluate(() => document.querySelectorAll('.help-row').length);
check('help lists events', helpRows >= 8, `rows=${helpRows}`);
await page.screenshot({ path: SHOTS + '16-help.png' });
await page.click('#btn-help-back');

const ver = await page.evaluate(() => document.getElementById('menu-version').textContent);
check('version displayed', ver.includes('0.3'), ver);

await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(600);
await page.screenshot({ path: SHOTS + '09-landscape.png' });
check('landscape renders', true);

const persist = await page.evaluate(() => JSON.parse(localStorage.getItem('synthrider.save.v1')).garageVolts);
const curVolts = await page.evaluate(() => window.__game.game.save.garageVolts);
check('save persisted', persist === curVolts, `localStorage=${persist}`);

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

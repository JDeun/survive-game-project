import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { campaign } from '../src/simulation/campaign.mjs';
import { nextChoice } from './campaign-route.mjs';

const port = 4189;
const url = 'http://127.0.0.1:' + port + '/';
const server = spawn(process.execPath, [fileURLToPath(new URL('../prototype/server.mjs', import.meta.url))],
  { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
const checks = [], errors = [];
function check(condition, name) { assert.ok(condition, name); checks.push(name); }
let browser;
try {
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => { throw Error('Local server failed'); })]);
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  let accept = true;
  page.on('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
  const key = id => page.locator('[data-key="' + id + '"]');
  const click = id => key(id).click();
  const text = async selector => (await page.locator(selector).innerText()).trim();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const begin = async () => {
    await click('prepare');
    await page.locator('[name=seed]').fill('2026');
    await page.locator('button[type=submit]').click();
  };
  await page.goto(url);
  check(await text('h1') === "'Til When?" && await fits(), 'mobile campaign title screen');
  await click('guide');
  check((await text('h1')).includes('하루'), 'Korean play instructions');
  await click('home');
  await click('sound');
  await begin();
  check(await fits() && (await text('.clock')).includes('18:00'), 'prepared at home at 18:00');
  await click('do:search');
  await click('do:relocate_asset:scissors:1');
  await click('tab:bag');
  check((await text('.inventory')).includes('가위'), 'search and collect a finite item');
  await click('do:radio:A');
  await click('tab:log');
  check((await text('.contents')).includes('조직적인'), 'issued report in received records');
  await click('tab:move');
  await click('do:walk:G');
  await click('do:access_or_return');
  await click('tab:people');
  await click('do:contact:N04');
  check((await text('.result')).includes('한수진') && await fits(), 'neighbor template and mobile layout');
  const position = await text('.clock');
  await page.reload();
  await click('continue');
  check((await text('.location')).includes('지원 회관') && position === await text('.clock'), 'reload preserves time and location');
  accept = false;
  await click('do:abandon');
  check(await text('.clock') === position, 'cancelling abandonment is inert');
  accept = true;
  await click('do:abandon');
  check((await text('h1')).includes('ABANDONED'), 'terminal abandonment receipt');
  await click('home');
  await begin();
  for (let i = 0; i < 8 && await key('do:abandon').count(); i++)
    await click(await key('do:pass').count() ? 'do:pass' : 'do:sleep:12');
  check((await text('h1')).includes('DEAD'), 'no food or water ends the run');

  await click('home');
  await begin();
  for (const key of ['do:sleep:12', 'do:sleep:4', 'tab:move', 'do:walk:G', 'tab:move', 'do:walk:C',
    'do:access_or_return', 'tab:people', 'do:contact:N03', 'do:offer:1', 'do:wait:trade', 'do:barter:997'])
    await click(key);
  check((await text('.carry')).includes('생수 1병 · 건조식 3팩'), 'accepted offer and atomic trade at the shop');
  await page.setViewportSize({ width: 1280, height: 820 });
  await click('home');
  await begin();
  let state = campaign.prepare({ seed: 2026 });
  // Issue the entire route via real UI controls, never injected state or save edits.
  const tabs = { body: 'body', place: 'body', stock: 'stock', bag: 'bag', move: 'move' };
  let road;
  while (!state.outcome && state.journal.length < 650) {
    const v = campaign.view(state), id = nextChoice(v);
    const a = v.actions.find(action => action.id === id);
    // Keep the final morning open in a second tab to take the road instead of sleeping.
    if (state.t + a.minutes >= 80640) {
      road = await context.newPage();
      road.setDefaultTimeout(4000);
      road.on('pageerror', error => errors.push(error.message));
      await road.goto(url);
      await road.locator('[data-key=continue]').click();
      await road.locator('[data-key=sound]').click();
    }
    if (!await key('do:' + id).count()) await click('tab:' + tabs[a.group]);
    await click('do:' + id);
    state = campaign.dispatch(state, id).state;
    if (state.journal.length === 225) {
      await page.reload();
      await click('continue');
      check(await fits(), 'desktop resume midway through the campaign');
    }
  }
  check((await text('h1')).includes('SURVIVED'), '56-day campaign via browser actions');
  await page.locator('summary').first().click();
  check((await text('details[open]')).includes('56일') && await fits(), 'elapsed time on the survival receipt');
  await page.reload();
  await click('continue');
  check((await text('h1')).includes('SURVIVED'), 'closed receipt survives reload');
  for (const key of ['do:sleep:8', 'do:wait:15', 'tab:move', 'do:walk:H4'])
    await road.locator('[data-key="' + key + '"]').click();
  check((await road.locator('h1').innerText()).includes('SURVIVED_IN_TRANSIT'), 'survived on the road before reaching H4');
  await road.locator('summary').first().click();
  check((await road.locator('details[open]').innerText()).includes('방향으로 이동 중'), 'in-transit receipt does not imply arrival');
  assert.deepEqual(errors, []);
  checks.push('no page or asset errors');
  console.log(JSON.stringify({ checkCount: checks.length, checks, turns: state.journal.length }, null, 2));
} finally {
  if (browser) await browser.close();
  server.kill();
}

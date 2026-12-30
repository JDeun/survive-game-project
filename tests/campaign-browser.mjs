import assert from 'node:assert/strict';
import { browserSession } from './browser-session.mjs';
import { artwork, peopleArtwork, portraitArtwork, itemArtwork, vehicleArtwork, glyphArtwork,
  markerArtwork, facility, endingArtwork, placeVariants } from '../prototype/artwork.mjs';
import { audioFiles } from '../prototype/audio.mjs';
import { defaultPrep, items, places } from '../src/simulation/district.mjs';
import { campaign } from '../src/simulation/campaign.mjs';
import { nextChoice } from './campaign-route.mjs';

const { context, close, url } = await browserSession(4189, { width: 390, height: 844 });
const checks = [], errors = [];
function check(condition, name) { assert.ok(condition, name); checks.push(name); }
try {
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
  // Observe real playback, including detached Audio elements, without faking browser policy or media decoding.
  await page.addInitScript(() => {
    window.played = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.played.push(this);
      return play.call(this);
    };
  });
  const hearLoop = role => page.waitForFunction(src => {
    const active = window.played.filter(a => a.loop && !a.paused);
    return active.length === 1 && active[0].getAttribute('src') === src && active[0].currentTime > 0;
  }, audioFiles[role]);
  const heardCue = role => page.waitForFunction(src =>
    window.played.some(a => !a.loop && a.getAttribute('src') === src && a.currentTime > 0), audioFiles[role]);
  let accept = true;
  page.on('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
  const key = id => page.locator('[data-key="' + id + '"]');
  const click = id => key(id).click();
  const text = async selector => (await page.locator(selector).innerText()).trim();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth &&
    [...document.querySelectorAll('.contents')].every(el => el.scrollWidth <= el.clientWidth));
  const showsImage = async (img, expected) => {
    return await img.evaluate(async (image, { src, alt }) => {
      await image.decode();
      return image.getAttribute('src') === src && image.alt === alt && getComputedStyle(image).imageRendering === 'pixelated';
    }, expected) && await img.isVisible();
  };
  const showsArt = async id => {
    if (id === 'title') return showsImage(page.locator('.cover img'), artwork.title);
    const hour = Number((await text('.clock strong')).split(':')[0]);
    const variant = (await text('.clock')).includes('호우') ? 'rain' :
      hour < 6 || hour >= 19 ? 'night' : hour === 6 || hour === 18 ? 'dusk' : '';
    return showsImage(page.locator('.scene img'), variant ? placeVariants[id + '-' + variant] : artwork[id]);
  };
  const showsEnding = (id, target = page) => showsImage(target.locator('.endingScene img'), endingArtwork[id]);
  const checkItems = async (selector, ids) => {
    for (const id of ids) {
      const row = page.locator(selector).filter({ hasText: items[id].name });
      assert.ok(await showsImage(row.locator('img'), itemArtwork[id]), selector + ' ' + id);
    }
    assert.ok(await fits(), selector);
  };
  const begin = async (seed = '2026') => {
    await click('prepare');
    await checkItems('.preparation .line', Object.keys(defaultPrep));
    await page.locator('[name=seed]').fill(seed);
    await page.locator('button[type=submit]').click();
  };
  await page.goto(url);
  check(await text('h1') === "'Til When?" && await fits(), 'mobile campaign title screen');
  check(await showsArt('title'), 'title panorama loads with Korean alt text');
  check(await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(f => f.family.includes('Noto Sans KR') && f.status === 'loaded') &&
      [400, 600].every(w => document.fonts.check(w + ' 16px "Noto Sans KR"', '한글 생존'));
  }), 'bundled Noto Sans KR loads for Korean text');
  const inspectPngs = paths => page.evaluate(async paths => Promise.all(paths.map(async path => {
    const response = await fetch(path);
    const image = new Image();
    image.src = URL.createObjectURL(await response.blob());
    try { await image.decode(); }
    finally { URL.revokeObjectURL(image.src); }
    const { naturalWidth: width, naturalHeight: height } = image;
    const ctx = new OffscreenCanvas(width, height).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const colors = new Set();
    let transparent = false;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3]) colors.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
      else transparent = true;
    }
    return [response.status, response.headers.get('content-type'), width, height, colors.size, transparent];
  })), paths);
  for (const [label, images, width, height, limit] of [
    ['scenes', artwork, 256, 144, 64],
    ['portraits', peopleArtwork, 128, 128, 32],
    ['player and anonymous portraits', portraitArtwork, 128, 128, 48],
    ['item icons', itemArtwork, 64, 64, 16],
    ['vehicles', vehicleArtwork, 128, 64, 32],
    ['glyphs', glyphArtwork, 32, 32, 16],
    ['markers', markerArtwork, 64, 64, 16],
    ['endings', endingArtwork, 256, 144, 64],
    ['place variants', placeVariants, 256, 144, 64],
  ]) {
    const paths = Object.values(images).map(image => image.src);
    const served = await inspectPngs(paths);
    for (const [i, path] of paths.entries()) {
      const [status, type, w, h, colors, transparent] = served[i];
      assert.deepEqual([status, type, w, h], [200, 'image/png', width, height], path);
      assert.ok(colors > 0 && colors <= limit, path + ': ' + colors + ' colors');
      if (label === 'glyphs' || label === 'markers') assert.ok(transparent, path);
    }
    checks.push(`server returns ${paths.length} ${label} as ${width}×${height} PNGs with at most ${limit} colors each`);
  }
  for (const [path, mime] of [
    ...Object.values(audioFiles).map(path => [path, 'audio/wav']),
    ['./assets/font/NotoSansKR-subset.woff2', 'font/woff2'], ['./assets/font/OFL.txt', 'text/plain; charset=utf-8'],
  ]) {
    const served = await page.evaluate(async path => {
      const r = await fetch(path);
      return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength > 0];
    }, path);
    assert.deepEqual(served, [200, mime, true], path);
  }
  checks.push('all 14 WAVs, WOFF2 and OFL are served with correct MIME and nonempty bodies');
  const probe = await context.newPage();
  await probe.goto(url);
  const denied = await probe.evaluate(() => Promise.all([
    './assets/audio/generate-ui-cues.py', './assets/font/unknown.txt', './assets/font/..%2F..%2Fserver.mjs',
    './assets/%2e%2e/%2e%2e/package.json', './assets/font/NotoSansKR.ttf',
  ].map(async path => (await fetch(path)).status)));
  await probe.close();
  check(denied.every(status => status === 404), 'asset policy denies traversal, scripts and unlisted files');
  await click('guide');
  check((await text('h1')).includes('하루'), 'Korean play instructions');
  await click('home');
  await begin();
  check(await fits() && (await text('.clock')).includes('18:00'), 'five preparation icons render before starting at 18:00');
  check(await showsArt('HP'), 'home kitchen illustration on mobile');
  check(await showsImage(page.locator('.identity img'), portraitArtwork.P) &&
    await page.locator('nav .glyph').count() === 6 && await page.locator('.stat .glyph').count() === 6 &&
    await page.locator('.glyph').evaluateAll(nodes => nodes.every(n => n.alt === '' && n.getAttribute('aria-hidden') === 'true')) &&
    await page.getByRole('button', { name: '배낭', exact: true }).isVisible(), 'player portrait and decorative glyphs preserve tab names');
  check(await page.evaluate(() => !window.played.length), 'no sound before explicit opt-in');
  await click('sound');
  await hearLoop('indoor');
  await click('do:search');
  await checkItems('.stockItem', ['water', 'food', 'scissors', 'dressing']);
  checks.push('storage and finite search results have matching icons');
  await click('do:relocate_asset:scissors:1');
  await click('do:relocate_asset:dressing:1');
  await click('tab:bag');
  check((await text('.inventory')).includes('가위'), 'search and collect a finite item');
  await checkItems('.inventory .item', Object.keys(items));
  checks.push('all 11 inventory icons render alongside the matching items on mobile');
  await click('do:radio:A');
  await click('tab:log');
  check((await text('.contents')).includes('조직적인'), 'issued report in received records');
  await click('tab:move');
  check(await page.evaluate(() => window.played.filter(a => a.loop).length === 1), 'tabs and inventory actions do not restart ambience');
  await click('do:walk:G');
  await hearLoop('outdoor');
  await heardCue('footsteps');
  check(await showsArt('G') && await fits(), 'hall illustration replaces home on arrival');
  await click('do:access_or_return');
  await hearLoop('indoor');
  await click('sound');
  check(await page.evaluate(() => window.played.every(a => a.paused)), 'walk plays footsteps, loops switch with entry and mute pauses all audio');
  check(await showsArt('G') && await page.locator('.scene.inside').isVisible(), 'hall interior uses closer framing');
  await click('tab:move');
  check(await page.locator('.contents .map').isVisible() && await showsArt('G'), 'route map available alongside non-home artwork');
  const pins = await page.locator('.map image').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')).sort());
  assert.deepEqual(pins, Object.values(facility).map(type => markerArtwork[type].src).sort());
  checks.push('the map draws all 13 facility markers');
  await click('tab:people');
  const hallPortrait = page.locator('.contents h2 img.illustration');
  check(await showsImage(hallPortrait, portraitArtwork['anon-2']) && await fits(), 'unmet hall neighbor uses a silhouette on mobile');
  await click('do:contact:N04');
  check(await showsImage(hallPortrait, peopleArtwork.N04), 'hall portrait renders after first contact');
  check((await text('.result')).includes('한수진') && await fits(), 'neighbor template and mobile layout');
  const position = await text('.clock');
  await page.reload();
  await page.route('**/places-variants/G-dusk.png', route => route.abort(), { times: 1 });
  await click('continue');
  check((await text('.location')).includes('지원 회관') && position === await text('.clock'), 'reload preserves time and location');
  await page.getByText(artwork.G.alt, { exact: true }).waitFor();
  check(await fits() && await text('.scene') === artwork.G.alt, 'failed image leaves a readable Korean description');
  await page.route('**/people/N04.png', route => route.abort(), { times: 1 });
  await click('tab:people');
  await page.locator('.contents h2 img[src$="anon-2.png"]').waitFor();
  check(await showsImage(hallPortrait, portraitArtwork['anon-2']) && (await text('.contents h2')).includes('한수진') &&
    await key('do:contact:N04').isEnabled() && await fits(), 'failed portrait falls back without losing name or conversation');
  await page.route('**/items/scissors.png', route => route.abort(), { times: 1 });
  await click('tab:bag');
  const scissors = page.locator('.inventory .item').filter({ hasText: '가위' });
  await scissors.locator('img').waitFor({ state: 'detached' });
  check((await scissors.innerText()).includes('가위 × 1') && await fits(), 'failed icon leaves item name and quantity intact');
  accept = false;
  await click('do:abandon');
  check(await text('.clock') === position, 'cancelling abandonment is inert');
  accept = true;
  await click('do:abandon');
  check((await text('h1')).includes('ABANDONED') && await showsEnding('ABANDONED'), 'terminal abandonment receipt and scene');
  await click('home');
  await begin('1976');
  await click('do:sleep:1');
  check(await showsArt('HP') && (await text('.clock')).includes('19:00'), 'night variant begins at 19:00');
  await click('do:sleep:12');
  check(await showsArt('HP') && (await text('.clock')).includes('07:00'), 'daytime returns to the base scene');
  await click('do:sleep:12');
  await click('do:pass');
  await click('sound');
  await hearLoop('indoor');
  await click('tab:move');
  await click('do:walk:G');
  await hearLoop('rain-loop');
  check((await text('.clock')).includes('호우') && await showsArt('G'), 'heavy rain overrides night art and outdoor ambience');
  await click('do:access_or_return');
  await hearLoop('indoor');
  await click('do:eat');
  await heardCue('eat');
  await click('do:drink');
  await heardCue('drink');
  await click('tab:bag');
  await click('do:wear_or_remove');
  await heardCue('wearing');
  await click('sound');
  const played = await page.evaluate(() => window.played.length);
  await click('do:wear_or_remove');
  check(await page.evaluate(n => window.played.length === n && window.played.every(a => a.paused), played),
    'eat, drink and clothing cues play when enabled and stop when muted');
  await click('home');
  await begin('1974');
  await click('sound');
  await click('do:sleep:12');
  await click('do:sleep:12');
  await heardCue('wind-gust');
  check((await text('.incident h2')).includes('강풍') && await page.evaluate(() =>
    window.played.filter(a => a.src.includes('wind-gust')).length === 1), 'strong wind plays one gust');
  await click('home');
  check(await page.evaluate(() => window.played.every(a => !a.loop || a.paused)), 'leaving play stops ambience');
  await click('sound');
  await begin();
  for (let i = 0; i < 8 && await key('do:abandon').count(); i++)
    await click(await key('do:pass').count() ? 'do:pass' : 'do:sleep:12');
  check((await text('h1')).includes('DEAD') && await showsEnding('DEAD'), 'no food or water ends the run with the death scene');

  await click('home');
  await begin();
  for (const key of ['do:sleep:12', 'do:sleep:4', 'tab:move', 'do:walk:G', 'tab:move', 'do:walk:C',
    'do:access_or_return', 'tab:people', 'do:contact:N03', 'do:offer:1', 'do:wait:trade', 'do:barter:997'])
    await click(key);
  check((await text('.carry')).includes('생수 1병 · 건조식 3팩'), 'accepted offer and atomic trade at the shop');
  await page.setViewportSize({ width: 1280, height: 820 });
  check(await showsArt('C') && await fits(), 'shop artwork on desktop');
  await click('home');
  await begin();
  const visited = new Set();
  for (const id of 'HP G H1 Z1 H1 G H4 Z4 H4 G C W C H2 Z2 H2 C G R H3 Z3'.split(' ')) {
    if (id !== 'HP') {
      await click('tab:move');
      await click('do:walk:' + id);
    }
    assert.equal(await text('.location h1'), places[id][0]);
    assert.ok(await showsArt(id) && await fits(), id);
    assert.ok(await showsImage(page.locator('.location img'), markerArtwork[facility[id]]), id);
    if (id === 'Z1') {
      await click('tab:people');
      const neighbors = page.locator('.contents h2');
      check(await neighbors.count() === 4 && await showsImage(neighbors.first().locator('img.illustration'), portraitArtwork['anon-2']) &&
        await neighbors.locator('img[src*="/anon-"]').count() === 4 &&
        !(await text('.contents')).includes('김민수') && await fits(), 'household portraits preserve anonymity on desktop');
      await click('do:contact:B1.1');
      check(await showsImage(neighbors.first().locator('img.illustration'), peopleArtwork['B1.1']) &&
        await neighbors.locator('img[src*="/anon-"]').count() === 3, 'contact reveals only the neighbor who was met');
    }
    visited.add(id);
  }
  assert.deepEqual(visited, new Set(Object.keys(places)));
  checks.push('walking through all 13 locations updates the illustration and Korean alt text');
  await click('home');
  await begin();
  let state = campaign.prepare({ seed: 2026 });
  // Issue the entire route via real UI controls, never injected state or save edits.
  const tabs = { body: 'body', place: 'body', stock: 'stock', bag: 'bag', move: 'move' };
  const expectedVehicles = { 'PHY.vehicle_damage': 'bus', 'SVC.transport_interruption': 'cart', 'REC.aid_arrival': 'relief-truck' };
  const seenVehicles = new Set();
  let road;
  while (!state.outcome && state.journal.length < 650) {
    const v = campaign.view(state), id = nextChoice(v);
    const a = v.actions.find(action => action.id === id);
    const vehicle = expectedVehicles[v.event?.id];
    if (vehicle) {
      assert.ok(await showsImage(page.locator('.incident > img'), vehicleArtwork[vehicle]), v.event.id);
      seenVehicles.add(vehicle);
    }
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
  assert.deepEqual(seenVehicles, new Set(Object.values(expectedVehicles)));
  checks.push('bus, cart and relief truck match the campaign incidents');
  check((await text('h1')).includes('SURVIVED') && await showsEnding('SURVIVED'), '56-day campaign via browser actions and survival scene');
  await page.locator('summary').first().click();
  check((await text('details[open]')).includes('56일') && await fits(), 'elapsed time on the survival receipt');
  await page.reload();
  await click('continue');
  check((await text('h1')).includes('SURVIVED'), 'closed receipt survives reload');
  for (const key of ['do:sleep:8', 'do:wait:15', 'tab:move', 'do:walk:H4'])
    await road.locator('[data-key="' + key + '"]').click();
  check((await road.locator('h1').innerText()).includes('SURVIVED_IN_TRANSIT') && await showsEnding('SURVIVED_IN_TRANSIT', road),
    'survived on the road before reaching H4 with the in-transit scene');
  await road.locator('summary').first().click();
  check((await road.locator('details[open]').innerText()).includes('방향으로 이동 중'), 'in-transit receipt does not imply arrival');
  assert.deepEqual(errors, []);
  checks.push('no page or asset errors');
  console.log(JSON.stringify({ checkCount: checks.length, checks, turns: state.journal.length }, null, 2));
} finally {
  await close();
}

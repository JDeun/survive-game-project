import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserSession } from './browser-session.mjs';
import { artwork, peopleArtwork, portraitArtwork, scaledPortraits, itemArtwork, vehicleArtwork, glyphArtwork,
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
    window.tracks = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.tracks.push(this);
      return start.apply(this, args);
    };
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
  const hearMusic = role => {
    const wav = readFileSync(new URL('../prototype/' + audioFiles[role], import.meta.url));
    const samples = [48000, 99999, 2000000].map(i => [i, wav.readInt16LE(44 + i * 4) / 32768]);
    return page.waitForFunction(samples => {
      const source = window.tracks.at(-1);
      return source?.loop && source.context.state === 'running' && source.context.currentTime > 0 &&
        source.buffer.length === 2560000 && samples.every(([i, value]) =>
          Math.abs(source.buffer.getChannelData(0)[i] - value) < .00001);
    }, samples);
  };
  const heardCue = role => page.waitForFunction(src =>
    window.played.some(a => !a.loop && a.getAttribute('src') === src && a.currentTime > 0), audioFiles[role]);
  let accept = true;
  page.on('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
  const key = id => page.locator('[data-key="' + id + '"]');
  const settled = async p => p.locator('#game:not([aria-busy])').waitFor();
  const click = async id => { await key(id).click(); await settled(page); };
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
  const begin = async (seed = '2026',season='autumn') => {
    await click('prepare');
    await checkItems('.preparation .line', Object.keys(defaultPrep));
    await page.locator('[name=seed]').fill(seed);
    await page.locator('[name=season][value='+season+'] + span').click();
    await page.locator('button[type=submit]').click();
    await settled(page);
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
    ['2x portraits', scaledPortraits[256], 256, 256, 48],
    ['3x portraits', scaledPortraits[384], 384, 384, 48],
    ['player and anonymous portraits', portraitArtwork, 128, 128, 48],
    ['item icons', itemArtwork, 64, 64, 16],
    ['vehicles', vehicleArtwork, 128, 64, 32],
    ['glyphs', glyphArtwork, 32, 32, 8],
    ['markers', markerArtwork, 64, 64, 8],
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
  for (const size of [256, 384]) {
    const pairs = Object.entries(scaledPortraits[size]).map(([id, img]) =>
      [(id === 'P' ? portraitArtwork.P : peopleArtwork[id]).src, img.src]);
    check(await page.evaluate(async ({ size, pairs }) => {
      const pixels = async src => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const ctx = new OffscreenCanvas(size, size).getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, size, size);
        return ctx.getImageData(0, 0, size, size).data;
      };
      for (const [source, output] of pairs) {
        const original = await pixels(source), scaled = await pixels(output);
        if (!original.every((v, i) => v === scaled[i])) return false;
      }
      return true;
    }, { size, pairs }), 'all nine portraits match nearest-neighbor pixels at ' + size);
  }
  for (const [path, mime] of [
    ...Object.values(audioFiles).map(path => [path, 'audio/wav']),
    ['./assets/font/NotoSansKR-VF.ttf', 'font/ttf'], ['./assets/font/OFL.txt', 'text/plain; charset=utf-8'],
  ]) {
    const served = await page.evaluate(async path => {
      const r = await fetch(path);
      return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength > 0];
    }, path);
    assert.deepEqual(served, [200, mime, true], path);
  }
  checks.push('all 17 WAVs, TTF and OFL are served with correct MIME and nonempty bodies');
  const probe = await context.newPage();
  await probe.goto(url);
  const denied = await probe.evaluate(() => Promise.all([
    '/experiments/u151-review/assets/style-b.png', '/desktop/exercise.mjs', './assets/people/N09.png',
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
  check(await page.locator('.identity img').evaluate(img => img.width === 128 &&
    img.srcset.includes('people-256/P.png 2x') && img.srcset.includes('people-384/P.png 3x')), 'native portrait size and 2x/3x density sources');
  check(await page.evaluate(() => !window.played.length && !window.tracks.length), 'no sound before explicit opt-in');
  await click('sound');
  await hearLoop('indoor');
  await hearMusic('neutral');
  await click('tab:move');
  check(await page.locator('.map .undiscovered').count() === 9 && await page.locator('.map line').count() === 3 &&
    !(await page.locator('.map').textContent()).includes('창고') && (await text('.mapKey')).includes('미발견'), 'initial map hides undiscovered locations and paths');
  await click('tab:body');
  await click('do:search');
  await checkItems('.stockItem', ['water', 'food', 'scissors', 'dressing', 'paper-record']);
  checks.push('storage and finite search results have matching icons');
  await click('do:relocate_asset:scissors:1');
  await click('do:relocate_asset:dressing:1');
  await click('do:relocate_asset:paper-record:1');
  await click('tab:bag');
  check((await text('.inventory')).includes('가위'), 'search and collect a finite item');
  await checkItems('.inventory .item', [...Object.keys(defaultPrep), 'coat', 'flask', 'radio', 'light',
    'scissors', 'dressing', 'daypack', 'paper-record']);
  checks.push('starting equipment and collected items render alongside matching icons on mobile');
  await click('do:read_record:paper');
  await click('do:radio:A');
  await click('tab:log');
  check((await text('.contents')).includes('조직적인'), 'issued report in received records');
  await click('tab:move');
  check(await page.evaluate(() => window.played.filter(a => a.loop).length === 1 && window.tracks.length === 1), 'tabs and inventory actions do not restart ambience');
  check(await page.locator('.map g.hearsay').count() === 1 && (await page.locator('.map g.hearsay').textContent()).includes('창고'),
    'the note reveals the warehouse as hearsay');
  await click('do:walk:G');
  await hearLoop('outdoor');
  await heardCue('footsteps');
  check(await showsArt('G') && await fits(), 'hall illustration replaces home on arrival');
  await click('do:access_or_return');
  await hearLoop('indoor');
  await click('sound');
  check(await page.evaluate(() => window.played.every(a => a.paused) && window.tracks.every(a => a.context.state === 'closed')), 'walk plays footsteps, loops switch with entry and mute pauses all audio');
  check(await showsArt('G') && await page.locator('.scene.inside').isVisible(), 'hall interior keeps the full scene');
  await click('tab:move');
  check(await page.locator('.contents .map').isVisible() && await showsArt('G'), 'route map available alongside non-home artwork');
  const pins = await page.locator('.map image').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')).sort());
  assert.deepEqual(pins, ['HP', 'G', 'C', 'R', 'W', 'H1', 'H4'].map(id => markerArtwork[facility[id]].src).sort());
  checks.push('only known or reported facilities receive markers');
  await page.locator('.geography summary').click();
  await page.locator('.geometry svg').waitFor();
  check(await page.locator('.geometry polyline').count() === 6 && await page.locator('.geometry polygon').count() === 7 &&
    await page.locator('.geography a[download]').count() === 2 && await fits(), 'selected OSM geometry and download links for known area');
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
  await page.getByText(placeVariants['G-dusk'].alt, { exact: true }).waitFor();
  check(await fits() && await text('.scene') === placeVariants['G-dusk'].alt, 'failed image leaves a readable Korean description');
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
  await click('sound');
  await click('do:abandon');
  await hearMusic('neutral');
  await click('sound');
  check((await text('h1')).includes('ABANDONED') && await showsEnding('ABANDONED'), 'terminal abandonment receipt and scene');
  await click('home');
  await click('sound');
  await hearMusic('neutral');
  await begin('2','summer');
  await click('do:sleep:1');
  await hearMusic('tension');
  check(await showsArt('HP') && (await text('.clock')).includes('19:00'), 'night variant begins at 19:00');
  await click('do:sleep:12');
  await hearMusic('neutral');
  check(await page.evaluate(() => {
    const [a, b, c] = window.tracks.slice(-3);
    return a.buffer === c.buffer && a.buffer !== b.buffer && a.context === c.context;
  }), 'title and daylight reuse the decoded neutral loop across a night transition');
  check(await showsImage(page.locator('.scene img'), placeVariants['HP-summer']) && (await text('.clock')).includes('07:00'), 'daytime returns to the summer scene');
  await click('tab:stock');
  await click('do:relocate_asset:food:1');await click('do:relocate_asset:water:1');await click('tab:body');
  for(const id of ['meal','sleep:12','meal','sleep:12','sleep:12','pass','sleep:8','pass'])
    await click('do:'+id);
  await hearLoop('indoor');
  await hearMusic('tension');
  check(await showsImage(page.locator('.scene img'), placeVariants['HP-wet']), 'night tension and indoor wet surface without falling rain');
  await click('tab:move');
  await click('do:walk:G');
  await hearLoop('rain-loop');
  check((await text('.clock')).includes('호우') && await showsArt('G'), 'heavy rain overrides night art and outdoor ambience');
  await click('do:access_or_return');
  await hearLoop('indoor');
  check(await showsImage(page.locator('.scene img'), placeVariants['G-wet']), 'entering the hall removes rain streaks');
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
  await begin('3','spring');
  await click('sound');
  let windy=campaign.prepare({seed:3,season:'spring'});
  while(windy.pending[0]?.id!=='ENV.strong_wind'){
    const v=campaign.view(windy),id=nextChoice(v);
    if(!await key('do:'+id).count())await click('tab:'+(v.actions.find(a=>a.id===id).group==='stock'?'stock':id==='wear_or_remove'?'bag':'body'));
    await click('do:'+id);
    windy=campaign.dispatch(windy,id).state;
  }
  await heardCue('wind-gust');
  check((await text('.incident h2')).includes('강풍') && await page.evaluate(() =>
    window.played.filter(a => a.src.includes('wind-gust')).length === 1), 'strong wind plays one gust');
  await click('home');
  await hearMusic('neutral');
  check(await page.evaluate(() => window.played.every(a => !a.loop || a.paused)), 'leaving play stops ambience');
  await begin();
  for (let i = 0; i < 8 && await key('do:abandon').count(); i++)
    await click(await key('do:pass').count() ? 'do:pass' : 'do:sleep:12');
  check(await page.evaluate(() => window.tracks.every(a => a.context.state === 'closed') &&
    window.played.every(a => a.paused)), 'death stops music, ambience and effects');
  await click('sound');
  check((await text('h1')).includes('DEAD') && await showsEnding('DEAD'), 'no food or water ends the run with the death scene');

  await click('home');
  await begin();
  for (const key of ['do:sleep:12', 'do:sleep:4', 'tab:move', 'do:walk:G', 'tab:move', 'do:walk:C',
    'do:access_or_return', 'tab:people', 'do:contact:N03', 'do:offer:1', 'do:wait:trade', 'do:barter:997'])
    await click(key);
  check((await text('.carry')).includes('생수 1병 · 건조식 3팩'), 'accepted offer and atomic trade at the shop');
  await page.setViewportSize({ width: 1280, height: 820 });
  check(await showsArt('C') && await fits(), 'shop artwork on desktop');
  for (const k of ['tab:move', 'do:walk:G', 'do:search', 'do:relocate_asset:foldable-water-container:1',
    'tab:bag', 'do:pour:foldable-water-container']) await click(k);
  const container = page.locator('.inventory .item').filter({ hasText: '접이식 물통' });
  check(await showsImage(page.locator('.scene img'), placeVariants['G-traces']) &&
    /500\s+mL/.test(await container.innerText()) && !await key('do:leave_asset:foldable-water-container:1').count(),
    'daylight search traces and filled container are visible in play');
  await click('tab:body');
  await click('do:drink:foldable-water-container');
  await click('tab:bag');
  check(/250\s+mL/.test(await container.innerText()), 'a half serving remains in the foldable water container');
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
      check(await showsImage(neighbors.first().locator('img.illustration'), portraitArtwork['anon-2']) && (await text('.contents')).includes('김민수') &&
        await neighbors.locator('img[src*="/anon-"]').count() === 4, 'contact reveals a name but keeps the shared portrait');
    }
    visited.add(id);
  }
  assert.deepEqual(visited, new Set(Object.keys(places)));
  checks.push('walking through all 13 locations updates the illustration and Korean alt text');
  // Issue the entire route via real UI controls, never injected state or save edits.
  const tabs = { body: 'body', place: 'body', stock: 'stock', bag: 'bag', move: 'move' };
  await click('tab:move');
  check(await page.locator('.map g.observed').count() === 13 && await page.locator('.map image').count() === 13,
    'all 13 markers can be discovered on foot');
  await click('tab:body');
  await click('home');
  await begin('2');
  let state = campaign.prepare({ seed: 2 });
  const expectedVehicles = { 'PHY.passage_blocked': 'car', 'SOC.departure': 'bicycle', 'SOC.arrival': 'motorcycle', 'PHY.vehicle_damage': 'bus', 'SVC.transport_interruption': 'cart', 'REC.aid_arrival': 'relief-truck' };
  const seenVehicles = new Set();
  let road, recovery = false;
  while (!state.outcome && state.journal.length < 650) {
    const v = campaign.view(state), id = nextChoice(v);
    const a = v.actions.find(action => action.id === id);
    if (!recovery && v.event?.id === 'REC.aid_distribution') {
      await click('sound');
      await hearMusic('recovery');
      await click('sound');
      recovery = true;
    }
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
  checks.push('all six vehicles match their campaign incidents');
  check(recovery, 'a public distribution notice triggers recovery music');
  check((await text('h1')).includes('SURVIVED') && await showsEnding('SURVIVED'), '56-day campaign via browser actions and survival scene');
  await page.locator('summary').first().click();
  check((await text('details[open]')).includes('56일') && await fits(), 'elapsed time on the survival receipt');
  await page.reload();
  await click('continue');
  check((await text('h1')).includes('SURVIVED'), 'closed receipt survives reload');
  for (const key of ['do:sleep:4', 'do:wait:60', 'do:wait:60', 'do:wait:60', 'do:wait:15', 'do:wait:15', 'do:wait:15', 'tab:move', 'do:walk:H4'])
    { await road.locator('[data-key="' + key + '"]').click(); await settled(road); }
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

import { history } from '../src/simulation/history.mjs';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { artwork, peopleArtwork, portraitArtwork, itemArtwork, vehicleArtwork, glyphArtwork,
  markerArtwork, facility, endingArtwork, placeVariants, placeImage } from '../prototype/artwork.mjs';
import { manifest } from '../assets-source/manifest.mjs';
import { mapState, familiar, geography, sourceFiles } from '../prototype/map.mjs';
import { audioFiles } from '../prototype/audio.mjs';
import { campaign as game } from '../src/simulation/campaign.mjs';
import { capacity, DAY, DEADLINE, items, places, routes, seasons, weight } from '../src/simulation/district.mjs';
import { activate, catalogue, schedule } from '../src/simulation/incidents.mjs';
import { injure } from '../src/simulation/actions.mjs';
import { llmDialogue } from '../src/simulation/neighbors.mjs';
import { nextChoice } from './campaign-route.mjs';

const checks = [];
const test = (title, fn) => { fn(); checks.push(title); };
const read = path => JSON.parse(readFileSync(new URL('../docs/research-data/' + path, import.meta.url)));
const prepare = (options = {}) => game.prepare({ seed: 2026, ...options });
const act = (s, ...ids) => ids.reduce((state, id) => game.dispatch(state, id).state, s);
const ids = s => game.view(s).actions.map(a => a.id);
const has = (s, key) => ids(s).includes(key);
const at = (loc, t = 900) => Object.assign(prepare(), { loc, t, inside: true, calendar: [] });

test('13 connected places, 12 published route lengths and 25 distinct NPCs', () => {
  const s = prepare();
  const authored = read('local-population-npc-lifecycle-rules-v0.1-2026-12-08.json').finalAuthoringBindings;
  assert.deepEqual(routes.map(e => [e.id, e.minutes]), authored.routes.map(e => [e.id.slice(5), e.normalMinutes]));
  const seen = new Set(['HP']);
  for (const place of seen) for (const { a, b } of routes) {
    if (a === place) seen.add(b);
    if (b === place) seen.add(a);
  }
  assert.deepEqual(seen, new Set(Object.keys(places)));
  assert.equal(seen.size, 13);
  assert.equal(routes.length, 12);
  assert.equal(new Set(s.npcs.map(n => n.name)).size, 25);
  assert.equal(history.length, 26);
  assert.equal(history.at(-1)[0], DEADLINE);
});

test('each district location and the title reference a distinct Korean-described illustration', () => {
  const ids = [...Object.keys(places), 'title'];
  assert.deepEqual(new Set(Object.keys(artwork)), new Set(ids));
  for (const id of ids) {
    const { src, alt } = artwork[id];
    assert.equal(src, './assets/places/' + id + '.png');
    assert.match(alt, /[가-힣]/);
  }
});

function assertPngs(images, width, height) {
  const files = new Set();
  for (const { src } of Object.values(images)) {
    const png = readFileSync(new URL('../prototype/' + src, import.meta.url));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', src);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height], src);
    files.add(png.toString('base64'));
  }
  assert.equal(files.size, Object.keys(images).length);
}

test('ART-B scenes are distinct 256×144 PNGs', () => assertPngs(artwork, 256, 144));

test('all 25 neighbors have distinct 128×128 portraits without name spoilers', () => {
  const { npcs } = prepare();
  assert.deepEqual(new Set(Object.keys(peopleArtwork)), new Set(npcs.map(n => n.id)));
  assert.equal(Object.keys(peopleArtwork).length, 25);
  for (const { id, name } of npcs) {
    const { src, alt } = peopleArtwork[id];
    assert.equal(src, './assets/people/' + id.replace('.', '_') + '.png');
    assert.match(alt, /[가-힣]/);
    if (id.startsWith('B')) assert.ok(!alt.includes(name), id);
  }
  assertPngs(peopleArtwork, 128, 128);
});

const assets = new URL('../prototype/assets/', import.meta.url);
const files = folder => readdirSync(new URL(folder + '/', assets)).sort();

test('all 23 campaign items and two demo additions have distinct Korean-described 64×64 icons', () => {
  const additions = ['gloves', 'mat'];
  assert.equal(Object.keys(items).length, 23);
  assert.deepEqual(new Set(Object.keys(itemArtwork)), new Set([...Object.keys(items), ...additions]));
  assert.equal(Object.keys(itemArtwork).length, 25);
  assert.deepEqual(files('items'), Object.keys(itemArtwork).map(id => id + '.png').sort());
  for (const [id, { src, alt }] of Object.entries(itemArtwork)) {
    assert.equal(src, './assets/items/' + id + '.png');
    assert.match(alt, /[가-힣]/);
  }
  assertPngs(itemArtwork, 64, 64);
});

for (const [folder, images, count, width, height] of [
  ['vehicles', vehicleArtwork, 6, 128, 64],
  ['people', { ...peopleArtwork, ...portraitArtwork }, 29, 128, 128],
  ['glyphs', glyphArtwork, 31, 32, 32],
  ['markers', markerArtwork, 5, 64, 64],
  ['endings', endingArtwork, 4, 256, 144],
  ['places-variants', placeVariants, 130, 256, 144],
]) test(`${folder}: ${count} distinct ${width}×${height} PNGs match the catalog`, () => {
  assert.equal(Object.keys(images).length, count);
  assert.deepEqual(files(folder).map(file => './assets/' + folder + '/' + file), Object.values(images).map(i => i.src).sort());
  for (const { alt } of Object.values(images)) {
    if (folder === 'glyphs') assert.equal(alt, '');
    else assert.match(alt, /[가-힣]/);
  }
  assertPngs(images, width, height);
});

test('player and three silhouettes, six vehicles and all four ending IDs are mapped', () => {
  assert.deepEqual(Object.keys(portraitArtwork).sort(), ['P', 'anon-1', 'anon-2', 'anon-3']);
  assert.deepEqual(Object.keys(vehicleArtwork).sort(), ['bicycle', 'bus', 'car', 'cart', 'motorcycle', 'relief-truck']);
  for (const id of ['ABANDONED', 'DEAD', 'SURVIVED', 'SURVIVED_IN_TRANSIT'])
    assert.equal(endingArtwork[id].src, './assets/endings/ending-' + id.toLowerCase().replaceAll('_', '-') + '.png');
});

test('all 13 facilities have a marker and clock/weather variants', () => {
  assert.deepEqual(new Set(Object.keys(facility)), new Set(Object.keys(places)));
  assert.deepEqual(new Set(Object.values(facility)), new Set(Object.keys(markerArtwork)));
  for (const id of Object.keys(places)) {
    for (const [minute, variant] of [[0, 'night'], [359, 'night'], [360, 'dusk'], [419, 'dusk'], [420, ''],
      [1079, ''], [1080, 'dusk'], [1139, 'dusk'], [1140, 'night'], [1439, 'night']]) {
      assert.equal(placeImage(id, minute, false).src, variant ? `./assets/places-variants/${id}-${variant}.png` : artwork[id].src);
      assert.equal(placeImage(id, minute, true).src, `./assets/places-variants/${id}-rain.png`);
    }
  }
});

test('six existing UI cues plus eleven 48 kHz PCM16 runtime WAVs, two 30-second stereo beds', () => {
  const wavs = files('audio').filter(file => file.endsWith('.wav'));
  assert.deepEqual(wavs.map(file => './assets/audio/' + file), Object.values(audioFiles).sort());
  assert.equal(wavs.filter(file => file.startsWith('aud.ui.')).length, 6);
  const runtime = wavs.filter(file => !file.startsWith('aud.ui.'));
  assert.equal(runtime.length, 11);
  for (const file of runtime) {
    const wav = readFileSync(new URL('audio/' + file, assets));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), file.startsWith('aud.action.') ? 1 : 2);
    assert.equal(wav.readUInt32LE(24), 48000);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readUInt32LE(40), wav.length - 44);
  }
  for (const role of ['indoor', 'outdoor'])
    assert.equal(readFileSync(new URL('../prototype/' + audioFiles[role], import.meta.url)).length, 44 + 1440000 * 4);
});

test('the manifest pins each image, waveform, font, notice and geographic input with provenance', () => {
  const file = JSON.parse(readFileSync(new URL('../AssetManifest.json', import.meta.url)));
  assert.deepEqual(file, manifest());
  for (const asset of file.assets) {
    const category = file.categories[asset.category];
    assert.ok(category.source && category.method && category.rights);
  }
  assert.equal(file.assets.filter(a => a.path.startsWith('assets-source/audio/')).length, 7);
});

test('music has exact 16-bar loops and full precision masters match the runtime renders', () => {
  for (const role of ['neutral', 'tension', 'recovery', 'indoor', 'outdoor', 'rain-loop', 'wind-gust']) {
    const name = audioFiles[role].split('/').at(-1);
    const runtime = readFileSync(new URL('audio/' + name, assets));
    const master = readFileSync(new URL('../assets-source/audio/' + name.replace('.wav', '.master24.wav'), import.meta.url));
    assert.equal(master.toString('ascii', 0, 4), 'RIFF');
    assert.deepEqual([20, 22, 34].map(offset => master.readUInt16LE(offset)), [1, 2, 24]);
    assert.equal(master.readUInt32LE(24), 48000);
    assert.equal(master.readUInt32LE(40), master.length - 44);
    assert.equal((master.length - 44) / 6, (runtime.length - 44) / 4);
    if (name.startsWith('aud.music.')) {
      assert.equal(master.length, 44 + 2560000 * 6);
      for (const offset of [0, 2]) {
        const seam = runtime.readInt16LE(44 + offset) - runtime.readInt16LE(runtime.length - 4 + offset);
        assert.ok(Math.abs(seam) < 165, name);
      }
    }
    let precision = 0, peak = 0;
    for (let i = 44, j = 44; i < master.length; i += 3, j += 2) {
      const a = master.readIntLE(i, 3), b = runtime.readInt16LE(j);
      if (Math.abs(a / 8388607 - b / 32767) > 1 / 32767) assert.fail(name + ' render differs at ' + j);
      if (master[i] !== 0) precision++;
      peak = Math.max(peak, Math.abs(a));
    }
    assert.ok(precision > (master.length - 44) / 6 && peak > 0 && peak < 8388607, name);
  }
});

test('local damage, inundation, blackout, indoor rain, seasonal light and search traces select distinct scenes', () => {
  for (const id of Object.keys(places)) {
    const scene = (props, rain = false) => placeImage(id, 600, rain, props).src;
    const expected = kind => placeVariants[id + '-' + kind].src;
    assert.equal(scene({ inside: true }, true), expected('wet'));
    assert.equal(scene({ inside: false }, true), expected('rain'));
    for (const season of ['spring', 'summer', 'winter']) assert.equal(scene({ start: { season } }), expected(season));
    assert.equal(scene({ searched: true }), expected('traces'));
    for (const [incident, kind] of [['PHY.fire', 'damaged'], ['PHY.structural_damage', 'damaged'],
      ['PHY.inundation', 'wet'], ['SVC.power_interruption', 'power-out']]) {
      const s = at(id);
      activate(s, { id: incident, target: incident.startsWith('PHY') ? id : null });
      assert.equal(scene(game.view(s)), expected(kind));
      s.t += 720;
      assert.equal(scene(game.view(s)), artwork[id].src);
    }
    assert.equal(scene({ notices: [{ id: 'PHY.fire', target: 'elsewhere' }] }), artwork[id].src);
  }
});

test('known roads match authored familiarity and selected OSM ways, without invented indoor geometry', () => {
  const player = read('local-population-npc-lifecycle-rules-v0.1-2026-12-08.json').finalAuthoringBindings.actors[0];
  assert.deepEqual(familiar, player.known.edgeRefs.map(id => id.slice(5)));
  const [source, bindings] = sourceFiles.map(path => read(path.split('/').at(-1)));
  const objects = new Map(source.objects.map(o => [o.sourceRef, o]));
  assert.equal(objects.size, 412);
  assert.deepEqual([...bindings.routes, ...bindings.backgroundInternalConnectors].map(r => r.id.slice(5)), routes.map(e => e.id));
  for (const r of bindings.routes) {
    assert.equal(r.sourcePathNodeRefs.length, r.sourceSegments.length + 1);
    for (const [i, segment] of r.sourceSegments.entries()) {
      assert.deepEqual([segment.from, segment.to], r.sourcePathNodeRefs.slice(i, i + 2));
      const refs = objects.get(segment.wayRef).nodeRefs;
      assert.ok(refs.some((ref, j) => ref === segment.from && [refs[j - 1], refs[j + 1]].includes(segment.to)));
    }
  }
  const s = prepare();
  s.visited = Object.keys(places);
  const svg = geography(game.view(s), source, bindings);
  assert.equal(svg.match(/<polyline /g).length, 8);
  assert.equal(svg.match(/<polygon /g).length, 9);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test('warehouse hearsay requires a received tip, persists on replay, and gives way to observation', () => {
  const known = s => mapState(game.view(s));
  const s = prepare();
  assert.equal(known(s).nodes.W, 'undiscovered');
  assert.equal(known(s).edges['C-W'], undefined);
  assert.equal(known(act(s, 'radio:A')).nodes.W, 'undiscovered');
  assert.equal(known(act(s, 'radio:C')).nodes.W, 'hearsay');
  const tip = act(s, 'search', 'relocate_asset:paper-record:1', 'read_record:paper');
  assert.equal(known(game.restore(game.save(tip))).edges['C-W'], 'hearsay');
  const visited = act(tip, 'walk:G', 'walk:C', 'walk:W');
  assert.equal(known(visited).nodes.W, 'observed');
  assert.equal(known(visited).edges['C-W'], 'near');
  assert.equal(known(visited).edges['HP-G'], 'walked');
});

test('map labels distinguish directional block, interruption, hazard, detour and expiry', () => {
  const s = prepare(), path = state => mapState(game.view(state)).edges['HP-G'];
  s.calendar = [{ at: 4, id: 'PHY.passage_blocked', target: 'G' }];
  const stopped = act(s, 'walk:G');
  assert.equal(path(stopped), 'retreat');
  const back = act(stopped, 'access_or_return:retreat', 'pass');
  assert.equal(path(back), 'blocked');
  back.t += 720;
  assert.equal(path(back), 'near');
  activate(back, { id: 'PHY.vehicle_damage' });
  assert.equal(path(back), 'detour');
  activate(back, { id: 'HLT.environment_assessment', target: 'G' });
  assert.equal(path(back), 'hazard');
});

test('browser-1 journal from c9f459d preserves time, body, agreement, mass and RNG on migration', () => {
  const raw = { version: 'WAR-KR-01/browser-1', start: { name: '정민재', seed: 2026, season: 'autumn', reserve: 14,
    prep: { water: 2, food: 2, aid: 2, cell: 2, blanket: 1 } },
    journal: ['search', 'relocate_asset:scissors:1', 'sleep:12', 'sleep:4', 'walk:G', 'walk:C', 'access_or_return', 'offer:1'],
    t: 1002, outcome: null };
  const s = game.restore(JSON.stringify(raw));
  assert.deepEqual(s.body, { H: 6000, W: 1780, N: 1522, S: 5262, T: 5830, I: 0 });
  assert.equal(s.rng, 3034595830);
  assert.equal(s.bag.daypack, 1);
  assert.equal(weight(s), 4721);
  assert.equal(s.agreement.id, 1002);
  assert.equal(JSON.parse(game.save(s)).version, 'WAR-KR-01/browser-3');
  assert.deepEqual(game.restore(game.save(s)), s);
});

test('all eleven additional finds move once, weigh their recorded mass and can be left and reclaimed', () => {
  const extras = ['paper-record', 'foldable-water-container', 'cooked-food', 'produce', 'refrigerated-food',
    'duffle-bag', 'hiking-backpack', 'pouch', 'winter-parka', 'snack', 'canned-food'];
  for (const k of extras) {
    const place = Object.keys(prepare().finds).find(id => prepare().finds[id][k]);
    assert.ok(place && place !== 'W', k);
    const s = act(at(place), 'search'), take = 'relocate_asset:' + k + ':1';
    const got = act(s, take);
    assert.equal(weight(got), weight(s) + items[k].g);
    assert.equal(got.bag[k], 1);
    assert.throws(() => act(got, take));
    assert.equal(act(got, 'leave_asset:' + k + ':1', take).bag[k], 1);
    if (items[k].nutrition) {
      const fed = act(got, 'eat:' + k);
      assert.equal(fed.body.N, got.body.N - 12 + items[k].nutrition * 60);
      assert.equal(fed.bag[k], 0);
      assert.throws(() => act(fed, 'eat:' + k));
    }
  }
});

test('foldable water is finite, counts toward mass and cannot be left full or sold as sealed', () => {
  const s = at('G');
  s.bag.water = 5;
  const start = act(s, 'search', 'relocate_asset:foldable-water-container:1');
  const full = act(start, ...Array(4).fill('pour:foldable-water-container'));
  assert.equal(full.foldedWater, 2000);
  assert.equal(weight(full), weight(start) - 200);
  assert.ok(!has(full, 'pour:foldable-water-container'));
  assert.ok(!has(full, 'leave_asset:foldable-water-container:1'));
  full.loc = 'C';
  assert.ok(!has(full, 'offer:2'));
  const empty = act(full, ...Array(8).fill('drink:foldable-water-container'));
  assert.equal(weight(empty), weight(full) - 2000);
  assert.ok(has(empty, 'leave_asset:foldable-water-container:1'));
});

test('the parka replaces the coat and must come off before transfer', () => {
  const s = act(at('Z2'), 'search', 'relocate_asset:winter-parka:1');
  const coat = act(s, 'wear_or_remove'), warm = act(s, 'wear_or_remove:parka');
  assert.ok(!has(coat, 'wear_or_remove:parka'));
  assert.ok(!has(warm, 'wear_or_remove'));
  assert.ok(!has(warm, 'leave_asset:winter-parka:1'));
  assert.equal(act(warm, 'wait:60').body.T - act(coat, 'wait:60').body.T, 180);
  assert.ok(has(act(warm, 'wear_or_remove:parka'), 'leave_asset:winter-parka:1'));
});

test('spare bags exchange atomically for shop rations and cannot claim warehouse consignment', () => {
  for (const item of ['duffle-bag', 'pouch', 'hiking-backpack']) {
    const s = at('C');
    s.bag[item] = 1;
    const agreed = act(s, 'offer:' + item, 'wait:trade');
    const done = act(agreed, 'barter:901');
    assert.deepEqual([done.shop[item], done.bag[item], done.bag.food, done.shop.food], [1, 0, 3, 23]);
    assert.equal(done.bag.water, s.bag.water);
    agreed.shop.food = 0;
    agreed.shop.consigned = 1;
    assert.deepEqual(act(agreed, 'barter:901').bag, agreed.bag);
  }
  const heavy = at('C');
  Object.assign(heavy.bag, { pouch: 1, water: 11, food: 3 });
  assert.ok(weight(heavy) <= capacity && !has(heavy, 'offer:pouch'));
});

test('only the Korean unmodified TTF and OFL notice are bundled', () => {
  assert.deepEqual(files('font'), ['NotoSansKR-VF.ttf', 'OFL.txt']);
  assert.equal(readFileSync(new URL('font/NotoSansKR-VF.ttf', assets)).readUInt32BE(0), 65536);
  assert.match(readFileSync(new URL('font/OFL.txt', assets), 'utf8'), /SIL OPEN FONT LICENSE\s+Version 1.1/);
});

test('all 51 catalogue identities match and are schedulable', () => {
  const source = read('world-event-catalogue-v0.1-2026-12-03.json');
  const expected = new Set(source.definitions.map(d => d.id));
  assert.equal(expected.size, 51);
  assert.deepEqual(new Set(Object.keys(catalogue)), expected);
  const reached = new Set();
  for (let seed = 0; seed < 40; seed++) for (const season of Object.keys(seasons)) {
    for (const event of schedule(seed, season)) reached.add(event.id);
  }
  assert.deepEqual(reached, expected);
});

test('each event opens a resolvable choice and can be dismissed without looping', () => {
  for (const id of Object.keys(catalogue)) {
    const s = prepare();
    activate(s, { id, target: 'G' });
    assert.equal(game.view(s).event.id, id);
    const choices = game.view(s).actions.filter(a => a.group === 'event');
    assert.ok(choices.length >= 2, id);
    for (const option of choices) {
      let result = act(s, option.id);
      assert.equal(result.t, option.minutes);
      while(result.job) result=act(result,result.job.response??'withdraw');
      assert.equal(result.pending.length, 0, id);
    }
  }
});

test('26 authored purposes are offered in eligible situations', () => {
  const expected = read('current-action-event-binding-review-v0.1-2026-12-08.json').actions.map(a => a.id.slice(7));
  const g = at('G'), npc = g.npcs.find(n => n.loc === 'G');
  Object.assign(npc, { met: true, trust: 3 });
  g.companion = npc.id;
  g.power.light = 0;
  const conflict = prepare();
  activate(conflict, { id: 'SOC.group_conflict' });
  const store = act(at('C'), 'offer:1', 'wait:trade');
  const outside = act(prepare(), 'walk:G');
  const found = new Set([prepare(), g, conflict, store, outside].flatMap(ids).map(id => id.split(':')[0]));
  assert.equal(expected.length, 26);
  assert.deepEqual(expected.filter(k => !found.has(k)), []);
});

test('no invalid preparation, overdraft, invented gear or empty name', () => {
  for (const p of [{ prep: { aid: 7 } }, { prep: { cell: -1 } }, { prep: { food: 1.5 } },
    { prep: { scissors: 0 } }, { season: 'monsoon' }, { seed: -1 }, { name: '  ' }]) assert.throws(() => prepare(p));
});

test('opening time, stamina, morale, inventory and hidden state are independent', () => {
  const s = prepare(), v = game.view(s);
  v.bag.food = 42;
  assert.equal(s.bag.food, 2);
  assert.equal(v.calendar, undefined);
  assert.equal(v.shop, undefined);
  assert.equal(v.fatigue, 600);
  assert.equal(v.hunger, 2400);
  assert.equal(v.thirst, 2100);
  assert.equal(s.t, 0);
});

test('time costs, midnight and a complete 1440-minute day', () => {
  const s = act(prepare(), 'sleep:12', 'sleep:12');
  assert.equal(s.t, DAY);
  assert.equal(s.body.N, 720);
  assert.equal(s.body.W, 1020);
  assert.ok(s.stores.H1.food < prepare().stores.H1.food);
});

test('prepared reserves replace one another and repeated searches do not mint goods', () => {
  const s = act(prepare({ reserve: 3 }), 'search', 'relocate_asset:water:5');
  assert.equal(s.caches.HP.water, 7);
  assert.equal(s.bag.water, 7);
  assert.equal(s.caches.HP.scissors, 1);
  assert.throws(() => act(s, 'search'));
  assert.equal(prepare({ reserve: 64 }).caches.HP.food, 128);
});

test('weight blocks acquisition and movement responds to pack mass', () => {
  const s = prepare(), heavy = act(s, 'relocate_asset:water:5');
  assert.ok(weight(heavy) <= capacity);
  assert.throws(() => act(heavy, 'relocate_asset:water:5'));
  const estimate = x => game.view(x).actions.find(a => a.to === 'G').minutes;
  assert.ok(estimate(heavy) > estimate(s));
  assert.equal(weight(act(heavy, 'leave_asset:water:5')), weight(s));
});

test('pour conserves water, partial drinks cannot be traded as sealed bottles', () => {
  const s = act(at('C'), 'pour', 'drink:flask');
  assert.equal(s.flask, 250);
  assert.equal(s.bag.water, 1);
  assert.ok(!has(s, 'offer:2'));
});

test('flashlight drains by elapsed minutes and a depleted cell can be replaced', () => {
  const s = act(prepare(), 'switch_light', 'wait:60', 'wait:60', 'replace_cell:light');
  assert.equal(s.power.light, 120);
  assert.equal(s.lit, false);
  assert.equal(s.bag.cell, 1);
});

test('radio channels log only received reports and outages spend charge', () => {
  const s = act(prepare(), 'radio:A', 'radio:B', 'radio:C');
  assert.equal(s.reports.length, 3);
  assert.equal(s.power.radio, 60);
  assert.match(s.reports[2].text, /조직적인/);
  activate(s, { id: 'SVC.communication_interruption' });
  const muted = act(s, 'pass', 'radio:A');
  assert.match(muted.reports[0].text, /잡음/);
  assert.equal(muted.power.radio, 40);
});

test('same seed reproduces world and different seeds change it', () => {
  assert.deepEqual(prepare(), prepare());
  assert.notDeepEqual(prepare().calendar, prepare({ seed: 2027 }).calendar);
  assert.deepEqual(act(prepare(), 'walk:G'), act(prepare(), 'walk:G'));
});

test('versioned journal reload reproduces the next random action and refuses corruption', () => {
  const s = act(prepare(), 'meal', 'sleep:8', 'switch_light', 'search');
  const raw = game.save(s), restored = game.restore(raw);
  assert.deepEqual(restored, s);
  assert.deepEqual(act(s, 'walk:G'), act(restored, 'walk:G'));
  for (const patch of [{ version: 'future' }, { journal: ['evacuate'] }, { t: 0 }, { outcome: 'DEAD' }])
    assert.throws(() => game.restore(JSON.stringify({ ...JSON.parse(raw), ...patch })));
  assert.throws(() => game.restore('bad'));
});

test('an event interrupts a one-hour plan and survives save/reload', () => {
  const s = prepare();
  s.calendar = [{ at: 25, id: 'ENV.snow' }];
  const stopped = act(s, 'plan');
  assert.equal(stopped.t, 25);
  assert.equal(stopped.pending[0].id, 'ENV.snow');
  let natural = prepare();
  while (!natural.pending.length) {
    if (natural.body.N < 2200) natural = act(natural, 'meal');
    if (!natural.bag.food) natural = act(natural, 'relocate_asset:food:1', 'relocate_asset:water:1');
    natural = act(natural, 'sleep:12');
  }
  assert.deepEqual(game.restore(game.save(natural)), natural);
});

test('route closure interrupts travel, retreat costs only actual progress', () => {
  const s = prepare();
  s.calendar = [{ at: 4, id: 'PHY.passage_blocked', target: 'G' }];
  const interrupted = act(s, 'walk:G');
  assert.equal(interrupted.transit.elapsed, 4);
  assert.throws(() => act(interrupted, 'sleep:4'));
  const back = act(interrupted, 'access_or_return:retreat', 'pass');
  assert.equal(back.t, 8);
  assert.equal(back.loc, 'HP');
  assert.ok(!has(back, 'walk:G'));
});

test('aid is finite and only becomes available at distribution, never on announcement', () => {
  const s = at('G');
  for (const id of ['REC.aid_plan', 'REC.aid_arrival']) activate(s, { id });
  assert.equal(s.depots.G.water, 24);
  activate(s, { id: 'REC.aid_distribution' });
  assert.equal(s.depots.G.water, 80);
  assert.equal(s.community.food, 56);
  activate(s, { id: 'REC.aid_distribution' });
  assert.equal(s.depots.G.water, 80);
  s.pending = [];
  const got = act(s, 'claim_service:food:5');
  assert.equal(got.depots.G.food, 35);
  assert.equal(got.bag.food, 7);
});

test('G closes during a claim with no partial transfer', () => {
  const s = at('G', 1379);
  const next = act(s, 'claim_service:water:5');
  assert.deepEqual(next.depots, s.depots);
  assert.deepEqual(next.bag, s.bag);
});

test('talk and assist unlock company, help costs stock, LLM is unavailable', () => {
  const s = at('H1');
  const known = act(s, 'contact:N01', 'assist:N01', 'handover:food:N01', 'invite:N01');
  assert.equal(known.bag.food, 1);
  assert.equal(known.npcs[0].bag.food, 2);
  const moved = act(known, 'travel_together:G');
  assert.equal(moved.npcs[0].loc, moved.loc);
  assert.equal(moved.loc, 'G');
  assert.equal(llmDialogue.available, false);
  assert.equal(typeof llmDialogue.health, "function");
});

test('barter needs mutual agreement then a valid three-minute slot', () => {
  const s = at('C');
  assert.throws(() => act(s, 'barter:0'));
  const agreed = act(s, 'offer:2');
  assert.deepEqual(agreed.bag, s.bag);
  assert.ok(!has(agreed, 'barter:901'));
  const done = act(agreed, 'wait:trade', 'barter:901');
  assert.equal(done.t, 906);
  assert.equal(done.bag.water, 0);
  assert.equal(done.bag.food, 4);
  assert.equal(done.shop.food, 22);
  assert.equal(done.shop.water, 50);
  assert.throws(() => act(done, 'barter:901'));
  assert.throws(() => act(agreed, 'wait:60', 'barter:901'));
});

test('insufficient counterparty stock or an absent operator transfers nothing', () => {
  const s = at('C');
  s.shop.food = 1;
  const next = act(s, 'offer:2', 'wait:trade', 'barter:901');
  assert.deepEqual(next.bag, s.bag);
  assert.deepEqual(next.shop, s.shop);
  s.npcs.find(n => n.id === 'N03').loc = 'W';
  assert.ok(!has(s, 'offer:1'));
});

test('W has no public stock or service and consignment has a round trip', () => {
  const w = act(at('C'), 'walk:W');
  assert.ok(!has(w, 'access_or_return'));
  assert.ok(!ids(w).some(k => /^(offer|claim_service|search|relocate_asset)/.test(k)));
  const s = at('C');
  s.shop.food = 0;
  const departed = act(s, 'wait:60');
  assert.equal(departed.warehouse.food, 47);
  assert.ok(!has(departed, 'offer:1'));
  const delivered = act(departed, 'wait:15', 'wait:15');
  assert.equal(delivered.shop.consigned, 1);
  const traded = act(delivered, 'offer:1', 'wait:trade', 'barter:991');
  assert.equal(traded.warehouse.proceeds, 1);
  assert.equal(traded.shop.consigned, 0);
});

const injured = (level, cause = 'unknown') => {
  const s = prepare({ prep: { aid: 6 } });
  injure(s, level, cause, 'test');
  return s;
};
const solo = i => 'treat:' + i + ':aid:self';
test('an NPC eating at the transfer boundary cannot hand over a missing ration', () => {
  const s = at('H1', 1079);
  const n = s.npcs[0];
  Object.assign(n, { met: true, trust: 3 });
  s.stores.H1.food = 0;
  const done = act(s, 'request:food:N01');
  assert.equal(done.npcs[0].bag.food, 0);
  assert.equal(done.bag.food, s.bag.food);
});

test('closure ejects occupants and clearance does not cancel a second cause', () => {
  const s = at('G');
  activate(s, { id: 'HLT.use_hold', target: 'G' });
  activate(s, { id: 'GOV.access_restriction', target: 'G' });
  activate(s, { id: 'REC.assessment_clearance', target: 'G' });
  assert.equal(s.inside, false);
  assert.equal(game.view(s).closed, true);
  activate(s, { id: 'REC.restriction_release', target: 'G' });
  assert.equal(game.view(s).closed, false);
});

test('the clinic charges only for finite supplies', () => {
  const s = at('G');
  const next = act(s, 'claim_service:aid:water', 'claim_service:dressing:food');
  assert.deepEqual(next.clinic, { aid: 3, dressing: 1 });
  assert.equal(next.bag.water, 1);
  assert.equal(next.bag.food, 1);
  assert.equal(next.bag.aid, 3);
});

test('I=2 requires stabilization, main treatment and minor care without HP refunds', () => {
  const s = act(injured(2), solo(2), solo(2), solo(1));
  assert.equal(s.body.H, 6000 - 60 * 6 - 10 * 3);
  assert.equal(s.body.I, 0);
  assert.equal(s.t, 70);
  assert.equal(s.bag.aid, 3);
});

test('leaving cancels stabilization and an equal injury never changes its cause', () => {
  const s = act(injured(2, 'trauma'), solo(2));
  injure(s, 2, 'cold', 'test');
  assert.equal(s.injury.cause, 'trauma');
  assert.equal(act(s, 'walk:G').injury.stable, false);
});

test('I=3 solo treatment takes 190 minutes and six units', () => {
  const s = act(injured(3), solo(3), solo(2), solo(2), solo(1));
  assert.equal(s.t, 190);
  assert.equal(s.bag.aid, 0);
  assert.equal(s.body.I, 0);
});

test('I=3 assisted treatment takes 130 minutes and five units', () => {
  const s = injured(3);
  Object.assign(s, { loc: 'G', t: 900 });
  const done = act(s, 'treat:3:aid:N04', solo(2), solo(2), solo(1));
  assert.equal(done.t, 1030);
  assert.equal(done.bag.aid, 1);
});

test('helper departure preserves the completed fraction without spending supplies', () => {
  const s = injured(3);
  s.t = 30;
  Object.assign(s.npcs[0], { loc: 'HP', trust: 1 });
  const interrupted = act(s, 'treat:3:aid:N01');
  assert.equal(interrupted.t, 60);
  assert.equal(interrupted.bag.aid, 6);
  assert.equal(interrupted.injury.progress, 60);
  assert.equal(act(interrupted, solo(3)).t, 120);
});

test('cause-specific care includes dressing, scissors, trauma and cold fallback', () => {
  const cut = injured(2, 'laceration_burn');
  assert.equal(act(cut, solo(2)).t, 45);
  Object.assign(cut.bag, { scissors: 1, dressing: 1 });
  assert.equal(act(cut, 'treat:2:dressing:self').t, 20);
  const cold = injured(2, 'cold');
  assert.throws(() => act(cold, solo(2)));
  assert.equal(act(cold, 'treat:warm', solo(2)).t, 90);
  const fall = injured(2, 'trauma');
  Object.assign(fall.bag, { scissors: 1, dressing: 1 });
  assert.ok(!has(fall, 'treat:2:dressing:self'));
  assert.equal(act(fall, solo(2)).t, 30);
});

test('death interrupts treatment before items or healing are awarded', () => {
  const s = injured(3);
  s.body.H = 9;
  const dead = act(s, solo(3));
  assert.equal(dead.t, 1);
  assert.equal(dead.outcome, 'DEAD');
  assert.equal(dead.bag.aid, 6);
  assert.equal(dead.body.I, 3);
});

test('explicit abandonment is final, costs no time and restores a receipt', () => {
  const s = act(prepare(), 'abandon');
  assert.equal(s.t, 0);
  assert.equal(game.view(game.restore(game.save(s))).receipt.outcome, 'ABANDONED');
  assert.deepEqual(ids(s), []);
  assert.throws(() => act(s, 'wait:1'));
});

test('lethal damage wins at the exact deadline', () => {
  const s = at('HP', DEADLINE - 1);
  Object.assign(s.body, { W: 0, H: 12 });
  assert.equal(act(s, 'wait:1').outcome, 'DEAD');
});

test('mid-route horizon keeps the true position, exact arrival is ordinary survival', () => {
  const s = at('HP', DEADLINE - 1);
  const end = act(s, 'walk:G');
  assert.equal(end.outcome, 'SURVIVED_IN_TRANSIT');
  assert.equal(game.view(end).receipt.transit.elapsed, 1);
  assert.equal(end.loc, 'HP');
  s.t = DEADLINE - game.view(s).actions.find(a => a.id === 'walk:G').minutes;
  assert.equal(act(s, 'walk:G').outcome, 'SURVIVED');
});

test('a complete stay-at-home route can finish on the road and reload mid-step', () => {
  let s = prepare({ reserve: 64 });
  while (s.t < DEADLINE - 720 && !s.outcome) s = act(s, has(s,'sort_stock') ? 'sort_stock' : nextChoice(game.view(s)));
  while (s.t < DEADLINE - 1 && !s.outcome) {
    const left = DEADLINE - 1 - s.t;
    s = act(s, s.pending.length ? nextChoice(game.view(s)) : 'wait:' + (left >= 60 ? 60 : left >= 15 ? 15 : 1));
  }
  assert.deepEqual(s.visited, ['HP']);
  const end = act(s, 'walk:G');
  assert.equal(end.outcome, 'SURVIVED_IN_TRANSIT');
  assert.deepEqual(game.restore(game.save(end)), end);
});

for (const season of Object.keys(seasons)) test('56-day public-view survival with aid · ' + season, () => {
  let s = prepare({ season });
  while (!s.outcome && s.journal.length < 650) s = act(s, nextChoice(game.view(s)));
  assert.equal(s.outcome, 'SURVIVED');
  assert.equal(s.t, 80640);
  assert.ok(s.stats.claimed > 0);
  assert.ok(s.stats.incidents > 30);
  assert.deepEqual(game.restore(game.save(s)), s);
});

console.log(JSON.stringify({ checkCount: checks.length, checks }));

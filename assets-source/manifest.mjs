// Regenerate from the repository root with node assets-source/manifest.mjs.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { allowed } from '../prototype/server.mjs';

const review = 'Project artwork. Original generation records and commercial clearance remain unverified.';
const synth = 'Original project synthesis. No external samples or recordings. Release review pending.';
const categories = {
  reference: ['experiments/u151-review/assets/style-b.png', 'Existing style review reference, unchanged', review],
  places: ['04abacb', 'Existing ART-B scene PNGs, 256x144, up to 64 colors. Earlier working files unavailable here.', review],
  people: ['8d4ba5a', 'Existing 128px neighbor portraits. Earlier working files unavailable here.', review],
  items: ['8d4ba5a', 'Existing 64px campaign item icons. Earlier working files unavailable here.', review],
  sprites: ['Staging A, c9f459d', 'Generated sheets sliced, downsampled and palette reduced. Player, silhouettes, extra items and vehicles.', review],
  symbols: ['Staging B, c9f459d', 'Indexed pixel glyphs and transparent facility markers. Original drawing recipe unavailable here.', review],
  endings: ['Staging B, c9f459d', 'Generated scene sheets downsampled and quantized to 64 colors', review],
  lighting: ['prototype/assets/places, staging B at c9f459d', 'Palette shifts and rain streak overlay for dusk, night and rain', review],
  overlays: ['prototype/assets/places', 'assets-source/artwork.py, per-place overlays and palette transforms, 64 colors', review],
  portraits: ['prototype/assets/people', 'assets-source/artwork.py, nearest-neighbor 2x and 3x', review],
  code: ['Project source', 'Unbundled ES modules, HTML, CSS, desktop entry points and scenarios', 'Project code, release review pending'],
  licenses: ['Electron 45.8.3 distribution, ODC, project notices', 'Offline license bundle', 'See licenses/NOTICE.txt'],
  font: ['notofonts/noto-cjk@523d033d6cb47f4a80c58a35753646f5c3608a78', 'Unmodified Sans/Variable/TTF/Subset/NotoSansKR-VF.ttf and LICENSE',
    'Copyright 2014-2021 Adobe. SIL OFL 1.1, see prototype/assets/font/OFL.txt. Reserved name Source.'],
  geography: ['OSM-SEOUL-CITYHALL-20261208', 'Selected evidence, internal game bindings, separate ODbL object and path extracts. See scripts/region.mjs.',
    '© OpenStreetMap contributors, ODbL 1.0 for derived geography. https://opendatacommons.org/licenses/odbl/1-0/'],
  music: ['assets-source/music.py', 'Original score, additive oscillators, circular tails, stereo PCM 48 kHz 24-bit master and 16-bit runtime', synth],
  ambience: ['Staging C, c9f459d and assets-source/ambience.py', 'Seeded filtered noise and droplets, floating-point render checked against staged PCM16, PCM24 masters', synth],
  action: ['Staging C, c9f459d', 'Seeded filtered noise and oscillators, mono PCM16', synth],
  ui: ['prototype/assets/audio/generate-ui-cues.py', 'Sinusoidal tones and envelopes, mono PCM16', synth],
};

const originalItems = ['water', 'food', 'aid', 'cell', 'blanket', 'dressing', 'scissors', 'coat', 'radio', 'light', 'flask'];
function category(path) {
  if (path.startsWith('licenses/osm-'))return 'geography';
  if (path.startsWith('licenses/')) return 'licenses';
  if (path==='RegionPackage.json' || path.startsWith('docs/')) return 'geography';
  if (path.startsWith('experiments/')) return 'reference';
  if (/\.(mjs|cjs|html|css|json)$/.test(path))return 'code';
  const [folder, file] = path.split('/').slice(-2);
  if (folder === 'audio') return file.split('.')[1];
  if (folder.startsWith('people-')) return 'portraits';
  if (folder === 'people') return /^(P|anon-)/.test(file) ? 'sprites' : 'people';
  if (folder === 'items') return originalItems.includes(file.slice(0, -4)) ? 'items' : 'sprites';
  if (folder === 'vehicles') return 'sprites';
  if (folder === 'markers' || folder === 'glyphs') return 'symbols';
  if (folder === 'places-variants') return /-(night|dusk|rain)\.png$/.test(file) ? 'lighting' : 'overlays';
  return folder;
}

export function manifest() {
  const paths=[...allowed.keys()].map(path=>path.slice(1));
  paths.push('prototype/server.mjs',...readdirSync('desktop').map(f=>'desktop/'+f),
    ...readdirSync('assets-source/audio').filter(f=>f.endsWith('.wav')).map(f=>'assets-source/audio/'+f));
  const assets = paths.sort().map(path => {
    const data = readFileSync(path);
    const key = category(path);
    if (!categories[key]) throw Error('Unclassified asset ' + path);
    return { path, category: key, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  });
  return { version: 2, packEligibility:false, scope: 'Served resources, desktop code and offline masters. ASAR packaging metadata and self hash covered separately.',
    categories: Object.fromEntries(Object.entries(categories).map(([key, [source, method, rights]]) =>
      [key, { source, method, rights }])), assets };
}

if (import.meta.main) writeFileSync('AssetManifest.json', JSON.stringify(manifest(), null, 2) + '\n');

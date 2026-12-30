// Regenerate from the repository root with node assets-source/manifest.mjs.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { allowed } from '../prototype/server.mjs';

const review = 'Production lineage is attached to each file. Commercial release review remains pending.';
const synth = 'Original project synthesis. No external samples or recordings. Release review pending.';
const categories = {
  reference: ['experiments/u151-review/assets-generation.json', 'Recorded ImageGen edit of style-a.png, with byte identity and dated prompts', review],
  places: ['51428b9 and assets-source/scenes.mjs', 'Historical project scene drawings rasterized to 256x144 ART-B dot art, up to 64 colors', review],
  people: ['assets-source/rebuild.py', 'Original keyed 128px neighbor portraits', review],
  items: ['assets-source/rebuild.py', 'Original 64px pixel item icons', review],
  sprites: ['assets-source/rebuild.py', 'Original player, silhouette, item and vehicle drawings', review],
  symbols: ['assets-source/rebuild.py', 'Original transparent pixel glyphs and facility markers', review],
  endings: ['assets-source/rebuild.py and scenes.mjs', 'Original scene-based compositions, up to 64 colors', review],
  lighting: ['prototype/assets/places and assets-source/rebuild.py', 'Palette shifts and seeded rain streaks', review],
  overlays: ['prototype/assets/places', 'assets-source/artwork.py, per-place overlays and palette transforms, 64 colors', review],
  portraits: ['prototype/assets/people', 'assets-source/rebuild.py, nearest-neighbor 2x and 3x', review],
  code: ['Project source', 'Unbundled ES modules, HTML, CSS, desktop entry points and scenarios', 'Project code, release review pending'],
  licenses: ['Electron 45.6.1 distribution, ODC, project notices', 'Offline license bundle', 'See licenses/NOTICE.txt'],
  font: ['notofonts/noto-cjk@523d033d6cb47f4a80c58a35753646f5c3608a78', 'Unmodified Sans/Variable/TTF/Subset/NotoSansKR-VF.ttf and LICENSE',
    'Copyright 2014-2021 Adobe. SIL OFL 1.1, see prototype/assets/font/OFL.txt. Reserved name Source.'],
  geography: ['OSM-SEOUL-CITYHALL-20261208', 'Selected evidence, internal game bindings, separate ODbL object and path extracts. See scripts/region.mjs.',
    '© OpenStreetMap contributors, ODbL 1.0 for derived geography. https://opendatacommons.org/licenses/odbl/1-0/'],
  music: ['assets-source/music.py', 'Original score, additive oscillators, circular tails, stereo PCM 48 kHz 24-bit master and 16-bit runtime', synth],
  ambience: ['Staging C, c9f459d and assets-source/ambience.py', 'Seeded filtered noise and droplets, floating-point render checked against staged PCM16, PCM24 masters', synth],
  action: ['assets-source/rebuild.py', 'Seeded filtered noise and envelopes, mono PCM16', synth],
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

const sha=data=>createHash('sha256').update(data).digest('hex');
const rebuilt=new Map(JSON.parse(readFileSync(new URL('./rebuild-record.json',import.meta.url)))
  .map(({path,...row})=>[path,row]));
const generator='assets-source/rebuild.py';
const historicalArtCommit='51428b9';

export function manifest() {
  const paths=[...allowed.keys()].map(path=>path.slice(1));
  paths.push('prototype/server.mjs',...readdirSync('desktop').map(f=>'desktop/'+f),
    ...readdirSync('assets-source/audio').filter(f=>f.endsWith('.wav')).map(f=>'assets-source/audio/'+f));
  const assets = paths.sort().map(path => {
    const data = readFileSync(path);
    const key = category(path);
    if (!categories[key]) throw Error('Unclassified asset ' + path);
    const sha256=sha(data),record=rebuilt.get(path);
    if(record?.sha256!==undefined && record.sha256!==sha256)throw Error('Regenerate or verify '+path);
    const lineage=record && {
      method:record.method, seed:record.seed,
      toolchain:record.method==='recorded-imagegen-edit'?'ImageGen, model revision not exposed':'Python 3.13.13, Pillow 12.3.0, NumPy 2.4.4, Playwright 1.66.0',
      inputs:[...(record.method==='recorded-imagegen-edit'?[]:[generator]),...record.inputs]
        .map(path=>({path,sha256:sha(readFileSync(path)),...(path==='assets-source/scenes.mjs'?{derivedFromGit:historicalArtCommit}:{})})),
      rightsBasis:record.method==='recorded-imagegen-edit'?'Tool and input recorded. Terms and distribution rights require review.':
        'Generated from versioned project code and inputs. Distribution approval pending.',
    };
    return {path,category:key,bytes:data.length,sha256,...(lineage?{lineage}:{})};
  });
  return { version: 3, packEligibility:false, scope: 'Served resources, desktop code and offline masters. ASAR packaging metadata and self hash covered separately.',
    categories: Object.fromEntries(Object.entries(categories).map(([key, [source, method, rights]]) =>
      [key, { source, method, rights }])), assets };
}

if (import.meta.main) writeFileSync('AssetManifest.json', JSON.stringify(manifest(), null, 2) + '\n');

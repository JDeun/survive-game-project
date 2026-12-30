// Regenerate with node prototype/assets/places/generate.mjs. All coordinates are
// in the original drawing's 800 x 400 frame, except the 1440 x 900 title panorama.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ink = '10191e', shadow = '1c282d', slate = '344349', tin = '728185', light = 'c8c6af';
const paint = c => c.startsWith('@') ? `url(#${c.slice(1)})` : '#' + c;
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const alpha = a => a === 1 ? '' : ` opacity="${a}"`;
const box = (x, y, w, h, c, a = 1, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${paint(c)}"${alpha(a)}/>`;
const oval = (x, y, w, h, c, a = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${paint(c)}"${alpha(a)}/>`;
const shape = (c, d, a = 1) => `<path fill="${paint(c)}" d="${d}"${alpha(a)}/>`;
const line = (c, w, d, a = 1) => `<path fill="none" stroke="${paint(c)}" stroke-width="${w}" d="${d}"${alpha(a)}/>`;
const group = (transform, drawing, a = 1) => `<g transform="${transform}"${alpha(a)}>\n${drawing}\n</g>`;
const at = (x, y, drawing, a) => group(`translate(${x} ${y})`, drawing, a);
const stops = colors => colors.split(' ').map((c, i, all) =>
  `<stop offset="${(i / (all.length - 1)).toFixed(3)}" stop-color="#${c}"/>`).join('');
const wash = (id, colors, x = 0, y = 1) =>
  `<linearGradient id="${id}" x2="${x}" y2="${y}">${stops(colors)}</linearGradient>`;
const pattern = (id, w, h, drawing) =>
  `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${drawing}</pattern>`;

// Scattered marks are fixed across regenerations and do not depend on game state.
function flecks(x, y, w, h, n, color, length = 8, height = 2) {
  let seed = 397;
  const random = m => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * m);
  };
  return shape(color, repeat(n, () =>
    `M${x + random(w)} ${y + random(h)}h${1 + random(length)}l-2 ${1 + random(height)}z`), .32);
}

function plate(layers, defs = '', w = 800, h = 400) {
  const materials = {
    sky: wash('sky', '485e71 92a1a2 deb798'),
    steel: wash('steel', '273339 879598 c3c7bb 526269 28363c 778480', 1, 0),
    brick: pattern('brick', 70, 30, line(ink, 2, 'M0 0H70M0 15H70M0 30H70M16 0V15M51 15V30', .55) +
      shape(light, 'M0 2H15V11H0ZM54 17H70V28H54Z', .07)),
    haze: `<radialGradient id="haze"><stop stop-color="#ffdfad" stop-opacity=".65"/><stop offset="1" stop-color="#f9cfa5" stop-opacity="0"/></radialGradient>`,
  };
  const body = layers.join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
${Object.entries(materials).filter(([id]) => body.includes(`url(#${id})`)).map(([, value]) => value).join('\n')}
${defs}
<radialGradient id="edge" r=".7"><stop offset=".35" stop-color="#08121a" stop-opacity="0"/><stop offset="1" stop-color="#060d17" stop-opacity=".67"/></radialGradient>
<filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency=".52" numOctaves="3" seed="41"/>
  <feColorMatrix type="saturate" values="0"/>
</filter>
</defs>
${body}
${box(0, 0, w, h, '@edge')}
<rect width="100%" height="100%" filter="url(#grain)" opacity=".19" style="mix-blend-mode:soft-light"/>
</svg>\n`;
}

// A row of stepped apartment blocks, narrow balconies and rooftop lift housings.
function skyline(x, baseline, heights, width, wall, glass) {
  return heights.map((h, i) => {
    const left = i * width, top = -h;
    const windows = repeat(Math.floor((h - 5) / 13), j =>
      `M${left + 5} ${top + j * 13 + 6}h${width - 16}v7h${16 - width}z`);
    return at(x, baseline, box(left, top, width, h, wall) +
      box(left + 6, top - 7, width / 3, 8, wall) + box(left + width - 9, top, 9, h, ink, .28) +
      shape(glass, windows, .6) + box(left + width / 2, top, 4, h, wall) +
      line(wall, 1.5, `M${left + 10} ${top}v-17`));
  }).join('');
}

function railing(x, y, count, spacing, h, c = shadow) {
  return at(x, y, line(c, 5, `M0 0H${count * spacing}M0 ${h - 6}H${count * spacing}`) +
    line(c, 3, repeat(count + 1, i => `M${i * spacing} 0v${h}`)) +
    box(0, -3, count * spacing, 1.5, 'bec9c5', .6));
}

function bowl(x, y, scale = 1) {
  return group(`translate(${x} ${y}) scale(${scale})`,
    oval(0, 34, 52, 6, ink, .55) + box(-22, 26, 44, 10, '465459') +
    shape('@steel', 'M-51 0Q-47 32-15 33H16Q44 32 51 0Z') +
    oval(0, 0, 51, 10, light) + oval(0, 1, 48, 8, slate) + oval(0, 3, 43, 5, shadow) +
    line('d6e2db', 2, 'M-45 7Q0 18 42 8', .65));
}

function kitchen() {
  const faucet = 'M460 275V149C460 48 306 40 306 142V159';
  return plate([
    box(0, 0, 800, 400, '@tile'), box(0, 0, 800, 286, '@grout'),
    box(204, 0, 430, 197, shadow), box(217, 0, 403, 178, '@sky'),
    skyline(217, 178, [91, 69, 83, 109, 65, 74, 113], 57, '67717b', '414f5a'),
    line('313e46', 2, 'M214 46Q326 96 619 36M214 66Q463 96 619 44'),
    box(214, 0, 405, 177, 'b5c6c2', .19), box(399, 0, 17, 182, shadow),
    box(203, 181, 434, 11, '859294'), box(189, 193, 462, 7, 'b1b0a1'),
    shape(ink, 'M188 200H651L599 227H130Z', .53),
    // Dish rack and plates, left in shadow.
    repeat(5, i => group(`translate(${39 + i * 26} 212) rotate(-16)`,
      oval(0, 0, 25, 68, light) + oval(-3, 1, 24, 67, '566669') + oval(-5, 4, 13, 49, slate))),
    line(shadow, 6, 'M0 220H209L200 277H0M0 247H204M50 221L57 278M114 221L121 278M174 221L181 278'),
    box(679, 0, 121, 56, shadow), line(ink, 5, 'M727 56V144'),
    oval(727, 176, 33, 40, '333e40'), oval(724, 172, 29, 38, '4a5656'),
    shape('@counter', 'M0 277H800V400H0Z'), line('ccd4c9', 3, 'M0 279H800M0 378H800', .64),
    shape('afb5ac', 'M176 304H605L671 366H104Z'),
    shape('2e3c41', 'M182 308H598L650 361H121Z'),
    shape(ink, 'M191 311H587L609 341H162Z'),
    shape('59686c', 'M164 342H608L628 357H147Z'), oval(385, 350, 27, 5, shadow),
    oval(447, 285, 71, 9, shadow, .8), box(432, 234, 56, 49, '@steel', 1, 6),
    line(ink, 28, faucet), line('66777a', 22, faucet), line('c5d0c9', 5, 'M454 221V145C454 55 301 48 301 144'),
    line('313d43', 6, 'M466 223V147C466 61 321 44 314 135'),
    box(289, 147, 34, 24, '@steel', 1, 3), box(291, 168, 30, 6, ink), box(290, 148, 30, 2, 'ecdfc5'),
    box(428, 260, 65, 4, slate), box(430, 277, 62, 8, '@steel'),
    shape('afbbb7', 'M432 232L520 199L533 201L531 209L487 235H432Z'),
    shape(slate, 'M432 235H487L531 209L482 241H433Z'),
    bowl(666, 278, .87), bowl(695, 317, 1.16),
    line('cbd8d5', 2, 'M636 256L577 201M643 258L588 198'),
    shape('74594a', 'M0 288L85 282L159 303L108 342L78 400H0Z'),
    line('b79575', 3, 'M0 312L106 294M14 400L62 328L138 302M24 400L69 329L145 302', .63),
    flecks(170, 291, 410, 11, 35, light),
  ], wash('tile', '28363b 778484 3e5156', 1, 0) +
    pattern('grout', 91, 52, line(ink, 3, 'M0 52V0H91', .67)) +
    wash('counter', '748488 9aa59f 516068 29363d'));
}


function hall() {
  const slip = (x, y, angle, length, c) => group(`translate(${x} ${y}) rotate(${angle})`,
    box(6, 8, 91, length, ink, .46) + box(0, 0, 91, length, c) +
    line('747369', 1.4, repeat(Math.floor((length - 17) / 10), i => `M8 ${16 + i * 10}h75`) +
      `M24 9V${length - 8}M67 9V${length - 8}`, .61) +
    line('764637', 3, `M8 ${46 + angle * 5}l73 -3M8 ${length - 30}l74 1`, .85) +
    at(0, 15 + angle * 3, shape('484d49', 'M14 32l62 -2 -11 4 -18 -1 -28 2zM46 62l34 -1 -23 4z', .42)) +
    shape('e0d6b9', `M76 ${length}l15 -17v17z`) + oval(47, 4, 4, 4, '8d4531'));
  return plate([
    box(0, 0, 800, 400, '@plaster'), box(0, 242, 800, 158, '344643'), box(0, 238, 800, 6, '233131'),
    box(0, 0, 180, 355, shadow), box(0, 6, 167, 320, '@sky'),
    skyline(0, 326, [153, 112, 122], 55, '657478', '415460'),
    box(0, 166, 168, 162, 'bdc8ba', .47), box(0, 131, 174, 11, slate), box(74, 0, 11, 339, slate),
    shape('e4d8ac', 'M178 27L671 140V294L178 167Z', .16),
    box(225, 26, 479, 247, ink, .48), box(213, 17, 480, 244, '939890'), box(219, 23, 468, 233, ink),
    box(223, 27, 460, 218, '354841'), line('697567', 3, 'M224 243V28H682'),
    flecks(230, 33, 439, 208, 75, 'a09b82'),
    slip(251, 65, -5, 130, '98977f'), slip(324, 47, 3, 158, 'bcb8a1'), slip(430, 45, -1, 177, 'c9c4a9'),
    slip(542, 48, 3, 182, 'adae99'), slip(527, 165, -4, 122, 'd4caae'),
    box(225, 245, 461, 5, 'a8ac9e'), box(240, 240, 39, 5, 'd9cfad'),
    // Overlapping chair backs and the unattended registration desk.
    repeat(3, i => at(44 + i * 112, 291,
      line('839293', 6, 'M4 120V9Q4 0 15 0H84Q95 0 95 9V120') +
      box(0, 5, 100, 52, '23383c', 1, 9) + box(24, 14, 52, 7, '111e24', 1, 3) +
      line('657571', 2, 'M5 8H91'))),
    shape('73604f', 'M406 321H800V400H296Z'), shape('322f2c', 'M296 389H800V400H282Z'),
    shape('c0baa3', 'M494 335L600 339L573 369L447 363Z'), line(ink, 5, 'M494 364L562 349'),
    box(655, 306, 49, 40, '@steel'), oval(680, 306, 25, 5, ink),
    line(shadow, 5, 'M672 320L651 259M678 314L688 245M692 319L717 261'),
    line('9e604d', 4, 'M674 320L671 256'), box(750, 0, 50, 400, ink, .62),
  ], wash('plaster', '899795 686f68 393d38', 1, 0));
}

function bottle(x, y) {
  return at(x, y,
    oval(25, 127, 34, 5, ink, .7) +
    shape('@water', 'M13 9H36V21Q37 25 48 34L49 46L46 60V82L50 112Q52 129 40 129H10Q0 129 1 116L4 85V62L1 43Q0 34 13 23Z') +
    box(11, 5, 27, 15, '43606b', 1, 2) + box(12, 4, 25, 3, '90a5a6') +
    line('d8e1d5', 3, 'M17 24L9 37V48M9 66V78M10 90L7 112M4 43H47M4 53H47M5 96H48M5 104H49', .8) +
    line(slate, 2, 'M3 46H48M4 57H47M3 99H49M7 121H44'));
}

function shop() {
  const pouch = (x, y, angle) => group(`translate(${x} ${y}) rotate(${angle})`,
    shape('@foil', 'M0 0H80L75 12L85 85L79 96L81 102H-5L1 90L-2 76L7 13Z') +
    shape('d4b389', 'M8 13L42 20L18 20L-1 78ZM13 86L69 72L56 83L79 86L9 94Z', .45) +
    line('5c473b', 3, 'M2 7H79M-1 96H78M68 28L55 63L61 62', .7));
  return plate([
    box(0, 0, 800, 400, '@shade'),
    box(633, 0, 167, 360, '@sky'), box(662, 57, 138, 238, '646665'), box(662, 57, 138, 238, '@brick'),
    box(709, 115, 91, 93, slate), railing(670, 209, 10, 16, 86),
    box(632, 0, 28, 340, shadow), box(729, 0, 13, 312, shadow),
    repeat(7, i => box(53 + i * 86, 0, 6, 340, slate, .5)),
    repeat(4, i => at(60 + i * 46, 19, box(0, 0, 40, 52, '635849') + oval(20, 1, 20, 4, '8b8273') +
      box(0, 46, 40, 5, '96856f'), .74)),
    repeat(2, i => at(0, 70 + i * 176, box(0, -7, 609, 5, '78807e') +
      box(0, -2, 609, 35, '39464b') + box(0, 3, 606, 21, shadow) + box(0, 27, 609, 4, tin) +
      repeat(5, j => box(20 + j * 120, 6, 53, 13, '828577', .49)))),
    box(598, 0, 25, 370, '@steel'), box(13, 0, 26, 340, slate),
    bottle(233, 109), pouch(424, 139, -2),
    line(tin, 2, 'M64 221H591M140 222V239M332 222V240M545 222V239'),
    // One sheet taped over the old price rail, with the barter items above.
    group('translate(282 222) rotate(-4)',
      box(9, 9, 155, 105, ink, .74) +
      shape('@sheet', 'M0 0H158L154 81L140 105H0Z') + shape('897d68', 'M140 105L132 85L154 81Z') +
      line('8f856d', 1.5, 'M1 57L153 51M78 1L70 99', .4) +
      shape('c4ab78', 'M-13 8L39 -12L45 6L-6 25ZM119 -15L171 1L167 18L115 1Z', .88)),
    shape('624e40', 'M0 330L800 352V400H0Z'), line('a89775', 3, 'M0 331L800 354'),
    flecks(15, 340, 733, 52, 45, 'c6a787', 23), box(543, 330, 257, 70, shadow),
    shape('424d4b', 'M542 330L577 277H764L800 330Z'),
    repeat(3, i => repeat(6, j => box(578 + j * 28 - i * 5, 283 + 14 * i, 21, 10, i === 2 && j === 5 ? '93634d' : ink, 1, 2))),
    line('687879', 3, 'M544 333H800M570 350H758'),
    shape(ink, 'M0 280L82 282L143 359V400H0Z'),
  ], wash('shade', '121c24 384044 4f5149', 1, 0) + wash('water', '57737d a1b8b8 516f7b 304657 819fa3', 1, 0) +
    wash('foil', '5f493c 99704e b58c60 74533e', 1, 0) + wash('sheet', 'e0d5b3 c0bda5 dcd3bc', 1, .5));
}

function gym() {
  // Project equal sleeping spaces onto the receding timber floor.
  const project = (x, y) => `${Math.round(396 + x * (y - 114) / 230)} ${y}`;
  const bays = [178, 201, 236, 296, 390];
  return plate([
    box(0, 0, 800, 400, '@hall'), box(0, 108, 800, 64, '374747'),
    repeat(12, i => at(10 + 66 * i, 19, box(0, 0, 53, 63, shadow) + box(3, 3, 47, 57, '@sky') +
      line('47595e', 3, 'M4 31H50M26 0V61'))),
    repeat(4, i => box(63 + i * 198, 0, 16, 166, slate)),
    box(0, 90, 800, 7, shadow), box(0, 160, 800, 9, ink),
    repeat(2, i => at(316 + i * 44, 99, box(0, 0, 43, 68, ink) + box(2, 3, 39, 63, '263236') +
      box(10, 12, 23, 25, '657679') + box(i ? 4 : 34, 39, 4, 14, tin))),
    line(ink, 5, 'M491 0V60M552 0V60'), box(473, 44, 98, 60, shadow),
    box(477, 47, 90, 53, '899393'), line(slate, 4, 'M502 91V74H543V91Z'),
    line('805036', 5, 'M500 96H545'), line('abae99', 2, 'M505 99L511 120H534L540 99M512 98L530 118M532 99L514 119'),
    box(0, 169, 800, 231, '@timber'),
    line('271f20', 1.5, repeat(59, i => `M${project((i - 29) * 25, 169)}L${project((i - 29) * 25, 400)}`), .42),
    line('392d28', 1, 'M0 186H800M0 215H800M0 255H800M0 318H800', .55),
    shape('c2ccbb', 'M25 169H66L-179 396H-290ZM210 169H282L199 400H12ZM529 169H594L776 400H656Z', .14),
    line('c6b696', 3, 'M0 202H800M412 169L440 400M0 308Q378 349 800 309', .57),
    repeat(4, row => line('dec995', 2 + row, repeat(7, i => {
      const x = (i - 3) * 202, near = bays[row + 1] - 5, far = bays[row] + 2;
      return `M${project(x - 86, far)}L${project(x + 86, far)}L${project(x + 86, near)}L${project(x - 86, near)}Z`;
    }), .94)),
    flecks(0, 200, 795, 200, 92, 'cfb893', 14),
    repeat(4, i => at(51 + i * 9, 130 + i * 8, box(0, 0, 131, 14, '212e32', 1, 5) +
      box(2, 1, 120, 5, '627477', 1, 3))),
    // Folded blanket and a rolled mat in the first occupied space.
    group('translate(169 308) skewX(-17)', box(-12, 6, 133, 31, ink, .7, 9) +
      box(0, -6, 109, 35, '28373d', 1, 7) + box(2, -12, 108, 24, '52686c', 1, 8) +
      line('83948e', 4, 'M16 -10V10M23 -10V11M5 17H103M7 23H84', .82)),
    group('translate(630 211) scale(.6)', box(0, 0, 120, 36, '354e52', 1, 8) +
      oval(5, 18, 14, 18, '67807c') + oval(6, 18, 8, 11, shadow) + box(76, 0, 11, 36, shadow)),
  ], wash('hall', '1b272f 677574') + wash('timber', '594b3f 967557 705643 433c38'));
}


function warehouse() {
  return plate([
    box(0, 0, 800, 400, '594a43'), box(0, 0, 800, 355, '@brick'),
    box(117, 0, 563, 340, ink), box(127, 0, 541, 327, '@iron'),
    repeat(18, i => at(130, -10 + i * 19, box(0, 0, 534, 5, ink, .67) +
      box(0, 6, 534, 2, 'a5af9f', .43) + box(0, 11, 534, 2, shadow, .3))),
    box(117, 0, 17, 334, '@steel'), box(662, 0, 17, 334, '@steel'),
    box(391, 0, 23, 330, shadow), box(395, 0, 5, 330, tin), box(132, 301, 535, 22, slate),
    flecks(134, 5, 513, 312, 192, '291d19', 18, 3),
    repeat(2, i => at(305 + i * 126, 158, box(5, 6, 66, 52, ink, .65, 4) + box(0, 0, 66, 52, '625448', 1, 3) +
      line(ink, 15, 'M18 39V24Q18 9 33 9Q48 9 48 24V39') + line('9e9076', 6, 'M16 36V23Q19 5 33 7Q47 8 47 23V36'))),
    line(ink, 11, 'M332 173Q396 262 467 174M340 175Q399 236 461 174'),
    repeat(13, i => group(`translate(${338 + i * 10} ${Math.round(177 + 42 * i * (12 - i) / 36)}) rotate(${52 - 9 * i})`,
      line(i % 2 ? '928574' : 'b0a791', 3, 'M-5 -4H5Q12 0 5 4H-5Q-12 0 -5 -4Z'))),
    group('translate(402 213) rotate(7)', line(ink, 12, 'M-13 19V1A13 13 0 0 1 13 1V19') +
      line('d6ceaf', 5, 'M-13 18V1A13 13 0 0 1 13 1V19') + box(-24, 14, 49, 39, '342d28', 1, 5) +
      box(-24, 14, 44, 35, '@brass', 1, 4) + oval(-2, 28, 4, 5, ink) + box(-4, 31, 4, 8, ink)),
    box(0, 332, 800, 68, '414746'), shape('757b70', 'M110 329H689L738 352H73Z'),
    line(ink, 5, 'M75 354H736'), flecks(12, 345, 762, 54, 147, '192125', 19),
    box(52, 0, 21, 326, '@steel'), line('292d2e', 8, 'M46 108H78M46 282H78'),
    shape(ink, 'M0 0H800V39L671 56H0Z', .56),
    repeat(2, i => at(79 + i * 621, 241, oval(13, 105, 42, 9, ink, .65) +
      box(0, 0, 34, 109, shadow, 1, 9) + box(0, 8, 34, 21, 'b6985c') + box(0, 49, 34, 21, '99824d') +
      box(6, 3, 6, 94, light, .19))),
    shape('141f24', 'M0 364L136 367L304 400H0ZM800 359L553 400H800Z', .78),
  ], wash('iron', '253338 5c6a6c 586368 2e4047', 1, .15) + wash('brass', '88613a d1b97b 926b46', 1, 0));
}

function sneakers(x, y, size, upper) {
  const shoe = at(0, 0,
    oval(-8, 46, 72, 14, ink, .75) +
    shape('9a9e90', 'M-71 25L56 5L58 30Q55 43 36 46L-41 57Q-77 56-71 25Z') +
    shape(upper, 'M-72 30Q-71 19-53 14L-29 7L-5 -23Q3 -30 18 -22L34 -13L49 -21Q58 -21 58 14V27Q49 34 29 36L-41 48Q-64 48-72 38Z') +
    shape(ink, 'M5 -20Q21 -16 33 -10L51 -17L45 -7Q24 6 5 -20Z') +
    shape('b1b09d', 'M-67 25Q-30 28-25 44Q-75 52-67 25Z', .5) +
    line('b8b7a5', 3, 'M-30 10L-12 17M-23 3L-5 10M-17 -4L1 3M-10 -11L7 -5M-66 41Q-41 49-22 42L46 30') +
    line(ink, 2, 'M14 3L-2 28L37 18L42 -3', .5) + flecks(-39, 22, 80, 13, 9, 'c1d2cb'));
  return group(`translate(${x} ${y}) scale(${size})`, at(40, -44, shoe) + shoe);
}

function threshold() {
  const leaf = shape('c5a45a', 'M0 0Q-17 -2-23 -12Q-14 -24-3 -21L0 -16L2 -22Q14 -25 23 -12Q15 -2 0 0Z') +
    line('826434', 1.6, 'M-14 -16L0 0L2 12M14 -18L0 0');
  return plate([
    box(0, 0, 800, 400, '53443e'), box(0, 0, 800, 400, '@brick'),
    box(170, 0, 469, 218, ink), box(184, 0, 441, 199, '@door'),
    box(200, 0, 405, 172, shadow), box(205, 0, 396, 167, '455752'),
    box(219, 0, 366, 152, '334542'), box(546, 0, 32, 70, shadow, 1, 5),
    box(551, 0, 20, 60, '@steel', 1, 5), line(ink, 8, 'M192 174H624'),
    box(146, 0, 15, 188, '877b66'), box(162, 0, 9, 188, slate),
    shape('7d8780', 'M141 200H642L689 232H97Z'), box(97, 232, 592, 31, slate),
    box(0, 263, 800, 137, '@wet'),
    line('273337', 2, 'M0 301H800M0 375H800M229 263L54 400M424 263L451 400M585 263L772 400'),
    shape('97aca8', 'M106 285L245 276L437 279L556 273L621 285L549 299L703 308L573 318L585 332L444 336L188 341L150 336L201 326L88 316L222 311Z', .48),
    line('c4cfbd', 2, 'M94 316L133 320L127 325M398 343L554 336M202 336H278M457 314H560M625 301L695 308'),
    flecks(46, 267, 694, 130, 157, 'c6d5cb', 14),
    sneakers(278, 267, 1.18, '303e43'), sneakers(480, 265, .92, '795b4e'),
    shape(ink, 'M0 0H69L42 158L71 302L0 330Z'), box(700, 0, 28, 288, '@steel'),
    group('translate(116 271) rotate(-42)', leaf), group('translate(637 340) rotate(70)', leaf),
    group('translate(405 371) scale(.72) rotate(-107)', leaf), group('translate(681 214) rotate(25)', leaf),
    group('translate(81 166) rotate(-24)', leaf), line(ink, 7, 'M0 12Q50 104 153 94M76 78L157 42'),
    repeat(13, i => group(`translate(${34 + i * 11} ${45 + (i * 23) % 54}) rotate(${i * 49})`, leaf, .63)),
  ], wash('door', '54645c 233735') + wash('wet', '647775 38484b 253037'));
}


function crackedWindow() {
  return plate([
    box(0, 0, 800, 400, '@plaster'),
    line('141f24', 4, 'M65 0L90 54L71 75L118 112L102 176L154 224L133 259L157 309M118 112L156 101L179 118L218 76M99 170L72 186L54 220M667 137L724 181L701 232L744 263L720 312L764 383'),
    line('b5b5a8', 1.5, 'M73 74L121 110L105 174L155 221M723 185L704 231L748 261', .63),
    box(186, 0, 481, 317, ink), box(195, 0, 462, 307, '6d7270'), box(205, 0, 442, 298, shadow),
    box(216, 0, 420, 280, '@sky'), skyline(216, 280, [147, 136, 174, 186, 113, 170, 195], 60, '58636b', '313e47'),
    shape('adb9b1', 'M216 0H350L226 280H216ZM416 0H599L433 280H316Z', .17),
    railing(218, 182, 15, 27, 98), line('23323a', 2, 'M216 72Q336 121 636 24M216 90Q317 156 636 25'),
    box(407, 0, 30, 281, shadow), box(408, 0, 7, 281, '839092'), box(432, 0, 3, 281, 'b0b7ac'),
    box(377, 78, 14, 69, slate, 1, 6), box(377, 79, 6, 59, light, .64, 3),
    box(208, 289, 434, 3, 'bec2b5'), box(159, 307, 534, 19, '3f484a'), box(160, 307, 532, 5, 'b0ab91'),
    // Newsprint pressed into the gap and folded back on itself.
    shape('101719', 'M417 116L457 128L497 207L544 248L528 279L557 305L402 302L389 264L425 224Z', .63),
    shape('898575', 'M422 113L463 140L484 201L515 247L506 281L548 294L447 303L418 280Z'),
    shape('@paper', 'M421 110L451 152L445 173L486 214L501 264L481 289L414 275L385 291L371 256L403 226L395 184L417 162Z'),
    shape('6e7066', 'M421 110L430 167L396 184L420 185L429 235L402 225L426 250L415 276L482 290L425 274L437 226L422 183L445 173Z'),
    shape('dfd6b8', 'M371 256L419 244L388 260L385 291Z'),
    line('67695c', 2, 'M407 192L414 219M411 191L418 218M451 194L470 216M447 199L465 219M442 228L459 269M448 226L465 268M455 227L472 267M462 225L479 267M389 267L407 256M392 271L408 260', .7),
    shape(ink, 'M0 0H52Q37 142 77 219L48 400H0Z'), line(ink, 5, 'M751 0V99'),
    box(738, 97, 26, 32, ink), shape('7f8374', 'M741 129H761C761 143 781 148 778 174C775 209 726 209 724 174C722 151 741 143 741 129Z', .83),
    line('c1c4ab', 3, 'M735 183Q725 163 739 151'), line('3d4643', 2, 'M746 130L745 171H758L755 130'),
    flecks(8, 327, 776, 70, 94, '908f7e', 16, 4),
  ], wash('plaster', '29383a 6e7977 394745', 1, .2) + wash('paper', 'c1baa4 e6dbb6 a99f88', .9, .5));
}

function waterline() {
  const tide = 'M0 205L45 203L71 208L132 204L148 210L207 208L231 211L251 206L304 210L340 202L384 206L407 202L446 209L466 206L491 210L558 204L574 208L620 205L675 210L722 202L800 208';
  return plate([
    box(0, 0, 800, 400, '@plaster'), box(0, 0, 800, 322, '@wallpaper', .35),
    box(219, 0, 438, 124, shadow), box(233, 0, 411, 108, '@sky'),
    shape('596767', 'M233 41L644 27V108H233Z'), line('b4b7a7', 4, 'M234 44L644 30'),
    oval(567, 4, 61, 59, shadow), oval(567, 4, 41, 40, '7c8381'), oval(567, 4, 22, 21, slate),
    railing(235, 7, 11, 37, 102), box(400, 0, 14, 110, ink), box(197, 121, 480, 9, '9b9985'),
    shape(ink, 'M196 130H677L629 150H186Z', .38),
    shape('d8cc9b', 'M234 130H546L323 328L0 345V278Z', .16),
    shape('@damp', tide + 'V327H0Z', .94), line('5b513e', 10, tide, .65),
    line('b3a475', 3, tide, .86), box(0, 208, 800, 114, '@wallpaper', .15),
    flecks(5, 191, 790, 32, 212, '423929', 15, 4),
    repeat(45, i => box((i * 167) % 800, 207 + i % 6, 2 + i % 7, 12 + (i * 89) % 83, '2d3631', .23)),
    shape('b3a782', 'M255 203L276 202L272 232L287 257L282 278L255 280L268 257L252 247Z'),
    shape('746c52', 'M255 203L252 247L267 259L257 278L246 274L250 244Z'),
    box(415, 249, 82, 48, shadow, .63, 6), box(413, 246, 81, 46, '969681', 1, 4),
    repeat(2, i => oval(434 + i * 39, 268, 16, 16, slate) + oval(428 + i * 39, 268, 2.5, 3, ink) +
      oval(440 + i * 39, 268, 2.5, 3, ink)),
    box(0, 315, 800, 20, '312e27'), box(0, 335, 800, 65, '465251'),
    shape('808e84', 'M0 339H371L328 355L409 360L216 365L102 392L0 386Z'),
    flecks(9, 338, 775, 60, 136, '161f20', 24),
    box(52, 0, 25, 342, '@steel'), box(44, 162, 41, 17, shadow),
    line(ink, 9, 'M692 325V19M688 77H795M730 5V325'),
    group('translate(551 262) rotate(-7)', box(-8, 15, 151, 89, '3d342e') +
      shape('735940', 'M0 15H135V104L0 88Z') + shape('927353', 'M0 15L36 -9L156 -3L135 15Z') +
      shape('57463a', 'M135 15L156 -3V86L135 104Z') + box(55, 15, 20, 82, 'b19366', .61) +
      shape('322f28', 'M0 65L29 66L54 63L78 72L110 61L135 67V104L0 88Z', .7)),
  ], wash('plaster', '797a67 afa888 7d7d6c', 1, .15) + wash('damp', '777257 555744 35413e') +
    pattern('wallpaper', 34, 41, line('514f3d', 1.5, 'M10 4Q25 17 14 34Q1 15 10 4ZM18 24Q21 12 30 14Q28 25 18 24Z')));
}


function stairwell() {
  const steps = [90, 110, 138, 174, 218, 276, 349, 440];
  const shards = [[349, 211, 20], [410, 211, 17], [287, 211, 42], [375, 262, 56],
    [301, 259, 25], [230, 266, 34], [482, 266, 30], [397, 333, 43], [166, 329, 41],
    [334, 327, 71], [263, 337, 22], [318, 164, 19], [391, 166, 32]];
  return plate([
    box(0, 0, 800, 400, '@cement'), box(227, 0, 424, 108, '@sky'),
    box(489, 0, 162, 93, '566263'), box(490, 0, 168, 93, '@brick'),
    box(508, 13, 94, 77, shadow), box(229, 0, 23, 98, shadow), box(451, 0, 17, 97, shadow),
    shape('b9cfcc', 'M251 0H451V91H406L390 61L375 46L382 20L342 46L333 40L311 77L252 70Z', .4),
    line('dde2d3', 2, 'M252 70L311 77L333 40L342 46L382 20L375 46L390 61L406 91'),
    shape('304049', 'M0 0H250V90L14 400H0ZM648 0H800V400H788L648 90Z'),
    repeat(7, i => {
      const y = steps[i], next = steps[i + 1], x = 250 - (y - 90), right = 640 + Math.round((y - 90) * .53);
      const mid = y + Math.round((next - y) * .57);
      return box(x, y, right - x, mid - y, '@riser') +
        shape('687373', `M${x} ${mid}H${right}L${right + next - mid} ${next}H${x - next + mid}Z`) +
        box(x - next + mid, next - 4, right - x + next - mid, 4, '9ba8a1') +
        flecks(x, mid, right - x, next - mid, 26, '263434', 13, 2);
    }),
    shape('ede4c2', 'M278 90H400L648 400H333Z', .12), shape(ink, 'M663 91L510 400H800Z', .36),
    ...shards.map(([x, y, w], i) => group(`translate(${x} ${y}) scale(${i % 2 ? -1 : 1} 1)`,
      shape(ink, `M-8 4L${w} -4L${w - 10} 5Z`, .68) +
      shape('81a1a5', `M0 0L${w} -${i + 7}l-4 ${i + 3}L${w / 2} 3Z`, .79) +
      line('e4f6e9', 2, `M0 0L${w} -${i + 7}l-4 ${i + 3}`))),
    flecks(210, 319, 250, 19, 45, 'ddf4ec', 10, 5), flecks(242, 252, 216, 14, 31, 'c4e4df', 8, 4),
    line('233239', 11, 'M660 34L800 181M698 74V154M755 134V221'), line('86908b', 3, 'M660 26L800 171'),
    line(ink, 17, 'M44 204V400M138 114V274M211 41V157'),
    shape('142025', 'M0 212L229 0H266L0 269Z'), line('adb0a0', 5, 'M0 210L228 0'),
    line('79594b', 10, 'M0 219L235 0'),
  ], wash('cement', '293639 707e80 27333b', 1, 0) + wash('riser', '222d32 425155 1c2a30', 1, .2));
}

function courtyard() {
  const jar = (x, y, scale) => group(`translate(${x} ${y}) scale(${scale})`,
    shape('@clay', 'M-36 0Q-33 9-49 24Q-69 61-36 121H36Q69 61 49 24Q32 10 36 0Z') +
    oval(0, 0, 46, 9, '191f20') + oval(0, -5, 40, 8, '5a4538') +
    line('99785c', 3, 'M-41 25Q0 38 41 25M-50 45Q0 59 50 45M-51 51Q0 65 51 51', .7));
  return plate([
    box(0, 0, 800, 400, '62554b'), box(0, 0, 800, 400, '@brick'),
    box(202, 31, 471, 256, '202723'), box(215, 48, 442, 221, '@paper'),
    box(434, 48, 222, 222, '394343', .5),
    repeat(11, i => box(222 + i * 42, 48, 5, 222, '3b3830', .79)),
    line('443d30', 5, 'M217 77H656M217 137H656M217 191H656M217 241H656'),
    box(420, 38, 19, 242, '262924'), box(325, 49, 94, 207, '343730'),
    // A sliver of an occupied room glimpsed through the sliding door.
    oval(408, 152, 214, 179, '@haze', .63),
    box(241, 231, 310, 20, '392b22'), box(240, 228, 317, 6, '916c4b'),
    bowl(330, 201, .76), bowl(462, 207, .57),
    line('e4ddbe', 4, 'M356 204L392 118M367 207L401 124'), line('b9c4b8', 5, 'M445 206L409 145'),
    oval(407, 138, 10, 16, 'bbbca8'), oval(404, 136, 6, 12, '74817c'),
    box(98, 0, 19, 294, '@steel'), jar(609, 168, .87), jar(715, 132, 1.24),
    shape(ink, 'M0 0H800V29L203 70L0 48Z'), line('837360', 4, 'M0 43L201 63L800 24'),
    shape('616b67', 'M0 278L800 238V400H0Z'), shape('@wall', 'M0 302L800 265V400H0Z'),
    line('1f2a2d', 4, 'M0 303L800 266M0 373L800 335M212 293V363M470 282V350M733 269V339M88 369V400M362 355V400M609 346V400'),
    line('b2b099', 4, 'M0 280L800 240'), flecks(10, 294, 780, 105, 110, '1c292b', 18, 5),
    line('192528', 6, 'M0 31Q186 104 214 296M89 65Q98 174 36 221M174 179L218 151M800 21Q702 27 678 104'),
    repeat(28, i => group(`translate(${(i * 89) % 219} ${40 + (i * 73) % 218}) rotate(${i * 75})`,
      shape(['212e2b', '303d32', '495139'][i % 3], 'M0 0Q-40 -12 -33 -49Q8 -40 0 0Z'))),
  ], wash('paper', '776146 e0b977 9c774c 584e39', 1, .2) + wash('wall', '273638 555e56 2d3a3d', 1, .35) +
    wash('clay', '201f20 695043 49352e 191e22', 1, 0));
}

function corridor() {
  return plate([
    box(0, 0, 800, 400, '@corridor'), box(205, 66, 165, 175, '38484c'),
    box(224, 82, 121, 125, '@sky'), box(230, 150, 112, 57, '59626a'),
    line(shadow, 6, 'M285 82V208M224 145H345M224 186H345'),
    shape('38484b', 'M0 400L205 233H370L712 400Z'), shape('819496', 'M224 233H336L480 400H137Z', .35),
    shape('182529', 'M0 0L205 66H370L668 0Z'),
    line('142125', 4, 'M0 201L205 179M369 179L705 236M0 371L205 231M369 231L698 371'),
    repeat(3, i => {
      const x = [18, 101, 159][i], y = [33, 59, 75][i], h = [319, 233, 181][i];
      return at(x, y, shape(ink, `M0 0L${60 - i * 13} 13V${h - 43 + i * 6}L0 ${h}Z`) +
        box(8, 27, 35 - i * 9, h - 89, '293437') + oval(39 - i * 11, h / 2, 4, 7, '9d9380'));
    }),
    shape('394744', 'M430 79L606 32V338L430 261Z'), shape('@door', 'M442 90L593 53V321L442 258Z'),
    line('687572', 5, 'M392 237L382 243L533 400M153 400L231 234'),
    box(636, 0, 164, 400, '20292b'), box(665, 0, 15, 400, ink),
    shape('6b716b', 'M153 400L483 291L800 287V400Z'),
    shape('374247', 'M233 400L602 323L800 305V400Z'), line('89948b', 3, 'M233 400L602 323L800 305'),
    flecks(413, 299, 380, 47, 70, '27251e', 12),
    oval(520, 308, 131, 18, ink, .73),
    shape('b5ae95', 'M411 311Q429 295 466 296L488 277L577 294Q607 285 620 301L593 311Q632 326 566 319Q547 332 497 319Q438 334 446 316Z'),
    shape('@wax', 'M480 207L506 218L525 210L541 192L562 202V284Q558 309 543 309L526 301Q493 316 478 302Z'),
    shape('ddd4b0', 'M480 207L493 197L511 200L541 192L562 202L543 210L534 230L519 221L505 238L497 217Z'),
    shape('6f664e', 'M492 205Q523 199 549 202Q542 216 499 211Z'),
    line('f4e3ba', 6, 'M499 214L498 247Q498 258 492 253M535 221V274M553 208V243'),
    line('141312', 7, 'M520 208Q522 186 507 178L509 165'), oval(509, 164, 5, 6, '24211e'),
    line('a7947d', 2, 'M433 321L401 333M453 325L429 334'), oval(401, 333, 5, 3, '291b16'),
  ], wash('corridor', '283639 415256 1a262a 10171d', 1, 0) + wash('door', '283537 65716a 323d3f', .9, .3) +
    wash('wax', '877d63 dcd1a8 b5a783 73684f', 1, 0));
}


function bedding() {
  const hem = 'M111 253Q154 269 206 259T294 268Q332 274 385 259T477 256Q534 271 571 254';
  return plate([
    box(0, 0, 800, 400, '@wall'), box(0, 0, 800, 278, '@brick', .72),
    box(537, 113, 227, 188, ink), box(550, 124, 201, 172, '435358'),
    line(ink, 7, 'M649 122V301M551 218H758'), railing(546, 123, 8, 25, 181),
    box(0, 302, 800, 98, '@wet'), box(0, 290, 800, 18, '1d2d32'),
    shape('516366', 'M800 267L640 297L511 400H800Z'), line('253236', 4, 'M523 392L800 336M577 351L800 312M606 325L800 292'),
    line(shadow, 13, 'M630 392L638 180L800 117M746 138L735 365'), line('859a99', 3, 'M628 389L636 176L800 113'),
    shape('829997', 'M121 352L256 337L310 344L402 332L503 346L445 359L498 375L296 367L213 379L116 369L188 362Z', .55),
    flecks(0, 314, 630, 85, 116, light, 18),
    line('1d2b2e', 6, 'M0 26Q305 115 800 31'),
    shape('26333a', 'M133 58Q374 99 571 64L594 259Q562 280 517 273L436 281L355 267L235 280L130 263Z'),
    shape('@quilt', 'M115 55Q332 92 558 56L571 254Q534 271 477 256Q436 244 385 259T294 268Q261 252 206 259T111 253Z'),
    shape('283e49', 'M137 84L158 204L151 262L176 262L167 173ZM305 77L318 199L302 268L341 271L328 152ZM483 65L502 134L490 257L529 262L508 129Z', .56),
    box(128, 86, 427, 149, '@stitch', .42),
    line('ae9580', 13, 'M121 69Q332 104 552 69'), line('ccad8f', 5, hem),
    group('translate(0 -11)', line('b49a84', 3, hem)),
    shape('233842', 'M115 196L150 222Q179 216 200 238L260 215L318 226L381 217L430 228L509 207L570 222L571 253Q532 267 482 256Q422 245 372 266L302 270L226 258L160 264L115 254Z', .34),
    repeat(3, i => group(`translate(${[147, 331, 530][i]} ${[41, 51, 41][i]}) rotate(${[12, -5, 4][i]})`,
      box(0, 0, 11, 39, 'a59068', 1, 3) + box(-2, 13, 15, 5, shadow))),
    ...[[162, 289], [250, 318], [329, 281], [354, 338], [421, 303], [536, 279]].map(([x, y]) =>
      at(x, y, shape('c0d8d5', 'M0 0Q-9 18 0 18Q8 18 0 0Z') + line('829fa2', 2, 'M0 -13V-4'))),
    line('b9cfca', 2, 'M198 343a44 5 0 1 1 4 3M373 355a38 6 0 1 1 8 3M296 362a67 10 0 1 0-6 4', .8),
    box(35, 0, 29, 343, '@steel'), box(30, 142, 39, 16, shadow), box(27, 298, 47, 50, slate),
  ], wash('wall', '394648 747575 293538', 1, 0) + wash('wet', '384948 657779 36474b') +
    wash('quilt', '3b5360 84999d 53707a 829094 405e68 697e83', 1, .12) +
    pattern('stitch', 58, 50, line('d6cdb1', 2, 'M0 0L58 50M0 50L58 0')));
}

function tank(x, y, size) {
  return group(`translate(${x} ${y}) scale(${size})`,
    oval(0, 202, 160, 24, ink, .7) + box(-109, 177, 218, 34, '1f292c', 1, 3) +
    shape('@tank', 'M-116 20Q-100 -6-42 -9V-18H44V-9Q101 -4 116 20V172Q113 198 0 198Q-114 198-116 172Z') +
    oval(0, 18, 116, 22, '66848b') + oval(0, 14, 105, 18, '516c74') +
    box(-52, -22, 104, 21, shadow, 1, 5) + oval(0, -22, 52, 9, '809294') + oval(0, -22, 46, 6, slate) +
    repeat(4, i => at(0, i * 41,
      line('1d3743', 11, 'M-115 34Q-104 65 115 39', .85) +
      line('92aaac', 3, 'M-115 29Q-104 60 115 34', .76))) +
    flecks(-103, 32, 196, 146, 54, '9fb4ac', 6) +
    line(shadow, 16, 'M-97 168H-144V224') + line('9ca49a', 4, 'M-100 163H-149V205'));
}
const tankWash = wash('tank', '253e4a 466873 658892 334e5b 1b333e', 1, .1);

function ridges(y, c) {
  return at(0, y, shape(c, 'M0 30L36 19L73 28L141 0L183 14L288 -24L340 -8L363 -10L384 0L410 -4L441 7L468 -5L508 19L551 34L627 40L726 -8L805 12L893 -33L931 -27L973 -45L1040 -28L1065 -32L1121 -3L1171 -19L1243 10L1279 -1L1310 17L1375 -10L1440 -5V230H0Z'));
}

function roof() {
  const rope = 'M180 195Q254 231 387 190C480 179 532 285 610 212S753 196 730 238Q711 272 754 277';
  return plate([
    box(0, 0, 800, 265, '@sky'), oval(600, 144, 234, 147, '@haze'),
    shape('a8b2ac', 'M110 82L362 36L503 39L398 50L629 48L469 65L313 63ZM535 98L641 72L800 64V78Z', .43),
    ridges(154, '747e80'), skyline(0, 285, [100, 119, 102, 64, 82, 129, 117, 95, 88, 115, 142, 136, 111, 81], 58, '505e67', '303e47'),
    line('313e44', 3, 'M535 173V74M503 88H573M505 94L517 80M526 94L538 80M547 94L559 80M559 94L571 80'),
    box(0, 241, 800, 58, slate), box(0, 294, 800, 106, '@rooftop'),
    shape('293a3b', 'M0 350L404 308L498 336L800 356V400H0Z'), flecks(28, 307, 750, 85, 127, '839797', 17, 3),
    railing(0, 170, 20, 40, 108), box(0, 274, 800, 11, '6b7877'),
    line(ink, 12, 'M611 169V282M756 167V284'), line('9b9b86', 3, 'M606 164V273M751 164V273'),
    box(0, 0, 92, 315, shadow), box(60, 0, 13, 313, tin),
    tank(284, 95, 1.1), line('3c3026', 11, rope), line('ccb086', 6, rope),
    line('ddc592', 4, 'M166 182Q281 224 391 178M369 175L380 206M377 170L390 201M383 168L398 199M751 275L764 284M750 277L760 290'),
    line('6e5d46', 2, 'M375 181L392 196M601 217L607 224M612 208L618 215M623 200L629 206'),
    line('2f393f', 2, 'M63 22Q321 110 800 20M63 25Q521 102 800 33'),
  ], tankWash + wash('rooftop', '526965 314644'));
}


function villa(x, y, width, wall, side, glow) {
  const window = (dx, dy, lit) => at(dx, dy,
    box(-4, -5, 82, 68, ink, .64) + box(0, 0, 74, 58, lit ? '@lamp' : '34434a') +
    box(5, 0, 17, 58, shadow, .38) + box(60, 0, 14, 58, shadow, .36) +
    line(shadow, 4, 'M35 0V58M0 13H74') + box(-7, 60, 89, 6, '656860') +
    (lit ? oval(38, 29, 99, 91, '@haze', .23) : ''));
  return at(x, y,
    box(0, 0, width, 520, wall) + box(0, 0, width, 520, '@brick', .56) +
    box(width - 52, 0, 52, 520, side) + box(-7, -8, width + 15, 17, ink) +
    box(-7, -8, width + 15, 3, '93877a') + box(width - 42, 6, 8, 470, slate) +
    repeat(3, j => repeat(Math.floor((width - 51) / 105), i =>
      window(21 + i * 110, 40 + 111 * j, glow === j * 3 + i))));
}

function utilityPole() {
  return [
    shape('19232a', 'M1194 48H1212L1234 900H1171Z'),
    line('676865', 3, 'M1212 48L1234 900'),
    ...[112, 187, 312].map(y => at(1203, y,
      line(ink, 9, 'M-98 0H107M-64 0L-7 47M68 0L11 47') +
      repeat(4, i => at(-85 + i * 57, 0, box(-4, -33, 9, 33, ink) +
        repeat(3, j => box(-9, -28 + j * 7, 19, 4, '152128')))))),
    at(1132, 249, box(0, 0, 46, 99, '1d2a30', 1, 8) + box(8, 2, 10, 91, slate) +
      box(-3, 0, 52, 7, ink) + box(-3, 86, 52, 7, ink)),
    line(ink, 4, 'M1142 250Q1099 144 1172 164M1169 247Q1203 433 1262 297M1218 179Q1310 343 1230 371'),
    line(ink, 7, 'M1191 369Q1125 426 1185 439Q1251 431 1204 372M1201 386Q1128 430 1196 445Q1240 430 1201 386'),
    line(ink, 4, 'M1184 472H1226M1183 478H1226M1183 583H1229'),
    line('19232a', 3, 'M-20 8Q506 339 1118 84Q1270 111 1460 -12M0 65Q525 337 1175 84Q1342 107 1450 51M0 117Q584 336 1232 86L1450 0M2 138Q640 337 1290 159Q1361 156 1450 111'),
    line(ink, 5, 'M0 212Q588 527 1194 317Q1327 335 1450 311M0 245Q637 546 1194 322Q1321 354 1450 321M0 222Q680 561 1194 329L1450 146'),
    line(shadow, 2, 'M0 231Q764 675 1232 289Q1370 273 1440 248M0 72Q537 371 1118 158M1216 304Q1371 311 1440 257'),
  ].join('\n');
}

function title() {
  return plate([
    box(0, 0, 1440, 900, '@dusk'),
    oval(998, 333, 469, 329, '@haze', .86),
    shape('56616b', 'M0 10L310 110L537 136L439 145L735 212L548 200L406 182L236 193L0 140ZM1440 57L1018 178L1106 182L844 250L1164 218L1440 200Z', .54),
    shape('c4ac98', 'M631 240L867 260L952 279L881 277L817 284ZM1019 292L1249 245L1440 261L1219 273ZM550 320L610 305L742 307L930 346Z', .74),
    oval(1007, 324, 46, 46, 'f5d7ab'), shape('b59d8e', 'M911 338L1042 330L1155 333L1007 344Z', .5),
    ridges(392, '827b7b'), group('translate(1440 25) scale(-1 1)', ridges(395, '616672')),
    skyline(0, 613, [171, 150, 158, 220, 225, 172, 143, 118, 148, 144, 221, 206, 149, 133, 160, 153, 193, 206, 242, 248, 179], 72, '545b65', '393f4c'),
    box(0, 411, 1440, 240, '@mist'),
    skyline(0, 648, [144, 143, 187, 160, 222, 234, 165, 109, 178, 123, 107, 150, 206, 198, 228, 187], 92, '3b4954', '202f3a'),
    ...[[787, 530], [831, 504], [1009, 553], [722, 468], [1076, 533], [627, 475], [425, 455], [821, 556], [1287, 459]].map(([x, y]) => box(x, y, 15, 7, 'd2a980', .8)),
    villa(662, 606, 317, '443e3b', '263037', 2), villa(1094, 515, 404, '3e3a39', '252c32', 0),
    railing(663, 553, 16, 19, 46, shadow), box(796, 516, 115, 82, '35393b'), box(809, 534, 38, 64, shadow),
    box(789, 508, 128, 11, '242b31'), line(shadow, 4, 'M878 510V419M844 428L911 421M855 437L847 418M873 435L865 415M893 433L885 413'),
    tank(1283, 443, .29), railing(1112, 474, 17, 19, 35, shadow),
    villa(921, 678, 404, '382f2c', '222a2f', 1),
    box(1055, 610, 134, 67, '282f30'), box(1047, 598, 150, 14, ink), box(1081, 619, 51, 56, ink),
    railing(920, 622, 8, 16, 48, ink), railing(1196, 624, 8, 16, 46, ink),
    villa(185, 497, 512, '393634', '252b31', 5), box(307, 365, 207, 124, '222d34'), box(414, 392, 69, 97, ink),
    box(298, 359, 226, 13, ink), railing(500, 430, 10, 19, 58, ink),
    shape('111c23', 'M0 0H253L289 58V900H0ZM0 729H587L689 778H825V900H0Z'),
    utilityPole(),
    line('131e25', 5, 'M0 480Q687 749 1213 387Q1286 425 1440 413M1215 410Q719 775 0 501M0 562Q507 796 1218 438L1440 598'),
    line('0e171d', 10, 'M0 642Q838 935 1210 483L1440 667M0 656Q797 950 1210 496L1440 679'),
    box(0, 819, 1440, 81, ink), railing(0, 722, 24, 61, 99, ink),
    line(ink, 17, 'M0 720H1440M201 720V829M689 720V829M1116 720V829'),
    line('57605d', 3, 'M0 712H1440'),
  ], wash('dusk', '2d4054 7c8794 d3a389 6a7178 2c3a43', 0, .8) +
    wash('lamp', 'be8052 e4be88 88684c') + tankWash +
    '<linearGradient id="mist" x2="0" y2="1"><stop stop-color="#c5a18e" stop-opacity="0"/><stop offset="1" stop-color="#c5a18e" stop-opacity=".47"/></linearGradient>', 1440, 900);
}

export const drawings = {
  HP: kitchen, G: hall, C: shop, R: gym, W: warehouse,
  H1: threshold, H2: crackedWindow, H3: waterline, H4: stairwell,
  Z1: courtyard, Z2: corridor, Z3: bedding, Z4: roof, title,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [id, draw] of Object.entries(drawings)) {
    writeFileSync(new URL(id + '.svg', import.meta.url), draw());
  }
}

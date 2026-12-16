// Maps. The geometry below is his, taken from his own module files.
//
// His map data arrives in two files: 006_maps.js holds the first three maps,
// and 038_authentic_core_match.js pushes four more onto the same table. Both
// were lifted out untouched; the loaders, the per-frame loops and the Arabic
// prose that broke the parser in his files were not, because this engine
// already owns those and a second loop is exactly what we are avoiding.
//
// Each map: platforms become solids, spawn is his, and his hazard and pickup
// lists ride along as data so the game can place them. His second batch of maps
// is built on a 2600 px wide world (his own line sets WORLD.width = 2600), so
// the world size travels with the map instead of being one global number.

import { WORLD, WORLD_SCALE } from './config.js?v=39';
import { EXTRA_MAPS } from './maps_extra.js?v=39';

const MAPS_DB = [
  {
    // His own colours for this map, straight out of 006_maps.js. They had been
    // replaced with a sky-blue and grass palette that is not in his file.
    bgTop: '#1e272e',
    bgBottom: '#2f3640',
    wallColor: '#576574',
    earthColor: '#3f4a57',
    capColor: '#6b7c8f',
    edgeColor: '#141a21',
    hillFar: '#26333f',
    hillNear: '#1c2733',
    spawn: { x: 400, y: 700 },
    world: { width: 2400, height: 1200 },
    platforms: [
      // الحدود الخارجية
      { x: 0, y: 1150, w: 2400, h: 50 },
      { x: 0, y: 0, w: 2400, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2360, y: 0, w: 40, h: 1200 },
      // المنصات الداخلية والأنفاق
      { x: 200, y: 920, w: 450, h: 25 },
      { x: 800, y: 780, w: 500, h: 25 },
      { x: 1450, y: 920, w: 450, h: 25 },
      { x: 450, y: 550, w: 380, h: 25 },
      { x: 1100, y: 450, w: 550, h: 25 },
      { x: 1850, y: 650, w: 350, h: 25 },
      // حواجز عمودية للاحتماء
      { x: 800, y: 680, w: 25, h: 100 },
      { x: 1625, y: 350, w: 25, h: 100 },
    ],
    hazards: [{ x: 1050, y: 1110, w: 300, h: 40, type: 'gas' }],
    pickups: [
      { x: 950, y: 740, type: 'hp', active: true },
      { x: 1350, y: 410, type: 'shield', active: true },
      { x: 550, y: 510, type: 'hp', active: true },
    ],
  },
  {
    bgTop: '#2c2c54',
    bgBottom: '#40407a',
    wallColor: '#706fd3',
    spawn: { x: 250, y: 300 },
    world: { width: 2400, height: 1200 },
    platforms: [
      { x: 0, y: 1150, w: 2400, h: 50 },
      { x: 0, y: 0, w: 2400, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2360, y: 0, w: 40, h: 1200 },
      // ممرات ضيقة ومتعددة الطوابق
      { x: 40, y: 400, w: 600, h: 30 },
      { x: 800, y: 400, w: 800, h: 30 },
      { x: 1760, y: 400, w: 600, h: 30 },
      { x: 300, y: 750, w: 700, h: 30 },
      { x: 1200, y: 750, w: 700, h: 30 },
      // أعمدة عمودية
      { x: 640, y: 400, w: 30, h: 200 },
      { x: 1730, y: 400, w: 30, h: 200 },
    ],
    hazards: [{ x: 640, y: 1110, w: 400, h: 40, type: 'gas' }],
    pickups: [
      { x: 1150, y: 360, type: 'shield', active: true },
      { x: 600, y: 710, type: 'hp', active: true },
      { x: 1500, y: 710, type: 'hp', active: true },
    ],
  },
  {
    bgTop: '#0a3d62',
    bgBottom: '#3c6382',
    wallColor: '#82ccdd',
    spawn: { x: 1150, y: 1000 },
    world: { width: 2400, height: 1200 },
    platforms: [
      { x: 0, y: 1150, w: 2400, h: 50 },
      { x: 0, y: 0, w: 2400, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2360, y: 0, w: 40, h: 1200 },
      // برج مركزي متدرج
      { x: 850, y: 950, w: 700, h: 25 },
      { x: 950, y: 750, w: 500, h: 25 },
      { x: 1050, y: 550, w: 300, h: 25 },
      { x: 1120, y: 350, w: 160, h: 25 },
      // أبراج جانبية للقنص
      { x: 150, y: 650, w: 300, h: 25 },
      { x: 1950, y: 650, w: 300, h: 25 },
    ],
    hazards: [],
    pickups: [
      { x: 1185, y: 310, type: 'shield', active: true },
      { x: 280, y: 610, type: 'hp', active: true },
      { x: 2080, y: 610, type: 'hp', active: true },
    ],
  },
  // ---- his second batch, 038_authentic_core_match.js ----
  {
    bgTop: '#2c3e50',
    bgBottom: '#34495e',
    wallColor: '#7f8c8d',
    spawn: { x: 350, y: 950 },
    world: { width: 2600, height: 1200 },
    platforms: [
      // الإطار الخارجي للخريطة
      { x: 0, y: 1150, w: 2600, h: 50 },
      { x: 0, y: 0, w: 2600, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2560, y: 0, w: 40, h: 1200 },
      // النفق السفلي والغرف الجانبية
      { x: 40, y: 880, w: 550, h: 30 },
      { x: 2010, y: 880, w: 550, h: 30 },
      // الجسر الأوسط ومنصة القنص العلوية (Sniper Nest)
      { x: 850, y: 820, w: 900, h: 30 },
      { x: 1050, y: 480, w: 500, h: 25 },
      { x: 1050, y: 360, w: 25, h: 120 }, // ساتر حماية القناص الأيسر
      { x: 1525, y: 360, w: 25, h: 120 }, // ساتر حماية القناص الأيمن
      // منصات الصعود الجانبية
      { x: 450, y: 620, w: 350, h: 25 },
      { x: 1800, y: 620, w: 350, h: 25 },
    ],
    hazards: [{ x: 1150, y: 1110, w: 300, h: 40, type: 'gas' }],
    pickups: [
      { x: 1300, y: 440, type: 'hp', active: true },
      { x: 1300, y: 780, type: 'shield', active: true },
      { x: 250, y: 840, type: 'hp', active: true },
      { x: 2350, y: 840, type: 'hp', active: true },
    ],
  },
  {
    bgTop: '#1e1326',
    bgBottom: '#38234a',
    wallColor: '#574b90',
    spawn: { x: 220, y: 250 },
    world: { width: 2600, height: 1200 },
    platforms: [
      { x: 0, y: 1150, w: 2600, h: 50 },
      { x: 0, y: 0, w: 2600, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2560, y: 0, w: 40, h: 1200 },
      // الطابق العلوي (مقابر ضيقة)
      { x: 40, y: 360, w: 700, h: 30 },
      { x: 950, y: 360, w: 700, h: 30 },
      { x: 1860, y: 360, w: 700, h: 30 },
      // الطابق الأوسط
      { x: 350, y: 720, w: 800, h: 30 },
      { x: 1450, y: 720, w: 800, h: 30 },
      // أعمدة حجرية للاحتماء من الرصاص
      { x: 710, y: 360, w: 30, h: 180 },
      { x: 1860, y: 360, w: 30, h: 180 },
      { x: 1280, y: 880, w: 40, h: 270 },
    ],
    hazards: [
      { x: 600, y: 1110, w: 450, h: 40, type: 'gas' },
      { x: 1550, y: 1110, w: 450, h: 40, type: 'gas' },
    ],
    pickups: [
      { x: 1300, y: 320, type: 'shield', active: true },
      { x: 700, y: 680, type: 'hp', active: true },
      { x: 1850, y: 680, type: 'hp', active: true },
    ],
  },
  {
    bgTop: '#192a56',
    bgBottom: '#273c75',
    wallColor: '#718093',
    spawn: { x: 300, y: 500 },
    world: { width: 2600, height: 1200 },
    platforms: [
      { x: 0, y: 1150, w: 2600, h: 50 },
      { x: 0, y: 0, w: 2600, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2560, y: 0, w: 40, h: 1200 },
      // المبنى الأيسر (3 طوابق)
      { x: 200, y: 900, w: 500, h: 25 },
      { x: 200, y: 650, w: 500, h: 25 },
      { x: 200, y: 400, w: 500, h: 25 },
      // المبنى الأيمن (3 طوابق)
      { x: 1900, y: 900, w: 500, h: 25 },
      { x: 1900, y: 650, w: 500, h: 25 },
      { x: 1900, y: 400, w: 500, h: 25 },
      // الجسر المعلق بين المبنيين
      { x: 950, y: 550, w: 700, h: 25 },
    ],
    hazards: [],
    pickups: [
      { x: 1300, y: 510, type: 'shield', active: true },
      { x: 450, y: 360, type: 'hp', active: true },
      { x: 2150, y: 360, type: 'hp', active: true },
    ],
  },
  {
    bgTop: '#000000',
    bgBottom: '#1e272e',
    wallColor: '#d2dae2',
    spawn: { x: 1300, y: 900 },
    world: { width: 2600, height: 1200 },
    platforms: [
      { x: 0, y: 1150, w: 2600, h: 50 },
      { x: 0, y: 0, w: 2600, h: 40 },
      { x: 0, y: 0, w: 40, h: 1200 },
      { x: 2560, y: 0, w: 40, h: 1200 },
      // محطات فضائية عائمة
      { x: 350, y: 800, w: 450, h: 25 },
      { x: 1800, y: 800, w: 450, h: 25 },
      { x: 950, y: 600, w: 700, h: 25 },
      { x: 500, y: 350, w: 400, h: 25 },
      { x: 1700, y: 350, w: 400, h: 25 },
    ],
    hazards: [],
    pickups: [
      { x: 1300, y: 560, type: 'shield', active: true },
      { x: 700, y: 310, type: 'hp', active: true },
      { x: 1900, y: 310, type: 'hp', active: true },
    ],
  },
];

// Maps delivered as their own files land here, appended in the order they
// arrive. Nothing in them is adjusted: what the file says is what the map is.
for (const extra of EXTRA_MAPS) MAPS_DB.push(extra);

// His maps carry no names of their own, so the names below are mine, taken from
// what each one is built out of. The numbers are his order.
const NAMES = [
  'أنفاق تحت الأرض',
  'ممرات فوق بعض',
  'برج في النص',
  'جسر القناص',
  'مقابر ضيقة',
  'مبنيين وجسر',
  'محطة في الفضا',
];

const SX = WORLD_SCALE.x;
const SY = WORLD_SCALE.y;

// Load-time band depth, off by default. ?bands=2 makes every solid at least two
// 64 px tiles deep, growing downward from its own top surface, so no surface
// moves and nothing in his 006_maps / 038 geometry is edited. One constant to
// turn it on and off; with no parameter the map is exactly as it was.
const BAND_TILES = (() => {
  try {
    const raw = new URLSearchParams(location.search).get('bands');
    const n = raw == null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (err) {
    return 0;
  }
})();
const MIN_BAND = Math.round(BAND_TILES * 64);

// The procedural filler is off. His maps are his maps: if his file has nine
// platforms, the map has nine platforms. ?filler=1 turns the old five-floor
// template back on for experiments, and nothing else does.
const FILLER = (() => {
  try {
    return new URLSearchParams(location.search).get('filler') === '1';
  } catch (err) {
    return false;
  }
})();

// His layouts, stretched to the real game's map size. Every rectangle, spawn and
// pickup goes through the same two numbers, so nothing drifts out of place.
const sx = (v) => Math.round(v * SX);
const sy = (v) => Math.round(v * SY);


// His own layouts place 9 to 12 blocks in a 3520 x 2240 world, so a match
// happens in two ledges and a lot of dark air. When the world was enlarged to
// fix the speed, the emptiness was enlarged with it. This adds what the real
// maps have at this size: floors at several heights with gaps to fly through,
// dividing walls with doorways, corner rooms and cover to fight around.
// Deterministic per map, so a map is the same every time it is loaded.
function denseFrame(index, size, spawn) {
  const W = size.width;
  const H = size.height;
  let seed = (1337 + index * 977) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const out = [];
  const add = (x, y, w, h) => {
    if (w < 24 || h < 12) return;
    out.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  };
  // Never build on top of where a soldier starts: a slab through the spawn
  // would drop him inside solid geometry.
  const clear = (x, y, w, h) =>
    !(x < spawn.x + 240 && x + w > spawn.x - 240 && y < spawn.y + 240 && y + h > spawn.y - 320);

  // Five floors, each broken into segments, so every floor has holes to fly
  // through and no height is a dead end.
  const floors = [0.15, 0.33, 0.51, 0.69, 0.87];
  for (const f of floors) {
    const y = Math.round(H * f);
    let x = 40;
    while (x < W - 60) {
      const seg = 380 + Math.round(rnd() * 560);
      const gap = 230 + Math.round(rnd() * 150);
      const w = Math.min(seg, W - 40 - x);
      if (clear(x, y, w, 26)) add(x, y, w, 26);
      x += seg + gap;
    }
  }
  // Dividing walls between the floors, each with a doorway, so the map reads
  // as rooms instead of one long hall.
  for (let b = 0; b < floors.length - 1; b++) {
    const top = Math.round(H * floors[b]);
    const bottom = Math.round(H * floors[b + 1]);
    const step = 620 + Math.round(rnd() * 220);
    for (let x = 260; x < W - 200; x += step) {
      const doorH = 240;
      const doorY = top + 90 + Math.round(rnd() * Math.max(0, bottom - top - doorH - 180));
      const wallX = Math.round(x + rnd() * 90);
      if (clear(wallX, top, 26, doorY - top)) add(wallX, top, 26, doorY - top);
      if (clear(wallX, doorY + doorH, 26, bottom - doorY - doorH)) add(wallX, doorY + doorH, 26, bottom - doorY - doorH);
    }
  }
  // Cover: short blocks and ledges scattered through the bands, the things a
  // player breaks line of sight behind.
  const bands = floors.length - 1;
  for (let i = 0; i < 44; i++) {
    const band = Math.floor(rnd() * bands);
    const top = Math.round(H * floors[band]);
    const bottom = Math.round(H * floors[band + 1]);
    const w = 110 + Math.round(rnd() * 200);
    const h = 24;
    const x = 80 + rnd() * (W - 200);
    const y = top + 120 + rnd() * Math.max(60, bottom - top - 260);
    if (clear(x, y, w, h)) add(x, y, w, h);
  }
  // A few tall pillars, so there is something to fly around and to break up
  // the long sight lines across the map.
  for (let i = 0; i < 6; i++) {
    const x = 200 + rnd() * (W - 400);
    const y = Math.round(H * 0.2);
    const h = Math.round(H * 0.55);
    if (clear(x, y, 34, h)) add(x, y, 34, h);
  }
  return out;
}

// Deepen slabs to the band override, leaving columns (walls and pillars, which
// are tall rather than wide) and the map border exactly as they are.
function thicken(solids) {
  if (!MIN_BAND) return solids;
  for (const s of solids) {
    if (s.h < MIN_BAND && s.h < s.w * 3) s.h = MIN_BAND;
  }
  return solids;
}

export function buildMaps() {
  return MAPS_DB.map((m, i) => ({
    index: i,
    name: m.name || NAMES[i] || `خريطة ${i + 1}`,
    // The one shared world object: the camera, the collision code and the
    // renderer all read it, so a map swap has to move the same object they hold.
    world: WORLD,
    size: {
      width: sx((m.world || { width: 2400 }).width),
      height: sy((m.world || { height: 1200 }).height),
    },
    solids: thicken(m.platforms
      .map((p) => ({ x: sx(p.x), y: sy(p.y), w: sx(p.w), h: sy(p.h) }))
      .concat(FILLER ? denseFrame(i, { width: sx((m.world || { width: 2400 }).width), height: sy((m.world || { width: 2400, height: 1200 }).height) }, { x: sx(m.spawn.x), y: sy(m.spawn.y) }) : [])),
    spawn: { x: sx(m.spawn.x), y: sy(m.spawn.y) },
    bgTop: m.bgTop,
    bgBottom: m.bgBottom,
    wallColor: m.wallColor,
    // the earth skin: body, cap band, outline and the parallax hill tones
    earthColor: m.earthColor,
    capColor: m.capColor,
    edgeColor: m.edgeColor,
    hillFar: m.hillFar,
    hillNear: m.hillNear,
    hazards: (m.hazards || []).map((h) => ({
      ...h, x: sx(h.x), y: sy(h.y), w: sx(h.w), h: sy(h.h),
    })),
    mapPickups: (m.pickups || []).map((p) => ({ ...p, x: sx(p.x), y: sy(p.y) })),
  }));
}

// The world size travels with the map: his second batch is 2600 wide and the
// first is 2400, so WORLD is updated rather than hard-coded anywhere.
export function loadMap(index = 0) {
  const maps = buildMaps();
  const map = maps[index] || maps[0];
  if (map.size) {
    WORLD.width = map.size.width;
    WORLD.height = map.size.height;
  }
  return map;
}

export const MAP_COUNT = MAPS_DB.length;
export const MAP_NAMES = NAMES;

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

import { WORLD, WORLD_SCALE } from './config.js?v=33';

const MAPS_DB = [
  {
    bgTop: '#1e272e',
    bgBottom: '#2f3640',
    wallColor: '#576574',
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

// His layouts, stretched to the real game's map size. Every rectangle, spawn and
// pickup goes through the same two numbers, so nothing drifts out of place.
const sx = (v) => Math.round(v * SX);
const sy = (v) => Math.round(v * SY);

export function buildMaps() {
  return MAPS_DB.map((m, i) => ({
    index: i,
    name: NAMES[i] || `خريطة ${i + 1}`,
    // The one shared world object: the camera, the collision code and the
    // renderer all read it, so a map swap has to move the same object they hold.
    world: WORLD,
    size: {
      width: sx((m.world || { width: 2400 }).width),
      height: sy((m.world || { height: 1200 }).height),
    },
    solids: m.platforms.map((p) => ({ x: sx(p.x), y: sy(p.y), w: sx(p.w), h: sy(p.h) })),
    spawn: { x: sx(m.spawn.x), y: sy(m.spawn.y) },
    bgTop: m.bgTop,
    bgBottom: m.bgBottom,
    wallColor: m.wallColor,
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

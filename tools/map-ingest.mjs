// Turn a map file into a playable map, adding nothing.
//
//   node tools/map-ingest.mjs --js    <file>                 (a Gemini module file)
//   node tools/map-ingest.mjs --json  <file> --name "اسم"     (rects or a map object)
//   node tools/map-ingest.mjs --image <file> --name "اسم" --step 24 --tol 40
//
// --js    runs his own module file in a sandbox and reads MAPS_DB out of it,
//         so a file that declares the table (006) and one that pushes onto it
//         (038) both work. Every map in the file is appended.
// --json  takes either { platforms: [{x,y,w,h}], spawn?, world?, bgTop?, ... }
//         or a bare array of {x,y,w,h} rectangles. Coordinates are authored in
//         the 2400x1200 space maps.js scales from; a file that states its own
//         `world` keeps its own coordinates and is used as-is.
// --image turns a drawing into rectangles: everything that is not background
//         becomes solid, traced as horizontal runs per row band. It also writes
//         a preview PNG (<file>.preview.png) with the derived solids drawn over
//         the drawing, so the extraction can be checked by eye before it ships.
//
// The result is appended to src/maps_extra.js, which maps.js loads after his
// seven layouts. Nothing is added to a map: no filler, no template, no paint.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf('--' + name);
  return i === -1 ? fallback : args[i + 1];
};

const jsFile = opt('js');
const jsonFile = opt('json');
const imageFile = opt('image');
const name = opt('name', 'خريطة جديدة');
const step = Number(opt('step', 24));
const tol = Number(opt('tol', 40));
const spawnOpt = opt('spawn');

if (!jsonFile && !imageFile && !jsFile) {
  console.error('usage: --json <file> | --image <file> [--name NAME] [--spawn x,y]');
  process.exit(2);
}

const ENTRY_FILE = path.resolve('src/maps_extra.js');

function loadEntries() {
  if (!existsSync(ENTRY_FILE)) return [];
  const src = readFileSync(ENTRY_FILE, 'utf8');
  const m = src.match(/export const EXTRA_MAPS = (\[[\s\S]*?\]);/);
  if (!m) return [];
  return JSON.parse(m[1]);
}

function saveEntries(list) {
  const body = `// Maps delivered as their own files, appended to the map table in the order
// they arrive. Written by tools/map-ingest.mjs; hand edits are fine too.
//
// An entry is exactly our map shape:
//   { name, bgTop, bgBottom, wallColor, spawn: {x,y}, world: {width,height},
//     platforms: [{x,y,w,h}, ...], pickups: [{x,y,type}, ...] }
// Coordinates are in the authored 2400x1200 space; maps.js scales them once.
export const EXTRA_MAPS = ${JSON.stringify(list, null, 2)};
`;
  writeFileSync(ENTRY_FILE, body);
}

function fromJson(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const platforms = Array.isArray(raw) ? raw : raw.platforms || [];
  const rects = platforms.map((p) => ({
    x: Math.round(p.x), y: Math.round(p.y),
    w: Math.round(p.w), h: Math.round(p.h),
  })).filter((p) => p.w > 0 && p.h > 0);
  if (!rects.length) throw new Error('no rectangles found in ' + file);
  const xs = rects.map((p) => p.x + p.w);
  const ys = rects.map((p) => p.y + p.h);
  const world = raw.world || { width: Math.max(...xs), height: Math.max(...ys) };
  return {
    name,
    bgTop: raw.bgTop || '#8ec9e2',
    bgBottom: raw.bgBottom || '#e8f5f9',
    wallColor: raw.wallColor || '#7a5b3a',
    earthColor: raw.earthColor || '#8a6a44',
    capColor: raw.capColor || '#5f9e3d',
    spawn: raw.spawn || { x: Math.round(rects[0].x + 40), y: Math.round(rects[0].y - 60) },
    world: { width: Math.round(world.width), height: Math.round(world.height) },
    platforms: rects,
    pickups: raw.pickups || [],
  };
}

// Python does the pixel work (PIL is only in the workspace box) and prints the
// runs as JSON; the preview is written next to the source image.
function fromImage(file) {
  const script = `
import json, sys
from PIL import Image
src, step, tol, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
im = Image.open(src).convert('RGB')
W, H = im.size
px = im.load()
# background = the most common colour on the border ring
from collections import Counter
c = Counter()
for x in range(0, W, max(1, W // 200)):
    c[px[x, 0]] += 1; c[px[x, H - 1]] += 1
for y in range(0, H, max(1, H // 200)):
    c[px[0, y]] += 1; c[px[W - 1, y]] += 1
bg = c.most_common(1)[0][0]
def solid(x, y):
    r, g, b = px[x, y]
    return abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) > tol
rects = []
for y0 in range(0, H, step):
    run = None
    for x0 in range(0, W, step):
        # a cell is solid when most of its samples are not background
        hits = 0; tot = 0
        for yy in range(y0, min(y0 + step, H), max(1, step // 4)):
            for xx in range(x0, min(x0 + step, W), max(1, step // 4)):
                tot += 1
                if solid(xx, yy): hits += 1
        is_solid = tot > 0 and hits / tot > 0.5
        if is_solid and run is None:
            run = x0
        elif not is_solid and run is not None:
            rects.append({'x': run, 'y': y0, 'w': x0 - run, 'h': min(step, H - y0)})
            run = None
    if run is not None:
        rects.append({'x': run, 'y': y0, 'w': W - run, 'h': min(step, H - y0)})
# preview: the drawing with the derived solids outlined
prev = im.copy()
from PIL import ImageDraw
d = ImageDraw.Draw(prev)
for r in rects:
    d.rectangle([r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']], outline=(255, 0, 0))
prev.save(out)
print(json.dumps({'size': [W, H], 'bg': list(bg), 'rects': rects}))
`;
  const out = file.replace(/\.[^.]+$/, '') + '.preview.png';
  const raw = execFileSync('python3', ['-c', script, file, String(step), String(tol), out], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const data = JSON.parse(raw);
  console.log('preview written to', out);
  if (!data.rects.length) throw new Error('nothing solid found in ' + file);
  // The drawing's own pixel size becomes the map's authored size, so every
  // rectangle sits where he drew it.
  return {
    name,
    bgTop: '#8ec9e2',
    bgBottom: '#e8f5f9',
    wallColor: '#7a5b3a',
    earthColor: '#8a6a44',
    capColor: '#5f9e3d',
    spawn: spawnOpt
      ? { x: Number(spawnOpt.split(',')[0]), y: Number(spawnOpt.split(',')[1]) }
      : { x: Math.round(data.size[0] / 2), y: 120 },
    world: { width: data.size[0], height: data.size[1] },
    platforms: data.rects,
    pickups: [],
  };
}

// His own module files: pull the map table out of the source instead of running
// the file. His files also carry a game loop that needs a canvas and a player,
// and Arabic prose after the code, so executing them is not an option. Two
// shapes cover every file he has sent: `MAPS_DB = [ ... ]` (006) and
// `MAPS_DB.push( ... )` (038).
function balanced(src, openIdx, open, close) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') { i++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return src.slice(openIdx, i + 1);
    }
  }
  return null;
}

function tablesInSource(src) {
  const found = [];
  const assign = /MAPS_DB\s*=\s*\[/g;
  let m;
  while ((m = assign.exec(src))) {
    const open = src.indexOf('[', m.index);
    const text = balanced(src, open, '[', ']');
    if (text) found.push(text);
  }
  const push = /MAPS_DB\s*\.\s*push\s*\(/g;
  while ((m = push.exec(src))) {
    const open = src.indexOf('(', m.index);
    const text = balanced(src, open, '(', ')');
    if (text) found.push('[' + text.slice(1, -1) + ']');
  }
  return found;
}

function fromJs(file) {
  const src = readFileSync(file, 'utf8');
  const tables = tablesInSource(src);
  if (!tables.length) throw new Error('no MAPS_DB table found in ' + file);
  const raw = [];
  for (const text of tables) {
    const arr = vm.runInNewContext('(' + text + ')', { Math, JSON }, { timeout: 5000 });
    if (Array.isArray(arr)) raw.push(...arr);
  }
  if (!raw.length) throw new Error('MAPS_DB is empty in ' + file);
  return raw.map((map, i) => {
    const rects = (map.platforms || []).map((p) => ({
      x: Math.round(p.x), y: Math.round(p.y),
      w: Math.round(p.w), h: Math.round(p.h),
    })).filter((p) => p.w > 0 && p.h > 0);
    const xs = rects.map((p) => p.x + p.w);
    const ys = rects.map((p) => p.y + p.h);
    const world = map.world || { width: Math.max(0, ...xs), height: Math.max(0, ...ys) };
    return {
      name: map.name || (raw.length > 1 ? `${name} ${i + 1}` : name),
      bgTop: map.bgTop || '#8ec9e2',
      bgBottom: map.bgBottom || '#e8f5f9',
      wallColor: map.wallColor || '#7a5b3a',
      earthColor: map.earthColor || '#8a6a44',
      capColor: map.capColor || '#5f9e3d',
      spawn: map.spawn || { x: 100, y: 100 },
      world: { width: Math.round(world.width), height: Math.round(world.height) },
      platforms: rects,
      pickups: map.pickups || [],
      hazards: map.hazards || [],
    };
  });
}

const entry = jsFile ? fromJs(jsFile) : imageFile ? fromImage(imageFile) : fromJson(jsonFile);
const list = loadEntries();
for (const e of Array.isArray(entry) ? entry : [entry]) list.push(e);
saveEntries(list);
const added = Array.isArray(entry) ? entry : [entry];
console.log(JSON.stringify({
  added: added.map((e) => e.name + ' (' + e.platforms.length + ' platforms, ' + e.world.width + 'x' + e.world.height + ')'),
  total: list.length,
}, null, 2));

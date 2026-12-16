// Renderer. Reads the world state and draws it; never changes it. Positions are
// interpolated between the last two fixed steps so motion stays smooth on a
// 120 Hz screen while physics still runs at 60 Hz.

import { PHYS, RENDER, SOLDIER, WORLD } from './config.js?v=38';
import * as Creator from './creator.js?v=38';
import * as Weapons from './weapons.js?v=38';
import * as Pickups from './pickups.js?v=38';
import * as Bots from './bots.js?v=38';
import * as fx from './fx.js?v=38';
import * as Art from './art.js?v=38';
import * as Sprites from './sprites.js?v=38';

const SKY_TOP = '#141d2b';
const SKY_BOTTOM = '#2b3a4d';
let hillFar = '#a8c6d8';
let hillNear = '#8fb2c8';
let capColor = null;
let earthColor = null;
let edgeColor = '#1a1f26';
let groundY = 0; // lowest solid edge on the map, so tall columns can reach it
const HILL_FAR = '#1c2a3a';
const HILL_NEAR = '#22344a';
const ROCK = '#3d4a5c';
const ROCK_TOP = '#55677d';
const ROCK_SHADE = '#2a3543';
const BODY = '#1dd1a1';
const BODY_DARK = '#12a37c';
const GUN = '#9aa7b8';
const GUN_DARK = '#5c6878';
const VISOR = '#ffd166';
const AIM = 'rgba(255, 91, 91, 0.55)';

// The player's zoom control. zoomFor() below is the base framing measured from
// his clips; this multiplies it, so zooming out shows more of the map at the
// same base framing rather than a second camera.
let viewScale = 1;
export function setViewScale(s) {
  viewScale = Math.max(0.15, Math.min(1.6, Number(s) || 1));
}
export function getViewScale() {
  return viewScale;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let dpr = 1;
  let viewW = canvas.clientWidth || 800;
  let viewH = canvas.clientHeight || 450;
  let sky = null;
  // Measured off his own gameplay clips, Dec 12: the soldier is 13 px tall in a
  // 360 px frame, 3.6% of the height, and 14 of 360 in the next clip. 9.5% was
  // the earlier figure and it made the world scroll ~2.5x too fast on screen,
  // which is what "flight is too fast" actually was. 6% keeps some of the old
  // framing without the map becoming smaller than the screen.
  function zoomFor(h) {
    const target = h * RENDER.soldierShareOfFrame;
    return Math.max(0.55, Math.min(2.0, target / SOLDIER.height));
  }

  let wallColor = null;
  let wallTop = null;
  let wallShade = null;
  const puffs = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, SKY_TOP);
    sky.addColorStop(1, SKY_BOTTOM);
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));

  // His ruling, 10 Dec: the flame does not come out of the back. It comes from
  // under the leg, and that is what lifts him. So the emitter sits low, at the
  // rear, on the leg side, and the plume streams opposite the direction of
  // travel: down while rising, back while flying forward, along the travel line
  // when climbing forward.
  const plumeAnchor = (e, px, py) => {
    const facing = (e.facing || 1) >= 0 ? 1 : -1;
    return {
      x: px - facing * 3, // rear of the body, on the leg side
      y: py + SOLDIER.height / 2 - 4, // shin band, just above the boot
    };
  };

  const plumeDir = (e) => {
    const vx = e.vx || 0;
    const vy = e.vy || 0;
    const sp = Math.hypot(vx, vy);
    if (sp > 30) return { x: -vx / sp, y: -vy / sp }; // opposite the travel
    return { x: 0, y: 1 }; // standing on the thrust: straight down
  };

  // Remote players. The room sends positions at 20 Hz while we draw at up to
  // 60, so each peer is drawn part way between its last two snapshots; without
  // that they step instead of move. They are drawn here, in the same pass and
  // the same order as everyone else, so there is still one draw order.
  function drawPeers(ctx, world) {
    const peers = (world.net && world.net.peers) || [];
    if (!peers.length) return;
    const now = Date.now();
    for (const peer of peers) {
      const age = Math.min(1, (now - (peer.at || now)) / 50);
      const ix = (peer.px || peer.x) + ((peer.x - (peer.px || peer.x)) * age);
      const iy = (peer.py || peer.y) + ((peer.y - (peer.py || peer.y)) * age);
      const left = ix;
      const top = iy;
      const ok = peer.sprite && Sprites.isReady() &&
        Sprites.drawEntity(ctx, peer, left, top, SOLDIER.height, {
          dt: 1 / 60,
          flying: !peer.onGround,
          firing: false,
          weapon: peer.weapon,
        });
      if (!ok) {
        const ART_FEET = 25;
        const ART_TOP = -34;
        const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
        Art.drawSoldier(ctx, {
          x: left + SOLDIER.width / 2,
          y: top + SOLDIER.height - ART_FEET * artScale,
          scale: artScale,
          angle: peer.aim || 0,
          vx: peer.vx || 0,
          vy: peer.vy || 0,
          flying: false,
          firing: false,
          weapon: 'M4A1',
          cfg: peer.char && peer.char.cfg ? peer.char.cfg : null,
          isBot: true,
        });
      }
      // name tag, small and above the head
      if (peer.name) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(left - 2, top - 14, SOLDIER.width + 4, 11);
        ctx.fillStyle = '#dfe6e9';
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(peer.name).slice(0, 12), left + SOLDIER.width / 2, top - 6);
        ctx.textAlign = 'start';
      }
    }
  }

  function drawPlume(e, px, py, dt) {
    if (!RENDER.smoke) return;
    const a = plumeAnchor(e, px, py);
    const d = plumeDir(e);
    const thrust = Math.min(1, Math.max(0.35, (e.thrustStrength ?? 1)));
    const len = SOLDIER.height * (0.75 + 0.25 * thrust) * (0.9 + Math.random() * 0.2);
    const tailX = a.x + d.x * len;
    const tailY = a.y + d.y * len;
    const nx = -d.y;
    const ny = d.x;
    const w0 = 2.6; // narrow at the emitter
    const w1 = 6.5; // opens toward the tail
    const grad = ctx.createLinearGradient(a.x, a.y, tailX, tailY);
    grad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 214, 120, 0.7)');
    grad.addColorStop(1, 'rgba(190, 205, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
    ctx.lineTo(tailX + nx * w1, tailY + ny * w1);
    ctx.lineTo(tailX - nx * w1, tailY - ny * w1);
    ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
    ctx.closePath();
    ctx.fill();
    // a soft white core so the plume reads at 1.5x zoom
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + d.x * len * 0.55, a.y + d.y * len * 0.55);
    ctx.stroke();
    emitSmoke(tailX, tailY, d, dt);
  }

  function emitSmoke(x, y, d, dt) {
    if (!RENDER.smoke) return;
    if (puffs.length < 90) {
      puffs.push({
        x: x + (Math.random() - 0.5) * 6,
        y,
        vx: d.x * (30 + Math.random() * 40) + (Math.random() - 0.5) * 20,
        vy: d.y * (30 + Math.random() * 40) + (Math.random() - 0.5) * 20,
        life: 0,
        max: RENDER.smokeLife * (0.7 + Math.random() * 0.6),
        r: 2.0 + Math.random() * 1.6,
      });
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.life >= p.max) puffs.splice(i, 1);
    }
  }

  function mixHex(a, b, t) {
    const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
    const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
    return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  // A platform is stacked earth, not a slab: a body fill, a cap band along the
  // top surface, a dark outline around the whole silhouette and a little grain
  // on the flat faces so they are not one flat colour.
  // ---- irregular platform silhouette -----------------------------------
  // Platforms are drawn as rock, not as rectangles: the top and bottom edges
  // are pushed around by a hash-driven noise function seeded off the
  // platform's own coordinates, so a given platform always draws the same
  // shape and nothing crawls between frames. Collision is untouched - physics
  // still uses the plain rectangle - and the drawn top edge only ever rises
  // above the collision box, never dips below it, so the player can never be
  // seen standing on air.
  function hash01(a, b) {
    let h = (a | 0) * 374761393 + (b | 0) * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  }

  function noise01(seed, t) {
    const i = Math.floor(t);
    const f = t - i;
    const a = hash01(seed, i);
    const b = hash01(seed, i + 1);
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  }

  const shapeCache = new Map();

  function smoothRun(path, pts, moveFirst) {
    if (moveFirst) path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2;
      const my = (pts[i - 1][1] + pts[i][1]) / 2;
      path.quadraticCurveTo(pts[i - 1][0], pts[i - 1][1], mx, my);
    }
    const last = pts[pts.length - 1];
    path.lineTo(last[0], last[1]);
  }

  function platformShape(p) {
    const column = p.h > p.w * 3;
    const key = `${p.x | 0},${p.y | 0},${p.w | 0},${p.h | 0},${column ? groundY | 0 : 0}`;
    const hit = shapeCache.get(key);
    if (hit) return hit;

    const seed = (Math.abs((p.x * 7 + p.y * 13) | 0) + 17) | 0;
    const capH = Math.min(9, Math.max(4, p.h * 0.28));
    const topAmp = Math.max(1, Math.min(5, p.w / 30, capH * 0.5));
    const botAmp = Math.max(1.5, Math.min(7, p.w / 22, p.h * 0.32));
    // The earth under a surface is a mass, not a plank: the drawn depth runs
    // well below the collision box. Collision is untouched, so this only ever
    // adds visible ground under his feet.
    const depth = Math.min(120, Math.max(16, p.h * 1.25));
    const n = Math.max(2, Math.min(14, Math.round(p.w / 26)));
    const tops = [];
    const bots = [];
    for (let i = 0; i <= n; i++) {
      const x = p.x + (p.w * i) / n;
      const t = (i / n) * n * 0.9 + 0.5;
      const end = i === 0 || i === n;
      const rise = end ? 0 : noise01(seed, t) * topAmp;
      const dip = end ? 0 : (noise01(seed + 503, t) - 0.5) * 2 * botAmp;
      tops.push([x, p.y - rise]);
      // A column runs all the way down to the lowest surface on the map, so it
      // is never a post hanging in open sky.
      const bottom = column ? Math.max(p.y + p.h + depth + dip, groundY) : p.y + p.h + depth + dip;
      bots.push([x, bottom]);
    }

    // A tall column is a post, not a floating stick: widen its foot so it reads
    // as rock standing on something, and stop it a little short of the bottom.
    if (column) {
      const foot = Math.min(26, p.w * 0.45);
      const last = bots.length - 1;
      bots[0][0] -= foot * 0.5;
      bots[0][1] -= 6;
      bots[1][0] -= foot * 0.3;
      bots[last][0] += foot * 0.5;
      bots[last][1] -= 6;
      bots[last - 1][0] += foot * 0.3;
    }

    const botsRev = bots.slice().reverse();
    const sil = new Path2D();
    smoothRun(sil, tops, true);
    smoothRun(sil, botsRev, false);
    sil.closePath();

    const topLine = new Path2D();
    smoothRun(topLine, tops, true);

    const capTop = tops.map(([x, y]) => [x, y + 1]);
    const capBot = tops.map(([x, y]) => [x, y + capH]).reverse();
    const capPath = new Path2D();
    smoothRun(capPath, capTop, true);
    smoothRun(capPath, capBot, false);
    capPath.closePath();

    const capLine = new Path2D();
    smoothRun(capLine, tops.map(([x, y]) => [x, y + capH]), true);

    const shape = { sil, topLine, capPath, capLine, capH, depth, tops, bots, seed };
    if (shapeCache.size > 400) shapeCache.clear();
    shapeCache.set(key, shape);
    return shape;
  }

  // Pale stipple around the silhouette, in place of a heavy flat line.
  function stippleOutline(shape, body, cap) {
    const pale = mixHex(cap || body, '#ffffff', 0.78);
    let k = 0;
    // a pale dot with a thin dark rim: it reads against the pale sky and
    // against the dark ground alike
    const dot = (x, y, r) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = pale;
      ctx.fill();
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    const run = (pts, side) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const x0 = pts[i][0];
        const y0 = pts[i][1];
        const x1 = pts[i + 1][0];
        const y1 = pts[i + 1][1];
        const len = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(1, Math.round(len / 13));
        for (let s = 0; s < steps; s++) {
          const f = (s + 0.3 + hash01(shape.seed + k, 61) * 0.4) / steps;
          k += 1;
          const x = x0 + (x1 - x0) * f;
          const y = y0 + (y1 - y0) * f;
          const r = 0.9 + hash01(shape.seed + k, 11) * 1.5;
          k += 1;
          const off = 0.7 + hash01(shape.seed + k, 23) * 2.0;
          k += 1;
          const jx = (hash01(shape.seed + k, 31) - 0.5) * 2.4;
          k += 1;
          dot(x + jx, y + off * side, r);
        }
      }
    };
    run(shape.tops, -1);
    run(shape.bots, 1);
    if (shape.capH && shape.tops.length) {
      const y0 = shape.tops[0][1] + shape.capH;
      const y1 = shape.bots[0][1] - 6;
      const sides = [[shape.tops[0][0], -1], [shape.tops[shape.tops.length - 1][0], 1]];
      for (const [sx, dir] of sides) {
        for (let y = y0; y < y1; y += 12) {
          const r = 0.9 + hash01(shape.seed + k, 11) * 1.2;
          k += 1;
          dot(sx + dir * (1.4 + hash01(shape.seed + k, 41) * 2.2), y, r);
          k += 1;
        }
      }
    }
  }

  // Static cover props: crates and barrels standing on the surface. Art only,
  // they take no part in collision.
  function drawCrate(cx, baseY, body) {
    const w = 20;
    const h = 18;
    const x = cx - w / 2;
    const y = baseY - h;
    ctx.fillStyle = mixHex(body, '#d8b98a', 0.45);
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = mixHex(body, '#000000', 0.55);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
    ctx.beginPath();
    ctx.moveTo(x + 2.5, y + 2.5);
    ctx.lineTo(x + w - 2.5, y + h - 2.5);
    ctx.moveTo(x + w - 2.5, y + 2.5);
    ctx.lineTo(x + 2.5, y + h - 2.5);
    ctx.stroke();
  }

  function drawBarrel(cx, baseY, body) {
    const w = 15;
    const h = 21;
    const x = cx - w / 2;
    const y = baseY - h;
    ctx.fillStyle = mixHex(body, '#7a8b6a', 0.35);
    ctx.beginPath();
    ctx.moveTo(x + 1.5, y);
    ctx.lineTo(x + w - 1.5, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = mixHex(body, '#000000', 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 1, y + 5);
    ctx.lineTo(x + w - 1, y + 5);
    ctx.moveTo(x + 1, y + h - 6);
    ctx.lineTo(x + w - 1, y + h - 6);
    ctx.stroke();
  }

  function drawPlatformProps(p, body) {
    if (p.w < 110 || p.h < 12) return;
    const seed = (Math.abs((p.x * 11 + p.y * 17) | 0) + 3) | 0;
    const count = p.w > 260 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const cx = p.x + 34 + hash01(seed + i * 13, 5) * (p.w - 68);
      if (hash01(seed + i * 29, 9) > 0.55) drawBarrel(cx, p.y, body);
      else drawCrate(cx, p.y, body);
    }
  }

  function drawPlatform(p) {
    const body = earthColor || wallColor || ROCK;
    const cap = capColor || mixHex(body, '#ffffff', 0.2);
    const shape = platformShape(p);
    const capH = shape.capH;

    // body fill + grain, both clipped to the irregular silhouette
    ctx.save();
    ctx.clip(shape.sil);
    ctx.fillStyle = body;
    ctx.fillRect(p.x - 10, p.y - 10, p.w + 20, p.h + shape.depth + 20);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
    for (let gx = p.x + 7; gx < p.x + p.w - 3; gx += 23) {
      for (let gy = p.y + capH + 6; gy < p.y + p.h + shape.depth - 3; gy += 19) {
        const k = ((gx * 31 + gy * 17) % 7);
        if (k < 3) ctx.fillRect(gx + k * 4, gy + k * 3, 3, 3);
      }
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let gx = p.x + 15; gx < p.x + p.w - 3; gx += 31) {
      for (let gy = p.y + capH + 12; gy < p.y + p.h + shape.depth - 3; gy += 27) {
        if (((gx * 13 + gy * 7) % 5) === 0) ctx.fillRect(gx, gy, 2, 2);
      }
    }

    // cap band following the top edge, with a darker seam under it
    ctx.fillStyle = cap;
    ctx.fill(shape.capPath);
    ctx.strokeStyle = mixHex(cap, '#000000', 0.34);
    ctx.lineWidth = 2;
    ctx.stroke(shape.capLine);
    ctx.restore();

    // hard highlight along the top of the cap
    ctx.strokeStyle = mixHex(cap, '#ffffff', 0.55);
    ctx.lineWidth = 2;
    ctx.stroke(shape.topLine);

    // thin dark outline, then the pale stipple that carries the edge
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke(shape.sil);
    stippleOutline(shape, body, cap);

    drawPlatformProps(p, body);
  }

  function drawSoldier(x, y, facing, aimAngle, thrusting) {
    const w = SOLDIER.width;
    const h = SOLDIER.height;
    const left = x - w / 2;
    const top = y - h / 2;

    // jetpack on the back
    ctx.fillStyle = '#6b7c93';
    ctx.fillRect(facing > 0 ? left - 7 : left + w + 1, top + 12, 6, 18);

    // legs
    ctx.fillStyle = BODY_DARK;
    ctx.fillRect(left + 5, top + h - 12, 6, 12);
    ctx.fillRect(left + w - 11, top + h - 12, 6, 12);

    // torso
    ctx.fillStyle = BODY;
    ctx.fillRect(left + 3, top + 14, w - 6, h - 24);

    // head + visor: the visor looks where the gun points
    const aim = aimAngle || 0;
    const ax = Math.cos(aim);
    const ay = Math.sin(aim);
    ctx.fillStyle = BODY;
    ctx.fillRect(left + 6, top, w - 12, 15);
    ctx.fillStyle = VISOR;
    ctx.fillRect(left + w / 2 + ax * 6 - 3, top + 4 + ay * 4, 6, 5);

    // the gun itself, drawn from the shoulder out to the muzzle point
    const m = Weapons.muzzlePoint({ x, y, aimAngle: aim });
    ctx.save();
    ctx.translate(m.cx + ax * 6, m.cy + ay * 6);
    ctx.rotate(aim);
    ctx.fillStyle = GUN;
    ctx.fillRect(0, -2.5, Weapons.MUZZLE_LENGTH - 6, 5);
    ctx.fillStyle = GUN_DARK;
    ctx.fillRect(Weapons.MUZZLE_LENGTH - 12, -2.5, 4, 5);
    ctx.restore();

    // boots glow while the jetpack fires (smoke comes out of the feet)
    if (thrusting) {
      ctx.fillStyle = 'rgba(255, 176, 96, 0.85)';
      ctx.fillRect(left + 4, top + h - 3, w - 8, 3);
    }
  }

  function drawAim(x, y, angle) {
    const m = Weapons.muzzlePoint({ x, y, aimAngle: angle });
    const muzzleX = m.x;
    const muzzleY = m.y;
    ctx.strokeStyle = AIM;
    ctx.lineWidth = 2;
    for (let i = 0; i < RENDER.aimLines; i++) {
      const start = 18 + i * (RENDER.aimLineLength + RENDER.aimLineGap);
      ctx.beginPath();
      ctx.moveTo(muzzleX + Math.cos(angle) * start, muzzleY + Math.sin(angle) * start);
      ctx.lineTo(
        muzzleX + Math.cos(angle) * (start + RENDER.aimLineLength),
        muzzleY + Math.sin(angle) * (start + RENDER.aimLineLength)
      );
      ctx.stroke();
    }
    if (RENDER.laser) {
      ctx.strokeStyle = 'rgba(255, 71, 87, 0.35)';
      ctx.beginPath();
      ctx.moveTo(muzzleX, muzzleY);
      ctx.lineTo(muzzleX + Math.cos(angle) * 320, muzzleY + Math.sin(angle) * 320);
      ctx.stroke();
    }
  }

  function draw(state, alpha, dt) {
    const { player, solids, cam, world } = state;
    const px = player.prevX + (player.x - player.prevX) * alpha;
    const py = player.prevY + (player.y - player.prevY) * alpha;
    const zoom = zoomFor(viewH) * viewScale;

    // His map brings its own palette. When it does, the sky and the platforms
    // use his colours; when it does not, ours stay.
    const mapStyle = world && world.map ? world.map : null;
    if (mapStyle && mapStyle.bgTop) {
      const g = ctx.createLinearGradient(0, 0, 0, viewH);
      g.addColorStop(0, mapStyle.bgTop);
      g.addColorStop(1, mapStyle.bgBottom || mapStyle.bgTop);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, viewW, viewH);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = sky || SKY_BOTTOM;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    wallColor = mapStyle && mapStyle.wallColor ? mapStyle.wallColor : null;
    capColor = mapStyle && mapStyle.capColor ? mapStyle.capColor : null;
    earthColor = mapStyle && mapStyle.earthColor ? mapStyle.earthColor : null;
    edgeColor = (mapStyle && mapStyle.edgeColor) || '#1a1f26';
    // The hills are ours, not his, so they take their colour from his map's own
    // background instead of the default daylight blue: a pale sky-blue mountain
    // sitting inside one of his dark tunnels is the first thing a player sees
    // and it is not his palette.
    hillFar = (mapStyle && mapStyle.hillFar)
      || (mapStyle && mapStyle.bgTop ? mixHex(mapStyle.bgTop, mapStyle.bgBottom || mapStyle.bgTop, 0.55) : '#a8c6d8');
    hillNear = (mapStyle && mapStyle.hillNear)
      || (mapStyle && mapStyle.bgTop ? mixHex(mapStyle.bgTop, '#000000', 0.22) : '#8fb2c8');
    wallTop = wallColor ? mixHex(wallColor, '#ffffff', 0.22) : null;
    wallShade = wallColor ? mixHex(wallColor, '#000000', 0.25) : null;

    ctx.save();
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(zoom, zoom);
    const kick = world ? fx.shakeOffset(world) : { x: 0, y: 0 };
    // The recoil push: the view moves against the aim for a moment after a shot.
    if (world && world.camKick) {
      kick.x += world.camKick.x;
      kick.y += world.camKick.y;
    }
    ctx.translate(-cam.x + kick.x, -cam.y + kick.y);

    // parallax hills, clamped so they never reveal the world edge
    const farX = (cam.x - WORLD.width / 2) * 0.15;
    const nearX = (cam.x - WORLD.width / 2) * 0.3;
    ctx.fillStyle = hillFar;
    for (let i = -1; i < 6; i++) {
      const hx = cam.x - viewW + i * (viewW * 0.45) - farX;
      ctx.beginPath();
      ctx.moveTo(hx, cam.y + viewH);
      ctx.lineTo(hx + viewW * 0.22, cam.y + viewH * 0.12);
      ctx.lineTo(hx + viewW * 0.45, cam.y + viewH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = hillNear;
    for (let i = -1; i < 6; i++) {
      const hx = cam.x - viewW + i * (viewW * 0.4) - nearX;
      ctx.beginPath();
      ctx.moveTo(hx, cam.y + viewH);
      ctx.lineTo(hx + viewW * 0.2, cam.y + viewH * 0.3);
      ctx.lineTo(hx + viewW * 0.4, cam.y + viewH);
      ctx.closePath();
      ctx.fill();
    }

    groundY = 0;
    for (const s of solids) {
      const b = s.y + s.h;
      if (b > groundY) groundY = b;
    }
    for (const p of solids) drawPlatform(p);

    // His gas pits. They were invisible as well as harmless: his maps carry the
    // rectangles, nothing drew them. Drawn as a green mist that breathes, so a
    // player can see where not to stand.
    const gasPits = (world && world.map && world.map.hazards) || [];
    for (const h of gasPits) {
      if (h.type !== 'gas') continue;
      const t = world ? world.time : 0;
      const g = ctx.createLinearGradient(0, h.y - h.h * 1.4, 0, h.y + h.h);
      g.addColorStop(0, 'rgba(120, 220, 120, 0.05)');
      g.addColorStop(0.6, 'rgba(96, 200, 110, 0.30)');
      g.addColorStop(1, 'rgba(70, 160, 90, 0.10)');
      ctx.fillStyle = g;
      ctx.fillRect(h.x, h.y - h.h * 1.4, h.w, h.h * 2.4);
      ctx.fillStyle = 'rgba(198, 255, 198, 0.20)';
      for (let i = 0; i < 7; i++) {
        const seed = i * 1.7 + h.x * 0.01;
        const bx = h.x + (Math.sin(t * 0.6 + seed) * 0.5 + 0.5) * h.w;
        const by = h.y - h.h * 1.3 + ((t * 18 + i * 23) % (h.h * 2.2));
        ctx.beginPath();
        ctx.arc(bx, by, 2.6 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // one camera transform for the whole frame: entities draw inside it
    if (world) {
      Bots.draw(ctx, world);
      drawPeers(ctx, world);
      Pickups.draw(ctx, world);
      Weapons.draw(ctx, world);
      fx.draw(ctx, world);
    }

    if (player.thrusting) drawPlume(player, px, py, dt);
    for (const p of puffs) {
      const t = p.life / p.max;
      ctx.fillStyle = `rgba(214, 219, 226, ${0.45 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + t * 1.8), 0, Math.PI * 2);
      ctx.fill();
    }

    drawAim(px, py, player.aimAngle);
    const ch = world.character;
    // His creator character wins when one is set: body, face and hair layered,
    // with the same leg rig underneath.
    const parts = ch && ch.creator;
    let drawnByCreator = false;
    if (parts && Creator.isReady(parts)) {
      drawnByCreator = true;
      // The creator character walks on the same rule as the sprites: the stride
      // only turns while he is actually moving, and the bob and swing ease back
      // to rest, so stopping settles him instead of snapping.
      const cMoving = player.onGround && Math.abs(player.vx || 0) > 12;
      if (cMoving) player._cphase = (player._cphase || 0) + dt * 9;
      const cBobT = cMoving ? Math.sin(player._cphase || 0) * 1.7 : 0;
      player._cbob = (player._cbob || 0) + (cBobT - (player._cbob || 0)) * Math.min(1, dt * 9);
      const cSwingT = cMoving ? Math.min(0.7, 0.16 + Math.abs(player.vx || 0) / 620) : 0.05;
      player._cswing = player._cswing == null
        ? cSwingT
        : player._cswing + (cSwingT - player._cswing) * Math.min(1, dt * 8);
      Creator.drawCharacter(ctx, px + (player.w || 28) / 2, py + SOLDIER.height, SOLDIER.height, parts, {
        facing: (player.facing === -1 || player.facing === 1) ? player.facing : 1,
        phase: player._cphase || 0,
        swing: player._cswing,
        bob: player._cbob,
        flying: !!player.thrusting || !player.onGround,
        tilt: Math.max(-0.2, Math.min(0.2, (player.vx || 0) / 900)),
        dead: player.dead ? 1 : 0,
      });
    }
    // a soft dark halo under the figure: his art is dark, the ground is mid
    // tone, and without this he disappears into it
    ctx.save();
    ctx.shadowColor = 'rgba(8, 10, 14, 0.85)';
    ctx.shadowBlur = 9;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.35)';
    ctx.beginPath();
    ctx.ellipse(px + (player.w || 28) / 2, py + SOLDIER.height - 2, (player.w || 28) * 0.45, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const sprId = (ch && ch.sprite) || (Sprites.FRAMES[0] && Sprites.FRAMES[0].id);
    // a dark halo behind the sprite for the same reason as the ground shadow
    ctx.save();
    ctx.shadowColor = 'rgba(6, 8, 12, 0.9)';
    ctx.shadowBlur = 4;
    const drawnAsSprite = !drawnByCreator && !!(sprId && Sprites.isReady() &&
      Sprites.drawEntity(ctx, player, px, py, SOLDIER.height, {
        dt,
        flying: !!player.thrusting || !player.onGround,
        firing: !!(world.weapons && world.weapons.cooldown > 0),
        weapon: Weapons.currentWeapon(world),
      }));
    ctx.restore();
    if (!drawnAsSprite && !drawnByCreator) {
      // art.js draws in its own local units: the boots end at +25 and the hat
      // spikes reach -34, so the figure is 59 units tall with its origin at the
      // hip. Scale it to the collision height and place that origin so the
      // boots land exactly on the collision bottom, which is the surface he
      // stands on. Without this he floats above the ground by a few pixels.
      const ART_FEET = 25;
      const ART_TOP = -34;
      const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
      // The player's team ring, the same shape the bots wear.
      ctx.save();
      ctx.strokeStyle = (world.playerTeam === 'red') ? '#ef4444' : '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + SOLDIER.height + 2, 15, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // A small walk bob and a lean into the direction of travel: cheap, but it
      // is the difference between a sliding sprite and a soldier moving.
      const moving = player.onGround && Math.abs(player.vx) > 20;
      const bob = moving ? Math.sin(world.time * 14) * 1.6 : 0;
      const artY = py + SOLDIER.height - ART_FEET * artScale + bob;
      // Landing settle: for a fifth of a second after he touches down the
      // upper body sinks and widens, the way weight reads on a landing.
      const landT = world.landAt != null ? Math.max(0, 1 - (world.time - world.landAt) / 0.20) : 0;
      const settle = landT * Math.min(1, (world.landHard || 0) / 700);
      // Respawning: he appears and settles in, instead of popping into place.
      const spawnT = world.spawnAt != null ? Math.min(1, (world.time - world.spawnAt) / 0.35) : 1;
      const appear = 0.55 + 0.45 * spawnT;
      // Dying: he tips over where he fell instead of freezing mid-stride.
      const deathT = player.dead && world.deadAt != null
        ? Math.min(1, (world.time - world.deadAt) / 0.45) : 0;
      const flash = world.muzzleFlash > 0 ? Math.min(1, world.muzzleFlash / 0.06) : 0;
      ctx.save();
      if (deathT > 0) {
        ctx.translate(px, py + SOLDIER.height);
        ctx.rotate(-1.35 * deathT);
        ctx.globalAlpha = 1 - 0.45 * deathT;
        ctx.translate(-px, -(py + SOLDIER.height));
      }
      ctx.translate(px, py + SOLDIER.height);
      ctx.scale(appear, appear * (1 - 0.16 * settle) * (1 + 0.10 * settle));
      ctx.translate(-px, -(py + SOLDIER.height));
      Art.drawSoldier(ctx, {
      x: px,
      y: artY,
      scale: artScale,
      angle: player.aimAngle,
      vx: player.vx,
      vy: player.vy,
      flying: !!player.thrusting || !player.onGround,
      firing: !!(world.weapons && world.weapons.cooldown > 0),
      weapon: Weapons.currentWeapon(world).name,
      cfg: world.character && world.character.cfg,
      isBot: false,
      flash: player.hitFlash > 0,
      muzzleFlash: flash,
      });
      // The flash on the gun itself, timed by the shot rather than by a
      // decaying value: it is here for the 60 ms the weapon sets.
      if (flash > 0) {
        const m = Weapons.muzzlePoint({ x: px, y: py, aimAngle: player.aimAngle });
        const a = player.aimAngle;
        const len = 7 + 7 * flash;
        const wid = 3 + 3.4 * flash;
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(a);
        ctx.fillStyle = `rgba(255, 240, 170, ${0.55 + 0.45 * flash})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, -wid);
        ctx.lineTo(len * 0.62, 0);
        ctx.lineTo(len, wid);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // his own name over his head, so his soldier is never mistaken for a bot
    // No name over a dead body: the dropped weapon's label lands in the same
    // place and the two stacked into one unreadable smear.
    const selfTag = player.dead ? '' : (world.playerName || (world.player && world.player.name) || window.__playerName || '').toString();
    if (selfTag) {
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.fillStyle = '#ffffff';
      ctx.strokeText(selfTag, px, py - 10);
      ctx.fillText(selfTag, px, py - 10);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }

  return {
    draw,
    resize,
    get viewW() {
      return viewW;
    },
    get viewH() {
      return viewH;
    },
    get zoom() {
      return zoomFor(viewH) * viewScale;
    },
    // The framing before the player's zoom multiplier: the zoom control needs
    // it to work out how far this map can be pulled back.
    get baseZoom() {
      return zoomFor(viewH);
    },
  };
}

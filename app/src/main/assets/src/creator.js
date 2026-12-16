// The character creator: one base body, then a face and hair layered on top of
// it, with the procedural leg rig drawn underneath. Every piece here is cut
// straight from his own sheets - nothing is redrawn or recoloured. A part that
// has not decoded yet simply does not draw, so the body never disappears.

import { drawLegRig } from './sprites.js?v=39';

const cache = {};
function piece(name) {
  if (!name) return null;
  if (!cache[name]) {
    const img = new Image();
    // a failed decode would be cached against the same URL, so each page load
    // asks for the pieces afresh; they are a few KB each
    img.src = 'creator/' + name + '.png?b=' + Date.now();
    cache[name] = img;
  }
  const img = cache[name];
  return img.complete && img.naturalWidth ? img : null;
}

// Where the head sits inside each base body, measured from the cut PNGs:
// the neck is the first sharp narrowing below the shoulders. Values are the
// head box in body pixels, so a different build keeps its own head size.
export const BODIES = {
  body1: { img: 'body1', w: 128, h: 312, head: { x: 17, y: 0, w: 94, h: 100 } },
  body2: { img: 'body2', w: 136, h: 312, head: { x: 19, y: 0, w: 100, h: 100 } },
  // body3 measured off the cut art at 17:26: neck at y=88 (84 px wide),
  // head widest 103 px at y=64, chin at y=100.
  body3: { img: 'body3', w: 174, h: 313, head: { x: 40, y: 0, w: 104, h: 100 } },
};

// The leg rig is ours, not his, so it has to pick a colour from what the
// character is wearing: a dressed character walking on bare skin reads wrong.
// Most common solid pixel wins, the same rule the sprite legs use.
const colorCache = {};
function dominantColor(img, key) {
  if (!img || !key) return null;
  if (colorCache[key] !== undefined) return colorCache[key];
  let out = null;
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const votes = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      const k = `${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`;
      const v = votes.get(k) || { n: 0, r: 0, g: 0, b: 0 };
      v.n += 1; v.r += d[i]; v.g += d[i + 1]; v.b += d[i + 2];
      votes.set(k, v);
    }
    let best = null;
    for (const v of votes.values()) if (!best || v.n > best.n) best = v;
    if (best) out = `rgb(${Math.round(best.r / best.n)},${Math.round(best.g / best.n)},${Math.round(best.b / best.n)})`;
  } catch (err) {
    out = null; // no canvas or a tainted sheet: fall back to the skin tone
  }
  colorCache[key] = out;
  return out;
}

export function isReady(parts) {
  const b = BODIES[parts && parts.body];
  return !!(b && piece(b.img));
}

// Parts: { body, eyes, brows, mouth, hair, glasses, beard }
// Anchors are fractions of the head box, so one set of numbers dresses all
// three builds. Tuned against the running game.
const EYE_Y = 0.60;
const EYE_GAP = 0.30;
const EYE_W = 0.30;
const MOUTH_Y = 0.80;
const MOUTH_W = 0.44;
const BROW_Y = 0.46;
const HAIR_W = 1.16;

// Clothing sits on the body box, not the head box: the torso of body2 runs
// from y=110 to the hip at y=240 with the arms out at the sides, so a shirt
// spans that band and the trousers start just above the hip line.
const SHIRT_W = 0.80;
const SHIRT_TOP = 0.73;
const PANTS_W = 0.58;
const PANTS_TOP = 0.32;
// The jetpack is a back layer, drawn before the body so the torso covers its
// middle; the hat sits on the crown over the hair, the shoes on the feet.
const JET_W = 1.50;
const JET_TOP = 0.95;
const HAT_W = 0.95;
const HAT_TOP = 0.02;
const SHOE_W = 0.30;

export function drawCharacter(ctx, x, feetY, height, parts, opts = {}) {
  const b = BODIES[parts && parts.body];
  if (!b) return false;
  const body = piece(b.img);
  if (!body) return false;
  const s = height / b.h;
  const w = b.w * s;
  const h = b.h * s;
  const facing = opts.facing === -1 ? -1 : 1;
  const phase = opts.phase || 0;
  const flying = !!opts.flying;
  const dead = opts.dead || 0;

  ctx.save();
  ctx.translate(x, feetY + (opts.bob || 0));
  if (facing < 0) ctx.scale(-1, 1);
  ctx.rotate(-(opts.tilt || 0));
  if (dead > 0) {
    ctx.rotate(dead * 1.35);
    ctx.globalAlpha = 1 - dead * 0.55;
  }

  // the jetpack goes on the back, before anything else
  const jet = piece(parts.jetpack);
  if (jet) {
    const jw = w * JET_W;
    const jh = jw * (jet.naturalHeight / jet.naturalWidth);
    ctx.drawImage(jet, -jw / 2, -h * JET_TOP, jw, jh);
  }

  // legs first, so the body sits on top of them
  const hipY = -h * 0.27;
  ctx.save();
  const swing = opts.swing == null ? 0.12 : opts.swing;
  const pants = piece(parts.pants);
  drawLegRig(ctx, w, hipY, swing, phase, flying, {
    leg: dominantColor(pants, parts.pants) || '#e3b087',
    boot: '#232a33',
    thick: 1.2,
  });
  ctx.restore();

  // the body, with its own painted legs clipped away below the hip line
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w, -h - 2, w * 2, h + hipY + 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(body, -w / 2, -h, w, h);
  ctx.restore();

  // clothing: trousers over the hip line, then the shirt over the torso
  if (pants) {
    const pw = w * PANTS_W;
    const ph = pw * (pants.naturalHeight / pants.naturalWidth);
    ctx.drawImage(pants, -pw / 2, -h * PANTS_TOP, pw, ph);
  }
  const shirt = piece(parts.shirt);
  if (shirt) {
    const sw = w * SHIRT_W;
    const sh = sw * (shirt.naturalHeight / shirt.naturalWidth);
    ctx.drawImage(shirt, -sw / 2, -h * SHIRT_TOP, sw, sh);
  }

  // shoes over the feet
  const shoe = piece(parts.shoes);
  if (shoe) {
    const sw2 = w * SHOE_W;
    const sh2 = sw2 * (shoe.naturalHeight / shoe.naturalWidth);
    for (const side of [-1, 1]) {
      ctx.save();
      if (side < 0) { ctx.translate(-w * 0.11, 0); ctx.scale(-1, 1); }
      else ctx.translate(w * 0.11, 0);
      ctx.drawImage(shoe, -sw2 / 2, -sh2 * 0.72, sw2, sh2);
      ctx.restore();
    }
  }

  // the face, on the head box
  const hx = b.head.x * s - w / 2;
  const hy = b.head.y * s - h;
  const hw = b.head.w * s;
  const hh = b.head.h * s;
  const cx = hx + hw / 2;

  // hair first: his hair pieces carry their own face shape, so they must sit
  // under the eyes and mouth or they cover the face
  const hair = piece(parts.hair);
  if (hair) {
    const hw2 = hw * HAIR_W;
    const hh2 = hw2 * (hair.naturalHeight / hair.naturalWidth);
    ctx.drawImage(hair, cx - hw2 / 2, hy - hh * 0.10, hw2, hh2);
  }

  const eyes = piece(parts.eyes);
  if (eyes) {
    const ew = hw * EYE_W;
    const eh = ew * (eyes.naturalHeight / eyes.naturalWidth);
    const ey = hy + hh * EYE_Y - eh / 2;
    ctx.drawImage(eyes, cx - hw * EYE_GAP - ew / 2, ey, ew, eh);
    ctx.save();
    ctx.translate(cx + hw * EYE_GAP, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(eyes, -ew / 2, ey, ew, eh);
    ctx.restore();
  }

  const brows = piece(parts.brows);
  if (brows) {
    const bw = hw * EYE_W * 1.05;
    const bh = bw * (brows.naturalHeight / brows.naturalWidth);
    const by = hy + hh * BROW_Y - bh / 2;
    ctx.drawImage(brows, cx - hw * EYE_GAP - bw / 2, by, bw, bh);
    ctx.save();
    ctx.translate(cx + hw * EYE_GAP, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(brows, -bw / 2, by, bw, bh);
    ctx.restore();
  }

  const mouth = piece(parts.mouth);
  if (mouth) {
    const mw = hw * MOUTH_W;
    const mh = mw * (mouth.naturalHeight / mouth.naturalWidth);
    ctx.drawImage(mouth, cx - mw / 2, hy + hh * MOUTH_Y - mh / 2, mw, mh);
  }

  const beard = piece(parts.beard);
  if (beard) {
    const bw2 = hw * 0.95;
    const bh2 = bw2 * (beard.naturalHeight / beard.naturalWidth);
    ctx.drawImage(beard, cx - bw2 / 2, hy + hh * 0.62, bw2, bh2);
  }

  const glasses = piece(parts.glasses);
  if (glasses) {
    const gw = hw * 1.0;
    const gh = gw * (glasses.naturalHeight / glasses.naturalWidth);
    ctx.drawImage(glasses, cx - gw / 2, hy + hh * EYE_Y - gh / 2, gw, gh);
  }

  // the hat last, so it sits on the crown over the hair
  const hat = piece(parts.hat);
  if (hat) {
    const tw = hw * HAT_W;
    const th = tw * (hat.naturalHeight / hat.naturalWidth);
    ctx.drawImage(hat, cx - tw / 2, hy - hh * HAT_TOP - th * 0.12, tw, th);
  }

  ctx.restore();
  return true;
}

// The character creator: one base body, then a face and hair layered on top of
// it, with the procedural leg rig drawn underneath. Every piece here is cut
// straight from his own sheets - nothing is redrawn or recoloured. A part that
// has not decoded yet simply does not draw, so the body never disappears.

import { drawLegRig } from './sprites.js?v=59';

const cache = {};
function piece(name) {
  if (!name) return null;
  if (!cache[name]) {
    const img = new Image();
    img.src = 'creator/' + name + '.png';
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
  body3: { img: 'body3', w: 174, h: 313, head: { x: 32, y: 0, w: 110, h: 110 } },
};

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

  // legs first, so the body sits on top of them
  const hipY = -h * 0.27;
  ctx.save();
  drawLegRig(ctx, w, hipY, 0.12, phase, flying, { leg: '#e3b087', boot: '#232a33', thick: 1.2 });
  ctx.restore();

  // the body, with its own painted legs clipped away below the hip line
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w, -h - 2, w * 2, h + hipY + 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(body, -w / 2, -h, w, h);
  ctx.restore();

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

  ctx.restore();
  return true;
}

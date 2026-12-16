// HUD: health and armour top left with the kill feed under them, the match
// timer top centre, weapon, ammo and grenade count top right. Every element is
// positioned in the stylesheet, never by document order, because the page is
// rtl.

import { RULES } from './config.js?v=41';
import { currentWeapon } from './weapons.js?v=41';

const INF = '\u221e'; // infinite ammo and grenades are his rules

// The clock face: seven rectangles per digit, measured off his own 0, 5 and 9.
// Every dimension below is his pixel, in a 153 x 37 box that is his ink box for
// "05:09". Bars are 6 px thick, a digit is 28 x 37, the pitch is 35 px and the
// colon sits at x 73. Square ends, no chamfer, no slant. His zero carries a
// slash, measured off both of the zeros in his screenshot.
const CLOCK_W = 153;
const CLOCK_H = 37;
const CLOCK_DIGIT_W = 28;
const CLOCK_DIGIT_H = 37;
const CLOCK_DIGIT_X = [0, 35, 90, 125];
// Fitted to his three digits (0, 5, 9) against his own pixels: bars 6 thick,
// middle bar at y 15, vertical bars 6 wide, the lower verticals start under the
// middle bar (y 21) and the horizontal bars stop at 24 where a vertical bar
// closes the corner, otherwise they run the full 28. Digit corners are rounded
// at radius 4 where two bars meet.
const CLOCK_BAR = 6;
const CLOCK_MID_Y = 15;
const CLOCK_MID_H = 6;
const CLOCK_VBAR_W = 6;
const CLOCK_HLEN = 24;
const CLOCK_CORNER = 4;
const CLOCK_SLASH = [[28, 10], [35, 10], [15, 26], [8, 26]]; // his slashed zero

function clockSegs(ch) {
  const bar = CLOCK_BAR;
  const vw = CLOCK_VBAR_W;
  const lit = CLOCK_DIGITS[ch];
  if (!lit) return null;
  const has = (k) => lit.indexOf(k) >= 0;
  const aLen = has('b') ? CLOCK_HLEN : 28;
  const dLen = has('c') ? CLOCK_HLEN : 28;
  const gLen = has('b') || has('c') ? CLOCK_HLEN : 28;
  const rects = [];
  if (has('a')) rects.push([0, 0, aLen, bar]);
  if (has('d')) rects.push([0, CLOCK_DIGIT_H - bar, dLen, bar]);
  if (has('g')) rects.push([0, CLOCK_MID_Y, gLen, CLOCK_MID_H]);
  if (has('f')) rects.push([0, bar, vw, CLOCK_MID_Y + CLOCK_MID_H - bar]);
  if (has('b')) rects.push([CLOCK_DIGIT_W - vw, bar, vw, CLOCK_MID_Y + CLOCK_MID_H - bar]);
  if (has('e')) rects.push([0, CLOCK_MID_Y + CLOCK_MID_H, vw, CLOCK_DIGIT_H - bar - CLOCK_MID_Y - CLOCK_MID_H]);
  if (has('c')) rects.push([CLOCK_DIGIT_W - vw, CLOCK_MID_Y + CLOCK_MID_H, vw, CLOCK_DIGIT_H - bar - CLOCK_MID_Y - CLOCK_MID_H]);
  const r = CLOCK_CORNER;
  const radius = [
    has('a') && has('f') ? r : 0, // top left
    has('a') && has('b') ? r : 0, // top right
    has('d') && has('c') ? r : 0, // bottom right
    has('d') && has('e') ? r : 0, // bottom left
  ];
  return { rects, radius };
}
const CLOCK_DIGITS = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgecd',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
};
const CLOCK_INK = '#eeeeee';
if (typeof window !== 'undefined') window.__drawClock = (t) => drawClockFace(t);

function drawClockFace(text) {
  const cv = typeof document === 'undefined' ? null : document.getElementById('clock-face');
  if (!cv) return;
  const boxW = cv.clientWidth;
  const boxH = cv.clientHeight;
  if (!boxW || !boxH) return;
  // Supersample: his digits are soft at the edges, so draw the bars at four
  // times the box and let the browser bring them down. Crisp rectangles read
  // sharper than his face and the difference shows up on every edge.
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const ss = 4;
  const bw = Math.round(boxW * dpr * ss);
  const bh = Math.round(boxH * dpr * ss);
  if (cv.width !== bw || cv.height !== bh) {
    cv.width = bw;
    cv.height = bh;
  }
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, bw, bh);
  const s = bw / CLOCK_W; // one scale, width-driven, so his proportions hold
  g.setTransform(s, 0, 0, s, 0, 0);
  g.fillStyle = CLOCK_INK;
  const chars = String(text || '--:--').padEnd(5, ' ');
  for (let i = 0; i < 5; i += 1) {
    if (i === 2) {
      g.fillRect(73, 6, 7, 8);
      g.fillRect(73, 23, 7, 8);
      continue;
    }
    const face = clockSegs(chars[i]);
    if (!face) continue;
    const dx = CLOCK_DIGIT_X[i > 2 ? i - 1 : i];
    const [tl, tr, br, bl] = face.radius;
    const W = CLOCK_DIGIT_W;
    const Hh = CLOCK_DIGIT_H;
    g.save();
    g.translate(dx, 0);
    g.beginPath();
    g.moveTo(tl, 0);
    g.lineTo(W - tr, 0);
    if (tr) g.quadraticCurveTo(W, 0, W, tr); else g.lineTo(W, 0);
    g.lineTo(W, Hh - br);
    if (br) g.quadraticCurveTo(W, Hh, W - br, Hh); else g.lineTo(W, Hh);
    g.lineTo(bl, Hh);
    if (bl) g.quadraticCurveTo(0, Hh, 0, Hh - bl); else g.lineTo(0, Hh);
    g.lineTo(0, tl);
    if (tl) g.quadraticCurveTo(0, 0, tl, 0); else g.lineTo(0, 0);
    g.closePath();
    g.clip();
    for (const r of face.rects) g.fillRect(r[0], r[1], r[2], r[3]);
    if (chars[i] === '0') {
      g.beginPath();
      g.moveTo(CLOCK_SLASH[0][0], CLOCK_SLASH[0][1]);
      for (let k = 1; k < CLOCK_SLASH.length; k += 1) g.lineTo(CLOCK_SLASH[k][0], CLOCK_SLASH[k][1]);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}


// Dev readout (fps, speed, ground state). Off unless the page is opened with
// ?debug=1, so nobody playing the game ever sees it on the screen.
const DEBUG_READOUT = typeof location !== 'undefined' && /[?&]debug=1/.test(location.search);

export function createHud({
  hpFill,
  armourFill,
  fuelFill,
  timerLabel,
  statusText,
  debugText,
  netChip,
  feedBox,
  weaponLabel,
  ammoLabel,
  reserveLabel,
  grenadeLabel,
  bannerBox,
  scoreLabel,
}) {
  // Team bars, health plate and ammo plate. These live in the stylesheet with
  // absolute left/right; the numbers are filled here every frame.
  const TEAM_NAMES = { blue: '\u0623\u0632\u0631\u0642', red: '\u0623\u062d\u0645\u0631' };
  const ui = {
    nameMine: document.getElementById('team-name-mine'),
    killsMine: document.getElementById('team-kills-mine'),
    nameTheirs: document.getElementById('team-name-theirs'),
    killsTheirs: document.getElementById('team-kills-theirs'),
    sil: document.getElementById('weapon-sil'),
    ammoSil: document.getElementById('ammo-weapon'),
    hpNumber: document.getElementById('hp-number'),
  };
  let lastSilId = '';

  // A flat silhouette per weapon family, drawn on a small canvas. Cheap, and it
  // never waits on an image to load.
  function weaponFamily(id) {
    if (!id) return 'rifle';
    if (['minieagle', 'magnum', 'goldeneagle', 'tec9', 'deagle'].indexOf(id) >= 0) return 'pistol';
    if (['uzi', 'mp5'].indexOf(id) >= 0) return 'smg';
    if (['spas12', 'aa20'].indexOf(id) >= 0) return 'shotgun';
    if (['sniper'].indexOf(id) >= 0) return 'sniper';
    if (['minigun', 'saw', 'flamethrower', 'laser'].indexOf(id) >= 0) return 'heavy';
    if (['rpg', 'rocket'].indexOf(id) >= 0) return 'launcher';
    return 'rifle';
  }

  function drawSil(canvas, id) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#e9eef5';
    const fam = weaponFamily(id);
    const rect = (x, y, w, h) => ctx.fillRect(x, y, w, h);
    const cx = W / 2;
    if (fam === 'pistol') {
      rect(cx - 12, 6, 24, 6);          // slide
      rect(cx - 10, 12, 6, 10);         // grip
      rect(cx + 6, 12, 3, 5);           // trigger guard
    } else if (fam === 'smg') {
      rect(cx - 16, 7, 26, 6);          // body
      rect(cx + 8, 9, 10, 3);           // barrel
      rect(cx - 6, 13, 5, 9);           // magazine
      rect(cx - 14, 13, 4, 8);          // grip
    } else if (fam === 'shotgun') {
      rect(cx - 18, 8, 30, 5);          // body
      rect(cx + 10, 9, 8, 3);           // barrel
      rect(cx - 16, 13, 12, 4);         // pump
      rect(cx - 18, 13, 4, 7);          // stock
    } else if (fam === 'sniper') {
      rect(cx - 22, 10, 34, 4);         // body
      rect(cx + 12, 11, 10, 2);         // barrel
      rect(cx - 8, 4, 12, 4);           // scope
      rect(cx - 18, 14, 4, 8);          // stock
      rect(cx - 6, 14, 4, 6);           // grip
    } else if (fam === 'heavy') {
      rect(cx - 14, 6, 26, 12);         // drum body
      rect(cx + 10, 9, 10, 4);          // barrel
      rect(cx - 20, 10, 6, 4);
      rect(cx - 6, 18, 4, 6);           // grip
    } else if (fam === 'launcher') {
      rect(cx - 20, 8, 34, 7);          // tube
      rect(cx - 10, 15, 4, 7);          // grip
      rect(cx + 8, 4, 6, 5);            // sight
    } else {
      rect(cx - 20, 9, 30, 5);          // body
      rect(cx + 10, 10, 10, 3);         // barrel
      rect(cx - 6, 14, 5, 8);           // magazine
      rect(cx - 18, 14, 4, 6);          // grip
      rect(cx - 22, 9, 4, 4);           // stock
    }
  }

  function teamKills(world, team) {
    // The world's own tally: it survives a bot dying and respawning, which the
    // per-bot count does not.
    if (world.teamKills) return world.teamKills[team] || 0;
    let n = 0;
    for (const b of world.bots || []) {
      if ((b.team || 'red') === team) n += b.kills || 0;
    }
    return n;
  }

  function updateTeams(world, player) {
    const mine = world.playerTeam || 'blue';
    const theirs = mine === 'blue' ? 'red' : 'blue';
    if (ui.nameMine) ui.nameMine.textContent = TEAM_NAMES[mine] || mine;
    if (ui.nameTheirs) ui.nameTheirs.textContent = TEAM_NAMES[theirs] || theirs;
    const score = world.score || {};
    const myKills = teamKills(world, mine);
    const theirKills = teamKills(world, theirs);
    if (ui.killsMine) ui.killsMine.textContent = String(myKills);
    if (ui.killsTheirs) ui.killsTheirs.textContent = String(theirKills);
    if (ui.hpNumber) ui.hpNumber.textContent = String(Math.max(0, Math.round(player.hp)));
    const w = world.weapons ? currentWeapon(world) : null;
    const id = w ? w.id : '';
    if (id !== lastSilId) {
      lastSilId = id;
      drawSil(ui.sil, id);
      drawSil(ui.ammoSil, id);
    }
  }


// The clock face. His reference has a segmented digital display, and no font on
// a phone gives that for certain, so the digits are drawn here: seven bars per
// digit and two square dots for the colon.
const SEGMENTS = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
  '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
};

function drawDigit(g, x, y, w, h, t, on) {
  const mid = y + h / 2;
  const vh = h / 2 - t * 1.7;
  const inset = t * 0.9;
  const bars = {
    a: [x + inset, y, w - 2 * inset, t],
    b: [x + w - t, y + inset, t, vh],
    c: [x + w - t, mid + t * 0.6, t, vh],
    d: [x + inset, y + h - t, w - 2 * inset, t],
    e: [x, mid + t * 0.6, t, vh],
    f: [x, y + inset, t, vh],
    g: [x + inset, mid - t / 2, w - 2 * inset, t],
  };
  for (const key of on) {
    const b = bars[key];
    if (b) g.fillRect(b[0], b[1], b[2], b[3]);
  }
}

function drawClockFace(text) {
  const cv = document.getElementById('timer-face');
  if (!cv) return;
  const h = Math.max(16, Math.round(cv.clientHeight || 0)) || 40;
  // Proportions of a real seven-segment digit: about 0.6 of the height wide,
  // bars a tenth of the height thick, so the shapes read as digits and not as
  // blocks.
  const t = Math.max(2, Math.round(h * 0.105));
  const dw = Math.round(h * 0.6);
  const gap = Math.round(h * 0.15);
  const colonW = Math.round(h * 0.26);
  const chars = String(text || '').split('');
  const width = chars.reduce((n, ch) => n + (ch === ':' ? colonW : dw) + gap, -gap);
  const dpr = Math.min(3, (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
  if (cv.width !== Math.round(width * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = width + 'px';
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, h);
  g.fillStyle = '#ffffff';
  let x = 0;
  for (const ch of chars) {
    if (ch === ':') {
      const s = Math.max(2, Math.round(t * 1.1));
      g.fillRect(x + (colonW - s) / 2, h * 0.3, s, s);
      g.fillRect(x + (colonW - s) / 2, h * 0.6, s, s);
      x += colonW + gap;
      continue;
    }
    drawDigit(g, x, 0, dw, h, t, SEGMENTS[ch] || '');
    x += dw + gap;
  }
}

  let lastFeed = '';
  let lastBanner = '';
  let bannerTimer = 0;

  let lastOnline = null;
  let lastRoom = null;

  function update(player, fps, world, dt = 0) {
    if (world) updateTeams(world, player);
    if (hpFill) {
      const pct = Math.round((player.hp / player.maxHp) * 100);
      hpFill.style.width = `${Math.max(0, pct)}%`;
    }
    if (armourFill) {
      // The magenta bar is the spawn shield, his rule: 3 s of protection.
      const pct = Math.round(((player.guard || 0) / RULES.shieldSeconds) * 100);
      armourFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      armourFill.style.opacity = pct > 0 ? '1' : '0.2';
    }
    if (fuelFill) {
      // Unlimited fuel, his rule, so the bar reads full and never drains.
      fuelFill.style.width = `${Math.round((RULES.infiniteFuel ? 1 : player.fuel) * 100)}%`;
    }
    if (timerLabel && world) {
      const t = Math.max(0, world.matchTimer || 0);
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = String(Math.floor(t % 60)).padStart(2, '0');
      timerLabel.textContent = `${mm}:${ss}`;
      drawClockFace(timerLabel.textContent);
    }
    if (weaponLabel && world?.weapons) {
      weaponLabel.textContent = currentWeapon(world).name;
    }
    // His rule: ammo is infinite, so the panel shows the infinity mark at both
    // ends, as it did before. Numbers would have been a nicer-looking lie.
    if (ammoLabel) ammoLabel.textContent = INF;
    if (reserveLabel) reserveLabel.textContent = INF;
    if (grenadeLabel) grenadeLabel.textContent = RULES.infiniteGrenades ? INF : '0';
    if (scoreLabel && world?.score) {
      scoreLabel.textContent = `K ${world.score.kills}  D ${world.score.deaths}`;
    }
    if (feedBox && world?.feed) {
      const signature = world.feed.map((f) => f.text).join('|');
      if (signature !== lastFeed) {
        lastFeed = signature;
        feedBox.innerHTML = world.feed
          .map((f) => `<div class="feed-line ${f.tone}">${f.text}</div>`)
          .join('');
      }
    }
    if (bannerBox && world?.feed) {
      const newest = world.feed[0];
      const text = newest ? newest.text : '';
      if (text !== lastBanner) {
        lastBanner = text;
        bannerTimer = text ? 2.2 : 0;
        bannerBox.textContent = text;
        bannerBox.classList.toggle('show', !!text);
      } else if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0) bannerBox.classList.remove('show');
      }
    }
    if (netChip) {
      const net = world.net || {};
      const online = net.status === 'online';
      if (online !== lastOnline || (online && net.room !== lastRoom)) {
        lastOnline = online;
        lastRoom = net.room;
        netChip.hidden = !online;
        netChip.textContent = online ? `\u063a\u0631\u0641\u0629 ${net.room || ''} \u00b7 ${(net.peers || []).length + 1}` : '';
      }
    }
    if (debugText) {
      debugText.hidden = !DEBUG_READOUT;
      if (DEBUG_READOUT) {
        debugText.textContent =
          `${fps} fps \u00b7 ${Math.round(Math.abs(player.vx))} px/s \u00b7 ` +
          `vy ${Math.round(player.vy)} \u00b7 ${player.onGround ? 'ground' : 'air'}`;
      }
    }
  }

  function setStatus(text) {
    if (statusText) statusText.textContent = text;
  }

  // Hit marker and damage direction. Both are created once, lazily, and live on
  // the body rather than inside the HUD so nothing about the rtl layout moves
  // them.
  let hitMark = null;
  let damageArrow = null;

  function ensureMarks() {
    if (!hitMark) {
      hitMark = document.createElement('div');
      hitMark.id = 'hit-marker';
      hitMark.innerHTML = '<span></span><span></span>';
      document.body.appendChild(hitMark);
    }
    if (!damageArrow) {
      damageArrow = document.createElement('div');
      damageArrow.id = 'damage-arrow';
      damageArrow.textContent = '\u25B2';
      document.body.appendChild(damageArrow);
    }
  }

  function updateMarks(world, dt) {
    ensureMarks();
    if (world.hitMarkerT > 0) {
      world.hitMarkerT = Math.max(0, world.hitMarkerT - dt);
      hitMark.classList.add('show');
      hitMark.classList.toggle('kill', world.hitMarkerTone === 'kill');
    } else {
      hitMark.classList.remove('show', 'kill');
    }
    const hit = world.lastHitFrom;
    if (hit && hit.t > 0) {
      hit.t = Math.max(0, hit.t - dt);
      // The arrow sits on a circle around the soldier and points back down the
      // line the bullet came along.
      damageArrow.style.transform =
        `translate(-50%, -50%) rotate(${hit.angle + Math.PI / 2}rad) translateY(-92px)`;
      damageArrow.style.opacity = String(Math.min(1, hit.t * 1.6));
    } else if (damageArrow) {
      damageArrow.style.opacity = '0';
    }
  }

  // The scoreboard: everyone in the match, with kills and deaths. Rebuilt while
  // it is open, so it is never stale.
  const scoreBtn = document.getElementById('score-btn');
  const scorePanel = document.getElementById('scoreboard');
  const sbRows = document.getElementById('sb-rows');
  const sbClose = document.getElementById('sb-close');
  let sbTimer = 0;

  function fillScoreboard(world) {
    if (!sbRows || !world) return;
    const rows = [];
    rows.push({ name: 'You', kills: (world.score && world.score.kills) || 0, deaths: (world.score && world.score.deaths) || 0 });
    for (const b of world.bots || []) {
      if (!b.name) continue;
      rows.push({ name: b.name, kills: b.kills || 0, deaths: b.deaths || 0 });
    }
    rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    sbRows.innerHTML = rows
      .map((r) => `<div class="sb-row"><span>${r.name}</span><span>${r.kills}</span><span>${r.deaths}</span></div>`)
      .join('');
  }

  if (scoreBtn && scorePanel) {
    scoreBtn.addEventListener('click', () => {
      scorePanel.hidden = !scorePanel.hidden;
    });
  }
  if (sbClose && scorePanel) {
    sbClose.addEventListener('click', () => { scorePanel.hidden = true; });
  }

  function updateScoreboard(world, dt) {
    if (!scorePanel || scorePanel.hidden) return;
    sbTimer -= dt;
    if (sbTimer <= 0) {
      fillScoreboard(world);
      sbTimer = 0.4;
    }
  }

  return { update, setStatus, updateMarks, updateScoreboard };
}

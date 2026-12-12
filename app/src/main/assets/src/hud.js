// HUD: health and armour top left with the kill feed under them, the match
// timer top centre, weapon, ammo and grenade count top right. Every element is
// positioned in the stylesheet, never by document order, because the page is
// rtl.

import { RULES } from './config.js?v=33';
import { currentWeapon } from './weapons.js?v=33';

const INF = '\u221e'; // infinite ammo and grenades are his rules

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
  grenadeLabel,
  bannerBox,
  scoreLabel,
}) {
  let lastFeed = '';
  let lastBanner = '';
  let bannerTimer = 0;

  let lastOnline = null;
  let lastRoom = null;

  function update(player, fps, world, dt = 0) {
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
    }
    if (weaponLabel && world?.weapons) {
      weaponLabel.textContent = currentWeapon(world).name;
    }
    if (ammoLabel) ammoLabel.textContent = RULES.infiniteAmmo ? INF : '0';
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
      debugText.textContent =
        `${fps} fps \u00b7 ${Math.round(Math.abs(player.vx))} px/s \u00b7 ` +
        `vy ${Math.round(player.vy)} \u00b7 ${player.onGround ? 'ground' : 'air'}`;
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

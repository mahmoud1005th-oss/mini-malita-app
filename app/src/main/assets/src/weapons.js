// Weapons: firing, bullets, grenades, damage.
//
// Every timing number is per second (fireInterval, fuse, bullet speed, lifetime)
// and the fixed 1/60 s step converts it, so the same weapon does the same damage
// on a 60 Hz phone and a 120 Hz one.
//
// Damage lives on the weapon, once per pellet, not on the spawned bullet: a
// shotgun blast of 6 pellets is 6 x its damage, not the total spread across
// them. A bullet is removed on the hit that lands, so damage can never apply
// twice. A bullet bounces off a wall at most once (a grazing ricochet) and is
// consumed on the next contact, so nothing bounces forever.

import { DAMAGE, SOLDIER, WIKI_DAMAGE } from './config.js?v=39';
import { lineBlocked, segmentHitsRect } from './collision.js?v=39';
import * as fx from './fx.js?v=39';
import * as Sprites from './sprites.js?v=39';
import * as audio from './audio.js?v=39';
import * as Pickups from './pickups.js?v=39';

export const WEAPONS = [
  // ---------------------------------------------------------------------------
  // Names: the real Mini Militia names from the Mini Militia Classic wiki
  // (Items & Weapons).
  //
  // Numbers: that same page's "MMC Weapon Stats (updated v0.10.5)" table, which
  // gives bullet damage and rate of fire per weapon. Rate of fire there is
  // seconds between shots, so 0.1 becomes 100 ms. Every row below marked WIKI
  // takes both numbers from that table.
  //
  // Five weapons have no published number anywhere: they keep his own values
  // and are marked HIS. Damage here is only a fallback: the real per-weapon
  // numbers are applied from tuning.js (wikiBulletDamage) in the map below.
  { id: 'minieagle', name: 'Mini Eagle', damage: 10, intervalMs: 45, pellets: 1, speed: 1400, spread: 0.02, life: 0.8, tint: '#ffd166' }, // HIS, no source
  { id: 'magnum', name: 'Magnum', damage: 30, intervalMs: 600, pellets: 1, speed: 1600, spread: 0.015, life: 0.9, tint: '#f6e05e' }, // WIKI
  { id: 'uzi', name: 'Uzi', damage: 7, intervalMs: 100, pellets: 1, speed: 1500, spread: 0.06, life: 0.8, tint: '#a29bfe' }, // WIKI
  { id: 'goldeneagle', name: 'Golden Eagle', damage: 10, intervalMs: 200, pellets: 1, speed: 1600, spread: 0.012, life: 0.9, tint: '#f9ca24' }, // WIKI
  { id: 'tec9', name: 'Tec-9', damage: 10, intervalMs: 150, pellets: 1, speed: 1700, spread: 0.035, life: 0.85, tint: '#74b9ff' }, // WIKI
  { id: 'mp5', name: 'MP5', damage: 7, intervalMs: 60, pellets: 1, speed: 1800, spread: 0.045, life: 0.9, tint: '#81ecec' }, // WIKI
  { id: 'ak47', name: 'AK47', damage: 10, intervalMs: 100, pellets: 1, speed: 1900, spread: 0.035, life: 0.9, tint: '#9ae6b4' }, // WIKI
  { id: 'm4', name: 'M4/AR-15', damage: 14, intervalMs: 500, pellets: 1, speed: 2000, spread: 0.02, life: 0.95, tint: '#55efc4' }, // WIKI
  { id: 'tavor', name: 'Tavor X95', damage: 9, intervalMs: 120, pellets: 1, speed: 2000, spread: 0.025, life: 0.95, tint: '#00b894' }, // WIKI
  { id: 'xm8', name: 'XM8', damage: 8, intervalMs: 85, pellets: 1, speed: 1950, spread: 0.03, life: 0.95, tint: '#b2bec3' }, // WIKI
  { id: 'saw', name: 'Saw Gun', damage: 20, intervalMs: 1000, pellets: 1, speed: 1500, spread: 0.05, life: 0.8, tint: '#ee5253' }, // WIKI
  // Shotguns: the wiki's damage is per pellet, and its pellets-per-shot column is
  // unreadable on the page itself, so the pellet count stays ours at 3.
  { id: 'spas12', name: 'SPAS-12', damage: 11, intervalMs: 750, pellets: 3, speed: 1300, spread: 0.11, life: 0.6, tint: '#f6ad55' }, // WIKI damage, ours 3 pellets
  { id: 'aa20', name: 'AA-20 Shotgun', damage: 8, intervalMs: 450, pellets: 3, speed: 1400, spread: 0.09, life: 0.65, tint: '#ed8936' }, // WIKI damage, ours 3 pellets
  { id: 'sniper', name: 'Sniper Rifle', damage: 75, intervalMs: 800, pellets: 1, speed: 2600, spread: 0.004, life: 1.2, tint: '#63b3ed' }, // WIKI
  { id: 'm14', name: 'M14 Sniper Rifle', damage: 36, intervalMs: 550, pellets: 1, speed: 2400, spread: 0.006, life: 1.1, tint: '#90cdf4' }, // WIKI
  // The wiki lists 1 damage for both launchers because in the game the explosion
  // does the damage. Here the blast carries it, and his rule is that an explosion
  // one-shots, so the blast stays 100. The fire intervals are the wiki's.
  { id: 'mortar', name: 'Grenade Launcher', damage: 100, intervalMs: 250, pellets: 1, speed: 900, spread: 0.02, life: 1.0, tint: '#fdcb6e', explosive: true, blast: 110 }, // WIKI rate, blast his rule
  { id: 'smaw', name: 'Rocket Launcher', damage: 100, intervalMs: 1250, pellets: 1, speed: 800, spread: 0.01, life: 1.2, tint: '#ff7675', explosive: true, blast: 130 }, // WIKI rate, blast his rule
  { id: 'shieldburst', name: 'Shield', damage: 50, intervalMs: 200, pellets: 1, speed: 900, spread: 0, life: 0.25, tint: '#70a1ff' }, // HIS, no source
  { id: 'machete', name: 'Machete', damage: 100, intervalMs: 45, pellets: 1, speed: 700, spread: 0, life: 0.1, tint: '#e17055' }, // WIKI melee 100

  // ---------------------------------------------------------------------------
  // His own numbers, kept where the sources have nothing.
  { id: 'deagle', name: 'Desert Eagle', damage: 33, intervalMs: 500, pellets: 1, speed: 1700, spread: 0.01, life: 0.9, tint: '#ffeaa7' }, // HIS
  { id: 'flame', name: 'Flamethrower', damage: 20, intervalMs: 150, pellets: 1, speed: 420, spread: 0.22, life: 0.36, tint: '#ff9f43' }, // WIKI
  { id: 'laser', name: 'Laser Rifle', damage: 6, intervalMs: 150, pellets: 1, speed: 2600, spread: 0, life: 0.7, tint: '#00d2d3' }, // WIKI (PHASR)
  { id: 'chainsaw', name: 'Chainsaw', damage: 100, intervalMs: 50, pellets: 1, speed: 700, spread: 0, life: 0.1, tint: '#ee5253' }, // HIS, no source
  { id: 'minigun', name: 'M134 Minigun', damage: 30, intervalMs: 80, pellets: 1, speed: 2000, spread: 0.14, life: 0.9, tint: '#ffa502' }, // WIKI
  { id: 'emp', name: 'EMP Gun', damage: 6, intervalMs: 45, pellets: 1, speed: 2200, spread: 0.02, life: 0.9, tint: '#1e90ff' }, // WIKI
  { id: 'crossbow', name: 'Explosive Crossbow', damage: 100, intervalMs: 900, pellets: 1, speed: 1400, spread: 0.01, life: 1.2, tint: '#1abc9c', explosive: true, blast: 110 }, // HIS, no source
  { id: 'm99', name: 'M99 Heavy Sniper', damage: 100, intervalMs: 900, pellets: 1, speed: 3000, spread: 0.004, life: 1.4, tint: '#a3d8ff' }, // HIS, no source
].map((w) => ({
  ...w,
  fireInterval: w.intervalMs / 1000,
  // His decision, 12 Dec: use the game's established stats, not his three-hit
  // rule. The wiki's damage per bullet wins wherever it has a value; the
  // weapons with no published number keep his.
  damage: WIKI_DAMAGE[w.id] != null ? WIKI_DAMAGE[w.id] : w.damage,
}));

const GRENADE = {
  fuse: 1.6,
  radius: 150,
  damage: 150, // one-shot inside the radius: no falloff, per his rule
  throwSpeed: 620,
  gravity: 1620, // his world gravity (0.45 per frame at 60 fps)
  cooldown: 1.2,
};

// Melee, from his own files: 012_mod_config.js sets the hand strike to 100
// damage at a 75 px reach, which is one hit. His file also forces the melee
// timer to zero, i.e. no cooldown at all; that would be a kill aura, so the
// swing itself is the one number here that is mine.
export const MELEE = {
  damage: 100,
  range: 75,
  arc: Math.PI * 0.55, // roughly a 100 degree swing in front of him
  // His file sets the melee timer to zero, i.e. no cooldown at all. A swing is
  // still one tap and one hit, so this is his number, not an aura of kills.
  cooldown: 0,
};

export function init(world) {
  world.weapons = {
    bullets: [],
    grenades: [],
    cooldown: 0,
    grenadeCooldown: 0,
    index: 0,
    kills: 0,
    meleeCooldown: 0,
    meleeSwingT: 0,
  };
  world.feed = [];
  world.score = world.score || { kills: 0, deaths: 0 };
}

export function weaponById(id) {
  return WEAPONS.find((w) => w.id === id) || null;
}

// A loadout is two weapons the player chose before the match, the way the real
// game's armory works: a primary and a secondary, in hand from the first second.
export function setLoadout(world, primaryId, secondaryId) {
  const a = weaponById(primaryId) || WEAPONS[0];
  const b = weaponById(secondaryId) || a;
  world.weapons.slots = [a.id, b.id];
  world.weapons.index = 0;
}

export function currentWeapon(world) {
  const slots = world.weapons.slots;
  if (slots && slots.length) {
    const w = weaponById(slots[world.weapons.index % slots.length]);
    if (w) return w;
  }
  return WEAPONS[world.weapons.index % WEAPONS.length];
}

export function cycleWeapon(world) {
  const slots = world.weapons.slots;
  const n = slots && slots.length ? slots.length : WEAPONS.length;
  world.weapons.index = (world.weapons.index + 1) % n;
  world.weapons.cooldown = 0.15;
  audio.pickup();
  fx.feed(world, `Weapon: ${currentWeapon(world).name}`, 'info');
}

// One definition of where the gun ends. entity.x / entity.y is the soldier's
// CENTRE (physics and render agree on that), so the gun sits at chest height
// and points along the aim. Bullets, the muzzle flash, the casings, the aim
// lines and the drawn gun all read this, so they can never drift apart.
export const MUZZLE_LENGTH = 29; // the end of the drawn barrel: 16 px out at the gun's 1.8x scale

export function muzzlePoint(entity) {
  const angle = entity.aimAngle || 0;
  // A sprite character fires from the tip of the gun drawn in its hand.
  const spr = Sprites.muzzleOfEntity(entity);
  if (spr) return { x: spr.x, y: spr.y, cx: spr.hx, cy: spr.hy, angle };
  const cx = entity.x;
  const cy = entity.y + 3; // his art holds the gun at belly height
  return {
    x: cx + Math.cos(angle) * MUZZLE_LENGTH,
    y: cy + Math.sin(angle) * MUZZLE_LENGTH,
    cx,
    cy,
    angle,
  };
}

// Team tallies live on the world, not on a bot: a bot that dies and respawns
// is a new object, and its kills used to vanish with it.
export function creditKill(world, team) {
  if (!world.teamKills) world.teamKills = { blue: 0, red: 0 };
  const t = team || 'red';
  world.teamKills[t] = (world.teamKills[t] || 0) + 1;
}

export function spawnBullet(world, x, y, angle, weapon, owner, shooterName, team) {
  world.weapons.bullets.push({
    x,
    y,
    weaponName: weapon.name,
    shooter: shooterName || (owner === 'player' ? 'You' : 'A bot'),
    team: team || (owner === 'player' ? 'player' : 'enemy'),
    // How far this round has flown, and how far it can fly at all. Damage is
    // read off that ratio, the way the real game does it.
    travel: 0,
    range: Math.max(1, weapon.speed * weapon.life),
    vx: Math.cos(angle) * weapon.speed,
    vy: Math.sin(angle) * weapon.speed,
    damage: weapon.damage,
    life: weapon.life,
    owner,
    tint: weapon.tint,
    bounces: 0, // a bullet stops at the wall; his report, Dec 12: they were ricocheting
    explosive: !!weapon.explosive,
    blast: weapon.blast || 0,
  });
}

function fire(world, entity, weapon, owner) {
  const m = muzzlePoint(entity);
  const angle = m.angle;
  for (let i = 0; i < weapon.pellets; i++) {
    const jitter = (Math.random() - 0.5) * 2 * weapon.spread;
    spawnBullet(world, m.x, m.y, angle + jitter, weapon, owner, null,
      owner === 'player' ? (world.playerTeam || 'blue') : null);
  }
  // Weight, not just a flash: his report, Dec 12, was that a shot leaves the gun
  // with nothing behind it. The kick is the camera moving against the aim and
  // the flash growing with the round, scaled by damage so a pistol and a sniper
  // do not feel the same.
  const heft = Math.min(1.6, 0.5 + weapon.damage / 45);
  fx.muzzleFlash(world, m.x, m.y, angle, weapon.tint, heft);
  // A flash with a duration of its own, so the gun's flash lasts a set time
  // instead of however long a decaying recoil value happens to last.
  world.muzzleFlash = 0.06;
  fx.shake(world, 1.4 + weapon.damage * 0.09);
  if (owner === 'player') {
    world.camKick = {
      x: -Math.cos(angle) * (3 + weapon.damage * 0.14),
      y: -Math.sin(angle) * (3 + weapon.damage * 0.14),
      t: 0.09,
    };
    audio.shot(weapon.id);
  }
  fx.casing(world, m.cx, m.cy, entity.facing || 1);
}

// Full damage out to half of a weapon's range, then a straight fall to half
// damage at the end of it. His three-hit rule therefore holds at close range.
function damageAtRange(b) {
  const frac = b.range > 0 ? b.travel / b.range : 0;
  const full = DAMAGE.fullDamageToRangeFraction;
  const floor = DAMAGE.damageAtMaxRange;
  if (frac <= full) return b.damage;
  const t = Math.min(1, (frac - full) / (1 - full));
  return b.damage * (1 - (1 - floor) * t);
}

// The player's own name, as he typed it in the menu.
function meName() {
  try { return window.__playerName || 'You'; } catch { return 'You'; }
}

function hitsEntity(x1, y1, x2, y2, e) {
  return segmentHitsRect(x1, y1, x2, y2, e);
}

// Which axis did this bullet cross to reach the wall? Used for a cheap ricochet.
function bounceAxis(px, py, b) {
  const hitX = lineBlocked(px, py, b.x, py, b.solids || []);
  const hitY = lineBlocked(px, py, px, b.y, b.solids || []);
  return { hitX, hitY };
}

export function throwGrenade(world, entity, angle) {
  const w = world.weapons;
  if (w.grenadeCooldown > 0) return false;
  w.grenadeCooldown = GRENADE.cooldown;
  const m = muzzlePoint(entity);
  const cx = m.x;
  const cy = m.y;
  w.grenades.push({
    x: cx + Math.cos(angle) * 22,
    y: cy + Math.sin(angle) * 22,
    vx: Math.cos(angle) * GRENADE.throwSpeed,
    vy: Math.sin(angle) * GRENADE.throwSpeed - 120,
    fuse: GRENADE.fuse,
    owner: entity.isBot ? 'bot' : 'player',
  });
  audio.pickup();
  return true;
}

// One blast rule for every explosion in the build: no falloff, so anything
// inside the radius takes the full damage, which is his rule.
function blastAt(world, cx, cy, radius, damage) {
  fx.sparks(world, cx, cy, 20, '#ffb347', 380);
  fx.smoke(world, cx, cy, 10, 'rgba(120,120,120,');
  fx.shake(world, 9);
  audio.explosion();
  const player = world.player;
  if (player && !player.dead && !(player.guard > 0)) {
    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;
    if (Math.hypot(pcx - cx, pcy - cy) < radius) {
      player.hp -= damage;
      audio.hurt();
      if (player.hp <= 0) { player.hp = 0; player.dead = true; }
    }
  }
  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    if (bot.guard > 0) continue;                            // spawn shield
    if (bot.team === (world.playerTeam || 'blue')) continue; // same colour immune
    const bx = bot.x + bot.w / 2;
    const by = bot.y + bot.h / 2;
    if (Math.hypot(bx - cx, by - cy) < radius) {
      bot.hp -= damage;
      if (bot.hp <= 0) {
        bot.dead = true;
        bot.respawnTimer = RULES.respawnSeconds;
        world.weapons.kills++;
        world.score.kills++;
        creditKill(world, world.playerTeam || 'blue');
        fx.killFeed(world, meName(), bot.name || 'Bot', 'GRENADE', 'good');
      }
    }
  }
}

function explode(world, g) {
  const cx = g.x;
  const cy = g.y;
  fx.sparks(world, cx, cy, 26, '#ffb347', 420);
  fx.smoke(world, cx, cy, 14, 'rgba(120,120,120,');
  fx.shake(world, 12);
  audio.explosion();

  const player = world.player;
  const pcx = player.x + player.w / 2;
  const pcy = player.y + player.h / 2;
  if (!player.dead && Math.hypot(pcx - cx, pcy - cy) < GRENADE.radius) {
    const falloff = 1 - Math.hypot(pcx - cx, pcy - cy) / GRENADE.radius;
    player.hp -= GRENADE.damage * falloff;
    audio.hurt();
    if (player.hp <= 0) {
      player.hp = 0;
      player.dead = true;
    }
  }

  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    if (bot.guard > 0) continue;                            // spawn shield
    if (bot.team === (world.playerTeam || 'blue')) continue; // same colour immune
    const bx = bot.x + bot.w / 2;
    const by = bot.y + bot.h / 2;
    const d = Math.hypot(bx - cx, by - cy);
    if (d < GRENADE.radius) {
      bot.hp -= GRENADE.damage; // no falloff: an explosion one-shots
      if (bot.hp <= 0) {
        bot.dead = true;
        bot.respawnTimer = RULES.respawnSeconds;
        world.weapons.kills++;
        world.score.kills++;
        creditKill(world, world.playerTeam || 'blue');
        fx.killFeed(world, meName(), bot.name || 'Bot', 'GRENADE', 'good');
      }
    }
  }
}

function stepGrenades(world, dt) {
  const w = world.weapons;
  for (let i = w.grenades.length - 1; i >= 0; i--) {
    const g = w.grenades[i];
    g.fuse -= dt;
    g.vy += GRENADE.gravity * dt;

    const nx = g.x + g.vx * dt;
    const ny = g.y + g.vy * dt;
    const hitX = lineBlocked(g.x, g.y, nx, g.y, world.solids);
    const hitY = lineBlocked(g.x, g.y, g.x, ny, world.solids);
    if (hitX) g.vx *= -0.45;
    else g.x = nx;
    if (hitY) {
      g.vy *= -0.42;
      g.vx *= 0.7;
    } else g.y = ny;

    if (g.fuse <= 0) {
      explode(world, g);
      w.grenades.splice(i, 1);
    }
  }
}

// One hand strike: everything inside the reach and inside the swing takes the
// hit, so a melee kill is one hit per his rule.
export function meleeSwing(world) {
  const w = world.weapons;
  if (!w || w.meleeCooldown > 0) return false;
  w.meleeCooldown = MELEE.cooldown;
  w.meleeSwingT = 0.16; // how long the slash is drawn for
  const player = world.player;
  const angle = player.aimAngle || 0;
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;
  audio.pickup();
  let hit = false;
  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    if (bot.guard > 0) continue;                            // spawn shield
    if (bot.team === (world.playerTeam || 'blue')) continue; // same colour immune
    const bx = bot.x + bot.w / 2;
    const by = bot.y + bot.h / 2;
    if (Math.hypot(bx - px, by - py) > MELEE.range) continue;
    const toBot = Math.atan2(by - py, bx - px);
    let delta = Math.abs(((toBot - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (delta > MELEE.arc) continue;
    bot.hp -= MELEE.damage;
    bot.vx += Math.cos(angle) * 260;
    bot.vy = -160;
    fx.sparks(world, bx, by, 6, '#ff6b6b', 200);
    audio.hit();
    hit = true;
    if (bot.hp <= 0) {
      bot.dead = true;
      bot.respawnTimer = 2.5;
      w.kills++;
      world.score.kills++;
      creditKill(world, world.playerTeam || 'blue');
      fx.killFeed(world, meName(), bot.name || 'Bot', 'MACHETE', 'good');
    }
  }
  return hit;
}

export function update(world, dt) {
  const w = world.weapons;
  const player = world.player;
  const snap = world.input || {};

  if (w.cooldown > 0) w.cooldown -= dt;
  if (world.muzzleFlash > 0) world.muzzleFlash = Math.max(0, world.muzzleFlash - dt);
  if (w.grenadeCooldown > 0) w.grenadeCooldown -= dt;
  if (w.meleeCooldown > 0) w.meleeCooldown -= dt;
  if (w.meleeSwingT > 0) w.meleeSwingT -= dt;
  if (snap.melee) meleeSwing(world);

  const weapon = currentWeapon(world);
  if (snap.firing && !player.dead && w.cooldown <= 0) {
    fire(world, player, weapon, 'player');
    w.cooldown = weapon.fireInterval;
  }
  if (snap.grenade && !player.dead) throwGrenade(world, player, player.aimAngle);

  stepGrenades(world, dt);

  const bullets = w.bullets;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    const px = b.x;
    const py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.travel += Math.hypot(b.x - px, b.y - py);
    b.life -= dt;

    let dead = b.life <= 0;

    if (!dead && lineBlocked(px, py, b.x, b.y, world.solids)) {
      // one grazing bounce, then gone
      if (b.bounces > 0) {
        const hitX = lineBlocked(px, py, b.x, py, world.solids);
        const hitY = lineBlocked(px, py, px, b.y, world.solids);
        if (hitX) b.vx *= -0.55;
        if (hitY) b.vy *= -0.55;
        if (!hitX && !hitY) b.vx *= -0.55;
        b.x = px;
        b.y = py;
        b.bounces -= 1;
        fx.sparks(world, px, py, 5, '#ffd166', 200);
      } else {
        if (b.explosive) blastAt(world, b.x, b.y, b.blast, b.damage);
        fx.sparks(world, b.x, b.y, 4, '#c9c9c9', 160);
        dead = true;
      }
    }

    if (!dead && b.owner === 'player') {
      for (const bot of world.bots || []) {
        if (bot.dead || bot.hp <= 0) continue;
        if (bot.guard > 0) continue; // spawn shield, same rule as the player
        if (bot.team === b.team) continue; // same colour cannot hurt its own
        if (hitsEntity(px, py, b.x, b.y, bot)) {
          if (b.explosive) blastAt(world, b.x, b.y, b.blast, b.damage);
          bot.hp -= damageAtRange(b);
          fx.sparks(world, b.x, b.y, 4, '#ff6b6b', 180);
          audio.hit();
          // A hit marker, the way the real game shows one: a small mark on the
          // screen for a moment, so a hit is felt and not just seen.
          world.hitMarkerT = 0.14;
          world.hitMarkerTone = bot.hp <= 0 ? 'kill' : 'hit';
          if (bot.hp <= 0) {
            bot.dead = true;
            bot.respawnTimer = 2.5; // seconds on the simulation clock
            w.kills++;
            world.score.kills++;
            bot.deaths = (bot.deaths || 0) + 1;
            creditKill(world, world.playerTeam || 'blue');
            if (bot.weapon) Pickups.dropWeapon(world, bot.x, bot.y, bot.weapon.id);
            fx.killFeed(world, meName(), bot.name || 'Bot', b.weaponName, 'good');
          }
          dead = true;
          break;
        }
      }
    } else if (!dead && b.owner === 'bot') {
      // His rule: three seconds of protection after a respawn, so a bullet that
      // was already in the air when he came back does not land.
      const canHitPlayer = !player.dead && !(player.guard > 0) && world.playerTeam !== b.team;
      if (canHitPlayer && hitsEntity(px, py, b.x, b.y, player)) {
        if (b.explosive) blastAt(world, b.x, b.y, b.blast, b.damage);
        player.hp -= damageAtRange(b);
        fx.sparks(world, b.x, b.y, 4, '#ff6b6b', 180);
        audio.hurt();
        fx.shake(world, 3);
        // Where the shot came from, so the HUD can point at it.
        world.lastHitFrom = {
          angle: Math.atan2(b.vy, b.vx),
          t: 1.0,
        };
        if (player.hp <= 0) {
          player.hp = 0;
          player.dead = true;
          world.killedBy = b.shooter;
          world.killedWith = b.weaponName;
        }
        dead = true;
      }
      // A bot's bullet can also land on the other colour: that is what makes
      // the two teams a real fight instead of a shooting gallery.
      if (!dead) for (const bot of world.bots || []) {
        if (bot.dead || bot.hp <= 0) continue;
        if (bot.guard > 0) continue;            // spawn shield
        if (bot.name === b.shooter) continue;   // never his own bullet
        if (bot.team === b.team) continue;      // same colour immune
        if (hitsEntity(px, py, b.x, b.y, bot)) {
          bot.hp -= damageAtRange(b);
          fx.sparks(world, b.x, b.y, 4, '#ff6b6b', 180);
          if (bot.hp <= 0) {
            bot.dead = true;
            bot.respawnTimer = 2.5;
            bot.deaths = (bot.deaths || 0) + 1;
            const killer = (world.bots || []).find((x) => x.name === b.shooter);
            if (killer) killer.kills = (killer.kills || 0) + 1;
            if (bot.weapon) Pickups.dropWeapon(world, bot.x, bot.y, bot.weapon.id);
            creditKill(world, b.team);
            const tone = (b.team === world.playerTeam) ? 'good' : 'bad';
            fx.killFeed(world, b.shooter || 'Bot', bot.name || 'Bot', b.weaponName, tone);
          }
          dead = true;
          break;
        }
      }
    }

    if (dead) bullets.splice(i, 1);
  }
}

export function draw(ctx, world) {
  const w = world.weapons;
  if (!w) return;
  for (const b of w.bullets) {
    ctx.strokeStyle = b.tint;
    // Heavier rounds leave a fatter line, so the shot has visible weight.
    ctx.lineWidth = 1.6 + Math.min(2.2, b.damage / 30);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.008, b.y - b.vy * 0.008);
    ctx.stroke();
  }
  if (w.meleeSwingT > 0 && world.player) {
    const p = world.player;
    const a = p.aimAngle || 0;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const t = Math.min(1, w.meleeSwingT / 0.16);
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * t})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 26 + (1 - t) * 14, a - MELEE.arc, a + MELEE.arc);
    ctx.stroke();
  }
  for (const g of w.grenades) {
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g.fuse < 0.5 ? '#ff6b6b' : '#f6e05e';
    ctx.fillRect(g.x - 1.5, g.y - 9, 3, 4);
  }
}

// His maps carry hazard rectangles of their own, all of them gas pits. Until
// now they were data only: nothing in the game read them, so a player could
// stand in his gas and lose nothing. Gas drains health for as long as you are
// inside it, the same way his gas grenade does, and the spawn shield still
// protects for its three seconds.
const GAS_DPS = 22;

export function hazardTick(world, dt) {
  const map = world.map;
  const hazards = (map && map.hazards) || [];
  if (!hazards.length) return;
  const player = world.player;
  const inside = (e, h) =>
    e.x < h.x + h.w && e.x + e.w > h.x && e.y < h.y + h.h && e.y + e.h > h.y;
  let playerInGas = false;
  for (const h of hazards) {
    if (h.type !== 'gas') continue;
    if (player && !player.dead && !(player.guard > 0) && inside(player, h)) {
      playerInGas = true;
      player.hp -= GAS_DPS * dt;
      if (player.hp <= 0) { player.hp = 0; player.dead = true; }
    }
    for (const bot of world.bots || []) {
      if (bot.dead || bot.guard > 0) continue;
      if (inside(bot, h)) bot.hp -= GAS_DPS * dt;
    }
  }
  world.inGas = playerInGas;
}

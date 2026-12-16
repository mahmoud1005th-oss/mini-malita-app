// Weapon crates scattered on the map, the way Mini Militia lays them out: you
// walk over one, you get that weapon, and it comes back a few seconds later.
// Timers are per second on the fixed step, never setTimeout.

import * as fx from './fx.js?v=38';
import * as audio from './audio.js?v=38';
import { WEAPONS } from './weapons.js?v=38';
import { drawGun } from './sprites.js?v=38';
import { RULES } from './config.js?v=38';

const RESPAWN = 12; // seconds on the simulation clock

// y is the crate's centre; each one floats just above a platform top.
// His call, 12 Dec: crates scattered over the map are pointless. There are
// none. Weapon pickups only come back when they are tied to something that
// matters, not sprinkled around the floor.
const CRATES = [];

// His maps carry their own pickup list (health and shield) and their own
// platforms. Crates are placed on top of his platforms rather than at the test
// arena's coordinates, so nothing floats in mid air on a map he designed.
// Crates hand out weapons that exist in his table; the sniper crate is his
// M99, the rocket-ish crate is his explosive crossbow.
const CRATE_WEAPONS = ['ak47', 'minigun', 'm99', 'crossbow'];

function cratesFromMap() {
  return CRATES; // empty: see the note above
}

export function init(world) {
  const crates = world.map ? cratesFromMap(world.map) : CRATES;
  const mapPickups = (world.map && world.map.mapPickups) || [];
  world.pickups = [
    ...crates.map((c, i) => ({ ...c, kind: 'weapon', active: true, timer: 0, bob: i * 0.9 })),
    // His pickups: type hp or shield, at his coordinates.
    ...mapPickups.map((c, i) => ({
      x: c.x,
      y: c.y,
      kind: c.type === 'shield' ? 'shield' : 'hp',
      active: true,
      timer: 0,
      bob: (i + 1) * 1.3,
    })),
  ];
}

// A weapon dropped by someone who died. It lies where they fell, anyone can
// take it, and it is gone after half a minute if nobody does.
const DROP_SECONDS = 30;

export function dropWeapon(world, x, y, weaponId) {
  if (!world.pickups || !weaponId) return;
  world.pickups.push({
    x, y,
    kind: 'weapon',
    weapon: weaponId,
    active: true,
    timer: 0,
    bob: Math.random() * 3,
    drop: true,
    life: DROP_SECONDS,
  });
}

function weaponById(id) {
  return WEAPONS.find((w) => w.id === id) || null;
}

export function update(world, dt) {
  if (!world.pickups || !world.player) return;
  const p = world.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;

  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const c = world.pickups[i];
    c.bob += dt * 2;
    if (c.drop) {
      c.life -= dt;
      if (c.life <= 0) { world.pickups.splice(i, 1); continue; }
    }
    if (!c.active) {
      c.timer -= dt;
      if (c.timer <= 0) c.active = true;
      continue;
    }
    if (p.dead) continue;
    if (px > c.x - 20 && px < c.x + 20 && py > c.y - 24 && py < c.y + 24) {
      if (c.kind === 'hp') {
        // His rule: a health pack is only picked up under 50%.
        if (p.hp >= p.maxHp * RULES.healthPackBelow) continue;
        p.hp = p.maxHp;
        c.active = false;
        c.timer = RESPAWN;
        audio.pickup();
        fx.feed(world, 'Health pack', 'good');
        continue;
      }
      if (c.kind === 'shield') {
        p.guard = RULES.shieldSeconds;
        c.active = false;
        c.timer = RESPAWN;
        audio.pickup();
        fx.feed(world, 'Shield', 'good');
        continue;
      }
      const w = weaponById(c.weapon);
      if (!w) continue;
      if (c.drop) {
        // A dropped gun replaces whatever is in the slot you are holding.
        const slots = world.weapons.slots;
        if (slots && slots.length) slots[world.weapons.index % slots.length] = w.id;
        world.pickups.splice(i, 1);
        audio.pickup();
        fx.feed(world, `Picked up ${w.name}`, 'good');
        continue;
      }
      c.active = false;
      c.timer = RESPAWN;
      world.weapons.index = WEAPONS.indexOf(w);
      world.weapons.cooldown = 0.15;
      audio.pickup();
      fx.sparks(world, c.x, c.y, 6, w.tint);
      fx.feed(world, `Picked up ${w.name}`, 'good');
    }
  }
}

export function draw(ctx, world) {
  if (!world.pickups) return;
  for (const c of world.pickups) {
    if (!c.active) continue;
    const w = weaponById(c.weapon);
    const tint = c.kind === 'hp' ? '#2ecc71' : c.kind === 'shield' ? '#ff3ea5' : w ? w.tint : '#ffffff';
    const y = c.y + Math.sin(c.bob) * 2;
    ctx.save();
    ctx.translate(c.x, y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(-13, 10, 26, 5);
    // A weapon on the floor shows the weapon itself, at the same silhouette
    // it has in the hand, with its name over it: he could not tell what he was
    // walking towards, because every crate was the same coloured box.
    if (c.kind === 'weapon' && w) {
      ctx.save();
      ctx.scale(1.15, 1.15);
      ctx.translate(-9, -2);
      drawGun(ctx, 0, 0, 0, w, 0);
      ctx.restore();
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.strokeText(w.name, 0, -20);
      ctx.fillStyle = '#eef3fa';
      ctx.fillText(w.name, 0, -20);
      ctx.textAlign = 'left';
      ctx.restore();
      continue;
    }
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(-13, -9, 26, 18);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 2;
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.fillStyle = tint;
    ctx.fillRect(-8, -3, 16, 5);
    ctx.restore();
  }
}

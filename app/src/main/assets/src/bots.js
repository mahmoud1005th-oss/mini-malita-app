// Bots.
//
// A bot runs the same physics.stepSoldier as the player, so it walks with the
// same acceleration, flies on the same fuel and collides the same way. Every
// timer here is in seconds and driven by the fixed step, so nothing keeps
// counting while the game is paused.

import { BOTS, SOLDIER, RULES } from './config.js?v=37';
import { createSoldier, stepSoldier } from './physics.js?v=37';
import { lineBlocked } from './collision.js?v=37';
import { WEAPONS, spawnBullet, muzzlePoint } from './weapons.js?v=37';
import * as Art from './art.js?v=37';
import * as Sprites from './sprites.js?v=37';

// Spawn points in the stage-1 test arena. Used only when a map supplies none.
const SPAWNS = [
  { x: 1500, y: 760 },
  { x: 900, y: 560 },
  { x: 1950, y: 620 },
];

// His maps are 2400 and 2600 px wide and have their own platforms, so a bot
// dropped at a test-arena coordinate can land inside a wall. The spawn points
// are read off the map he actually loaded: three ledges spread across the width,
// with the soldier standing on top of each.
function spawnsFromMap(world) {
  const map = world && world.map;
  if (!map || !map.solids) return SPAWNS;
  const ledges = map.solids
    .filter((p) => p.w > 200 && p.h < 100 && p.y > 150 && p.y < map.world.height - 100)
    .sort((a, b) => a.x - b.x);
  if (ledges.length < 2) return SPAWNS;
  const width = map.world.width;
  const picks = [0.25, 0.5, 0.78].map((f) => {
    const want = width * f;
    return ledges.reduce((best, p) =>
      Math.abs(p.x + p.w / 2 - want) < Math.abs(best.x + best.w / 2 - want) ? p : best, ledges[0]);
  });
  // Two points per ledge, offset along it, so six bots get six places to stand
  // instead of sharing three. The pairs are ordered so the teams alternate:
  // index 0 and 3 share a ledge, 1 and 4, 2 and 5 - one of each colour each.
  const points = picks.map((p) => ({
    x: Math.round(p.x + p.w / 2 - SOLDIER.width / 2),
    y: Math.round(p.y - SOLDIER.height),
  }));
  for (const p of picks) {
    const off = Math.min(240, Math.max(90, p.w * 0.32));
    points.push({
      x: Math.round(p.x + p.w / 2 + off - SOLDIER.width / 2),
      y: Math.round(p.y - SOLDIER.height),
    });
  }
  return points;
}

export function init(world) {
  world.bots = [];
  world.botSpawns = spawnsFromMap(world);
  // Three a side. The spawn table is the map's, so the count is set here rather
  // than by how many spawn points the map happens to carry.
  const BOT_COUNT = 6;
  for (let i = 0; i < BOT_COUNT; i++) spawnBot(world, i);
}

function spawnBot(world, i) {
  const spots = world.botSpawns || SPAWNS;
  // Two teams, split as evenly as the roster allows: every other bot joins the
  // player's colour, the rest take the other one.
  const myTeam = world.playerTeam || 'blue';
  const otherTeam = myTeam === 'red' ? 'blue' : 'red';
  const team = i % 2 === 0 ? myTeam : otherTeam;

  // Where to appear. Away from the player, so a bot that appears beside him is
  // not a death sentence, and for a bot with an enemy already on the map, as
  // close to that enemy as the spawn points allow. A bot that starts on the far
  // side of the map spends the match walking, and the tally never moves.
  const pl = world.player;
  let spot = spots[i % spots.length];
  if (pl) {
    for (let k = 0; k < spots.length; k++) {
      const cand = spots[(i + k) % spots.length];
      const d = Math.hypot(cand.x - pl.x, cand.y - pl.y);
      if (d > 600) { spot = cand; break; }
      spot = cand;
    }
  }
  const enemies = (world.bots || []).filter((b) => b && b.team && b.team !== team && !b.dead && b.hp > 0);
  const others = (world.bots || []).filter((b) => b && !b.dead && b.hp > 0);

  if (spots.length >= 6) {
    // Its own place, not a shared one: walk the table from this bot's index and
    // take the first point no living body is standing on.
    for (let k = 0; k < spots.length; k++) {
      const cand = spots[(i + k) % spots.length];
      let taken = false;
      for (const o of others) {
        if (Math.hypot(cand.x - o.x, cand.y - o.y) < 90) { taken = true; break; }
      }
      if (!taken) { spot = cand; break; }
    }
  } else if (enemies.length) {
    let best = null;
    let bestD = Infinity;
    for (const cand of spots) {
      // Never stand a bot on top of another one: two bodies in the same spot
      // cannot shoot each other, they just share a pixel.
      let clear = true;
      for (const o of others) {
        if (Math.hypot(cand.x - o.x, cand.y - o.y) < 120) { clear = false; break; }
      }
      if (!clear) continue;
      for (const e of enemies) {
        const d = Math.hypot(cand.x - e.x, cand.y - e.y);
        if (d < bestD) { bestD = d; best = cand; }
      }
    }
    if (best) spot = best;

    // Still far from the enemy: come back into the fight beside him rather than
    // on a ledge across the map. The spot is checked against the map's solids
    // and against the other bodies, so nobody spawns inside rock or inside a
    // team-mate.
    if (bestD > 420) {
      const e = enemies[0];
      const options = [
        { x: e.x - 220, y: e.y },
        { x: e.x + 220, y: e.y },
        { x: e.x - 160, y: e.y },
        { x: e.x + 160, y: e.y },
      ];
      for (const cand of options) {
        const inRock = (world.solids || []).some((r) =>
          cand.x + 20 > r.x && cand.x - 20 < r.x + r.w && cand.y + 24 > r.y && cand.y - 24 < r.y + r.h);
        if (inRock) continue;
        let crowded = false;
        for (const o of others) {
          if (Math.hypot(cand.x - o.x, cand.y - o.y) < 120) { crowded = true; break; }
        }
        if (crowded) continue;
        spot = cand;
        break;
      }
    }
  }

  const bot = createSoldier(spot.x, spot.y);
  bot.isBot = true;
  bot.name = 'Bot ' + (i + 1);
  bot.team = team;
  bot.hp = 100;
  bot.maxHp = 100;
  bot.dead = false;
  // His rule: three seconds of protection after a spawn. Bots get it too, or a
  // bot that comes back next to an enemy is dead before it can turn round.
  bot.guard = RULES.shieldSeconds;
  // Difficulty, from the three-tier table in tuning.js. Reaction time, aim
  // error and sight range are the three numbers that decide how deadly a bot
  // is; a match carries one of each tier, then repeats.
  const tiers = BOTS.tiers || [];
  bot.tier = tiers.length ? tiers[i % tiers.length] : { name: 'medium', reactionMs: 550, aimErrorRad: 0.12, sightRange: 650 };
  bot.reaction = bot.tier.reactionMs / 1000;
  bot.fireTimer = 1.1 + Math.random() * 1.1;
  bot.aimJitter = (Math.random() - 0.5) * bot.tier.aimErrorRad;
  bot.aimTimer = 0.4 + Math.random() * 0.6;
  bot.targetTimer = 0; // seconds this bot has had the player in sight
  bot.burstLeft = bot.tier.burstShots || 5;

  // A bot fires its weapon as a bullet, so it may only carry guns that behave
  // like guns. Melee, launchers and one-shot snipers were in this pool and a
  // bot holding one of them killed the player with a single hit from across the
  // map - his report, Dec 12, that he dies far faster than three hits.
  // Two rules on what a bot may hold: never a one-shot weapon (melee, launcher,
  // heavy sniper), and only what its tier is allowed to carry, so an easy bot is
  // not walking around with a shotgun that kills in two pulls.
  const allowed = (BOTS.carry && BOTS.carry[bot.tier.name]) || null;
  const BOT_GUNS = WEAPONS.filter((w) => !w.explosive &&
    !['machete', 'chainsaw', 'sniper', 'm99', 'shieldburst', 'flamethrower'].includes(w.id) &&
    (!allowed || allowed.includes(w.id)));
  bot.weapon = BOT_GUNS[i % BOT_GUNS.length]; // a pool, so they are not identical
  bot.sprite = Sprites.FRAMES[(i * 5 + 3) % Sprites.FRAMES.length].id; // stable per bot
  bot.respawnTimer = 0;
  bot.patrolDir = i % 2 === 0 ? 1 : -1;
  bot.patrolTimer = 1.5 + Math.random();
  world.bots[i] = bot;
  return bot;
}

// A room is people, not bots. Emptying the list is all it takes: update() and
// draw() both walk world.bots, so nothing else has to know.
export function clear(world) {
  world.bots = [];
}

// The nearest piece of rock a bot can stand behind so the enemy's line does
// not reach it. Returns the spot to stand on, or null when nothing within reach
// blocks the shot: on open floor there is nowhere to hide and the bot fights.
function findCover(bot, world, ex, ey) {
  const solids = world.solids || [];
  const cx = bot.x + bot.w / 2;
  const cy = bot.y + bot.h / 2;
  let best = null;
  let bestD = Infinity;
  for (const s of solids) {
    if (s.w < 40 || s.h < 40) continue;
    const d = Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy);
    if (d > 420 || d >= bestD) continue;
    const left = { x: s.x - SOLDIER.width - 4, y: s.y + s.h - SOLDIER.height };
    const right = { x: s.x + s.w + 4, y: s.y + s.h - SOLDIER.height };
    const lc = left.x + SOLDIER.width / 2;
    const rc = right.x + SOLDIER.width / 2;
    const spot = Math.abs(lc - ex) > Math.abs(rc - ex) ? left : right;
    const sx = spot.x + SOLDIER.width / 2;
    const sy = spot.y + SOLDIER.height / 2;
    // The rock has to actually sit between the two of them.
    if (!lineBlocked(sx, sy, ex, ey, solids)) continue;
    let inRock = false;
    for (const r of solids) {
      if (sx + 14 > r.x && sx - 14 < r.x + r.w && sy + 20 > r.y && sy - 20 < r.y + r.h) { inRock = true; break; }
    }
    if (inRock) continue;
    best = spot;
    bestD = d;
  }
  return best;
}

// The platform this bot is standing on, found from its feet.
function groundUnder(bot, solids) {
  const cx = bot.x + bot.w / 2;
  const feet = bot.y + bot.h;
  for (const s of solids || []) {
    if (cx > s.x && cx < s.x + s.w && Math.abs(feet - s.y) < 10) return s;
  }
  return null;
}

export function update(world, dt) {
  const player = world.player;
  const bots = world.bots || [];

  // He is the target. While he is alive, the two enemy bots nearest to him go
  // for him and nobody else; the third keeps fighting his team-mates, so the
  // battle closes in around him instead of being a private war in a corner.
  // Two, not three: three firing at once kills him before he lands, and that
  // reads as unfair rather than as a fight.
  const playerAlive = !!(player && !player.dead && player.hp > 0);
  const px = playerAlive ? player.x + player.w / 2 : 0;
  const py = playerAlive ? player.y + player.h / 2 : 0;
  const hunters = new Set();
  if (playerAlive) {
    const enemies = bots
      .filter((b) => b && !b.dead && b.hp > 0 && b.team !== world.playerTeam)
      .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
    for (const b of enemies.slice(0, 2)) hunters.add(b);
  }

  for (let i = 0; i < bots.length; i++) {
    const bot = bots[i];

    if (bot.guard > 0) bot.guard = Math.max(0, bot.guard - dt);

    if (bot.dead || bot.hp <= 0) {
      bot.respawnTimer -= dt; // simulation clock, never setTimeout
      if (bot.respawnTimer <= 0) spawnBot(world, i);
      continue;
    }

    // Who this bot goes for. Same colour never shoots same colour, so only the
    // other team is a candidate. A hunter takes the player whatever the
    // distance. Everyone else takes the nearest enemy, except that an ally
    // weighs an enemy by how close it is to the player, so a team-mate fights
    // where the player is instead of on the far side of the map.
    let target = null;
    let tx = 0;
    let ty = 0;
    let dist = Infinity;
    const playerIsEnemy = playerAlive && world.playerTeam !== bot.team;
    const ally = bot.team === world.playerTeam;
    const hunts = playerIsEnemy && hunters.has(bot);
    let bestScore = Infinity;
    const consider = (obj, cx, cy, weighted) => {
      const dTrue = Math.hypot(cx - bot.x, cy - bot.y);
      const score = (weighted && playerAlive)
        ? Math.hypot(cx - px, cy - py) * 0.75 + dTrue * 0.25
        : dTrue;
      if (score < bestScore) { bestScore = score; target = obj; tx = cx; ty = cy; dist = dTrue; }
    };
    if (playerIsEnemy) {
      if (hunts) {
        target = player; tx = px; ty = py;
        dist = Math.hypot(px - bot.x, py - bot.y);
        bestScore = -1; // nobody else can win the pick
      } else {
        consider(player, px, py, false);
      }
    }
    for (const other of bots) {
      if (other === bot || other.dead || other.hp <= 0 || other.team === bot.team) continue;
      consider(other, other.x + other.w / 2, other.y + other.h / 2, ally);
    }
    if (!target) {
      // Nobody to fight: walk the patrol and stay put otherwise.
      bot.patrolTimer -= dt;
      if (bot.patrolTimer <= 0) {
        bot.patrolDir *= -1;
        bot.patrolTimer = 1.5 + Math.random() * 1.5;
      }
      stepSoldier(bot, { moveX: bot.patrolDir, thrust: 0, aimAngle: bot.aimAngle || 0, firing: false, aimActive: true }, world.solids, dt);
      continue;
    }
    const dx = tx - bot.x;
    const dy = ty - bot.y;
    // Is the shot actually open? A bot that can see an enemy behind a pillar
    // used to stand there forever; now it walks toward the enemy until the line
    // is clear, which is what makes two teams fight instead of stare.
    const sight = (bot.tier && bot.tier.sightRange) || 650;
    const clearLine = dist < sight && !lineBlocked(
      bot.x + bot.w / 2,
      bot.y + bot.h / 2,
      tx,
      ty,
      world.solids
    );

    const input = {
      moveX: 0,
      thrust: 0,
      aimAngle: Math.atan2(dy, dx),
      firing: false,
      aimActive: true,
    };

    // Three states, in order: hold and shoot when the shot is open, otherwise
    // approach and jetpack toward the enemy until it is, and if the bot stops
    // making progress it hops. Pathing stays this simple on purpose - the maps
    // are ledges, so "walk at him and fly over what is in the way" is enough.
    // Cover. A bot that has just been hit breaks the line of sight instead of
    // standing in the open and trading shots. Its own damage is the trigger, so
    // the ones actually being shot at are the ones that take cover.
    bot.lastHp = bot.lastHp == null ? bot.hp : bot.lastHp;
    if (bot.hp < bot.lastHp - 0.01) {
      bot.hitTimer = 1.3;
      bot.cover = findCover(bot, world, tx, ty);
    }
    bot.lastHp = bot.hp;
    if (bot.hitTimer > 0) bot.hitTimer = Math.max(0, bot.hitTimer - dt);
    const hiding = bot.hitTimer > 0 && !!bot.cover;

    const holdRange = Math.min(sight, 460);
    const inRange = dist <= holdRange;

    // Where the bot walks, which is not always where it aims: an ally far from
    // the player comes back to him, and a bot under fire goes to cover first.
    let mx = tx;
    let my = ty;
    if (ally && playerAlive && !(inRange && clearLine)) {
      const dp = Math.hypot(px - (bot.x + bot.w / 2), py - (bot.y + bot.h / 2));
      if (dp > 700) { mx = px; my = py; }
    }
    const dxm = mx - bot.x;
    const dymT = my - (bot.y + bot.h / 2);

    // Height matters more than distance: a bot only climbs while the enemy is
    // above it. Climbing whenever the line was blocked pinned both bots to the
    // ceiling of the map, where they hovered and never fired.
    const dyT = ty - (bot.y + bot.h / 2);

    // The enemy is below: drop in on him the way a player would. Walk to the
    // edge of this ledge that is nearer to him and step off; gravity does the
    // rest, and while falling the bot steers instead of climbing.
    if (hiding) {
      // Into cover: get to the spot behind the rock and wait out the reload.
      const cdx = bot.cover.x - bot.x;
      const cdy = bot.cover.y - (bot.y + bot.h / 2);
      input.moveX = Math.abs(cdx) > 14 ? Math.sign(cdx) : 0;
      input.thrust = cdy < -40 ? 1 : 0;
    } else if (dyT > 90) {
      if (bot.onGround) {
        const ledge = groundUnder(bot, world.solids);
        if (ledge) {
          const cx = bot.x + bot.w / 2;
          const leftD = Math.abs(tx - ledge.x) + Math.abs(cx - ledge.x) * 0.2;
          const rightD = Math.abs(tx - (ledge.x + ledge.w)) + Math.abs(cx - (ledge.x + ledge.w)) * 0.2;
          input.moveX = leftD < rightD ? -1 : 1;
          input.thrust = 0;
        } else {
          input.moveX = Math.sign(dx);
          input.thrust = 0;
        }
      } else {
        input.moveX = Math.sign(dx);
        input.thrust = 0;
      }
    } else if (inRange && clearLine) {
      // Hold: keep the distance that makes the shot land, drift back if the
      // enemy is on top of the bot.
      input.moveX = dist < 150 ? -Math.sign(dx) : 0;
      input.thrust = dyT < -70 ? 1 : 0;
    } else {
      // Approach: walk at the enemy, climb only when he is above, and hop when
      // standing on something that is in the way.
      input.moveX = Math.sign(dxm);
      input.thrust = dymT < -70 ? 1 : 0;
      if (!clearLine && bot.onGround) input.thrust = 1;
      // A hunter crossing open ground flies part of the way. Walking two
      // thousand pixels means the player never meets him, which is the
      // complaint this build answers; the pulse is bounded so a bot cannot pin
      // itself to the ceiling the way an earlier build did.
      bot.pulseTimer = (bot.pulseTimer || 0) - dt;
      if (hunts && dist > 620 && bot.pulseTimer <= 0) {
        bot.pulseTimer = 1.1 + Math.random() * 0.9;
        bot.flyT = 0.32;
      }
      if (bot.flyT > 0) { bot.flyT -= dt; input.thrust = 1; }
    }

    // Stuck detector: if the bot has not moved for a moment while approaching,
    // hop. This is what breaks the "pressed against a wall" case.
    bot.lastX = bot.lastX == null ? bot.x : bot.lastX;
    bot.stuckT = bot.stuckT || 0;
    if (!inRange || !clearLine) {
      if (Math.abs(bot.x - bot.lastX) < 1.5) bot.stuckT += dt;
      else bot.stuckT = 0;
      bot.lastX = bot.x;
      // Pressed against cover: climb it. The climb is a burst, not a standing
      // order, so a bot cannot pin itself to the ceiling the way it did when
      // "line blocked" meant "thrust forever".
      if (bot.stuckT > 0.5) input.thrust = 1;
      if (bot.stuckT > 2.6) { bot.stuckT = 0; bot.lastX = bot.x; input.moveX = -input.moveX; }
    } else {
      bot.stuckT = 0;
      bot.lastX = bot.x;
    }

    bot.aimAngle = input.aimAngle;
    // Bots are not aimbots: the error drifts, so a moving player is missed
    // often and an idle one is still hit.
    bot.aimTimer -= dt;
    if (bot.aimTimer <= 0) {
      const err = (bot.tier && bot.tier.aimErrorRad) || 0.12;
      bot.aimJitter = (Math.random() - 0.5) * err;
      bot.aimTimer = 0.45 + Math.random() * 0.6;
    }
    bot.facing = Math.cos(bot.aimAngle) >= 0 ? 1 : -1; // body follows the gun

    bot.fireTimer -= dt;
    const guarded = target === player && player.guard > 0; // brief protection after a respawn
    if (!target.dead && !guarded && dist < sight) {
      bot.targetTimer = (bot.targetTimer || 0) + dt;
    } else {
      bot.targetTimer = 0;
    }
    if (!hiding && !target.dead && !guarded && inRange && bot.targetTimer >= bot.reaction && bot.fireTimer <= 0) {
      if (clearLine) {
        const m = muzzlePoint(bot);
        spawnBullet(world, m.x, m.y, m.angle + bot.aimJitter, bot.weapon, 'bot', bot.name, bot.team);
        // His files set every gun to a 45 ms interval, which is a maxed-out mod
        // menu, not a soldier. A bot firing at 45 ms would delete him before he
        // saw it, so a bot's trigger pull is its own timer. This number is mine.
        // Fire at the weapon's real rate, in bursts, then pause. This is what
        // makes real per-bullet damage work: an AK47 at 0.1 s between shots is
        // a real threat, one shot every 1.2 s is a spectator.
        bot.burstLeft -= 1;
        if (bot.burstLeft <= 0) {
          bot.burstLeft = bot.tier.burstShots || 5;
          const lo = bot.tier.pauseMin || 0.45;
          const hi = bot.tier.pauseMax || 0.9;
          bot.fireTimer = lo + Math.random() * (hi - lo);
        } else {
          bot.fireTimer = bot.weapon.fireInterval;
        }
      }
    }

    stepSoldier(bot, input, world.solids, dt);
  }
}

export function draw(ctx, world) {
  for (const bot of world.bots || []) {
    if (bot.dead || bot.hp <= 0) continue;
    const left = bot.x;
    const top = bot.y;

    // Team colour, on the ground under him: his rule is that the same colour
    // cannot hurt its own, so the colour has to be readable at a glance.
    ctx.save();
    ctx.strokeStyle = (bot.team === world.playerTeam) ? '#3b82f6' : '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(left + SOLDIER.width / 2, top + SOLDIER.height + 2, 15, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (bot.thrusting) {
      ctx.fillStyle = 'rgba(214, 219, 226, 0.35)';
      ctx.beginPath();
      ctx.arc(left + SOLDIER.width / 2, top + SOLDIER.height + 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // His sheets hold one pose per character, so a bot drawn from a sheet is a
    // still picture unless the draw adds the motion. It bobs on the footfall,
    // leans into the direction of travel and squashes slightly on the stride,
    // all pivoted on his feet so he stays planted on the surface.
    const bspd = Math.abs(bot.vx);
    const bphase = (Date.now() / 1000) * Math.min(3.1, 0.9 + bspd / 200) * Math.PI * 2;
    const bhop = (!bot.thrusting && bot.onGround) ? Math.abs(Math.sin(bphase)) * Math.min(2.2, bspd / 180) : 0;
    const pivotX = left + SOLDIER.width / 2;
    const pivotY = top + SOLDIER.height;
    const squash = 1 - Math.min(0.05, bspd / 8000) * Math.abs(Math.cos(bphase));
    ctx.save();
    ctx.translate(pivotX, pivotY - bhop);
    ctx.rotate(Math.max(-0.09, Math.min(0.09, bot.vx / 4200)));
    ctx.scale(1, squash);
    ctx.translate(-pivotX, -pivotY);
    const botSprite = !!(bot.sprite && Sprites.isReady() &&
      Sprites.drawEntity(ctx, bot, left, top, SOLDIER.height, {
        dt: world.stepDt || 1 / 60,
        flying: !!bot.thrusting || !bot.onGround,
        firing: bot.fireTimer > (bot.weapon ? bot.weapon.fireInterval : 0) * 2,
        weapon: bot.weapon,
      }));
    ctx.restore();
    if (!botSprite) {
      const ART_FEET = 25;
      const ART_TOP = -34;
      const artScale = SOLDIER.height / (ART_FEET - ART_TOP);
      Art.drawSoldier(ctx, {
      x: left + SOLDIER.width / 2,
      y: top + SOLDIER.height - ART_FEET * artScale,
      scale: artScale,
      angle: bot.aimAngle || 0,
      vx: bot.vx,
      vy: bot.vy,
      flying: !!bot.thrusting || !bot.onGround,
      firing: false,
      weapon: (bot.weapon && bot.weapon.name) || 'M4A1',
      cfg: null,
      isBot: true,
      });
    }

    // A bot has to be tellable from a team-mate at a glance: his name over
    // his head, in the enemy colour when he is on the other side.
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.fillStyle = bot.team && bot.team === world.playerTeam ? '#8ecbff' : '#ff9d9d';
    const tag = bot.name || 'Bot';
    ctx.strokeText(tag, left + SOLDIER.width / 2, top - 13);
    ctx.fillText(tag, left + SOLDIER.width / 2, top - 13);
    ctx.textAlign = 'left';

    // health pip above the head
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(left + 2, top - 8, SOLDIER.width - 4, 4);
    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(left + 2, top - 8, ((SOLDIER.width - 4) * Math.max(0, bot.hp)) / bot.maxHp, 4);
  }
}

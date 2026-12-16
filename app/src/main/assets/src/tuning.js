// Mini Malita: every number that decides how the game feels, in one file.
//
// Nothing else in the code base holds a tunable. If a value is not here, it is
// structure, not tuning. Every length is given at the reference soldier height
// of 48 px; config.js scales it once, so changing the soldier's size cannot
// change the feel and changing a number here cannot break anything else.
//
// Sections: soldier, world, physics, rules, damage, bots, render, net.

export const TUNING = {
  // The real game assembles a character from bodyType (102 x 112) plus legType
  // (42 x 60), so a soldier stands about 165 px tall on a 128 px map tile -
  // 1.29 tiles. Our map is built on 64 px tiles (55 x 35 of them, the real
  // Catacombs' tile count at half the pixel size), so the matching height here
  // is 1.29 x 64 = 83 px, not the 48 this build used to draw. Width keeps the
  // old 28:48 proportion. Every other length in this file is written against
  // the old 48 px reference and config.js scales it, so the feel per soldier
  // height is unchanged: the world is simply smaller around him.
  soldier: { width: 48, height: 83 },
  world: {
    width: 2400, height: 1200,
    // His map data is authored for a 2400 x 1200 world. The real game's maps are
    // 3520 x 2240 (55 x 35 tiles of 64 px, from the extracted Catacombs map),
    // with a soldier 34 x 46 - almost exactly our 48. So the map is scaled to
    // that size and the soldier is not: the same walk now crosses a map the
    // size of the real one, which is the difference between a map you live in
    // and a map you cross in a second.
    scaleX: 3520 / 2400,
    scaleY: 2240 / 1200,
  },

  physics: {
    step: 1 / 60,          // fixed step, seconds
    maxStepsPerFrame: 5,

    // His numbers, from 001_engine.js and 038.
    gravity: 1620,         // px/s^2
    // This is the net upward acceleration while thrust is held; physics.js does
    // not subtract gravity from it again. His file's 2700 reached the top speed
    // in 0.14 s, which is a rocket, not a jetpack: every tap was a lurch.
    // 550 reaches the 380 cap in about 0.7 s, which is the ramp his clips show.
    jetThrust: 550,        // px/s^2, net, while thrust is held

    // Flight. Measured off his gameplay clips, 12 Dec: the world scrolls 0.47
    // screen-heights per second while climbing, with the soldier at 3.6% of
    // the frame height.
    maxRise: 380,          // px/s, sustained climb cap
    takeoffPulseMin: 120,  // px/s, launch impulse at the lightest touch
    takeoffPulseMax: 220,  // px/s, at full stick
    takeoffPulseWindow: 0.15, // seconds the launch impulse is allowed to exceed maxRise

    fuelSeconds: 5.0,
    fuelRefillGroundSeconds: 6.0,
    fuelRefillAirSeconds: 12.0,

    walk: 300,             // px/s, 0.2 to 0.25 screen-widths per second in his footage
    groundAccel: 1900,
    groundFrictionPerTick: 0.8,
    airFrictionPerTick: 0.99,
    airControlThrusting: 0.85,
    airControlFalling: 0.55,

    terminalFall: 1300,
    lethalFall: 2000,

    moveDeadZone: 0.15,
    thrustDeadZone: 0.25,
  },

  rules: {
    // His three-hit rule is CANCELLED (his decision, 12 Dec). Damage per bullet
    // now comes from the real game's stats table, see wikiBulletDamage below.
    oneShotWeapons: ['sniper'],
    explosionDamage: 150,
    fastInterval: 0.12,
    desertEagleInterval: 0.5,
    infiniteFuel: true,
    infiniteAmmo: true,
    infiniteGrenades: true,
    healthPackBelow: 0.5,
    respawnSeconds: 5,
    shieldSeconds: 3,
  },

  // Damage over distance, the way the real game works: full damage out to half
  // of a weapon's range, then it falls away until half damage at maximum range.
  // His three-hit rule therefore holds at close range and a long shot takes
  // more, which is what makes a firefight last.
  damage: {
    fullDamageToRangeFraction: 0.5,
    damageAtMaxRange: 0.5, // multiplier at the end of the bullet's life
  },

  // The real game's damage per bullet, from the Mini Militia Classic wiki stats
  // table (v0.10.5). APPLIED: weapons.js reads this table, so a change here is
  // a change to every gun. At 100 health these are the hits to kill:
  // ak47 10, uzi 7, mp5 7, tec9 10, m4 14, tavor 9, xm8 8, deagle 8,
  // goldeneagle 10, magnum 30, minigun 30, m14 36, sniper 75, spas12 25,
  // aa20 8, flame 20, laser 6, saw 20.
  wikiBulletDamage: {
    ak47: 10, uzi: 7, mp5: 7, tec9: 10, m4: 14, tavor: 9, xm8: 8,
    deagle: 8, goldeneagle: 10, magnum: 30, minigun: 30, m14: 36,
    sniper: 75, spas12: 25, aa20: 8, flame: 20, laser: 6, saw: 20,
    // One-shot by his rule and by the wiki: melee, rockets, saw blades.
    machete: 100, chainsaw: 100, rocket: 100,
    // No wiki value: his numbers stand.
    // The Mini Eagle had his 33 damage at 45 ms, which is three hits in 0.13 s:
    // a bot carrying it deleted the player before the death screen could draw.
    // The wiki describes the real one as "small range and deals little damage",
    // so it is 10 now, the same class as the Uzi. The EMP is a utility gun in
    // the real game (it disables jetpacks) and was 33 here; it is 6.
    minieagle: 10, m99: 100, crossbow: 100, shieldburst: 50, mortar: 100, smaw: 100,
  },

  // Three difficulties, each with what actually decides how deadly a bot is:
  // how long it takes to react, how badly it aims, and how far it can see.
  bots: {
    count: 5,
    tiers: [
      // burstShots and pause: a bot fires its weapon at the weapon's own rate
      // for a few rounds, then stops, the way a player does. Without this a bot
      // firing once every 1.2 s with real per-bullet damage would take half a
      // minute to kill anyone.
      { name: 'easy', reactionMs: 900, aimErrorRad: 0.40, sightRange: 520, burstShots: 3, pauseMin: 0.7, pauseMax: 1.3 },
      { name: 'medium', reactionMs: 550, aimErrorRad: 0.26, sightRange: 650, burstShots: 5, pauseMin: 0.45, pauseMax: 0.9 },
      { name: 'hard', reactionMs: 320, aimErrorRad: 0.16, sightRange: 820, burstShots: 8, pauseMin: 0.25, pauseMax: 0.6 },
    ],
    // What a bot of each tier may carry. An easy bot must never walk around
    // with a shotgun or a marksman rifle: at close range a SPAS-12 pull is 75
    // damage, so two pulls kill, and that is what a "two-shot death" feels like.
    carry: {
      easy: ['minieagle', 'uzi', 'mp5', 'ak47', 'tec9', 'goldeneagle', 'xm8', 'deagle', 'laser', 'emp'],
      medium: ['minieagle', 'uzi', 'mp5', 'ak47', 'tec9', 'goldeneagle', 'xm8', 'deagle', 'laser', 'emp',
               'm4', 'tavor', 'saw', 'flame', 'magnum'],
      // The Minigun is also absent. Measured on the running build: 30 damage
      // every 0.08 s is 375 damage a second, so four bullets kill a full-health
      // player in 0.24 s, and it reaches 1800 px. The real Minigun spins up
      // before it fires and we have no spin-up yet, so a bot with one is an
      // instant death the player cannot read or dodge. It comes back to bots
      // the day spin-up lands. The player may still pick it.
      // The SPAS-12 is deliberately absent from every tier. Three pellets of
      // 25 is 75 damage in one pull, so two pulls kill, and the wiki describes
      // the real one as a close-range one-hit KO. A player may carry it; a bot
      // may not, so no bot can kill in two pulls.
      hard: ['ak47', 'm4', 'tavor', 'xm8', 'mp5', 'tec9', 'saw', 'magnum', 'm14'],
    },
    respawnSeconds: 2.5,
    fireIntervalMin: 0.9, // seconds between one bot's trigger pulls
    fireIntervalMax: 1.7,
  },

  camera: {
    // The real game's camera drifts behind the soldier instead of being welded
    // to him; that lag is a large part of why its motion reads slower.
    followTauSeconds: 0.12,
    leadSeconds: 0.06,
    // He is held high in the view and the world moves under him, so the pad,
    // grenade, melee and fire buttons in the bottom band never cover him.
    // floorY is the hard line his feet may not cross: at a map edge the view
    // shows empty space instead of pushing him down into the controls.
    anchorY: 0.44,
    // The safe box his sprite may never leave: below the top HUD strip (which
    // ends at 17.5%), above the bottom control band (pad top 60%), and inside
    // the side controls (zoom ring ends at 11.3%, the swap ring starts at 78.3%).
    floorY: 0.56,
    headMinY: 0.21,
    marginLeft: 0.12,
    marginRight: 0.33,
    // His drawn box, nameplate included, as a multiplier on the soldier height.
    spriteBox: 1.3,
    // The zoom control: how far the view is pulled back, as a multiplier on
    // the normal framing. 1 is the normal view; smaller numbers show more of
    // the map and make everything on it smaller, which is exactly what the
    // real game's zoom does. Four levels, x1 to x4, as he asked: each step
    // halves, thirds and quarters the magnification.
    zoomLevels: [1, 0.5, 1 / 3, 0.25],
    zoomTauSeconds: 0.16,
  },

  render: {
    soldierShareOfFrame: 0.095, // reference frames: 45-55 px in a 576 px frame
    aimLines: 3,
    aimLineLength: 30,
    aimLineGap: 9,
    laser: false,
    smoke: true,
    smokeInterval: 0.035,
    smokeLife: 0.55,
  },

  net: {
    port: 8787,
    discoveryPort: 8788,
    heartbeatSeconds: 4,
    staleSeconds: 60,
  },
};

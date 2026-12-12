// Mini Malita: every number that decides how the game feels, in one file.
//
// Nothing else in the code base holds a tunable. If a value is not here, it is
// structure, not tuning. Every length is given at the reference soldier height
// of 48 px; config.js scales it once, so changing the soldier's size cannot
// change the feel and changing a number here cannot break anything else.
//
// Sections: soldier, world, physics, rules, damage, bots, render, net.

export const TUNING = {
  soldier: { width: 28, height: 48 },
  world: { width: 2400, height: 1200 },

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
    hitsToDie: 3,          // his rule: a normal weapon kills in three hits at close range
    normalDamage: 33,      // a third of 100 health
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

  // Three difficulties, each with what actually decides how deadly a bot is:
  // how long it takes to react, how badly it aims, and how far it can see.
  bots: {
    count: 5,
    tiers: [
      { name: 'easy', reactionMs: 900, aimErrorRad: 0.22, sightRange: 480 },
      { name: 'medium', reactionMs: 550, aimErrorRad: 0.12, sightRange: 650 },
      { name: 'hard', reactionMs: 320, aimErrorRad: 0.06, sightRange: 820 },
    ],
    respawnSeconds: 2.5,
    fireIntervalMin: 0.9, // seconds between one bot's trigger pulls
    fireIntervalMax: 1.7,
  },

  camera: {
    // The real game's camera drifts behind the soldier instead of being welded
    // to him; that lag is a large part of why its motion reads slower.
    followTauSeconds: 0.12,
    leadSeconds: 0.06,
  },

  render: {
    soldierShareOfFrame: 0.06, // measured: his clips show 3.6% to 3.9%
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

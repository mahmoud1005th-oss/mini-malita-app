// Mini Malita - the scaled view of the tuning file.
//
// Every number lives in tuning.js. This file only scales lengths from the
// 48 px reference soldier to the soldier the build actually draws, and exports
// the names the rest of the code already uses. Nothing here is a tunable: to
// change how the game feels, edit tuning.js.

import { TUNING } from './tuning.js?v=39';

export const SOLDIER = TUNING.soldier;
export const WORLD = { width: TUNING.world.width, height: TUNING.world.height };
export const WORLD_SCALE = { x: TUNING.world.scaleX, y: TUNING.world.scaleY };

// height / 48 - the tuning reference height
export const SCALE = SOLDIER.height / 48;

const lin = (v) => v * SCALE; // px/s, px/s^2, px
const plain = (v) => v; // unitless

// His rules, stated by him, in one place so a later module cannot quietly
// overwrite one of them.
export const RULES = TUNING.rules;

export const PHYS = {
  step: TUNING.physics.step,
  maxStepsPerFrame: TUNING.physics.maxStepsPerFrame,

  gravity: lin(TUNING.physics.gravity),
  jetThrust: lin(TUNING.physics.jetThrust),
  thrustToGravity: TUNING.physics.jetThrust / TUNING.physics.gravity,
  maxRise: lin(TUNING.physics.maxRise),
  takeoffPulseMin: lin(TUNING.physics.takeoffPulseMin),
  takeoffPulseMax: lin(TUNING.physics.takeoffPulseMax),
  takeoffPulseWindow: plain(TUNING.physics.takeoffPulseWindow),

  fuelSeconds: plain(TUNING.physics.fuelSeconds),
  fuelDrainPerSecond: 1 / TUNING.physics.fuelSeconds,
  fuelRefillGroundSeconds: plain(TUNING.physics.fuelRefillGroundSeconds),
  fuelRefillAirSeconds: plain(TUNING.physics.fuelRefillAirSeconds),

  walk: lin(TUNING.physics.walk),
  groundAccel: lin(TUNING.physics.groundAccel),
  groundFrictionPerTick: plain(TUNING.physics.groundFrictionPerTick),
  airFrictionPerTick: plain(TUNING.physics.airFrictionPerTick),
  airControlThrusting: plain(TUNING.physics.airControlThrusting),
  airControlFalling: plain(TUNING.physics.airControlFalling),

  terminalFall: lin(TUNING.physics.terminalFall),
  lethalFall: lin(TUNING.physics.lethalFall),

  moveDeadZone: plain(TUNING.physics.moveDeadZone),
  thrustDeadZone: plain(TUNING.physics.thrustDeadZone),
};

export const DAMAGE = TUNING.damage;
export const WIKI_DAMAGE = TUNING.wikiBulletDamage;
export const BOTS = TUNING.bots;
export const CAMERA = TUNING.camera;
export const NET = TUNING.net;

export const RENDER = {
  zoom: 1.5,
  aimLines: TUNING.render.aimLines,
  aimLineLength: lin(TUNING.render.aimLineLength),
  aimLineGap: lin(TUNING.render.aimLineGap),
  laser: TUNING.render.laser,
  smoke: TUNING.render.smoke,
  smokeInterval: TUNING.render.smokeInterval,
  smokeLife: TUNING.render.smokeLife,
  soldierShareOfFrame: TUNING.render.soldierShareOfFrame,
};

// Maps delivered as their own files, appended to the map table in the order
// they arrive. Written by tools/map-ingest.mjs; hand edits are fine too.
//
// An entry is exactly our map shape:
//   { name, bgTop, bgBottom, wallColor, spawn: {x,y}, world: {width,height},
//     platforms: [{x,y,w,h}, ...], pickups: [{x,y,type}, ...] }
// Coordinates are in the authored 2400x1200 space; maps.js scales them once.
export const EXTRA_MAPS = [];

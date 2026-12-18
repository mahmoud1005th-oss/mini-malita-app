// Mini Malita - stage 1 bootstrap.
//
// The loop: a fixed 1/60 s physics step driven by an accumulator, and a render
// that interpolates between the last two steps. On a 120 Hz phone the physics
// still advances 60 times a second, so the game does not run at double speed.

import { CAMERA, PHYS, RENDER, SOLDIER, RULES } from './config.js?v=42';
import { createFixedLoop } from './loop.js?v=42';
import { loadMap } from './maps.js?v=42';
import { createSoldier, stepSoldier } from './physics.js?v=42';
import { createCamera, updateCamera } from './camera.js?v=42';
import { createRenderer, setViewScale } from './render.js?v=42';
import { createInput } from './input.js?v=42';
import { createHud } from './hud.js?v=42';
import * as fx from './fx.js?v=42';
import * as audio from './audio.js?v=42';
import * as Weapons from './weapons.js?v=42';
import { cycleWeapon, currentWeapon, setLoadout, WEAPONS as ALL_WEAPONS } from './weapons.js?v=42';
import * as Pickups from './pickups.js?v=42';
import * as Art from './art.js?v=42';
import * as Sprites from './sprites.js?v=42';
import * as Bots from './bots.js?v=42';
import * as Network from './network.js?v=42';
import { createMenu } from './menu.js?v=42';

const canvas = document.getElementById('gameCanvas');
const map = loadMap();
const player = createSoldier(map.spawn.x, map.spawn.y);
const cam = createCamera(map.world);
const renderer = createRenderer(canvas);

const hud = createHud({
  hpFill: document.getElementById('hp-fill'),
  armourFill: document.getElementById('armour-fill'),
  fuelFill: document.getElementById('fuel-fill'),
  timerLabel: document.getElementById('timer-label'),
  statusText: document.getElementById('status-text'),
  debugText: document.getElementById('debug-text'),
  netChip: document.getElementById('net-chip'),
  feedBox: document.getElementById('kill-feed'),
  weaponLabel: document.getElementById('weapon-label'),
  ammoLabel: document.getElementById('ammo-label'),
  reserveLabel: document.getElementById('reserve-label'),
  grenadeLabel: document.getElementById('grenade-label'),
  bannerBox: document.getElementById('banner'),
});

const input = createInput({
  canvas,
  moveZone: document.getElementById('joy-move'),
  moveStick: document.getElementById('stick-move'),
  aimZone: document.getElementById('joy-aim'),
  aimStick: document.getElementById('stick-aim'),
  jetpackButton: document.getElementById('btn-jetpack'),
});

const world = {
  map,
  solids: map.solids,
  world: map.world,
  player,
  entities: [],
  time: 0,
  camera: cam,
};

Weapons.init(world);
world.matchTimer = 15 * 60; // the match clock the HUD counts down from
// Roster: his ruling, 10 Dec. Ten named characters, inspired by the 24 cut
// images. The ten presets ARE the roster; the cut sprites stay in the repo as
// the style reference the presets are drawn toward, not as selectable entries.
Sprites.load();
// The creator character: his base body with a face and hair layered on it.
const CREATOR_DEFAULT = { body: 'body2', eyes: 'eye_a', brows: 'brow_a', mouth: 'mouth_c', hair: 'hair_a', shirt: 'shirt_a', pants: 'pants_a', shoes: 'shoe_a', hat: 'hat_a', jetpack: 'jet_a' };
// Presets: every character he has sent that is already cut, then the layered
// character as its own entry. A sprite preset is a whole flat picture, so it
// draws as a picture; the layered entry draws as body + parts.
const ROSTER = [...Art.CHARACTERS, { name: 'Layered (creator)', creator: { ...CREATOR_DEFAULT }, cfg: { ...Art.CHARACTERS[0].cfg } }];
world.roster = ROSTER;
world.character = ROSTER[0];
player.sprite = world.character.sprite;
world.character.creator = { ...CREATOR_DEFAULT };
player.creator = { ...CREATOR_DEFAULT }; // the sprite path keys off the entity, not the roster
Pickups.init(world);
Bots.init(world);
// A room code in the URL is the only thing that turns multiplayer on. Without
// one the game is exactly the single-player build, and network.js keeps it that
// way even if a room is asked for and the server cannot be reached.
const roomFromUrl = new URLSearchParams(location.search).get('room');
Network.init(world, roomFromUrl ? { room: roomFromUrl } : {});

// The screen before the game. It opens over the world, and nothing in the world
// moves until he presses play, so the first thing he sees is the menu.
let paused = true;
const menu = createMenu({
  world,
  onPlay: ({ cfg, mapIndex, name, presetIndex }) => {
    const preset = ROSTER[presetIndex] || ROSTER[0];
    world.character = { ...preset, cfg: { ...preset.cfg, ...cfg } };
    player.sprite = preset.sprite || null;
    player.creator = preset.creator ? { ...preset.creator } : null;
    applyMap(mapIndex);
    // Mode: bots or practice. Practice is the same match with nobody shooting
    // back, which is what a training round is in the real game.
    const teamEl = document.getElementById('menu-team');
    world.playerTeam = (teamEl && teamEl.value) || 'blue';
    player.team = 'player';
    const modeEl = document.getElementById('menu-mode');
    world.practice = !!(modeEl && modeEl.value === 'practice');
    player.guard = RULES.shieldSeconds; // the same protection a respawn gives
    if (world.practice) Bots.clear(world);
    paused = false;
    window.__playerName = name || preset.name;
    hud.setStatus(`${name || preset.name} · ${world.map.name}`);
  },
  onRoom: ({ cfg, mapIndex, presetIndex }) => {
    const preset = ROSTER[presetIndex] || ROSTER[0];
    world.character = { ...preset, cfg: { ...preset.cfg, ...cfg } };
    player.sprite = preset.sprite || null;
    player.creator = preset.creator ? { ...preset.creator } : null;
    applyMap(mapIndex);
    paused = false;
    // One tap makes the room. The code goes on screen and into the link, so the
    // friend never types anything.
    const nameEl = document.getElementById('menu-name');
    startRoom(null, rememberName(nameEl && nameEl.value));
  },
});
menu.open();

// The same thing with a thumb instead of an address bar. The button opens a
// code field, and joining goes through the one path that already exists, so
// nothing about the single-player page changes except one small pill.
// The armory: the two weapons the player takes into the match, chosen before it
// starts and remembered on the device. No boxes on the floor.
const LOADOUT_KEY = 'miniMalita.loadout';
const primarySel = document.getElementById('menu-primary');
const secondarySel = document.getElementById('menu-secondary');
const GUN_CHOICES = ALL_WEAPONS.filter((w) => !['machete', 'chainsaw'].includes(w.id));

function fillArmory() {
  if (!primarySel || !secondarySel) return;
  for (const sel of [primarySel, secondarySel]) {
    sel.textContent = '';
    for (const w of GUN_CHOICES) {
      const o = document.createElement('option');
      o.value = w.id;
      o.textContent = w.name;
      sel.appendChild(o);
    }
  }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LOADOUT_KEY) || 'null'); } catch { saved = null; }
  primarySel.value = (saved && saved[0]) || 'ak47';
  secondarySel.value = (saved && saved[1]) || 'magnum';
  const remember = () => {
    try { localStorage.setItem(LOADOUT_KEY, JSON.stringify([primarySel.value, secondarySel.value])); } catch { /* private mode */ }
    setLoadout(world, primarySel.value, secondarySel.value);
  };
  primarySel.addEventListener('change', remember);
  secondarySel.addEventListener('change', remember);
  remember();
}
fillArmory();

const joinBtn = document.getElementById('join-btn');
const joinPanel = document.getElementById('join-panel');
const joinCode = document.getElementById('join-code');
const joinGo = document.getElementById('join-go');
const joinCancel = document.getElementById('join-cancel');
const joinHint = document.getElementById('join-hint');
const joinName = document.getElementById('join-name');
const lobbyEl = document.getElementById('lobby');
const lobbyCode = document.getElementById('lobby-code');
const lobbyCount = document.getElementById('lobby-count');
const lobbyList = document.getElementById('lobby-list');
const lobbyStart = document.getElementById('lobby-start');
const lobbyLeave = document.getElementById('lobby-leave');
const lobbyWait = document.getElementById('lobby-wait');
const lobbyHint = document.getElementById('lobby-hint');

// The name is remembered on the device, so joining a second time is one tap.
const NAME_KEY = 'miniMalita.name';
if (joinName) {
  try { joinName.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* private mode */ }
}

// A room code short enough to read across a room and to say out loud, from an
// alphabet with no 0/O or 1/I in it.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  let out = '';
  for (let i = 0; i < 5; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

function rememberName(raw) {
  const name = String(raw || '').trim().slice(0, 16) || 'player';
  try { localStorage.setItem(NAME_KEY, name);
    window.__playerName = name; } catch { /* private mode */ }
  return name;
}

function roomUrl(code) {
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  return url.toString();
}

// Creating a room: make the code, join it, put it in the address bar so the
// link carries it, and let the lobby show it.
function startRoom(code, name) {
  stopRoomsPoll();
  const room = code || newCode();
  Network.join(world, room, undefined, name);
  history.replaceState(null, '', roomUrl(room));
  showJoin(false);
  if (lobbyHint) lobbyHint.textContent = 'ابعت اللينك لصاحبك. أول ما يدخل هيبان اسمه هنا';
  return room;
}

function showJoin(open) {
  if (!joinPanel) return;
  joinPanel.hidden = !open;
  if (open) {
    startRoomsPoll();
    if (joinCode) joinCode.blur(); // a list you can tap, not a keyboard first
  } else {
    stopRoomsPoll();
  }
}

if (joinBtn) joinBtn.addEventListener('click', () => showJoin(joinPanel.hidden));
if (joinCancel) joinCancel.addEventListener('click', () => showJoin(false));
if (joinGo) {
  joinGo.addEventListener('click', () => {
    const code = (joinCode && joinCode.value ? joinCode.value : '')
      .trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
    if (!code) { if (joinCode) joinCode.focus(); return; }
    const name = (joinName && joinName.value ? joinName.value : '').trim().slice(0, 16) || 'player';
    try { localStorage.setItem(NAME_KEY, name);
    window.__playerName = name; } catch { /* private mode */ }
    showJoin(false);
    Network.join(world, code, undefined, name);
    const url = new URL(location.href);
    url.searchParams.set('room', code);
    history.replaceState(null, '', url);
    if (joinHint) joinHint.textContent = 'بندور على الغرفة...';
  });
}
if (joinCode) {
  joinCode.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && joinGo) joinGo.click();
  });
}

// The open rooms, by the host's name. This is the way in: open the game, see
// who is waiting, tap a name. The code underneath is only a fallback.
const roomsList = document.getElementById('rooms-list');
let roomsTimer = null;

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function refreshRooms() {
  if (!roomsList) return;
  // In the app there is no server on the internet: the open rooms are the
  // phones this one has heard on the local network, and each one is an
  // address to connect to. /peers answers only inside the app.
  let peers = null;
  try {
    const pres = await fetch('/peers', { cache: 'no-store' });
    if (pres.ok) {
      const pdata = await pres.json();
      peers = (pdata && pdata.peers) || [];
    }
  } catch { peers = null; }
  if (peers) {
    roomsList.textContent = '';
    for (const peer of peers) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'room-row';
      b.innerHTML = '<span class="room-name">' + escapeHtml(peer.name) + '</span>';
      b.addEventListener('click', () => {
        showJoin(false);
        const url = 'ws://' + peer.host + ':' + (peer.port || 8787) + '/ws';
        Network.join(world, 'lan', url, rememberName(joinName && joinName.value));
      });
      roomsList.appendChild(b);
    }
    if (!peers.length) {
      const empty = document.createElement('div');
      empty.className = 'rooms-empty';
      empty.textContent = 'مفيش غرف مفتوحة دلوقتي';
      roomsList.appendChild(empty);
    }
    refreshDiag(peers.length);
    return;
  }
  let rooms = [];
  try {
    const res = await fetch('/rooms', { cache: 'no-store' });
    const data = await res.json();
    rooms = (data && data.rooms) || [];
  } catch { rooms = []; }
  rooms = rooms.filter((r) => r.code !== Network.roomCode());
  roomsList.textContent = '';
  if (!rooms.length) {
    const empty = document.createElement('div');
    empty.className = 'rooms-empty';
    empty.textContent = 'مفيش غرف مفتوحة دلوقتي';
    roomsList.appendChild(empty);
    return;
  }
  for (const room of rooms) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'room-row';
    b.innerHTML = '<span class="room-name">' + escapeHtml(room.host) + '</span>' +
      '<span class="room-count">' + (room.count | 0) + '</span>';
    b.addEventListener('click', () => {
      startRoom(room.code, rememberName(joinName && joinName.value));
    });
    roomsList.appendChild(b);
  }
}

// The diagnostic. It answers the one question an empty room list raises: is
// this phone even on a local network, and is it shouting on the right address?
// Hidden behind a tap, and shown by itself only when nothing was found, so a
// friend joining a room never sees it.
let diagBox = null;
let diagLines = null;

function ensureDiag() {
  if (diagBox) return diagBox;
  if (!joinPanel) return null;
  diagBox = document.createElement('div');
  diagBox.className = 'diag-box';
  diagBox.hidden = true;
  diagLines = document.createElement('div');
  diagLines.className = 'diag-lines';
  diagBox.appendChild(diagLines);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'diag-toggle';
  toggle.textContent = 'معلومات الاتصال';
  toggle.addEventListener('click', () => { diagBox.hidden = !diagBox.hidden; });
  joinPanel.appendChild(toggle);
  joinPanel.appendChild(diagBox);
  return diagBox;
}

async function refreshDiag(peerCount) {
  const box = ensureDiag();
  if (!box) return;
  let d = null;
  try {
    const res = await fetch('/diag', { cache: 'no-store' });
    if (res.ok) d = await res.json();
  } catch { d = null; }
  if (!d) { box.hidden = true; return; }
  const lines = [];
  const server = d.server || {};
  if (server.up) {
    lines.push('السيرفر شغال على البورت ' + server.port);
  } else {
    lines.push('السيرفر مش شغال، يعني مفيش غرفة هتقدر تفتحها من الموبايل ده');
  }
  const ifaces = (d.interfaces || []).filter((i) => i.broadcast);
  if (!ifaces.length) {
    lines.push('مفيش شبكة محلية ظاهرة. لو المفروض تكون على هوت سبوت، شغّل الهوت سبوت الأول');
  }
  for (const i of ifaces) lines.push('شبكة ' + i.name + ': ' + i.address);
  const disc = d.discovery || {};
  const age = typeof disc.beaconAgeMs === 'number' ? disc.beaconAgeMs : -1;
  if (age < 0) {
    lines.push('الإعلان لسه ما اتبعتش');
  } else {
    const targets = (disc.targets || []).filter(Boolean).join(' و ');
    lines.push('ببعت الإعلان على: ' + (targets || 'مفيش عنوان'));
  }
  lines.push(peerCount ? 'سمعت ' + peerCount + ' غرفة' : 'مسمعتش ولا غرفة لحد دلوقتي');
  diagLines.textContent = '';
  for (const line of lines) {
    const row = document.createElement('div');
    row.className = 'diag-line';
    row.textContent = line;
    diagLines.appendChild(row);
  }
  box.hidden = peerCount > 0;
}

function startRoomsPoll() {
  refreshRooms();
  if (!roomsTimer) roomsTimer = setInterval(refreshRooms, 3000);
}

function stopRoomsPoll() {
  if (roomsTimer) { clearInterval(roomsTimer); roomsTimer = null; }
}

const joinCreate = document.getElementById('join-create');
if (joinCreate) {
  joinCreate.addEventListener('click', () => {
    startRoom(null, rememberName(joinName && joinName.value));
  });
}

// Sending the link is one tap: the phone's own share sheet when it has one
// (WhatsApp is on it), the clipboard when it does not.
const lobbyShare = document.getElementById('lobby-share');
if (lobbyShare) {
  lobbyShare.addEventListener('click', async () => {
    const code = Network.roomCode();
    if (!code) return;
    const url = roomUrl(code);
    const text = `العب معايا ميني ماليتا: كود الغرفة ${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Mini Malita', text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      if (lobbyHint) lobbyHint.textContent = 'اللينك اتنسخ. ابعته لصاحبك';
    } catch {
      if (lobbyHint) lobbyHint.textContent = url;
    }
  });
}

// Opening a link that carries a room goes straight in. The name is the only
// thing a first-timer gives, and only once, because it is remembered.
try {
  const wanted = new URLSearchParams(location.search).get('room');
  if (wanted) {
    const saved = (localStorage.getItem(NAME_KEY) || '').trim();
    if (saved) {
      startRoom(wanted, saved);
    } else {
      showJoin(true);
      if (joinCode) joinCode.value = wanted;
      if (joinHint) joinHint.textContent = 'اكتب اسمك ودوس دخول';
      if (joinName) joinName.focus();
    }
  }
} catch { /* private mode */ }
if (lobbyLeave) {
  lobbyLeave.addEventListener('click', () => {
    Network.leave(world);
    if (lobbyEl) lobbyEl.hidden = true;
    const url = new URL(location.href);
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
  });
}
if (lobbyStart) {
  // The admin's map choice travels with the start, so the whole room lands on
  // the same map instead of each phone loading its own.
  lobbyStart.addEventListener('click', () => Network.startMatch(menu.mapIndex));
}
fx.init(world);

// Browsers keep audio asleep until the player touches the screen.
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

let grenadeQueued = false;
const grenadeButton = document.getElementById('btn-grenade');
if (grenadeButton) {
  grenadeButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    grenadeQueued = true;
    grenadeButton.classList.add('active');
  });
  const release = () => grenadeButton.classList.remove('active');
  grenadeButton.addEventListener('pointerup', release);
  grenadeButton.addEventListener('pointercancel', release);
}
// Melee: his knife, one hit at 75 px. The character button that used to sit
// here is gone: the character is chosen in the menu before the game now.
let meleeQueued = false;
const meleeButton = document.getElementById('btn-melee');
if (meleeButton) {
  meleeButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    meleeQueued = true;
    meleeButton.classList.add('active');
  });
  const release = () => meleeButton.classList.remove('active');
  meleeButton.addEventListener('pointerup', release);
  meleeButton.addEventListener('pointercancel', release);
}
// The zoom control: four levels, x1 to x4. It is the camera pulling back, not
// the soldier changing size: the view scale moves, the sprite is drawn at the
// same size in world units, and the camera clamp reads the new zoom so zooming
// out shows more of the map around the player rather than more of the same.
// The change eases instead of snapping, and the level is held until the next
// tap.
const ZOOM_LEVELS = (CAMERA && CAMERA.zoomLevels) || [1, 0.5, 1 / 3, 0.25];
const ZOOM_TAU = (CAMERA && CAMERA.zoomTauSeconds) || 0.16;
let zoomIndex = 0;
let zoomCurrent = 1;
let zoomTarget = 1;
const zoomButton = document.getElementById('btn-zoom');
// The level is written on the button itself, so the player can see which of
// the four steps he is on. Created here rather than in the markup so the whole
// zoom change stays inside the game's own files.
let zoomTag = document.getElementById('zoom-tag');
if (!zoomTag && zoomButton) {
  zoomTag = document.createElement('span');
  zoomTag.id = 'zoom-tag';
  zoomTag.style.cssText = 'position:absolute;inset-inline-end:4px;bottom:1px;font-size:10px;'
    + 'line-height:1;color:#ffe3a3;text-shadow:0 1px 2px rgba(0,0,0,.75);pointer-events:none';
  zoomButton.style.position = 'relative';
  zoomButton.appendChild(zoomTag);
}

// The furthest the view may be pulled back on this map. Beyond it the camera
// would have to show something outside his map, so the level stops there and
// the map fills the screen instead of a void appearing at its edge.
function zoomFloor() {
  const w = (world.map && world.map.world && world.map.world.width) || WORLD.width;
  const h = (world.map && world.map.world && world.map.world.height) || WORLD.height;
  const vw = renderer.viewW || 800;
  const vh = renderer.viewH || 450;
  const base = renderer.baseZoom || 1;
  // in view-scale units: the zoom at which this map exactly fills the screen
  return Math.min(1, Math.max(vw / w, vh / h) / base);
}
// Four levels from the tight view (x1) to the widest this map allows (x4).
// His maps are only about two screens wide, so a literal 4x pull-back would
// have to show something outside the map; instead x4 is the level at which the
// whole map fits the screen and nothing beyond its edge is ever drawn.
function zoomLevelFor(index) {
  const floor = zoomFloor();
  if (index <= 0) return 1;
  return Math.pow(floor, index / (ZOOM_LEVELS.length - 1));
}
function applyZoom() {
  const wanted = zoomLevelFor(zoomIndex);
  zoomTarget = Math.max(wanted, zoomFloor());
  if (zoomButton) zoomButton.classList.toggle('active', zoomIndex > 0);
  if (zoomTag) zoomTag.textContent = `${zoomIndex + 1}x`;
  if (zoomButton) {
    zoomButton.setAttribute('title', `تكبير x${zoomIndex + 1}`);
    zoomButton.setAttribute('aria-label', `تكبير x${zoomIndex + 1}`);
  }
}
function stepZoom(dt) {
  if (zoomCurrent === zoomTarget) return;
  const k = dt > 0 ? 1 - Math.exp(-dt / ZOOM_TAU) : 1;
  zoomCurrent += (zoomTarget - zoomCurrent) * k;
  if (Math.abs(zoomTarget - zoomCurrent) < 0.002) zoomCurrent = zoomTarget;
  setViewScale(zoomCurrent);
}
function cycleZoom() {
  zoomIndex = (zoomIndex + 1) % ZOOM_LEVELS.length;
  applyZoom();
  audio.blip && audio.blip();
}
if (zoomButton) {
  zoomButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    cycleZoom();
  });
}
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'z' || ev.key === 'Z') cycleZoom();
});
applyZoom();

const weaponButton = document.getElementById('btn-weapon');
if (weaponButton) {
  weaponButton.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    cycleWeapon(world);
  });
}

hud.setStatus('مرحلة 2: أسلحة وقتال');
const mapLabel = document.getElementById('map-name');
if (mapLabel) mapLabel.textContent = map.name;

// Swapping maps: his geometry, his spawn, his pickups. The world object is the
// one the camera, the collision code and the renderer already hold, so the map
// size moves with it instead of being a second copy.
function applyMap(index) {
  const next = loadMap(index);
  world.map = next;
  world.solids = next.solids;
  world.mapIndex = index;
  if (mapLabel) mapLabel.textContent = next.name;
  player.x = next.spawn.x;
  player.y = next.spawn.y;
  player.prevX = player.x;
  player.prevY = player.y;
  player.vx = 0;
  player.vy = 0;
  player.hp = player.maxHp;
  player.dead = false;
  world.spawnAt = world.time;
  Pickups.init(world);
  Bots.init(world);
  if (Network.isOnline()) Bots.clear(world);
  cam.x = next.spawn.x;
  cam.y = next.spawn.y;
  settleSpawn();
  applyZoom();
}

// His spawn points are his, but one of them lands inside his own geometry, and
// a soldier spawned inside a solid can never get out. Nothing about the map
// changes here: only the soldier's starting position is lifted clear of
// whatever it is buried in, and only when it is buried.
function settleSpawn() {
  const solids = world.solids || [];
  const body = { x: player.x, y: player.y, w: player.w, h: player.h };
  for (let guard = 0; guard < 40; guard++) {
    let hit = null;
    for (const s of solids) {
      if (body.x < s.x + s.w && body.x + body.w > s.x && body.y < s.y + s.h && body.y + body.h > s.y) {
        hit = s;
        break;
      }
    }
    if (!hit) break;
    body.y = Math.max(0, hit.y - body.h - 1);
  }
  player.x = body.x;
  player.y = body.y;
  player.prevX = body.x;
  player.prevY = body.y;
}

function respawn() {
  const spawn = (world.map && world.map.spawn) || map.spawn;
  player.x = spawn.x;
  player.y = spawn.y;
  player.prevX = player.x;
  player.prevY = player.y;
  player.vx = 0;
  player.vy = 0;
  player.fuel = 1;
  player.hp = player.maxHp;
  player.dead = false;
  world.spawnAt = world.time;
  player.fallDamage = 0;
  player.guard = RULES.shieldSeconds; // his rule: 3 s of protection after a respawn
  world.respawnTimer = 0;
}

// Screen position of the soldier, for mouse aim and for the render pass.
function focusOnScreen(alpha) {
  const px = player.prevX + (player.x - player.prevX) * alpha;
  const py = player.prevY + (player.y - player.prevY) * alpha;
  return {
    x: renderer.viewW / 2 + (px - cam.x) * renderer.zoom,
    y: renderer.viewH / 2 + (py - cam.y) * renderer.zoom,
    px,
    py,
  };
}

function step(dt) {
  if (world.matchOver) { fx.step(world, dt); return; }
  if (paused) {
    // The menu owns the screen: no physics, no bots, no match clock.
    world.input = { moveX: 0, thrust: 0, aimAngle: player.aimAngle, firing: false, aimActive: false };
    return;
  }
  const focus = focusOnScreen(1);
  const snap = input.sample(focus.x, focus.y);
  world.input = snap;

  // In a room before the start, nobody moves: the lobby is the screen, and the
  // input stream keeps flowing so the server's sweep knows the phone is alive.
  if (Network.isOnline() && !Network.matchStarted()) {
    // The lobby shows people, not bots: an empty world is the point.
    if (world.bots && world.bots.length) Bots.clear(world);
    grenadeQueued = false;
    Network.update(world, dt);
    return;
  }

  if (snap.aimActive) {
    player.aimAngle = snap.aimAngle;
    // while aiming the body follows the gun, not the last step
    player.facing = Math.cos(snap.aimAngle) >= 0 ? 1 : -1;
  } else {
    player.aimAngle = player.facing > 0 ? 0 : Math.PI;
    if (snap.moveX !== 0) player.facing = snap.moveX > 0 ? 1 : -1;
  }

  snap.grenade = grenadeQueued;
  grenadeQueued = false;
  snap.melee = meleeQueued;
  meleeQueued = false;

  const contact = stepSoldier(player, snap, world.solids, dt);
  // Dust when he lands hard: the eye reads a landing as weight.
  if (contact && contact.landed && contact.landedSpeed > 420) {
    fx.smoke(world, player.x + player.w / 2, player.y + player.h / 2, 4, 'rgba(200,190,170,');
  }
  // The landing pose needs to know when and how hard he touched down.
  if (contact && contact.landed) {
    world.landAt = world.time;
    world.landHard = contact.landedSpeed || 0;
  }

  if (player.guard > 0) player.guard = Math.max(0, player.guard - dt);

  world.time += dt;
  // The match clock runs whether or not the player is waiting to respawn.
  if (world.matchTimer > 0) world.matchTimer = Math.max(0, world.matchTimer - dt);
  if (world.matchTimer <= 0 && !world.matchOver) endMatch();
  Weapons.update(world, dt);
  Weapons.hazardTick(world, dt);
  Pickups.update(world, dt);
  // A room means people: bots stand down while online and come back if the
  // match falls back to local. Single-player never changes.
  if (Network.isOnline()) {
    if (world.bots && world.bots.length) Bots.clear(world);
  } else if (!world.practice && (!world.bots || !world.bots.length)) {
    Bots.init(world);
  }
  Bots.update(world, dt);
  Network.update(world, dt);
  fx.step(world, dt);
  fx.stepFeed(world, dt);

  if (player.dead) {
    if (world.deadAt == null) world.deadAt = world.time;
    if (!world.respawnTimer) {
      world.respawnTimer = RULES.respawnSeconds; // his rule: 5 s, on the simulation clock
      world.score.deaths++;
      const by = world.killedBy;
      const withWhat = world.killedWith;
      {
        const killer = (world.bots || []).find((b) => b.name === by);
        Weapons.creditKill(world, killer ? killer.team : (world.playerTeam === 'red' ? 'blue' : 'red'));
      }
      fx.killFeed(world, by || 'Bot', window.__playerName || 'You', withWhat || 'WEAPON', 'bad');
      // The bot that killed him gets the kill on the scoreboard. This used to
      // read world.killedBy after it had already been cleared, so the killer
      // never got credit and the table showed his deaths but nobody's kills.
      if (by) {
        const killer = (world.bots || []).find((b) => b.name === by);
        if (killer) killer.kills = (killer.kills || 0) + 1;
      }
      world.killedBy = null;
      world.killedWith = null;
      fx.smoke(world, player.x + player.w / 2, player.y + player.h / 2, 10, 'rgba(200,80,80,');
      showDeath(world.killedBy, world.killedWith);
      // His rule: the weapon drops where you fell.
      const held = currentWeapon(world);
      if (held) Pickups.dropWeapon(world, player.x, player.y, held.id);
    } else {
      world.respawnTimer -= dt;
      updateDeath(world);
      if (world.respawnTimer <= 0) { respawn(); hideDeath(); }
    }
  }
}

// The death screen: who killed you, and the countdown back in, the way the real
// game does it. Created once, shown while the respawn timer runs.
let deathBox = null;

function showDeath(killer, weaponName) {
  if (!deathBox) {
    deathBox = document.createElement('div');
    deathBox.id = 'death-screen';
    deathBox.innerHTML =
      '<div class="ds-title">مت</div>' +
      '<div class="ds-by"></div>' +
      '<div class="ds-count"></div>';
    document.body.appendChild(deathBox);
  }
  const by = deathBox.querySelector('.ds-by');
  if (by) by.textContent = killer ? (killer + ' قتلك ب ' + weaponName) : 'مت';
  deathBox.classList.add('show');
}

function hideDeath() {
  if (deathBox) deathBox.classList.remove('show');
}

function updateDeath(world) {
  if (!deathBox || !deathBox.classList.contains('show')) return;
  const c = deathBox.querySelector('.ds-count');
  if (c) c.textContent = String(Math.max(1, Math.ceil(world.respawnTimer || 0)));
}

// The end of a match. The real game finishes on the clock and shows where
// everyone came; this is that moment, with the two numbers a player cares
// about and one button to go again.
let resultBox = null;

function endMatch() {
  world.matchOver = true;
  if (resultBox) return;
  resultBox = document.createElement('div');
  resultBox.id = 'match-result';
  const kills = (world.score && world.score.kills) || 0;
  const deaths = (world.score && world.score.deaths) || 0;
  resultBox.innerHTML =
    '<div class="mr-title">خلص الوقت</div>' +
    '<div class="mr-line">قتلت <b>' + kills + '</b></div>' +
    '<div class="mr-line">مت <b>' + deaths + '</b></div>' +
    '<button id="mr-again" type="button">العب تاني</button>';
  document.body.appendChild(resultBox);
  const again = resultBox.querySelector('#mr-again');
  if (again) {
    again.addEventListener('click', () => {
      world.matchTimer = 15 * 60;
      world.matchOver = false;
      if (world.score) { world.score.kills = 0; world.score.deaths = 0; }
      if (world.feed) world.feed.length = 0;
      respawn();
      if (resultBox) { resultBox.remove(); resultBox = null; }
    });
  }
}

const loop = createFixedLoop(step);
let last = performance.now() / 1000;
let fps = 60;
let fpsAccum = 0;
let fpsFrames = 0;

let matchWasStarted = false;
let lastLobbyKey = '';

function refreshLobby() {
  if (!lobbyList) return;
  const people = world.net.lobby || [];
  if (lobbyCode) lobbyCode.textContent = Network.roomCode() || '';
  if (lobbyCount) {
    lobbyCount.textContent = people.length === 1
      ? 'في الغرفة واحد لحد دلوقتي'
      : `${people.length} في الغرفة`;
  }
  lobbyList.dataset.size = String(people.length);
  lobbyList.innerHTML = '';
  for (const p of people) {
    const li = document.createElement('li');
    li.textContent = p.name || 'player';
    if (p.id === world.net.id) li.className = 'me';
    // the admin is marked, so everyone can see who is holding the start
    if (p.id === world.net.host) li.textContent = `★ ${li.textContent}`;
    lobbyList.appendChild(li);
  }

  // His rule, 10 Dec: only the admin - the one who opened the room - starts
  // the match. Everyone else waits, and sees that they are waiting.
  const amHost = Network.isHost();
  if (lobbyStart) lobbyStart.hidden = !amHost;
  if (lobbyWait) {
    lobbyWait.hidden = amHost;
    if (!amHost) {
      const hostName = (people.find((p) => p.id === world.net.host) || {}).name || '';
      lobbyWait.textContent = hostName
        ? `استنى ${hostName} يدوس ابدأ`
        : 'استنى اللي فتح الغرفة يدوس ابدأ';
    }
  }
  if (lobbyHint) {
    lobbyHint.textContent = amHost
      ? 'انت اللي فتحت الغرفة، ابدأ لما الكل يبقى جاهز'
      : 'اللي فتح الغرفة بس هو اللي يبدأ';
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const frameTime = now - last;
  last = now;

  const alpha = loop.advance(frameTime);
  stepZoom(frameTime);
  const focus = focusOnScreen(alpha);
  // The camera eases behind the soldier rather than being welded to him, and
  // leads slightly in the direction of travel, the way the real game's does.
  const lead = CAMERA.leadSeconds || 0;
  const camTargetX = focus.px + (player.w || SOLDIER.width) / 2 + (player.vx || 0) * lead;
  const feetY = focus.py + (player.h || SOLDIER.height) + (player.vy || 0) * lead;
  updateCamera(cam, camTargetX, feetY, renderer.viewW / renderer.zoom,
    renderer.viewH / renderer.zoom, frameTime, CAMERA.followTauSeconds || 0, {
      anchorY: CAMERA.anchorY,
      floorY: CAMERA.floorY,
      headMinY: CAMERA.headMinY,
      marginLeft: CAMERA.marginLeft,
      marginRight: CAMERA.marginRight,
      spriteW: SOLDIER.width * 1.5,
      spriteH: SOLDIER.height * (CAMERA.spriteBox || 1),
    });

  renderer.draw({ player, solids: world.solids, cam, world }, alpha, frameTime);

  fpsAccum += frameTime;
  fpsFrames++;
  if (fpsAccum >= 0.4) {
    fps = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0;
    fpsFrames = 0;
  }
  if (Network.matchStarted() && !matchWasStarted) {
    matchWasStarted = true;
    if (typeof world.net.mapIndex === 'number' && world.net.mapIndex !== world.mapIndex) {
      applyMap(world.net.mapIndex);
    }
    respawn();
  } else if (!Network.isOnline()) {
    matchWasStarted = false;
  }

  hud.update(player, fps, world, frameTime);
  hud.updateMarks(world, frameTime);
  hud.updateScoreboard(world, frameTime);

  // Once the match is online the room chip says everything the button would,
  // so the button steps out of the way. It also steps out while a match is
  // being played offline: a "play with a friend" button has no business
  // sitting over the map in the middle of a firefight.
  if (joinBtn) joinBtn.hidden = Network.isOnline() || !menu.isOpen();

  // The lobby is the room made visible: who is in it, by name, and the one
  // button that starts everyone at once.
  if (lobbyEl) {
    const inLobby = Network.isOnline() && !Network.matchStarted();
    lobbyEl.hidden = !inLobby;
    if (inLobby) {
      const people = world.net.lobby || [];
      const key = people.map((p) => `${p.id}:${p.name}`).join('|') + `#${world.net.host || ''}`;
      if (key !== lastLobbyKey) { lastLobbyKey = key; refreshLobby(); }
    } else {
      lastLobbyKey = '';
    }
  }

  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    loop.reset();
    last = performance.now() / 1000;
  }
});

// Handy while testing on a phone: open the browser console, or call
// __miniGame.reset() to drop the soldier back on the spawn point.
window.__miniGame = {
  world,
  menu,
  applyMap,
  player,
  cam,
  renderer,
  input,
  PHYS,
  SOLDIER,
  reset: respawn,
  get fps() {
    return fps;
  },
};

requestAnimationFrame((t) => {
  last = t / 1000;
  frame(t);
});

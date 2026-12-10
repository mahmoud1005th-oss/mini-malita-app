// Multiplayer: the client half of the room server in server/.
//
// Contract with the engine is the same as every other module: init(world),
// update(world, dt), draw(ctx, world).
//
// The rule this file is built around: a phone that cannot reach the server
// must play exactly like the single-player build, and must never sit on a dead
// join screen or say anything alarming. So the connect is a probe with a short
// timeout, everything network-shaped stays optional, and every failure path
// ends in status 'local' with bots. Nothing here throws into the game loop.

export const DEFAULT_PORT = 8787;
export const PROBE_MS = 2500;

let socket = null;
let status = 'local'; // 'local' | 'connecting' | 'online'
let myId = null;
let room = null;
let started = false;
let hostId = null;
let world_lobby = [];
let sendAccum = 0;
let lastSendAt = 0;
// A phone that walks out of wifi, locks, or gets backgrounded loses its socket
// without a close frame the browser will act on. Keeping the room we wanted,
// the name we gave and a retry timer is what makes the join survive that.
let wantRoom = null;
let wantUrl = null;
let wantName = null;
let lastWorld = null;
let retryTimer = null;
let pingTimer = null;

export function netStatus() { return status; }
export function isOnline() { return status === 'online'; }
export function roomCode() { return room; }
export function matchStarted() { return status === 'online' && started; }
export function lobby() { return world_lobby; }
// The admin is the person who opened the room; only they can start the match.
export function isHost() { return status === 'online' && !!myId && hostId === myId; }
export function host() { return hostId; }
export function startMatch(mapIndex) {
  if (socket && status === 'online') {
    try { socket.send(JSON.stringify({ t: 'start', map: mapIndex })); } catch { /* the sweep will clear it */ }
  }
}

export function serverUrl() {
  // The page and the room server are the same origin: the Worker that answers
  // /ws also serves the game itself. So a room code is the only thing needed to
  // join a match, and local development talks to its own machine the same way.
  const proto = (typeof location !== 'undefined' && location.protocol === 'https:') ? 'wss:' : 'ws:';
  const host = (typeof location !== 'undefined' && location.host) ? location.host : `127.0.0.1:${DEFAULT_PORT}`;
  return `${proto}//${host}/ws`;
}

export function init(world, opts = {}) {
  world.net = { peers: [], status: 'local', id: null, host: null, room: null, snapshots: 0, lobby: [], count: 0, started: false };
  const code = opts.room || null;
  if (!code) return; // single player, exactly as before
  join(world, code, opts.url);
}

export function join(world, code, url, playerName) {
  if (typeof WebSocket === 'undefined') return;
  if (status === 'online' || status === 'connecting') return;
  wantRoom = String(code).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'default';
  wantUrl = url || null;
  wantName = playerName || null;
  lastWorld = world;
  openSocket(world, wantRoom, wantName, wantUrl);
}

// One place that opens the socket, so a retry is the same code path as the
// first join and cannot drift from it.
function openSocket(world, code, playerName, url) {
  status = 'connecting';
  room = code;
  world.net.status = 'connecting';
  const target = `${url || serverUrl()}?room=${encodeURIComponent(room)}`;
  let settled = false;

  const fallBack = () => {
    if (settled) return;
    settled = true;
    status = 'local';
    myId = null;
    world.net.status = 'local';
    world.net.peers = [];
    try { if (socket) socket.close(); } catch { /* already gone */ }
    socket = null;
  };

  let ws;
  try {
    ws = new WebSocket(target);
  } catch {
    fallBack();
    return;
  }
  socket = ws;
  const timer = setTimeout(fallBack, PROBE_MS);

  ws.onopen = () => {
    if (settled) { try { ws.close(); } catch { /* ignore */ } return; }
    clearTimeout(timer);
    settled = true;
    status = 'online';
    world.net.status = 'online';
    world.net.room = room;
    startPing();
    ws.send(JSON.stringify({
      t: 'join',
      name: playerName || opts_name(world),
      char: world.character && world.character.name,
    }));
  };
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    onMessage(world, msg);
  };
  ws.onerror = () => { if (!settled) fallBack(); };
  ws.onclose = () => {
    stopPing();
    if (!settled) { fallBack(); return; }
    // We were in a room and the line went. Say so, then try again by itself:
    // the alternative is a phone sitting in a dead room that still says online.
    if (socket !== ws) return;
    socket = null;
    settled = false;
    status = 'connecting';
    started = false;
    hostId = null;
    world_lobby = [];
    if (world && world.net) {
      world.net.status = 'connecting';
      world.net.peers = [];
      world.net.lobby = [];
      world.net.count = 0;
    }
    scheduleRetry(world);
  };
}

function scheduleRetry(world) {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (!wantRoom || status === 'online') return;
    const w = world || lastWorld;
    if (!w) return;
    openSocket(w, wantRoom, wantName, wantUrl);
  }, 1500);
}

// A frame every few seconds that says nothing except "still here". The room
// treats any frame as proof of life, so a phone in the lobby with the game
// paused is not swept out of the room it is standing in.
function startPing() {
  stopPing();
  pingTimer = setInterval(() => {
    if (socket && status === 'online') {
      try { socket.send(JSON.stringify({ t: 'ping' })); } catch { /* close handles it */ }
    }
  }, 4000);
}

function stopPing() {
  if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
}

function opts_name(world) {
  const n = world.character && world.character.name;
  return (n || 'player').slice(0, 16);
}

function onMessage(world, msg) {
  if (msg.t === 'welcome') {
    myId = msg.id;
    world.net.id = myId;
    hostId = msg.host || null;
    world.net.host = hostId;
    started = !!msg.started;
    world.net.started = started;
    world_lobby = msg.lobby || [];
    world.net.lobby = world_lobby;
    world.net.count = world_lobby.length;
    world.net.tickHz = msg.tickHz || 20;
    world.net.map = msg.map;
    applySnapshot(world, msg.players, true);
    return;
  }
  if (msg.t === 'snap') {
    world.net.snapshots = (world.net.snapshots || 0) + 1;
    applySnapshot(world, msg.players, false);
    return;
  }
  if (msg.t === 'lobby') {
    world_lobby = msg.players || [];
    world.net.lobby = world_lobby;
    world.net.count = typeof msg.count === 'number' ? msg.count : world_lobby.length;
    world.net.host = msg.host || hostId;
    hostId = world.net.host;
    world.net.started = !!msg.started;
    started = !!msg.started;
    return;
  }
  if (msg.t === 'host') {
    // The admin left and the room passed to the next person in it.
    hostId = msg.host || null;
    world.net.host = hostId;
    return;
  }
  if (msg.t === 'notHost') {
    hostId = msg.host || hostId;
    world.net.host = hostId;
    world.net.notHost = (world.net.notHost || 0) + 1;
    return;
  }
  if (msg.t === 'start') {
    started = true;
    world.net.started = true;
    if (msg.players) { world_lobby = msg.players; world.net.lobby = world_lobby; }
    if (typeof msg.mapIndex === 'number') world.net.mapIndex = msg.mapIndex;
    return;
  }
  if (msg.t === 'left') {
    world.net.peers = world.net.peers.filter((p) => p.id !== msg.id);
    return;
  }
  if (msg.t === 'meta') {
    const peer = world.net.peers.find((p) => p.id === msg.id);
    if (peer) { peer.name = msg.name; peer.char = msg.char; }
    return;
  }
  if (msg.t === 'full') {
    // Room is at capacity: play locally rather than sit on a dead screen.
    status = 'local';
    world.net.status = 'local';
  }
}

// Snapshots arrive at the room's tick rate, which is slower than the render
// rate, so each remote soldier keeps the last two states and is drawn between
// them. Without this they visibly step.
function applySnapshot(world, players, initial) {
  const now = Date.now();
  const seen = new Set();
  for (const p of players || []) {
    if (p.id === myId) continue;
    seen.add(p.id);
    let peer = world.net.peers.find((q) => q.id === p.id);
    if (!peer) {
      peer = { id: p.id, name: p.name, char: p.char, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, aim: p.aim, hp: p.hp, at: now };
      world.net.peers.push(peer);
      continue;
    }
    peer.px = peer.x; peer.py = peer.y;
    peer.x = p.x; peer.y = p.y;
    peer.vx = p.vx; peer.vy = p.vy;
    peer.aim = p.aim; peer.hp = p.hp;
    peer.at = now;
    peer.name = p.name || peer.name;
    peer.char = p.char || peer.char;
  }
  world.net.peers = world.net.peers.filter((q) => seen.has(q.id));
}

// Leaving a room is the same reset every failure path already uses: the socket
// closes, the peers go, and the game carries on locally with its bots.
export function leave(world) {
  wantRoom = null;
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  stopPing();
  const ws = socket;
  socket = null;
  status = 'local';
  myId = null;
  room = null;
  started = false;
  hostId = null;
  world_lobby = [];
  if (world && world.net) {
    world.net.status = 'local';
    world.net.room = null;
    world.net.id = null;
    world.net.host = null;
    world.net.peers = [];
    world.net.started = false;
    world.net.lobby = [];
    world.net.count = 0;
  }
  if (ws) { try { ws.close(1000, 'bye'); } catch { /* already gone */ } }
}

export function update(world, dt) {
  if (status !== 'online' || !socket) return;
  sendAccum += dt;
  if (sendAccum < 1 / 20) return;
  sendAccum = 0;
  lastSendAt = Date.now();
  const input = world.input || {};
  try {
    socket.send(JSON.stringify({
      t: 'in',
      mx: input.moveX || 0,
      my: input.moveY || 0,
      thrust: input.thrust ? 1 : 0,
      fire: input.firing ? 1 : 0,
      aim: world.player ? world.player.aimAngle : 0,
      weapon: world.weapons && world.weapons.current ? world.weapons.current.name : null,
    }));
  } catch {
    // A dead socket is not a game error: drop to local play and carry on.
    status = 'local';
    world.net.status = 'local';
    world.net.peers = [];
    socket = null;
  }
}

export function draw(ctx, world) {
  // Remote soldiers are drawn by the engine where it draws everyone else; this
  // stays empty so there is exactly one draw order.
}

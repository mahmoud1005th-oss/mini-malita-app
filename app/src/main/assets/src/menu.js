// The screen before the game: pick a character, change its clothes, change its
// face, pick a map, then play. Everything here is his own avatar model - the
// fields art.js already reads (shirtColor, pantsColor, skinColor, eyeStyle,
// hatStyle...) - so what he picks is exactly what the soldier is drawn with.
//
// The choice is remembered on the device, so opening the link again puts him
// back in the same outfit instead of starting from zero.

import * as Art from './art.js?v=34';
import * as Creator from './creator.js?v=34';
import * as Sprites from './sprites.js?v=34';
import { MAP_NAMES } from './maps.js?v=34';

const KEY = 'miniMalita.avatar';
const NAME_KEY = 'miniMalita.name';

const SHIRTS = ['#2980b9', '#c0392b', '#27ae60', '#8e44ad', '#d35400', '#2d3436', '#f1c40f', '#16a085', '#ecf0f1', '#e84393'];
const PANTS = ['#2c3e50', '#1e272e', '#576574', '#6d4c41', '#2e7d32', '#37474f'];
const BOOTS = ['#1e272e', '#111111', '#4b3818', '#576574', '#7f8c8d'];
const SKINS = ['#f5cd79', '#f3a683', '#e1b12c', '#c68642', '#a06a42', '#dfe6e9'];
const HAIRS = ['#2c3e50', '#111111', '#4b3818', '#b3743b', '#e67e22', '#c0392b', '#ecf0f1', '#00d2d3'];
const EYES = ['عادي', 'نظارة', 'سودا', 'سايبورغ'];
const HAIRSTYLES = ['قصير', 'شائك', 'موهوك', 'خوذة'];
const HATS = ['بدون', 'كاب', 'قبعة', 'قناع', 'خوذة'];
const BEARDS = ['بدون', 'شنب', 'دقن', 'دقن كبيرة'];

export function createMenu({ world, onPlay, onRoom }) {
  const root = document.getElementById('menu');
  const canvas = document.getElementById('menu-canvas');
  const nameEl = document.getElementById('menu-char-name');
  const nameInput = document.getElementById('menu-name');
  const panes = {
    chars: document.getElementById('pane-chars'),
    clothes: document.getElementById('pane-clothes'),
    face: document.getElementById('pane-face'),
    map: document.getElementById('pane-map'),
  };
  const tabs = [...document.querySelectorAll('.menu-tab')];
  const ctx = canvas ? canvas.getContext('2d') : null;

  // The outfit is the preset plus whatever he changed on top of it.
  // the roster the game actually plays with: every cut character plus the
  // layered creator entry, handed in on world.roster
  const list = (world && Array.isArray(world.roster) && world.roster.length) ? world.roster : Art.CHARACTERS;
  let presetIndex = 0;
  let cfg = { ...list[0].cfg };
  let mapIndex = 0;
  let tab = 'chars';

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        if (Number.isInteger(saved.presetIndex) && list[saved.presetIndex]) {
          presetIndex = saved.presetIndex;
        }
        if (saved.cfg && typeof saved.cfg === 'object') cfg = { ...list[presetIndex].cfg, ...saved.cfg };
        if (Number.isInteger(saved.mapIndex)) mapIndex = saved.mapIndex;
      }
    } catch { /* private mode or a bad blob: the defaults stand */ }
    if (nameInput) {
      try { nameInput.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* private mode */ }
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ presetIndex, cfg, mapIndex }));
    } catch { /* private mode */ }
  }

  let previewTries = 0;
  function drawPreview() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = 2.9;
    const feetY = 196;
    const hipY = feetY - 25 * s;
    // a small patch of ground so the figure is standing on something
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.ellipse(canvas.width / 2, feetY + 6, 46, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    const chosen = list[presetIndex] || list[0];
    // the pieces and the sprite atlas both decode after the first paint, so the
    // preview asks again a few times instead of showing an empty box
    if (previewTries < 12) {
      previewTries++;
      setTimeout(drawPreview, 200);
    }
    // the layered entry draws body + parts, exactly as the game draws him
    if (chosen && chosen.creator) {
      Creator.drawCharacter(ctx, canvas.width / 2, feetY, 118, chosen.creator, { facing: 1, phase: 0 });
      if (nameEl) nameEl.textContent = `${chosen.name} · ${MAP_NAMES[mapIndex] || ''}`;
      return;
    }
    const asSprite = chosen && chosen.sprite && Sprites.isReady() &&
      Sprites.drawEntity(ctx, { sprite: chosen.sprite, x: 0, y: 0, w: 28, h: 59, onGround: true, vx: 0 },
        canvas.width / 2 - 14, feetY - 59, 59, { dt: 0 });
    if (!asSprite) {
      Art.drawSoldier(ctx, {
        x: canvas.width / 2,
        y: hipY,
        scale: s,
        angle: 0,
        vx: 0,
        vy: 0,
        flying: false,
        firing: false,
        weapon: null,
        cfg,
        isBot: false,
      });
    }
    if (nameEl) nameEl.textContent = `${list[presetIndex].name} · ${MAP_NAMES[mapIndex] || ''}`;
  }

  function chip(label, on, onClick, cls = 'chip') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls + (on ? ' on' : '');
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function swatch(color, on, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (on ? ' on' : '');
    b.style.background = color;
    b.setAttribute('aria-label', color);
    b.addEventListener('click', onClick);
    return b;
  }

  function build() {
    // characters
    if (panes.chars) {
      panes.chars.innerHTML = '';
      list.forEach((c, i) => {
        panes.chars.appendChild(chip(c.name, i === presetIndex, () => {
          presetIndex = i;
          // a preset resets the outfit to that character's own, which is the
          // point of picking one; his edits are made after that.
          cfg = { ...c.cfg };
          save(); drawPreview(); build();
        }));
      });
    }

    // clothes
    if (panes.clothes) {
      panes.clothes.innerHTML = '';
      const addRow = (title, colors, field) => {
        const label = document.createElement('div');
        label.className = 'chip';
        label.style.pointerEvents = 'none';
        label.style.background = 'transparent';
        label.style.border = 'none';
        label.textContent = title;
        panes.clothes.appendChild(label);
        for (const color of colors) {
          panes.clothes.appendChild(swatch(color, (cfg[field] || '').toLowerCase() === color.toLowerCase(), () => {
            cfg = { ...cfg, [field]: color };
            save(); drawPreview(); build();
          }));
        }
      };
      addRow('القميص', SHIRTS, 'shirtColor');
      addRow('البنطلون', PANTS, 'pantsColor');
      addRow('الجزمة', BOOTS, 'bootsColor');
      panes.clothes.appendChild(chip('قميص مفتوح', cfg.shirtStyle === 0, () => {
        cfg = { ...cfg, shirtStyle: cfg.shirtStyle === 0 ? 1 : 0 };
        save(); drawPreview(); build();
      }));
      panes.clothes.appendChild(chip('سترة عسكرية', !!cfg.cosmeticVest, () => {
        cfg = { ...cfg, cosmeticVest: !cfg.cosmeticVest };
        save(); drawPreview(); build();
      }));
    }

    // face
    if (panes.face) {
      panes.face.innerHTML = '';
      const addRow = (title, colors, field) => {
        const label = document.createElement('div');
        label.className = 'chip';
        label.style.pointerEvents = 'none';
        label.style.background = 'transparent';
        label.style.border = 'none';
        label.textContent = title;
        panes.face.appendChild(label);
        for (const color of colors) {
          panes.face.appendChild(swatch(color, (cfg[field] || '').toLowerCase() === color.toLowerCase(), () => {
            cfg = { ...cfg, [field]: color };
            save(); drawPreview(); build();
          }));
        }
      };
      addRow('لون الوش', SKINS, 'skinColor');
      addRow('لون الشعر', HAIRS, 'hairColor');
      const addPick = (title, options, field, map = (i) => i) => {
        const label = document.createElement('div');
        label.className = 'chip';
        label.style.pointerEvents = 'none';
        label.style.background = 'transparent';
        label.style.border = 'none';
        label.textContent = title;
        panes.face.appendChild(label);
        options.forEach((text, i) => {
          const value = map(i);
          panes.face.appendChild(chip(text, cfg[field] === value, () => {
            cfg = { ...cfg, [field]: value };
            save(); drawPreview(); build();
          }));
        });
      };
      addPick('العينين', EYES, 'eyeStyle');
      addPick('الحواجب', ['عادية', 'غاضبة'], 'eyebrowStyle');
      addPick('الشعر', HAIRSTYLES, 'hairStyle');
      addPick('الطاقية', HATS, 'hatStyle');
      addPick('الدقن', BEARDS, 'beardStyle');
      panes.face.appendChild(chip('سوالف', !!cfg.sideburns, () => {
        cfg = { ...cfg, sideburns: !cfg.sideburns };
        save(); drawPreview(); build();
      }));
    }

    // maps
    if (panes.map) {
      panes.map.innerHTML = '';
      MAP_NAMES.forEach((name, i) => {
        panes.map.appendChild(chip(`${i + 1}. ${name}`, i === mapIndex, () => {
          mapIndex = i;
          save(); drawPreview(); build();
        }));
      });
    }

    for (const t of tabs) t.classList.toggle('on', t.dataset.tab === tab);
    for (const [key, el] of Object.entries(panes)) {
      if (el) el.hidden = key !== tab;
    }
  }

  for (const t of tabs) {
    t.addEventListener('click', () => { tab = t.dataset.tab; build(); });
  }

  const playBtn = document.getElementById('menu-play');
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      const name = (nameInput && nameInput.value ? nameInput.value : '').trim().slice(0, 16);
      if (name) { try { localStorage.setItem(NAME_KEY, name); } catch { /* private mode */ } }
      save();
      close();
      if (onPlay) onPlay({ presetIndex, cfg, mapIndex, name: name || list[presetIndex].name });
    });
  }
  const roomBtn = document.getElementById('menu-room');
  if (roomBtn) {
    roomBtn.addEventListener('click', () => {
      save();
      close();
      if (onRoom) onRoom({ presetIndex, cfg, mapIndex });
    });
  }

  function open() {
    if (!root) return;
    root.hidden = false;
    drawPreview();
    build();
  }

  function close() {
    if (root) root.hidden = true;
  }

  load();
  return {
    open,
    close,
    isOpen: () => !!(root && !root.hidden),
    get character() {
      return { name: list[presetIndex].name, cfg: { ...cfg } };
    },
    get mapIndex() { return mapIndex; },
    get presetIndex() { return presetIndex; },
  };
}

'use strict';
// Arcade cabinet layer for Brax Run: live settings from the local server, attract mode and idle reset to the
// start screen, the staff menu, and remote reload for emergency updates.
// Everything here fails soft: without the server the game still plays normally.

const Arcade = (() => {
  let settings = null, version = null, lastInput = Date.now();

  // ---------- settings ----------
  async function fetchSettings() {
    try {
      const r = await fetch('/api/settings', { cache: 'no-store' });
      if (!r.ok) return;
      const s = await r.json();
      if (version !== null && s.version !== version) {
        // Emergency update or forced reload from the secret menu; never cut a live run.
        if (!Run.playing()) { location.reload(); return; }
        pendingReload = true;
      }
      version = s.version; settings = s; apply();
    } catch { /* server unreachable: keep playing */ }
  }
  let pendingReload = false, appliedOnce = false;
  function apply() {
    const g = settings.game;
    const diff = document.querySelector('#difficulty');
    if (!appliedOnce) { diff.value = g.defaultDifficulty; appliedOnce = true; }
    if (g.lockDifficulty) diff.value = g.defaultDifficulty;
    diff.disabled = !!g.lockDifficulty;
    ArcadeAudio.levels(g.music / 100, g.effects / 100);
    let banner = document.querySelector('#arcade-banner');
    if (!banner) { banner = document.createElement('div'); banner.id = 'arcade-banner'; document.body.prepend(banner); }
    banner.textContent = settings.message || ''; banner.hidden = !settings.message;
  }

  // ---------- idle reset ----------
  function touched() { lastInput = Date.now(); }
  for (const ev of ['keydown', 'pointerdown', 'pointermove']) addEventListener(ev, touched, { passive: true });
  function padActive() {
    for (const pad of navigator.getGamepads?.() || []) {
      if (!pad) continue;
      if (pad.buttons.some(b => b.pressed) || pad.axes.some(a => Math.abs(a) > .5)) return true;
    }
    return false;
  }
  // ---------- attract mode: the bot plays demo runs, like a screen saver, while nobody does ----------
  // It starts by itself after a while on the start screen, or at once from the Watch demo button.
  let attract = false, attractSince = 0;
  const settled = () => Date.now() - attractSince > 700;   // the press that started the demo must not also end it
  const attractLabel = document.createElement('div');
  attractLabel.id = 'attract-label'; attractLabel.hidden = true;
  attractLabel.textContent = 'DEMO · PRESS ANY BUTTON TO PLAY';
  document.body.append(attractLabel);
  function startAttract() {
    if (Run.state() !== 'select' || staffOpen) return;
    attract = true; attractSince = Date.now(); attractLabel.hidden = false; Run.attract(true);
  }
  // Any input brings back the start screen, with the player's last runner still picked.
  function stopAttract() {
    if (!attract) return;
    attract = false; attractLabel.hidden = true; Run.attract(false); touched();
  }
  function attractInput(e) { if (attract) { e.preventDefault?.(); e.stopImmediatePropagation?.(); if (!e.repeat && settled()) stopAttract(); } }
  document.querySelector('#watch-demo')?.addEventListener('click', () => { touched(); startAttract(); });
  addEventListener('keydown', attractInput, true);
  addEventListener('pointerdown', attractInput, true);

  function idleTick() {
    if (padActive()) { if (attract) { if (settled()) stopAttract(); return; } touched(); }
    if (attract) return;
    if (staffOpen) {
      // Staff walked away: log out and close after the idle limit (at least 60 s).
      const staffLimit = Math.max(60, settings?.kiosk?.idleResetSeconds || 90) * 1000;
      if (Date.now() - lastInput > staffLimit) { api('/api/admin/logout', {}).catch(() => {}); closeStaff(); }
      return;
    }
    const state = Run.state();
    if (pendingReload && state === 'select') { location.reload(); return; }
    const attractAfter = (settings?.kiosk?.attractSeconds ?? 45) * 1000;
    if (attractAfter && state === 'select' && Date.now() - lastInput >= attractAfter) { startAttract(); return; }
    const limit = (settings?.kiosk?.idleResetSeconds ?? 90) * 1000;
    if (!limit || Date.now() - lastInput < limit) return;
    // The player walked away mid-run or left the result on screen: back to the start screen.
    if (state !== 'select') location.reload();
    touched();
  }

  const style = document.createElement('style');
  style.textContent = `
  #arcade-banner{position:fixed;top:0;left:0;right:0;z-index:50;background:#ffe479;color:#2b1a10;font:900 18px Consolas,monospace;text-align:center;padding:8px}
  #arcade-banner[hidden]{display:none}
  #attract-label{position:fixed;left:50%;bottom:8vh;transform:translateX(-50%);z-index:45;background:#ffe479;color:#2b1a10;font:900 clamp(20px,3.4vw,44px) Consolas,monospace;padding:10px 26px;border:5px outset #fff5c9;white-space:nowrap;animation:attractBlink 1.1s steps(2) infinite;pointer-events:none}
  #attract-label[hidden]{display:none}
  @keyframes attractBlink{50%{opacity:.25}}
  `;
  document.head.append(style);

  // A controller wakes the game from the demo just as a key does.
  function attractPad() { if (attract && padActive() && settled()) stopAttract(); }

  // The game asks before it reads any input (modal).
  Run.hooks.modal = () => staffOpen;

  // Secret menu shortcut on the PC keyboard: Ctrl+Shift+F12.
  addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && e.code === 'F12') location.href = '/admin'; });

  fetchSettings();
  setInterval(fetchSettings, 10000);
  setInterval(idleTick, 1000);
  (function loop() { attractPad(); requestAnimationFrame(loop); })();

  // ---------- staff menu from the cabinet (no keyboard needed) ----------
  // Hold PAUSE/Start for 5 seconds on the start screen -> on-screen PIN pad -> joystick quick panel.
  const staff = document.createElement('div');
  staff.id = 'cabinet-staff'; staff.hidden = true;
  document.body.append(staff);
  const staffStyle = document.createElement('style');
  staffStyle.textContent = `
  #cabinet-staff{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:#120a10f0;font-family:Consolas,"Courier New",monospace;color:#fff4d2}
  #cabinet-staff[hidden]{display:none}
  #cabinet-staff .box{background:#2c1c26;border:4px solid #ffe479;padding:22px 28px;min-width:min(520px,92vw);max-height:92vh;overflow:auto;text-align:center}
  #cabinet-staff h2{margin:0 0 10px;color:#ffe479;font-size:clamp(22px,3vw,34px)}
  #cabinet-staff .dots{font-size:40px;letter-spacing:.4em;min-height:52px}
  #cabinet-staff .pad{display:grid;grid-template-columns:repeat(3,90px);gap:10px;justify-content:center;margin:12px 0}
  #cabinet-staff button{font:900 22px Consolas,monospace;padding:12px;background:#fff4d2;color:#2b1a10;border:4px outset #fff5c9}
  #cabinet-staff button:focus{outline:5px solid #ff4d6d;outline-offset:2px;background:#ffe479}
  #cabinet-staff .list{display:flex;flex-direction:column;gap:8px;margin-top:8px}
  #cabinet-staff .list button{font-size:18px;text-align:left}
  #cabinet-staff .msg{min-height:24px;color:#ffb3c1;margin:6px 0}
  #cabinet-staff .hint{font-size:13px;color:#bba7b0;margin-top:10px}`;
  document.head.append(staffStyle);
  let staffOpen = false, pinEntry = '', staffSettings = null;
  const api = async (path, body) => {
    const r = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-GC-Admin': '1', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Not available');
    return data;
  };
  function staffButtons() { return [...staff.querySelectorAll('button')].filter(b => !b.disabled); }
  function staffMove(dx, dy) {
    const list = staffButtons(), cur = document.activeElement;
    if (!list.includes(cur)) { list[0]?.focus(); return; }
    const r0 = cur.getBoundingClientRect(), x = r0.x + r0.width / 2, y = r0.y + r0.height / 2;
    let best = null, score = Infinity;
    for (const b of list) {
      if (b === cur) continue;
      const r = b.getBoundingClientRect(), cx = r.x + r.width / 2 - x, cy = r.y + r.height / 2 - y;
      const ahead = cx * dx + cy * dy, across = Math.abs(cx * dy - cy * dx);
      if (ahead < 2) continue;
      const cost = ahead + across * 2.5;
      if (cost < score) { best = b; score = cost; }
    }
    best?.focus();
  }
  function closeStaff() { staffOpen = false; staff.hidden = true; staff.replaceChildren(); pinEntry = ''; touched(); document.querySelector('#start')?.focus({ preventScroll: true }); }
  function el(tag, text, onclick) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (onclick) { e.type = 'button'; e.onclick = onclick; } return e; }

  async function openStaff() {
    if (staffOpen || Run.playing()) return;
    if (attract) return stopAttract();
    staffOpen = true; staff.hidden = false;
    let status;
    try { status = await api('/api/admin/status'); } catch { status = null; }
    if (!status) return showStaffMessage('Staff menu is only available on the game PC.');
    if (!status.pinSet) return showStaffMessage('No staff PIN yet. Set one with a keyboard: Ctrl+Shift+F12.');
    if (status.loggedIn) return showPanel();
    showPinPad();
  }
  function showStaffMessage(text) {
    const box = el('div'); box.className = 'box';
    box.append(el('h2', 'Staff menu'), el('p', text), el('button', 'CLOSE', closeStaff));
    staff.replaceChildren(box); box.querySelector('button').focus();
  }
  function showPinPad(message = '') {
    const box = el('div'); box.className = 'box';
    const dots = el('div', '•'.repeat(pinEntry.length)); dots.className = 'dots';
    const msg = el('div', message); msg.className = 'msg';
    const pad = el('div'); pad.className = 'pad';
    const press = d => { if (pinEntry.length < 12) { pinEntry += d; dots.textContent = '•'.repeat(pinEntry.length); } };
    for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) pad.append(el('button', d, () => press(d)));
    pad.append(el('button', '⌫', () => { pinEntry = pinEntry.slice(0, -1); dots.textContent = '•'.repeat(pinEntry.length); }));
    pad.append(el('button', '0', () => press('0')));
    pad.append(el('button', 'OK', async () => {
      try { await api('/api/admin/login', { pin: pinEntry }); pinEntry = ''; showPanel(); }
      catch (e) { pinEntry = ''; showPinPad(e.message); }
    }));
    box.append(el('h2', 'Staff PIN'), dots, msg, pad, el('button', 'CANCEL', closeStaff));
    staff.replaceChildren(box); pad.querySelector('button').focus();
  }
  async function showPanel(message = '') {
    try { staffSettings = await api('/api/admin/settings'); } catch (e) { return showPinPad(e.message); }
    const s = staffSettings;
    const box = el('div'); box.className = 'box';
    const msg = el('div', message); msg.className = 'msg';
    const list = el('div'); list.className = 'list';
    const save = async text => { try { staffSettings = await api('/api/admin/settings', staffSettings); showPanel(text); } catch (e) { showPanel(e.message); } };
    const order = ['easy', 'normal', 'hard'];
    list.append(
      el('button', `Difficulty: ${s.game.defaultDifficulty.toUpperCase()} (press to change)`, () => { s.game.defaultDifficulty = order[(order.indexOf(s.game.defaultDifficulty) + 1) % 3]; s.game.lockDifficulty = true; save('Difficulty saved'); }),
      el('button', `Music volume: ${s.game.music} (press to change)`, () => { s.game.music = (s.game.music + 25) > 100 ? 0 : s.game.music + 25; save('Music volume saved'); }),
      el('button', `Effects volume: ${s.game.effects} (press to change)`, () => { s.game.effects = (s.game.effects + 25) > 100 ? 0 : s.game.effects + 25; save('Effects volume saved'); }),
      el('button', 'Clear high scores', () => { Run.clearScores?.(); showPanel('High scores cleared'); }),
      el('button', 'Reload the game', async () => { try { await api('/api/admin/reload', {}); } catch {} location.reload(); })
    );
    const out = el('button', 'LOG OUT AND CLOSE', async () => { try { await api('/api/admin/logout', {}); } catch {} closeStaff(); });
    const hint = el('div', 'Full settings: keyboard Ctrl+Shift+F12 on the PC'); hint.className = 'hint';
    box.append(el('h2', 'Staff menu'), msg, list, el('br'), out, hint);
    staff.replaceChildren(box); list.querySelector('button').focus();
  }

  // Input while the staff overlay is open (keyboard + gamepad); it swallows everything.
  addEventListener('keydown', e => {
    if (!staffOpen) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const k = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[e.code];
    if (k) return staffMove(...k);
    if (['Enter', 'KeyJ', 'Space'].includes(e.code)) return document.activeElement?.click();
    if (/^Digit\d$/.test(e.code)) { const b = staffButtons().find(b => b.textContent === e.code.slice(5)); b?.click(); return; }
    if (['Escape', 'KeyK'].includes(e.code)) closeStaff();
  }, true);
  let staffPadPrev = {};
  function staffPad() {
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!pad) return;
    const b = n => !!pad.buttons[n]?.pressed;
    const now = { up: b(12) || pad.axes[1] < -.55, down: b(13) || pad.axes[1] > .55, left: b(14) || pad.axes[0] < -.55, right: b(15) || pad.axes[0] > .55, ok: b(0), back: b(1) };
    if (staffOpen) {
      const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      for (const key of Object.keys(now)) {
        if (!now[key] || staffPadPrev[key]) continue;
        if (dirs[key]) staffMove(...dirs[key]); else if (key === 'ok') document.activeElement?.click(); else closeStaff();
        break;
      }
    }
    staffPadPrev = now;
  }
  // Secret: hold PAUSE (key) or Start (gamepad) for 5 seconds while no run is in progress.
  let holdSince = 0, keyHeld = false;
  addEventListener('keydown', e => { if (e.code === Run.bindings.pause) keyHeld = true; });
  addEventListener('keyup', e => { if (e.code === Run.bindings.pause) keyHeld = false; });
  function secretHold() {
    const padStart = [...(navigator.getGamepads?.() || [])].some(p => p && p.buttons[9]?.pressed);
    const holding = (keyHeld || padStart) && !Run.playing() && !staffOpen;
    if (!holding) { holdSince = 0; return; }
    if (!holdSince) holdSince = performance.now();
    else if (performance.now() - holdSince > 5000) { holdSince = 0; keyHeld = false; openStaff(); }
  }
  (function staffLoop() { staffPad(); secretHold(); requestAnimationFrame(staffLoop); })();

  return { fetchSettings, openStaff };
})();

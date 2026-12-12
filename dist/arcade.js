'use strict';
// Arcade cabinet layer: live settings from the local server, the prize wheel after a win,
// idle reset to the title screen, and remote reload for emergency updates.
// Everything here fails soft: without the server the game still plays normally.

const Arcade = (() => {
  const params = new URLSearchParams(location.search);
  const kiosk = params.has('kiosk');
  let settings = null, version = null, lastInput = Date.now(), wheelOpen = false;

  // ---------- settings ----------
  async function fetchSettings() {
    try {
      const r = await fetch('/api/settings', { cache: 'no-store' });
      if (!r.ok) return;
      const s = await r.json();
      if (version !== null && s.version !== version) {
        // Emergency update or forced reload from the secret menu; never cut a live match.
        if (!match && !wheelOpen) { location.reload(); return; }
        pendingReload = true;
      }
      version = s.version; settings = s; apply();
    } catch { /* server unreachable: keep playing */ }
  }
  let pendingReload = false, appliedOnce = false;
  function apply() {
    const g = settings.game;
    const diff = document.querySelector('#difficulty');
    if (!appliedOnce) {
      diff.value = g.defaultDifficulty;
      const music = document.querySelector('#music-level'), fx = document.querySelector('#effects-level');
      music.value = g.music; fx.value = g.effects;
      music.dispatchEvent(new Event('input')); fx.dispatchEvent(new Event('input'));
      appliedOnce = true;
    }
    if (g.lockDifficulty) diff.value = g.defaultDifficulty;
    diff.disabled = !!g.lockDifficulty;
    document.querySelector('#training').hidden = !!g.hideTraining;
    document.querySelector('#watch').hidden = !!g.hideWatch;
    const brand = document.querySelector('.brand-home');
    if (brand) { if (g.hideBrandLink || kiosk) { brand.removeAttribute('href'); brand.style.pointerEvents = 'none'; } }
    for (const a of document.querySelectorAll('.source-photo')) if (kiosk) a.style.display = 'none';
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
  // ---------- attract mode: CPU demo matches while nobody plays ----------
  let attract = false, attractTimer = null;
  const attractLabel = document.createElement('div');
  attractLabel.id = 'attract-label'; attractLabel.hidden = true;
  attractLabel.textContent = 'PRESS ANY BUTTON TO PLAY';
  document.body.append(attractLabel);
  function startAttract() {
    if (match || wheelOpen) return;
    const ids = Object.keys(roster);
    const heroes = ids.filter(id => roster[id].team === 'heroes'), bosses = ids.filter(id => roster[id].team === 'bosses');
    const pick = list => list[Math.floor(Math.random() * list.length)];
    lineup.player = pick(heroes); lineup.enemy = pick(bosses);
    const cards = document.querySelectorAll('.arena-card');
    if (cards.length) cards[Math.floor(Math.random() * cards.length)].click();
    try { updatePilotLabels(); restartFighters(); } catch {}
    showSetup('stage', false);
    attract = true; attractLabel.hidden = false;
    document.querySelector('#watch').click();
  }
  function stopAttract() {
    if (!attract) return;
    // Reload gives a clean title screen with the player's saved choices.
    location.reload();
  }
  function attractInput(e) { if (attract) { e.preventDefault?.(); e.stopImmediatePropagation?.(); stopAttract(); } }
  addEventListener('keydown', attractInput, true);
  addEventListener('pointerdown', attractInput, true);

  function idleTick() {
    if (padActive()) { if (attract) return stopAttract(); touched(); }
    if (attract) return;
    const attractAfter = (settings?.kiosk?.attractSeconds ?? 45) * 1000;
    if (attractAfter && !match && !wheelOpen && setupPanel.dataset.page === 'player' && Date.now() - lastInput >= attractAfter) { startAttract(); return; }
    const limit = (settings?.kiosk?.idleResetSeconds ?? 90) * 1000;
    if (!limit || Date.now() - lastInput < limit) return;
    if (wheelOpen) { closeWheel(); touched(); return; }
    // During a match against the CPU nobody is playing: go back to the title screen.
    if ((match && pilot !== 'cpu') || (!match && setupPanel.dataset.page !== 'player')) {
      location.reload();
    }
    touched();
  }

  // ---------- prize wheel ----------
  const style = document.createElement('style');
  style.textContent = `
  #arcade-banner{position:fixed;top:0;left:0;right:0;z-index:50;background:#ffe479;color:#2b1a10;font:900 18px Consolas,monospace;text-align:center;padding:8px}
  #arcade-banner[hidden]{display:none}
  #attract-label{position:fixed;left:50%;bottom:8vh;transform:translateX(-50%);z-index:45;background:#ffe479;color:#2b1a10;font:900 clamp(20px,3.4vw,44px) Consolas,monospace;padding:10px 26px;border:5px outset #fff5c9;white-space:nowrap;animation:attractBlink 1.1s steps(2) infinite;pointer-events:none}
  #attract-label[hidden]{display:none}
  @keyframes attractBlink{50%{opacity:.25}}
  #prize-wheel{position:fixed;inset:0;z-index:40;display:grid;place-items:center;background:#120a10e6;font-family:Consolas,"Courier New",monospace;color:#fff4d2}
  #prize-wheel[hidden]{display:none}
  #prize-wheel .box{text-align:center;max-width:94vw}
  #prize-wheel h2{font-size:clamp(28px,5vw,56px);margin:0 0 8px;color:#ffe479;text-shadow:3px 3px #6b1830;letter-spacing:-.03em}
  #prize-wheel p{font-size:clamp(14px,2vw,22px);margin:6px 0}
  #prize-wheel .wrap{position:relative;width:min(62vh,80vw);aspect-ratio:1;margin:10px auto}
  #prize-wheel.has-ticket .wrap{width:min(40vh,60vw)}
  #prize-wheel canvas{width:100%;height:100%;image-rendering:auto}
  #prize-wheel .pointer{position:absolute;top:-6px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:18px solid transparent;border-right:18px solid transparent;border-top:34px solid #ff4d6d;filter:drop-shadow(2px 2px 0 #000)}
  #prize-wheel button{font:900 22px Consolas,monospace;padding:12px 28px;background:#ffe479;color:#2b1a10;border:4px outset #fff5c9;cursor:pointer}
  #prize-wheel .ticket{display:inline-block;background:#fff4d2;color:#2b1a10;border:4px dashed #c4304d;padding:14px 28px;margin:8px 0;transform:rotate(-1.5deg)}
  #prize-wheel .ticket b{display:block;font-size:clamp(22px,3.4vw,40px)}
  #prize-wheel .code{font-size:clamp(30px,5vw,60px);letter-spacing:.18em;color:#c4304d;font-weight:900}
  `;
  document.head.append(style);

  const root = document.createElement('div');
  root.id = 'prize-wheel'; root.hidden = true;
  root.innerHTML = `<div class="box"><h2>YOU WON A SPIN!</h2><p class="hint">Press A, J or Enter to spin the wheel</p>
    <div class="wrap"><canvas width="720" height="720"></canvas><div class="pointer"></div></div>
    <div class="result"></div><button type="button" class="action">SPIN</button></div>`;
  document.body.append(root);
  const wheelCanvas = root.querySelector('canvas'), wctx = wheelCanvas.getContext('2d');
  const actionButton = root.querySelector('.action'), resultBox = root.querySelector('.result'), hint = root.querySelector('.hint');
  let prizes = [], token = null, angle = 0, phase = 'idle', closeTimer = null;

  function drawWheel() {
    const n = prizes.length, r = 350, c = 360;
    wctx.clearRect(0, 0, 720, 720);
    wctx.save(); wctx.translate(c, c); wctx.rotate(angle);
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2 - Math.PI / 2, a1 = (i + 1) / n * Math.PI * 2 - Math.PI / 2;
      wctx.beginPath(); wctx.moveTo(0, 0); wctx.arc(0, 0, r, a0, a1); wctx.closePath();
      wctx.fillStyle = prizes[i].color || '#ffe479'; wctx.fill();
      wctx.lineWidth = 6; wctx.strokeStyle = '#2b1a10'; wctx.stroke();
      wctx.save(); wctx.rotate((a0 + a1) / 2); wctx.fillStyle = '#2b1a10';
      wctx.font = `900 ${n > 8 ? 24 : 30}px Consolas, monospace`; wctx.textAlign = 'right'; wctx.textBaseline = 'middle';
      wctx.fillText(prizes[i].label.slice(0, 18), r - 24, 0); wctx.restore();
    }
    wctx.beginPath(); wctx.arc(0, 0, 46, 0, Math.PI * 2); wctx.fillStyle = '#2b1a10'; wctx.fill();
    wctx.restore();
  }

  async function onWin() {
    if (!settings?.wheel?.enabled) return;
    try {
      const r = await fetch('/api/win', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ difficulty: document.querySelector('#difficulty').value }) });
      const data = await r.json();
      if (!data.eligible) return;
      token = data.token; prizes = data.prizes;
    } catch { return; }
    angle = 0; phase = 'ready'; wheelOpen = true; root.classList.remove('has-ticket');
    resultBox.replaceChildren(); hint.textContent = 'Press A, J or Enter to spin the wheel';
    actionButton.textContent = 'SPIN'; actionButton.hidden = false;
    root.hidden = false; drawWheel(); actionButton.focus({ preventScroll: true });
  }

  async function spin() {
    if (phase !== 'ready') return;
    phase = 'spinning'; actionButton.hidden = true; hint.textContent = 'Good luck!';
    let result;
    try {
      const r = await fetch('/api/spin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, fighter: lineup.player }) });
      result = await r.json();
      if (!r.ok || !result.prize) throw new Error(result.error || 'No prizes left');
    } catch (e) {
      hint.textContent = 'The prize system is busy. Please ask a staff member.';
      phase = 'done'; actionButton.textContent = 'CONTINUE'; actionButton.hidden = false; actionButton.focus(); return;
    }
    token = null;
    const n = prizes.length;
    let index = prizes.findIndex(p => p.id === result.prize.id);
    if (index < 0) { prizes.push({ id: result.prize.id, label: result.prize.label, color: '#ffffff' }); index = prizes.length - 1; }
    const seg = Math.PI * 2 / prizes.length;
    // Land inside the winning slice (with a little jitter), after several full turns.
    const jitter = (Math.random() - .5) * seg * .6;
    const target = Math.PI * 8 + (Math.PI * 2 - (index + .5) * seg) + jitter;
    const startAngle = angle % (Math.PI * 2), duration = 5200, t0 = performance.now();
    let lastSlice = -1;
    await new Promise(done => {
      function frame(now) {
        const t = Math.min(1, (now - t0) / duration), eased = 1 - Math.pow(1 - t, 4);
        angle = startAngle + (target - startAngle) * eased; drawWheel();
        const slice = Math.floor(((Math.PI * 2 - (angle % (Math.PI * 2))) % (Math.PI * 2)) / seg);
        if (slice !== lastSlice) { lastSlice = slice; try { sound('swing'); } catch {} }
        if (t < 1) requestAnimationFrame(frame); else done();
      }
      requestAnimationFrame(frame);
    });
    phase = 'done'; root.classList.add('has-ticket');
    try { sound(result.prize.noPrize ? 'lose' : 'win'); } catch {}
    if (result.prize.noPrize) {
      hint.textContent = 'So close!';
      resultBox.innerHTML = '<div class="ticket"><b></b>Beat the boss again for another spin.</div>';
      resultBox.querySelector('b').textContent = result.prize.label;
    } else {
      hint.textContent = 'Show this ticket to a staff member now:';
      resultBox.innerHTML = '<div class="ticket"><span>YOU WON</span><b></b><div class="code"></div><small></small></div>';
      resultBox.querySelector('b').textContent = result.prize.label;
      resultBox.querySelector('.code').textContent = result.code;
      resultBox.querySelector('small').textContent = new Date(result.time).toLocaleString();
    }
    actionButton.textContent = 'CONTINUE'; actionButton.hidden = false;
    // Give staff time to see the ticket before the button works.
    actionButton.disabled = true; setTimeout(() => { actionButton.disabled = false; actionButton.focus({ preventScroll: true }); }, 4000);
    clearTimeout(closeTimer);
    closeTimer = setTimeout(closeWheel, (settings?.wheel?.ticketMinutes ?? 3) * 60e3);
  }

  function closeWheel() {
    clearTimeout(closeTimer);
    root.hidden = true; wheelOpen = false; phase = 'idle';
    if (pendingReload) location.reload();
    document.querySelector('#start')?.focus({ preventScroll: true });
  }

  actionButton.onclick = () => { if (phase === 'ready') spin(); else if (phase === 'done') closeWheel(); };
  // Capture keys before the game's own menu handlers while the wheel is open.
  addEventListener('keydown', e => {
    if (!wheelOpen) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || actionButton.disabled || actionButton.hidden) return;
    if (['Enter', 'Space', 'KeyJ', 'KeyA'].includes(e.code)) actionButton.click();
  }, true);
  let padWas = false;
  function wheelPad() {
    if (!wheelOpen) { padWas = false; return; }
    const pressed = [...(navigator.getGamepads?.() || [])].some(p => p && [0, 2, 9].some(i => p.buttons[i]?.pressed));
    if (pressed && !padWas && !actionButton.disabled && !actionButton.hidden) actionButton.click();
    padWas = pressed;
  }

  // Hook the game's end-of-match: only a human win against the CPU earns a spin.
  const originalEnd = window.endMatch;
  if (typeof originalEnd === 'function') {
    window.endMatch = function (result) {
      originalEnd.apply(this, arguments);
      if (attract) { clearTimeout(attractTimer); attractTimer = setTimeout(() => { attract = false; startAttract(); }, 5000); return; }
      if (result === 'YOU WIN!' && !training && pilot !== 'cpu') setTimeout(onWin, 1200);
    };
  }

  // Keep the cabinet menu from starting a fight underneath the wheel.
  const originalPoll = window.pollCabinetMenu;
  if (typeof originalPoll === 'function') {
    window.pollCabinetMenu = function () { if (wheelOpen) { menuPadReady = false; return; } return originalPoll.apply(this, arguments); };
  }

  // Secret menu shortcut on the PC keyboard: Ctrl+Shift+F12.
  addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && e.code === 'F12') location.href = '/admin'; });

  fetchSettings();
  setInterval(fetchSettings, 10000);
  setInterval(idleTick, 1000);
  (function loop() { wheelPad(); requestAnimationFrame(loop); })();
  return { fetchSettings, onWin };
})();

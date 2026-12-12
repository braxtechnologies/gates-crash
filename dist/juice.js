'use strict';
// Arcade-fighter presentation layer: hit sparks, shockwaves, launch smoke, shield shatter,
// KO blasts, finishing freeze, a new HUD with heat-coloured damage and combo counter,
// directional air dodge, and a results screen with match stats.
// It wraps the engine's global functions instead of editing them, so the fight rules stay intact.

const Juice = (() => {
  const fx = [];            // world-space effects
  const screenFx = [];      // screen-space effects (KO blasts, banners)
  let flash = 0, finishing = false, finishTimer = null;
  const hud = [{shake: 0, shown: 0, combo: 0, comboTimer: 0}, {shake: 0, shown: 0, combo: 0, comboTimer: 0}];
  let stats = null;
  const freshStats = () => [0, 1].map(() => ({dealt: 0, hits: 0, bestCombo: 0, kos: 0, falls: 0, combo: 0}));
  const sideOf = a => (a && a.boss ? 1 : 0);
  const colors = [{main: '#2f7de1', dark: '#123a73', light: '#9fd0ff'}, {main: '#e2405f', dark: '#6b1530', light: '#ffb0c0'}];

  const portraits = {};
  function portrait(id) {
    if (!portraits[id]) { const img = new Image(); img.src = 'assets/roster/' + id + '-portrait.webp'; portraits[id] = img; }
    return portraits[id];
  }
  for (const id of Object.keys(roster)) portrait(id);

  const toScreen = (x, y) => ({x: 480 + (x - camera.x) * camera.scale, y: 270 + (y - camera.y) * camera.scale});

  // ---------- engine hooks ----------
  const baseImpact = window.impact;
  window.impact = function (z, a, m, dir, projectile) {
    const before = {damage: z.damage, stun: z.stun, guard: z.guard, shield: z.shield};
    const landed = baseImpact.apply(this, arguments);
    if (!landed) return landed;
    if (m.grab) { fx.push({type: 'grabflash', x: z.x, y: z.y - 50, t: 0, life: 10}); return landed; }
    const dealt = z.damage - before.damage;
    if (dealt > 0) {
      const s = sideOf(a), st = stats?.[s];
      const combo = before.stun > 0 ? hud[s].combo + 1 : 1;
      hud[s].combo = combo; hud[s].comboTimer = 70;
      if (st) { st.dealt += dealt; st.hits++; st.bestCombo = Math.max(st.bestCombo, combo); }
      hud[sideOf(z)].shake = Math.min(14, 4 + dealt);
      const heavy = dealt >= 12 || (z.lastHit && z.lastHit.speed > 15);
      const cx = (a.x + z.x) / 2 * .3 + z.x * .7, cy = z.y - 50;
      fx.push({type: 'spark', x: cx, y: cy, t: 0, life: heavy ? 16 : 11, size: 16 + dealt * 2.4, rot: Math.random() * Math.PI, dx: z.vx, dy: z.vy});
      if (heavy) { fx.push({type: 'ring', x: cx, y: cy, t: 0, life: 18, size: 30 + dealt * 3}); flash = Math.max(flash, .22); }
    } else if (before.guard && z.guard) {
      fx.push({type: 'block', x: z.x + dir * -10, y: z.y - 48, t: 0, life: 9});
    }
    if (before.shield > 0 && z.shield === 0 && z.stun >= 70) shieldShatter(z);
    return landed;
  };

  function shieldShatter(a) {
    a._dizzy = true;
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 5;
      fx.push({type: 'shard', x: a.x, y: a.y - 46, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 2, t: 0, life: 30, rot: ang});
    }
    screenFx.push({type: 'banner', text: 'SHIELD BREAK!', t: 0, life: 70, color: '#8ff4ff', size: 34, y: 150});
  }

  const baseTick = window.tickPhysics;
  window.tickPhysics = function (a) {
    const shieldBefore = a.shield, wasGround = a.ground, vy = a.vy;
    const r = baseTick.apply(this, arguments);
    if (shieldBefore > 0 && a.shield === 0 && a.stun >= 70) shieldShatter(a);
    if (!a.stun) a._dizzy = false;
    if (!wasGround && a.ground && vy > 6) {
      for (const s of [-1, 1]) fx.push({type: 'dust', x: a.x + s * 14, y: a.y - 4, vx: s * 2.2, vy: -.6, t: 0, life: 16, size: 8});
    }
    return r;
  };

  // Directional air dodge for human players: up/down/diagonals, not only sideways.
  const baseDodge = window.dodge;
  window.dodge = function (a, dir) {
    const airborne = !a.ground;
    const ok = baseDodge.apply(this, arguments);
    if (ok && airborne && isHuman(a)) {
      const h = Number(!!state.right) - Number(!!state.left), v = Number(!!state.down) - Number(!!state.up);
      if (v) {
        const len = Math.hypot(h, v);
        a.vx = h / len * 6.2; a.vy = v / len * 7.4;
      }
      fx.push({type: 'ring', x: a.x, y: a.y - 46, t: 0, life: 12, size: 34, color: '#ffffff'});
    }
    return ok;
  };

  const baseCheck = window.checkStocks;
  window.checkStocks = function () {
    const fallen = [p, b].map(out);
    if (fallen.some(Boolean)) {
      for (let i = 0; i < 2; i++) {
        if (!fallen[i]) continue;
        const a = i ? b : p;
        koBlast(a, i, !training && stocks[i] <= 1);
        if (stats && !training) { stats[i].falls++; stats[1 - i].kos++; }
      }
    }
    return baseCheck.apply(this, arguments);
  };

  function koBlast(a, side, final) {
    const s = toScreen(a.x, a.y - 46);
    const x = Math.max(0, Math.min(960, s.x)), y = Math.max(0, Math.min(540, s.y));
    // Point the blast from the edge the fighter left through toward the middle of the screen.
    const ang = Math.atan2(270 - y, 480 - x);
    screenFx.push({type: 'ko', x, y, ang, t: 0, life: 48, color: colors[side].main, light: colors[side].light});
    if (!final) screenFx.push({type: 'banner', text: 'K.O.!', t: 0, life: 55, color: '#ffe479', size: 64, y: 200});
    flash = .55;
  }

  const baseStep = window.step;
  window.step = function () {
    if (finishing) return; // the finishing freeze holds the last moment on screen
    const r = baseStep.apply(this, arguments);
    for (const a of [p, b]) {
      if (a.stun > 0 && !a.ground && a.lastHit && a.lastHit.speed > 9 && frame % 2 === 0)
        fx.push({type: 'smoke', x: a.x - a.vx * .6, y: a.y - 46 - a.vy * .6, t: 0, life: 26, size: 7 + Math.random() * 6});
    }
    for (const h of hud) if (h.comboTimer > 0 && --h.comboTimer === 0) h.combo = 0;
    return r;
  };

  const baseReset = window.reset;
  window.reset = function () {
    clearTimeout(finishTimer); finishing = false; fx.length = 0; screenFx.length = 0; flash = 0;
    stats = freshStats(); for (const h of hud) { h.combo = 0; h.comboTimer = 0; h.shake = 0; }
    hideResults();
    return baseReset.apply(this, arguments);
  };

  const baseEnd = window.endMatch;
  window.endMatch = function (result) {
    if (finishing) return;
    finishing = true;
    const decided = !/DRAW/.test(result);
    screenFx.push({type: 'banner', text: decided ? 'FINISH!' : 'DRAW!', t: 0, life: 95, color: '#ffffff', size: 92, y: 250, big: true});
    flash = .8;
    try { ArcadeAudio.sync(false); sound('ko'); } catch {}
    finishTimer = setTimeout(() => {
      finishing = false;
      baseEnd.call(this, result);
      showResults(result);
    }, 1600);
  };

  // ---------- drawing ----------
  const baseHud = window.drawHud;
  let drawingBase = false;
  window.drawHud = function (a, side) { if (!drawingBase) return baseHud.apply(this, arguments); };

  const baseDraw = window.draw;
  window.draw = function () {
    drawingBase = true;
    try { baseDraw.apply(this, arguments); } finally { drawingBase = false; }
    drawWorldFx();
    drawNewHud();
    drawScreenFx();
  };

  function drawWorldFx() {
    ctx.save();
    ctx.translate(480, 270); ctx.scale(camera.scale, camera.scale); ctx.translate(-camera.x, -camera.y);
    for (let i = fx.length - 1; i >= 0; i--) {
      const e = fx[i], k = e.t / e.life;
      ctx.save();
      if (e.type === 'spark') {
        ctx.translate(e.x, e.y); ctx.rotate(e.rot + k * .6);
        const r = e.size * (k < .25 ? k / .25 : 1) * (1 - k * .35);
        ctx.globalAlpha = 1 - k * k;
        star(r, r * .32, 8, '#fffbe6'); star(r * .62, r * .22, 8, '#ffd23f');
        ctx.rotate(-e.rot - k * .6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        const len = Math.hypot(e.dx, e.dy) || 1;
        for (let j = -1; j <= 1; j++) {
          const ux = e.dx / len, uy = e.dy / len;
          ctx.beginPath(); ctx.moveTo(ux * r * .4 + j * uy * 8, uy * r * .4 - j * ux * 8);
          ctx.lineTo(ux * r * (1.6 + k * 2) + j * uy * 8, uy * r * (1.6 + k * 2) - j * ux * 8); ctx.stroke();
        }
      } else if (e.type === 'ring') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color || '#fff3b0'; ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (.3 + k * 1.2), 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'block') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#c9fbff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(e.x, e.y, 18 + k * 22, -1.1, 1.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(e.x, e.y, 18 + k * 22, Math.PI - 1.1, Math.PI + 1.1); ctx.stroke();
      } else if (e.type === 'grabflash') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffe479'; ctx.lineWidth = 3;
        ctx.strokeRect(e.x - 26 - k * 10, e.y - 30 - k * 10, 52 + k * 20, 60 + k * 20);
      } else if (e.type === 'smoke' || e.type === 'dust') {
        e.x += e.vx || 0; e.y += (e.vy ?? -.4);
        ctx.globalAlpha = (1 - k) * .55; ctx.fillStyle = e.type === 'dust' ? '#f1e6c8' : '#e8e8ee';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1 + k * 1.4), 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'shard') {
        e.x += e.vx; e.y += e.vy; e.vy += .35;
        ctx.translate(e.x, e.y); ctx.rotate(e.rot + k * 6); ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#9ff7ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 5); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      if (++e.t >= e.life) fx.splice(i, 1);
    }
    // Dizzy stars after a shield break
    for (const a of [p, b]) {
      if (!a._dizzy || !a.stun) continue;
      for (let j = 0; j < 3; j++) {
        const ang = frame * .12 + j * Math.PI * 2 / 3;
        ctx.save(); ctx.translate(a.x + Math.cos(ang) * 26, a.y - 104 + Math.sin(ang) * 8);
        star(8, 3.5, 5, '#ffe479'); ctx.restore();
      }
    }
    ctx.restore();
  }

  function star(outer, inner, points, color) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer, ang = i * Math.PI / points;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }

  // Damage colour heats up from white through yellow and orange to deep red.
  const heatStops = [[0, [255, 255, 255]], [45, [255, 236, 120]], [90, [255, 170, 70]], [130, [255, 84, 60]], [180, [214, 30, 58]], [260, [130, 12, 40]]];
  function heat(d) {
    for (let i = 1; i < heatStops.length; i++) {
      const [d1, c1] = heatStops[i], [d0, c0] = heatStops[i - 1];
      if (d <= d1) { const t = (d - d0) / (d1 - d0); return 'rgb(' + c0.map((c, j) => Math.round(c + (c1[j] - c) * t)).join(',') + ')'; }
    }
    return 'rgb(130,12,40)';
  }

  function drawNewHud() {
    for (const [a, side] of [[p, 0], [b, 1]]) {
      const h = hud[side], col = colors[side];
      h.shown += (a.damage - h.shown) * .35; if (Math.abs(a.damage - h.shown) < .5) h.shown = a.damage;
      const w = 250, x = side ? 960 - w - 14 : 14, y = 12, mirror = side ? -1 : 1;
      ctx.save();
      // Slanted name plate
      ctx.beginPath();
      const sl = 18;
      if (!side) { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - sl, y + 30); ctx.lineTo(x, y + 30); }
      else { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + 30); ctx.lineTo(x + sl, y + 30); }
      ctx.closePath(); ctx.fillStyle = col.dark; ctx.fill();
      ctx.fillStyle = col.main; ctx.fillRect(side ? x + sl : x, y + 26, w - sl, 4);
      // Portrait medallion
      const px = side ? x + w - 34 : x + 34, py = y + 50;
      ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fillStyle = col.main; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
      const img = portrait(a.rosterId);
      if (img.complete && img.naturalWidth) {
        ctx.save(); ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(img, px - 30, py - 30, 60, 60); ctx.restore();
      }
      // Name
      const who = training && side ? 'CPU' : isHuman(a) ? 'P1' : 'CPU';
      ctx.font = 'bold 15px Consolas, monospace'; ctx.fillStyle = '#fff6dc'; ctx.textAlign = side ? 'right' : 'left';
      const name = (who + '  ' + roster[a.rosterId].name).toUpperCase();
      ctx.fillText(name, side ? x + w - 76 : x + 76, y + 20, w - 100);
      // Damage percent with shake and heat
      const sx = h.shake > .3 ? (Math.random() - .5) * h.shake : 0, sy = h.shake > .3 ? (Math.random() - .5) * h.shake : 0;
      h.shake *= .86;
      const dmg = Math.round(h.shown);
      const tx = side ? x + w - 80 + sx : x + 80 + sx, ty = y + 86 + sy;
      ctx.font = 'italic 900 50px "Arial Black", Impact, sans-serif';
      ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#1b0d14';
      ctx.strokeText(dmg + '%', tx, ty); ctx.fillStyle = heat(a.damage); ctx.fillText(dmg + '%', tx, ty);
      // Stocks: small portrait pips
      ctx.textAlign = 'left';
      const n = training ? 0 : stocks[side];
      for (let i = 0; i < n; i++) {
        const cx = side ? x + w - 84 - i * 22 - 8 : x + 84 + i * 22 + 8, cy = y + 104;
        ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = col.main; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
        if (img.complete && img.naturalWidth) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(img, cx - 7.5, cy - 7.5, 15, 15); ctx.restore(); }
      }
      if (training) { ctx.font = 'bold 18px Consolas, monospace'; ctx.fillStyle = '#fff6dc'; ctx.fillText('∞', side ? x + w - 100 : x + 84, y + 110); }
      // Combo counter
      if (h.combo >= 2 && h.comboTimer > 0) {
        const pop = Math.min(1, (70 - h.comboTimer) / 6 + .6);
        ctx.save(); ctx.translate(side ? x + w - 60 : x + 60, y + 140); ctx.scale(pop, pop); ctx.rotate(-.06 * mirror);
        ctx.textAlign = 'center'; ctx.font = 'italic 900 26px "Arial Black", Impact, sans-serif';
        ctx.lineWidth = 6; ctx.strokeStyle = '#1b0d14'; const txt = h.combo + ' HIT COMBO';
        ctx.globalAlpha = Math.min(1, h.comboTimer / 15);
        ctx.strokeText(txt, 0, 0); ctx.fillStyle = '#ffe479'; ctx.fillText(txt, 0, 0); ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawScreenFx() {
    for (let i = screenFx.length - 1; i >= 0; i--) {
      const e = screenFx[i], k = e.t / e.life;
      ctx.save();
      if (e.type === 'ko') {
        ctx.translate(e.x, e.y); ctx.rotate(e.ang);
        const len = 1200 * Math.min(1, k * 4), wid = 120 * (1 - k) + 6;
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, '#ffffff'); g.addColorStop(.25, e.light); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 1 - k * k; ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, -wid * .35); ctx.lineTo(len, -wid); ctx.lineTo(len, wid); ctx.lineTo(0, wid * .35); ctx.closePath(); ctx.fill();
        ctx.fillStyle = e.color; ctx.globalAlpha = (1 - k) * .9;
        ctx.beginPath(); ctx.moveTo(0, -wid * .12); ctx.lineTo(len * .8, -wid * .3); ctx.lineTo(len * .8, wid * .3); ctx.lineTo(0, wid * .12); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 60 * (1 - k) + 10, 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'banner') {
        const inT = Math.min(1, k * 6), outT = k > .8 ? (k - .8) / .2 : 0;
        const scale = (e.big ? 1.6 - .6 * inT : 1.3 - .3 * inT);
        ctx.globalAlpha = 1 - outT; ctx.translate(480, e.y); ctx.scale(scale, scale); ctx.rotate(-.04);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'italic 900 ' + e.size + 'px "Arial Black", Impact, sans-serif';
        ctx.lineJoin = 'round'; ctx.lineWidth = e.big ? 16 : 10; ctx.strokeStyle = '#1b0d14';
        ctx.strokeText(e.text, 0, 0); ctx.fillStyle = e.color; ctx.fillText(e.text, 0, 0);
        if (e.big) { ctx.lineWidth = 3; ctx.strokeStyle = '#ff4d6d'; ctx.strokeText(e.text, 0, 0); }
      }
      ctx.restore();
      if (++e.t >= e.life) screenFx.splice(i, 1);
    }
    if (flash > .01) { ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(3) + ')'; ctx.fillRect(0, 0, 960, 540); flash *= .82; }
  }

  // ---------- results screen ----------
  const resultsStyle = document.createElement('style');
  resultsStyle.textContent = `
  #match-results{position:fixed;inset:0;z-index:35;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,#3a1626e8,#0d0609f2);font-family:Consolas,"Courier New",monospace;color:#fff4d2;animation:resIn .35s ease-out}
  #match-results[hidden]{display:none}
  @keyframes resIn{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}
  #match-results .card{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:center;max-width:94vw;padding:20px}
  #match-results .winner{position:relative;text-align:center}
  #match-results .winner img{width:min(34vh,300px);aspect-ratio:1;object-fit:cover;border:6px solid #ffe479;box-shadow:0 0 0 6px #1b0d14,0 0 60px #ffe47966;transform:rotate(-3deg)}
  #match-results .title{font:italic 900 clamp(36px,6vw,78px) "Arial Black",Impact,sans-serif;color:#ffe479;-webkit-text-stroke:3px #1b0d14;text-shadow:5px 5px 0 #c4304d;margin:0;line-height:1}
  #match-results .name{font:900 clamp(18px,2.4vw,30px) Consolas,monospace;margin:8px 0 14px}
  #match-results table{border-collapse:collapse;font-size:clamp(14px,1.7vw,20px);min-width:min(520px,60vw)}
  #match-results th,#match-results td{padding:6px 14px;border-bottom:2px solid #ffffff22;text-align:center}
  #match-results th:first-child,#match-results td:first-child{text-align:left;color:#d9c4cc}
  #match-results .p0{color:#9fd0ff}#match-results .p1{color:#ffb0c0}
  #match-results .hint{margin-top:16px;color:#bba7b0;font-size:14px;animation:blink 1.2s steps(2) infinite}
  @keyframes blink{50%{opacity:.3}}`;
  document.head.append(resultsStyle);
  const results = document.createElement('div');
  results.id = 'match-results'; results.hidden = true;
  document.body.append(results);
  let resultsShownAt = 0, resultsTimer = null;

  function showResults(result) {
    if (!stats) return;
    const draw = /DRAW/.test(result);
    const winnerSide = draw ? null : stocks[0] > stocks[1] ? 0 : 1;
    const ids = [p.rosterId, b.rosterId];
    const names = ids.map(id => roster[id].name);
    const title = draw ? 'DRAW' : result === 'YOU WIN!' ? 'YOU WIN!' : result === 'GAME OVER' ? 'DEFEATED' : 'WINNER';
    const shownId = draw ? ids[0] : ids[winnerSide];
    const rows = [['Damage dealt', s => Math.round(s.dealt) + '%'], ['Hits landed', s => s.hits], ['Best combo', s => s.bestCombo], ['K.O.s', s => s.kos], ['Falls', s => s.falls]];
    results.innerHTML = `<div class="card"><div class="winner"><img alt=""></div><div><p class="title"></p><p class="name"></p>
      <table><thead><tr><th></th><th class="p0"></th><th class="p1"></th></tr></thead><tbody></tbody></table>
      <p class="hint">Press any button to continue</p></div></div>`;
    results.querySelector('img').src = 'assets/roster/' + shownId + '-portrait.webp';
    results.querySelector('.title').textContent = title;
    results.querySelector('.name').textContent = draw ? names.join('  vs  ') : names[winnerSide] + ' wins the match';
    results.querySelector('th.p0').textContent = names[0]; results.querySelector('th.p1').textContent = names[1];
    const body = results.querySelector('tbody');
    for (const [label, get] of rows) {
      const tr = document.createElement('tr');
      for (const v of [label, get(stats[0]), get(stats[1])]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
      tr.children[1].className = 'p0'; tr.children[2].className = 'p1';
      body.append(tr);
    }
    results.hidden = false; resultsShownAt = performance.now();
    clearTimeout(resultsTimer); resultsTimer = setTimeout(hideResults, 9000);
  }
  function hideResults() { clearTimeout(resultsTimer); results.hidden = true; }
  function dismissable() { return !results.hidden && performance.now() - resultsShownAt > 1200 && !document.querySelector('#prize-wheel:not([hidden])'); }
  addEventListener('keydown', e => {
    if (results.hidden) return;
    if (document.querySelector('#prize-wheel:not([hidden])')) return; // the wheel handles its own keys
    e.preventDefault(); e.stopImmediatePropagation();
    if (dismissable()) hideResults();
  }, true);
  addEventListener('pointerdown', () => { if (dismissable()) hideResults(); }, true);
  let padWas = true;
  (function padLoop() {
    const pressed = [...(navigator.getGamepads?.() || [])].some(pd => pd && pd.buttons.some(bt => bt.pressed));
    if (pressed && !padWas && dismissable()) hideResults();
    padWas = pressed;
    requestAnimationFrame(padLoop);
  })();
  // Keep the cabinet menu from acting underneath the results screen.
  const basePoll = window.pollCabinetMenu;
  window.pollCabinetMenu = function () { if (!results.hidden) { menuPadReady = false; return; } return basePoll.apply(this, arguments); };

  stats = freshStats();
  return {showResults, hideResults, get finishing() { return finishing; }};
})();

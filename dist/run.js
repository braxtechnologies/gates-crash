'use strict';

// Brax Run: three minutes, six tech bosses, 1,000 Brax Coins on the course and bonuses on top.
// The world is 960 x 540 units drawn at 2x. Logic steps at 120 Hz. Sheets and poses are in sprites.js,
// the cast and each boss's course in roster.js, the start screen in menu.js, the cabinet layer in arcade.js.
const Run = (() => {
const $ = id => document.getElementById(id), C = $('game'), g = C.getContext('2d');
const W = 960, H = 540, GY = 430, TAU = Math.PI * 2, N = '#ff4d6a';
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const NZ = villains.length, ZL = 10500, END = NZ * ZL + 300, RUN = 180, GOAL = 1000, ALL = 1000;   // GOAL unlocks the Mystery gift
const KO = 15, COURSE = ALL - NZ * KO;         // coins for knocking a boss out; the rest lie on the course
// Coins dropped per hit. A runner who never touches the controls must not reach the Mystery gift for nothing:
// the automated check in the pull request that set these runs exactly that.
const LOSS = {easy: 5, normal: 7, hard: 12};       // a throw that lands in a showdown costs half, rounded up
const SCENE_RATE = 1.5;                         // knock-out scenes play faster than they were drawn
const Z = villains.map(v => ({...v, lip: v.tint, top: '#6a1a30'}));
const hooks = {};                               // set by arcade.js: modal(), end()

// ---- level -------------------------------------------------------------
// Course letters. Hazards: b drop, t toss, r tumble, d drone, W tower, c oncoming car, l low flyer, h high flyer, n nosedive,
// m ram (the boss charges through at head height: slide), v shockwave (he slams the floor: jump).
// Terrain: H slate hill, S Posthuman and Wink steps, p gap, w wide gap, f shelf, s sky coins, B bounce pad, A stairs of shelves,
// M wide gap with a sliding platform, C crumbling bridge, V lift. Pickups: g or u, ghost mode.
// Every coin is placed where a runner can get it in one pass: on the floor, over a surface, or along a jump or bounce.
const TY = {b: 'box', t: 'toss', r: 'roll', d: 'drone', W: 'wall', c: 'car', l: 'low', h: 'high', n: 'nose', m: 'ram', v: 'wave'};
let G, O, K, U, D, J, DY;                        // ground, hazards, coins, pickups, devices, bounce pads, moving platforms
const sy = (s, x) => s.y2 == null ? s.y : s.y + (s.y2 - s.y) * clamp((x - s.a) / (s.b - s.a));
const base = x => 330 + 45 * clamp(x / END);
const zi = x => clamp(Math.floor(x / ZL), 0, NZ - 1);
function build() {
  G = []; O = []; K = []; U = []; D = []; J = []; DY = [];
  // The last stretch of every zone stays clear for the knock-out scene.
  const must = [], fill = [], pits = [], busy = Z.map((_, z) => [(z + 1) * ZL - 900, (z + 1) * ZL - 120]);
  const apex = [], stairs = [];                  // spots over a hazard that has to be jumped; the stairs of shelves
  const c = (x, y) => must.push({x, y});
  const arc = (x, y, w, r, n) => { for (let i = 0; i < n; i++) c(x - w / 2 + i * w / (n - 1), y - Math.sin(i / (n - 1) * Math.PI) * r); };
  const top = (n, a, b, y, y2) => {
    const s = {a, b, y, y2, d: n}; G.push(s); D.push(s);
    const k = Math.floor((b - a) / 38);
    for (let i = 0; i < k; i++) { const X = a + (b - a) * (i + .5) / k; must.push({x: X, y: sy(s, X) - (y2 > y ? 24 : 44), pas: 1}); }   // the runner rides these with no input
  };
  for (let z = 0; z < NZ; z++) {
    const act = Z[z].course, lim = (z + 1) * ZL - 900;
    let x = z * ZL + (z ? 560 : 760), i = 0;
    for (;;) {
      const q = act[i++ % act.length], sp = base(x), gap = sp * (1.36 - .2 * (x / END));
      if (x + (/[HS]/.test(q) ? 1000 : q == 'w' ? 600 : 300) > lim) break;
      if (TY[q]) {
        const t = TY[q]; O.push({t, x, z, s: O.length}); busy.push([x - 125, x + 125]); if (!/wall|drone|high|ram|car/.test(t)) apex.push({x: x + 8, z});
        if (t == 'wall') for (let j = 0; j < 5; j++) c(x + 46 + j * 30, GY - 50);
        else if (/drone|high|ram/.test(t)) for (let j = 0; j < 6; j++) c(x - 75 + j * 30, GY - 22);
        else if (t == 'car') arc(x + 8, GY - 98, 250, 52, 8);
        else arc(x + 8, GY - 82, 200, 62, 7);
        x += gap;
      }
      else if (q == 'H') { x -= 60; top('slate', x, x + 413, GY, GY - 150); top('brax3', x + 413, x + 826, GY - 150, GY); busy.push([x - 10, x + 836]); x += 826 + sp * 1.25; }
      else if (q == 'S') { top('post', x, x + 132, GY - 96); top('wink', x + 132, x + 262, GY - 180); top('slate', x + 262, x + 690, GY - 180, GY); busy.push([x - 70, x + 700]); x += 690 + sp * 1.35; }
      else if (q == 'p') { pits.push([x, x + 185]); arc(x + 92, GY - 74, 220, 62, 7); busy.push([x - 40, x + 225]); x += 185 + sp * 1.15; }
      else if (q == 'w' || q == 'M') { pits.push([x, x + 330, q == 'M' ? 'move' : '']); busy.push([x - 20, x + 350]); for (let j = 0; j < 6; j++) c(x + 92 + j * 30, GY - 70); x += 330 + sp * 1.15; }
      else if (q == 'f') { G.push({a: x, b: x + 290, y: GY - 118, p: 1}); busy.push([x - 20, x + 310]); for (let r = 0; r < 2; r++) for (let j = 0; j < 8; j++) c(x + 34 + j * 32, GY - 150 - r * 32); x += 290 + sp * .75; }
      else if (q == 's') { for (let r = 0; r < 2; r++) arc(x + 110, GY - 205 - r * 32, 150, 20, 6); x += 300 + sp * .5; }
      else if (q == 'B') {                           // bounce pad: the coins follow the flight it gives
        J.push({x}); busy.push([x - 60, x + 460]);
        for (let j = 0; j < 9; j++) { const t = .12 + j * .1; must.push({x: x + sp * t, y: GY - (1060 * t - 1050 * t * t) - 46, pas: 1}); }   // the pad throws him with no input
        x += 460 + sp * .9;
      }
      else if (q == 'A') {                           // three shelves, each a jump higher, with a BraX3 on the top one
        stairs.push({x, z});
        for (let i = 0; i < 3; i++) { const a = x + i * 215, y = GY - 104 - i * 84; G.push({a, b: a + 190, y, p: 1, k: 'stair'}); for (let j = 0; j < 5; j++) c(a + 31 + j * 32, y - 40); }
        U.push({x: x + 525, y: GY - 322, k: 'g'}); busy.push([x - 30, x + 650]); x += 650 + sp;
      }
      else if (q == 'C') {                           // a bridge of slabs that drop away shortly after they are stepped on
        pits.push([x, x + 380, 'crumb']); busy.push([x - 20, x + 400]); for (let j = 0; j < 9; j++) c(x + 30 + j * 40, GY - 40); x += 380 + sp * 1.15;
      }
      else if (q == 'V') {                           // a lift that rises once boarded; the coins follow the ride and the drop off its far end
        const s = {a: x, b: x + 420, y: GY - 70, p: 1, k: 'lift', y0: GY - 70, y1: GY - 230, t: 0}; G.push(s); DY.push(s); busy.push([x - 40, x + 640]);
        for (let j = 0; j < 10; j++) { const X = x + 50 + j * 38, t = (X - x - 30) / sp; c(X, GY - 70 - 160 * ez(t / .9) - 44); }
        for (let j = 1; j < 5; j++) { const t = j * .1; c(x + 420 + sp * t, GY - 230 + 1050 * t * t - 44); }
        x += 640 + sp * .9;
      }
      else { U.push({x, y: GY - 60, k: q}); x += 170; }
    }
  }
  // a power-up over one jump in every stretch, a spin token in every other one, the B-R-A-X letters on top of the first four stairs
  for (let z = 0; z < NZ; z++) {
    const spots = apex.filter(a => a.z == z).sort(() => Math.random() - .5), put = k => { const a = spots.pop(); if (a) U.push({x: a.x, y: GY - 150, k}); };
    put('mxk'[Math.floor(Math.random() * 3)]); if (z & 1) put('t');
  }
  Z.map((_, z) => stairs.find(s => s.z == z)).filter(Boolean).slice(0, 4).forEach((s, l) => U.push({x: s.x + 470, y: GY - 342, k: 'L', l}));
  let x = -900;
  for (const [a, b, kind] of pits) {
    G.push({a: x, b: a, y: GY}); x = b;
    if (kind == 'crumb') for (let i = 0; i < 3; i++) { const s = {a: a + i * 127, b: a + i * 127 + 123, y: GY, p: 1, k: 'crumb', t: 0}; G.push(s); DY.push(s); }
    else if (kind == 'move') { const s = {a: a + 82, b: a + 248, y: GY - 34, p: 1, k: 'move', a0: a + 82, w: 166, r: 52, ph: a}; G.push(s); DY.push(s); }
    else if (b - a > 300) G.push({a: a + 84, b: a + 250, y: GY - 34, p: 1});
  }
  G.push({a: x, b: 99999, y: GY});
  // open floor gets coin trails until the course holds exactly 1,000
  for (let X = 300; X < END - 40; X += 32) if (!busy.some(([a, b]) => X > a && X < b) && !U.some(u => Math.abs(u.x - X) < 40)) fill.push({x: X, y: GY - 36 - (Math.floor(X / 512) % 3 == 1 ? Math.abs(Math.sin(X / 512 * Math.PI * 2)) * 26 : 0)});
  const need = Math.max(0, COURSE - must.length), m = fill.length;
  for (let i = 0; i < need && i < m; i++) K.push(fill[Math.floor(i * m / Math.min(need, m))]);
  for (let i = 0; K.length + must.length < COURSE; i++) K.push({x: fill[i % m].x, y: fill[i % m].y - 32 * (1 + Math.floor(i / m))});
  K = K.concat(must.slice(0, COURSE));
  // five special coins per stretch: the highest ones, spread out, on routes the runner has to choose (not ramps or pads)
  for (let z = 0; z < NZ; z++) {
    const pick = [];
    for (const k of K.filter(k => zi(k.x) == z && !k.pas && GY - k.y >= 120).sort((a, b) => a.y - b.y)) { if (pick.length >= 5) break; if (pick.every(p => Math.abs(p.x - k.x) > 450)) pick.push(k); }
    for (const k of pick) k.sp = 1;
  }
}

// ---- state -------------------------------------------------------------
// mode: demo (the bot runs), play, win (the end card). screen: select (start screen on top) or run.
let P, mode = 'demo', screen = 'select', attract = false, hero = lineup.player, loss = 10;
let T = 0, pause = false, cam = 0, cy = 0, FX = [], coins = 0, best = 0, shake = 0, seen = -1, card = 0, endT = 0, tm = RUN;
let gift = 0, gT = 0, opened = 0, lost = 0, lossT = 0, flash = 0, lap = 1, SC = null, beaten = [], co = 0;
let B = null;                                   // the boss on his platform: see bossStep
let kos = 0;                                    // bosses knocked out this run
try { best = +localStorage.getItem('braxrun-best') || 0; } catch {}
function reset(m, x = 0) {
  build();
  P = {x, y: GY, vy: 0, on: 1, j: 0, sl: 0, da: 0, cd: 0, inv: 0, hurt: 0, gh: 0, hits: 0, ph: 0, jb: 0, sb: 0};
  mode = m; pause = false; FX = []; coins = 0; seen = -1; endT = 0; tm = RUN * (1 - Math.max(0, x) / END);
  gift = 0; gT = 0; opened = 0; lossT = 0; flash = 0; lap = 1; SC = null; B = null; beaten = []; kos = 0; co = 0; cam = x - 300;
  hero = m == 'demo' && attract ? heroIds[Math.floor(Math.random() * heroIds.length)] : lineup.player;
  loss = LOSS[$('difficulty').value] || 10;
  initExtras(m);
}
// Sound only during a real run: the demo behind the start screen stays quiet.
const cue = n => { if (mode == 'play') ArcadeAudio.effect(n); };
const beep = (f, t = .08, y = 'square', v = .04, f2) => { if (mode == 'play') ArcadeAudio.tone(f, t, y, v * 1.6, f2); };
const sfx = n => { if (mode == 'play') ArcadeAudio.sfx(n); };
const A = {
  jump() {
    if (P.on || P.ct > 0 || P.cl) { P.vy = -760; P.on = 0; P.ct = 0; P.j = 1; P.sl = 0; cue('jump'); beep(260, .14, 'square', .025, 520); puff(6); }
    else if (P.j < 2) { P.vy = hero == 'richard' ? -790 : -650; P.j = 2; P.da = 0; cue('jump'); beep(380, .14, 'square', .03, 760); puff(8); }
    else P.jb = .12;
  },
  slide() { if (P.on) { P.sl = .62; P.da = 0; cue('dodge'); beep(170, .2, 'sawtooth', .02, 80); } else { P.vy = Math.max(P.vy, 620); P.sb = .3; } },
  dash() {
    if (P.cd > 0) return;
    if (X.meter >= METER) { X.meter = 0; X.sup = 1.4; X.supT = 0; P.da = 1.4; P.cd = .75; P.sl = 0; P.vy = 0; shake = .3; flash = .12; cue('blast'); beep(200, .5, 'sawtooth', .05, 1200); pop('SUPER DASH', P.x + 40, P.y - 150, '#7dfff0'); return; }
    P.da = .3; P.cd = hero == 'dominic' ? .38 : .75; P.sl = 0; P.vy = 0; cue('swing'); beep(700, .2, 'sawtooth', .03, 140);
  }
};
const puff = n => { for (let i = 0; i < n; i++) FX.push({x: P.x - 8 + Math.random() * 16, y: P.y - 2, vx: -90 * Math.random() - 20, vy: -70 * Math.random(), l: .45, m: .45, c: Z[zi(P.x)].lip, s: 4}); };
const burst = (x, y, c, n, v = 260, s = 5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.random() * v; FX.push({x, y, vx: Math.cos(a) * q + 90, vy: Math.sin(a) * q - 90, l: .7, m: .7, c, s, g: 700}); } };
// moving hazards meet the runner exactly at their marked spot
const ox = o => { const d = o.x - P.x; return /drone|low|high|car|roll|ram|wave/.test(o.t) ? o.x + d * .6 : o.t == 'toss' && d > 0 ? o.x + 70 * Math.min(1, d / 430) : o.x; };
function box(o) {
  const x = ox(o);
  switch (o.t) {
    case 'box': return [x - 27, GY - 72, 54, 72];
    case 'nose': return [x - 22, GY - 70, 44, 70];
    case 'drone': return [x - 26, GY - 128, 52, 62];
    case 'wall': return [x - 24, -300, 48, GY + 300];
    case 'high': return [x - 32, GY - 104, 64, 34];
    case 'car': return [x - 76, GY - 56, 152, 56];
    case 'low': return [x - 32, GY - 36, 64, 34];
    case 'ram': return [x - 44, GY - 172, 88, 110];
    case 'wave': return [x - 30, GY - 40, 60, 40];
    default: return [x - 25, GY - 44, 50, 44];
  }
}
function hit(fall, half) {
  if (P.inv > 0 && !fall || P.gh > 0 && !fall || endT) return;
  if (X.ride && !fall) { X.ride = 0; P.inv = 1.2; shake = .25; cue('break'); burst(P.x, P.y - 10, '#8b93e0', 20, 300, 6); pop('Ride lost', P.x, P.y - 130, '#c9cfff'); return; }
  P.hits++; P.inv = 1.7; P.hurt = .45; P.da = 0; shake = .35; cue(fall ? 'throw' : 'hit'); beep(160, .35, 'sawtooth', .04, 50);
  lost = Math.min(coins, half ? Math.ceil(loss / 2) : loss); lossT = lost ? 1.1 : 0; coins -= lost; burst(P.x, P.y - 60, '#ffc93c', lost + 6);
  if (B) B.laugh = 1.4; if (mode == 'play') ArcadeAudio.voice(hero, 'hurt');
  if (X.streak >= 10) pop('Streak lost', P.x, P.y - 180, '#ff6f8a');
  X.streak = 0; X.clean = 0; X.fast = 0; X.zh[zi(P.x)]++;
}
const saveBest = () => { if (coins > best) { best = coins; try { localStorage.setItem('braxrun-best', best); } catch {} } };
// The demo player: reads the next hazard and answers with the right move.
// botMiss (automated checks only) is the share of hazards it fails to react to.
let botMiss = 0;
function bot() {
  if (BR) { if (BR.cs.some(c => !c.got && c.x > 300 && c.x < 392 && c.y < GY - 70)) bonusJump(); return; }
  if (SC) { const s = SC, h = s.shot; if (s.ph == 'fight' && h && !h.back && (1 - h.u) * h.d <= s.win * .6 && !(botMiss && (h.miss ??= Math.random() < botMiss))) duel('dash'); return; }
  if (X.chest && !X.chest.got && X.chest.x > P.x && X.chest.x - P.x < 170 && P.cd <= 0 && P.on) { A.dash(); return; }
  if (!P.on) { if (P.vy > 330 && P.j < 2 && !P.cl && !G.some(s => P.x + 40 > s.a && P.x < s.b && sy(s, P.x) >= P.y - 4)) A.jump(); return; }
  for (const o of O) {
    const d = o.x - P.x; if (o.dead || d < -20 || d > 150) continue;
    if (botMiss && (o.miss ??= Math.random() < botMiss)) return;
    if (o.t == 'wall') { if (d < 105 && P.da <= 0) A.dash(); }
    else if (/drone|high|ram/.test(o.t)) { if (d < 92 && P.sl <= 0) A.slide(); }
    else if (d < (o.t == 'car' ? .31 : /low|roll|wave/.test(o.t) ? .27 : .29) * P.sp) A.jump();
    return;
  }
  const s = P.on, c = D.find(c => c.d == 'post' && c.a > P.x && c.a - P.x < 74);
  if (c) { A.jump(); return; }
  if (!s.d && s.b && P.x > s.b - 24 && s.y >= GY - 40 && !G.some(q => q != s && q.y >= s.y && q.a <= s.b + 4 && q.b > s.b + 4)) A.jump();
}
function step(dt) {
  T += dt; gT = Math.max(0, gT - dt); lossT = Math.max(0, lossT - dt); flash = Math.max(0, flash - dt);
  if (mode == 'win') { endT += dt; if (opened) opened += dt; endStep(dt); sparks(dt); P.ph += dt; return; }
  common(dt);
  if (BR) { if (mode == 'demo') bot(); bonusStep(dt); return; }
  if (SC) { if (mode == 'demo') bot(); sceneStep(dt); return; }
  // Near the end of his stretch the boss's platform fails and the runner knocks him out. The clock waits.
  if (lap == 1 && !X.finalDone && (beaten[NZ - 1] || P.x > NZ * ZL - 200) && P.x > END - 700 && P.on && !P.on.d) { finalShowdown(); return; }   // after the sixth boss, before the Lab door comes into view
  const zn = zi(P.x), ze = (zn + 1) * ZL;
  if (lap == 1 && !beaten[zn] && P.x > ze - 760 && P.x < ze - 200 && P.on && !P.on.d) {
    showdown(zn); return;
  }
  co -= co * dt * 2.4; tm = Math.max(0, tm - dt); if (mode == 'demo') bot();
  const plain = !(X.padAir || P.on && (P.on.k || P.on.p)), bs = base(P.x) * (1 + (plain ? X.fast : 0));   // a clean runner speeds up, except on the special platforms
  for (const k of ['sl', 'da', 'cd', 'inv', 'hurt', 'gh', 'ct', 'jb', 'sb']) P[k] = Math.max(0, (P[k] || 0) - dt);
  for (const k of ['mag', 'dbl']) X[k] = Math.max(0, X[k] - dt);
  if (X.ride && (X.rideT -= dt) <= 0) { X.ride = 0; pop('Ride over', P.x, P.y - 140, '#c9cfff'); }
  if (X.sup > 0) {                                // a super dash runs on until there is floor under it
    X.supT += dt; X.sup -= dt;
    if (X.sup <= 0 && X.supT < 2.6 && !X.ride && !G.some(s => !s.p && !s.d && P.x > s.a && P.x < s.b)) X.sup = .05;
    if (X.sup > 0) P.da = Math.max(P.da, X.sup); else X.supT = 0;
  }
  X.clean += dt; X.fast = .1 * clamp((X.clean - 4) / 20);
  shake = Math.max(0, shake - dt); card = Math.max(0, card - dt); terrain(dt);
  const ds = P.on && P.on.y2 > P.on.y; P.sp = ds ? Math.min(560, (P.sp || bs) + 520 * dt) : Math.max(bs, (P.sp || bs) - 420 * dt);
  const up = P.on && P.on.y2 < P.on.y, v = P.da > 0 ? 740 : P.hurt > 0 ? 170 : up ? 290 : P.sp, x0 = P.x, y0 = P.y, was = P.on; P.surf = ds && P.da <= 0;
  P.x += v * dt; P.ph += dt * v / 330; P.cl = 0;
  for (const c of D) if (c.d == 'post' || c.d == 'wink') { if (x0 + 14 <= c.a + 1 && P.x + 14 > c.a && P.y > c.y + 4) { P.x = c.a - 14; P.cl = c; } } // face of a device: climb it
  if (P.cl) { P.y -= 300 * dt; P.vy = 0; P.da = 0; P.sl = 0; P.j = 0; P.on = 0; if (P.y <= P.cl.y + 4) { P.y = P.cl.y; P.x = P.cl.a + 2; P.on = P.cl; P.cl = 0; } }
  else {
    if (P.da <= 0 || !was) { if (P.da <= 0) { P.vy += 2100 * dt; P.y += P.vy * dt; } } P.on = 0;
    for (const c of D) if (P.x > c.a + 4 && P.x < c.b - 4 && P.y > sy(c, P.x) + 9 && y0 > sy(c, P.x) + 9) { P.y = sy(c, P.x); P.vy = Math.max(0, P.vy); }
    if (P.vy >= 0) {
      let hs = null, hy = 1e9;
      for (const s of G) if (P.x > s.a - (s.d ? 0 : 8) && P.x < s.b + (s.d ? 0 : 8)) { const q = sy(s, P.x), q0 = sy(s, x0); if (y0 <= q0 + 9 && (P.y >= q || was && q - P.y < 14) && q < hy) { hs = s; hy = q; } }
      if (hs) { P.y = hy; P.vy = 0; P.on = hs; P.j = 0; }
    }
  }
  if (X.ride && !P.on && !P.cl && P.y >= GY && P.vy >= 0) { P.y = GY; P.vy = 0; P.on = RIDE; P.j = 0; }   // the hover ride never lets him fall
  if (P.surf && Math.random() < .7) FX.push({x: P.x - 20, y: P.y - 4, vx: -120 - Math.random() * 160, vy: -40 - Math.random() * 150, l: .4, m: .4, c: Math.random() < .5 ? '#ffd08a' : N, s: 4, g: 500});
  if (!P.on && P.da > 0 && was) P.on = 0; if (was && !P.on && P.vy >= 0) P.ct = .09;
  if (!was && P.on && !P.cw) { X.padAir = 0; puff(5); cue('land'); if (P.jb > 0) A.jump(); else if (P.sb > 0) A.slide(); }
  for (const j of J) if (P.on && !P.on.p && !P.on.d && !j.t && Math.abs(P.x - j.x) < 30) { P.vy = -1060; P.on = 0; P.j = 2; P.sl = P.da = 0; j.t = .3; X.padAir = 1; P.sp = base(P.x); cue('jump'); beep(300, .3, 'square', .04, 1100); burst(j.x, GY - 10, '#39d6c4', 12, 240, 5); }
  if (P.on && P.sl <= 0 && P.da <= 0 && Math.random() < dt * 9) puff(1); if (P.sl > 0 && Math.random() < .6) puff(1);
  if (P.y > H + 140) { const s = G.find(s => !s.p && !s.d && s.a > P.x - 30) || G.at(-1); hit(1); P.x = Math.max(P.x, s.a + 50); P.y = GY - 150; P.vy = 0; P.inv = 2; }
  P.cw = !!P.cl; const h = P.sl > 0 || P.surf ? 44 : 96, bx = P.x - 15, by = P.y - h;
  for (const o of O) {
    if (o.dead) continue; const b = box(o), dust = SKIN[Z[o.z].id].dust;
    if (!o.ps && o.x < P.x - 60) {                                   // got past it: the boss fumes, and a close call pays
      o.ps = 1; if (B) B.mad = .9;
      if (!o.dead && (o.near ?? 99) < 22 && P.gh <= 0 && P.inv <= 0 && !(X.sup > 0)) { X.near++; const n = 5 * (X.dbl > 0 ? 2 : 1); gain(n); pop('Close!  +' + n, P.x, P.y - 140, '#7de8ff'); beep(1500, .12, 'triangle', .04, 2200); }
    }
    if (o.t == 'ram' && !o.hk && o.x - P.x < 430) { o.hk = 1; sfx('ram'); beep(140, .4, 'sawtooth', .025, 460); }
    if (o.t == 'wave' && !o.hk && o.x - P.x < 400) { o.hk = 1; sfx('wave'); beep(90, .3, 'square', .04, 40); shake = Math.max(shake, .12); }
    if (o.t == 'car' && !o.hk && o.x - P.x < 900 && o.x > P.x) { o.hk = 1; beep(392, .16, 'square', .035); setTimeout(() => beep(392, .3, 'square', .035), 210); }
    if (/box|nose/.test(o.t)) { const d = o.x - P.x; o.f = clamp((620 - d) / 230); if (o.f >= 1 && !o.th) { o.th = 1; if (d > 0) shake = .14; } if (o.f < 1) continue; }
    if (bx < b[0] + b[2] && bx + 30 > b[0]) { const gap = Math.max(b[1] - P.y, by - (b[1] + b[3])); if (gap > -1) o.near = Math.min(o.near ?? 99, gap); }
    if (bx < b[0] + b[2] && bx + 30 > b[0] && by < b[1] + b[3] && P.y > b[1] + 3) {
      if (P.da > 0 || P.gh > 0 && o.t != 'wall') { if (P.da > 0) { o.dead = 1; X.smash++; burst(ox(o), GY - 70, dust, 30, 420, 9); shake = .2; cue('heavy'); beep(900, .25, 'triangle', .04, 200); if (B) { B.mad = 1.1; if (o.t == 'ram') B.bump = .7; } } }
      else { hit(); o.dead = 1; burst(ox(o), GY - 60, dust, 16); }
    }
  }
  const mag = X.mag > 0;
  for (const k of K) {
    if (k.got) continue;
    if (k.fly) { k.fly += dt * 3.2; if (k.fly >= 1) takeCoin(k); continue; }
    if (mag && k.x > P.x - 40 && k.x < P.x + 330 && Math.abs(k.y - P.y + 50) < 320) { k.fly = .001; k.fx = k.x; k.fy = k.y; continue; }
    if (Math.abs(k.x - P.x) < 30 && k.y > by - 16 && k.y < P.y + 14) takeCoin(k);
  }
  for (const u of U) if (!u.got && Math.abs(u.x - P.x) < 34 && P.y > u.y - 40 && P.y < u.y + 110) { u.got = 1; pickup(u); }
  bossStep(dt); extrasStep(dt);
  const z = zi(P.x); if (z != seen) { if (seen >= 0) { if (!X.zh[seen]) X.cleanZones++; if (TWO.on && mode == 'play') swapPlayer(); } seen = z; card = 2.6; }
  if (tm <= 0) {
    if (mode == 'demo') reset('demo', attract ? 0 : 420);
    else { mode = 'win'; endT = .01; ArcadeAudio.sync(false); ArcadeAudio.nextTrack(true); ArcadeAudio.intensity?.(3); showSong(); endBegin(); ArcadeAudio.effect(gift ? 'win' : 'draw'); if (gift) { ArcadeAudio.sfx('cheer'); ArcadeAudio.voice(hero, 'win'); } syncUi(); hooks.end?.({coins, gift: !!gift, hero}); }
  }
  // through the Lab door and round again: only missed coins are left, and the bosses are back
  else if (P.x > END + 120 && P.on) { P.x -= END + 120; lap++; flash = .5; seen = -1; FX = []; beaten = []; for (const o of O) { o.dead = o.th = o.f = o.hk = o.ps = 0; o.near = 99; } for (const s of DY) { s.t = 0; if (s.k == 'crumb') s.y = GY; if (s.k == 'lift') s.y = s.y0; } for (const u of U) if (!'mxtkL'.includes(u.k)) u.got = 0; P.y = GY; P.on = G[0]; P.inv = 1; cam = P.x - 300; cue('blast'); beep(300, .5, 'triangle', .07, 900); }
  sparks(dt);
}
// Reaching the goal unlocks the Mystery gift, whether the coin came off the course or from knocking a boss out.
function unlock() {
  if (coins < GOAL || gift || TWO.on) return;
  gift = 1; gT = SC ? 4.8 : 3.2; sfx('gift'); if (mode == 'play') ArcadeAudio.voice(hero, 'gift'); burst(P.x, P.y - 90, '#39d6c4', 40, 420, 6); cue('shield'); beep(520, .7, 'triangle', .08, 1560);
}
// Platforms that move: sliders carry the runner, a lift rises once boarded then settles back, bridge slabs fall away after a touch.
function terrain(dt) {
  for (const s of DY) {
    if (s.k == 'move') { const a = s.a0 + Math.sin(T * 1.8 + s.ph) * s.r; if (P.on === s) P.x += a - s.a; s.a = a; s.b = a + s.w; }
    else if (s.k == 'lift') {
      if (P.on === s && !s.t) { s.t = .001; cue('ledge'); }
      if (s.t) { s.t += dt; s.y = s.y0 + (s.y1 - s.y0) * (s.t < 2.6 ? ez(s.t / .9) : 1 - ez((s.t - 2.6) / .8)); if (s.t > 3.4 && P.on !== s) { s.t = 0; s.y = s.y0; } }
    }
    else if (s.k == 'crumb') { if (P.on === s && !s.t) { s.t = .001; cue('break'); } if (s.t > 0) { s.t += dt; if (s.t > .5 && s.y < 2000) s.y += (s.t - .5) * 2600 * dt; } }
  }
  for (const j of J) j.t = Math.max(0, (j.t || 0) - dt);
}
function sparks(dt) { for (const f of FX) { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.g || 0) * dt; } FX = FX.filter(f => f.l > 0); }

// ---- showdown ----------------------------------------------------------
// At the end of his stretch the boss hovers in for a duel. He hurls things at the runner, and a dash at the right moment bats
// one back at him. Three hits and his platform fails: he drops, and the runner punches him out for KO bonus coins. Five throws
// without three hits and he gets away. A jump dodges a throw without returning it. The clock waits throughout.
// SC.ph is the phase: in (the runner pulls up), fight, out (the knock-out, timed by SC.t) or flee.
const ez = u => { u = clamp(u); return u * u * (3 - 2 * u); }, SP = 4.9, HITS = 3, SHOTS = 5, BAT = {easy: .27, normal: .22, hard: .17};
function showdown(z) {
  SC = {ph: 'in', ft: 0, t: 0, x0: P.x, m: P.x + 90, par: [], f: 0, z, dx: B ? B.x - 938 : 0, dy: B ? B.y - 240 : 0,
    hits: 0, shots: 0, shot: null, cool: .5, swing: 0, cd: 0, bf: BP.idle, bt: 0, oy: 0, ty: 0, need: HITS, max: SHOTS, thr: 0, hitI: -1, hitT: 0, win: (BAT[$('difficulty').value] || BAT.normal) * (hero == 'phil' ? 1.3 : 1)};
  B = null; P.da = P.sl = P.inv = P.hurt = 0; P.vy = 0; P.y = GY; card = gT = 0;
}
// where a throw is, in world units: out along an arc to the runner, or straight back at the boss
function shotAt(s) {
  const h = s.shot, o = s.final ? FIN(h.i) : null, px = s.m + 22, py = GY - 58;
  const bx = o ? o[0] - 34 : s.m + 502, by = o ? o[1] - 62 : 144 + s.oy, tx = o ? o[0] : s.m + 548, ty = o ? o[1] - 50 : 170 + s.oy;
  if (!h.back) return [bx + (px - bx) * h.u, by + (py - by) * h.u - Math.sin(h.u * Math.PI) * h.arc];
  const fx = bx + (px - bx) * h.from, fy = by + (py - by) * h.from - Math.sin(h.from * Math.PI) * h.arc;
  return [fx + (tx - fx) * h.u, fy + (ty - fy) * h.u - Math.sin(h.u * Math.PI) * 30];
}
// a button during the fight: dash swings at the throw, jump hops over it
function duel(n) {
  const s = SC; if (!s || s.ph != 'fight') return;
  if (n == 'jump') { if (P.y >= GY) { P.vy = -700; cue('jump'); beep(260, .14, 'square', .025, 520); } return; }
  if (n != 'dash' || s.cd > 0 || P.hurt > 0) return;
  s.swing = .3; s.cd = .45; cue('swing'); beep(700, .15, 'sawtooth', .03, 140);
  const h = s.shot;
  if (h && !h.back && (1 - h.u) * h.d <= s.win) { X.bats++; h.back = 1; h.from = h.u; h.u = 0; s.cd = .2; shake = .15; cue('hit'); beep(900, .2, 'triangle', .05, 1500); burst(P.x + 30, GY - 60, '#fff', 10, 300, 5); }
}
function sceneStep(dt) {
  const s = SC, say = k => { if (mode == 'play') ArcadeAudio.voice(Z[s.final ? s.thr : s.z].id, k); };
  P.ph += dt; P.surf = 0; P.cl = 0; P.on = P.on || G[0]; s.ft += dt;
  for (const k of ['inv', 'hurt']) P[k] = Math.max(0, P[k] - dt); shake = Math.max(0, shake - dt);
  if (s.ph == 'in') {                                   // the runner pulls up while the boss swings into place
    s.t = Math.min(.45, s.t + dt * SCENE_RATE); P.x = s.x0 + (s.m - s.x0) * (s.t / .45); P.y = GY; co = 0; s.f = s.t < .45 ? Math.floor(P.ph * 13) & 7 : 18;
    if (s.ft > .6) { s.ph = 'fight'; s.ft = 0; say('taunt'); }
  }
  else if (s.ph == 'fight') fight(dt, s, say);
  else if (s.ph == 'flee') { P.y = GY; s.f = 18; s.bf = BP.laugh; if (s.ft > 1.6) { if (!s.final) beaten[s.z] = 2; SC = null; P.sp = base(P.x); P.inv = .6; afterShowdown(s.final ? -1 : s.z); } }
  else if (s.ph == 'fin') finalOut(dt, s);
  else knockOut(dt * SCENE_RATE, s, Z[s.z], say);
  sparks(dt);
}
function fight(dt, s, say) {
  P.x = s.m; co = 0;
  if (P.y < GY || P.vy < 0) { P.vy += 2100 * dt; P.y += P.vy * dt; if (P.y >= GY) { P.y = GY; P.vy = 0; cue('land'); } }
  for (const k of ['swing', 'cd', 'bt', 'hitT']) s[k] = Math.max(0, s[k] - dt);
  s.oy += (s.ty - s.oy) * Math.min(1, 4 * dt);
  s.f = P.hurt > 0 ? 12 : s.swing > 0 ? (s.swing > .2 ? 16 : 17) : P.y < GY ? (P.vy < 60 ? 8 : 9) : 18;
  const h = s.shot;
  if (!h) {
    s.cool -= dt;
    if (s.bt <= 0) s.bf = s.cool < .5 ? BP.wind : Math.floor(T / .6) & 1 ? BP.idle2 : BP.idle;
    if (s.cool <= 0) {                                  // throws alternate between flat and lobbed, and speed up as he takes hits
      const lob = s.shots & 1;
      s.shot = {u: 0, d: (lob ? .95 : .8) - s.hits * (s.final ? .045 : .09) + Math.random() * .08, arc: lob ? 125 : 18, r: Math.random() * 6, i: s.thr};
      s.shots++; s.bf = BP.throw; s.bt = .35; cue('throw'); beep(520, .2, 'sawtooth', .03, 200); say('attack');
    }
    return;
  }
  h.u += dt / (h.back ? .3 : h.d); h.r += dt * (h.back ? -22 : 9);
  if (h.u < 1) return;
  s.shot = null; s.cool = .6;
  const [bx, by] = s.final ? [FIN(h.i)[0], FIN(h.i)[1] - 60] : [s.m + 548, 170 + s.oy];
  if (h.back) {                                         // his own throw comes back and hits him
    s.hits++; s.bf = BP.startled; s.bt = .6; s.hitI = h.i; s.hitT = .6; shake = .3; cue('heavy'); beep(240, .3, 'square', .06, 80);
    burst(bx, by, Z[s.final ? h.i : s.z].lip, 22, 360, 6); burst(bx, by, '#fff', 8, 260, 4);
    s.ty = s.final ? 0 : [0, -46, 52][s.hits % 3];
    if (s.hits >= s.need) { s.ph = s.final ? 'fin' : 'out'; s.t = .3; s.ft = 0; cue('break'); sfx('crash'); beep(220, .4, 'sawtooth', .03, 90); say('panic'); return; }
    say('angry');
  }
  else if (P.y < GY - 50) beep(700, .1, 'triangle', .02);  // hopped over it
  else { P.inv = 0; hit(0, 1); P.inv = .5; s.bf = BP.laugh; s.bt = 1; say('laugh'); }
  if (s.final) s.thr = Math.floor(Math.random() * 6);
  if (s.shots >= s.max) { s.ph = 'flee'; s.ft = 0; s.bf = BP.laugh; say('taunt'); beep(300, .6, 'triangle', .05, 900); }
}
// the knock-out, on the old cutscene's clock: his platform sputters (.3), he falls (.85), sits dazed (1.25), the runner
// dashes in (2.3) and punches (2.95), and he flies off
function knockOut(dt, s, q, say) {
  const a = s.t, t = s.t += dt, at = k => a < k && t >= k; P.y = GY; P.vy = 0; s.oy += (0 - s.oy) * Math.min(1, 5 * dt);
  P.x = s.m + 224 * ez((t - 2.3) / .3); co = s.m - P.x;
  s.f = t < 2.3 ? 18 : t < 2.6 ? 11 : t < 2.95 ? 16 : t < 3.75 ? 17 : 13;
  const bx = s.m + 548, hx = s.m + 300;
  if (t < .85 && Math.random() < .5) burst(bx - 50 + Math.random() * 100, 262, Math.random() < .5 ? '#ffd08a' : q.lip, 2, 200, 4);
  if (at(1.25)) { shake = .4; burst(hx, GY - 6, '#aab2ff', 26, 300, 6); cue('land'); beep(110, .3, 'square', .07, 40); }
  if (at(2.3)) { cue('swing'); beep(500, .25, 'sawtooth', .04, 900); if (mode == 'play') ArcadeAudio.voice(hero, 'punch'); }
  if (at(2.95)) {
    shake = .55; flash = .14; cue('ko'); say('ko'); beep(90, .45, 'square', .08, 35); burst(hx - 26, GY - 92, '#ffc93c', 26, 620, 7); burst(hx - 26, GY - 92, '#fff', 12, 420, 5);
    for (let i = 0; i < 14; i++) s.par.push({x: hx, y: GY - 90, vx: -260 + Math.random() * 760, vy: -260 - Math.random() * 520, r: Math.random() * 6, w: -9 + Math.random() * 18, s: .45 + Math.random() * .4});
    kos++; coins += KO; unlock();
  }
  if (at(3.13)) beep(700, .7, 'triangle', .05, 1800); if (at(4.05)) beep(1900, .15, 'triangle', .05);
  if (t > 3.13) for (const p of s.par) { p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; const g0 = GY - 20 * p.s; if (p.y > g0) { p.y = g0; p.vy *= -.35; p.vx *= .6; p.w *= .4; } }
  if (t >= SP) { beaten[s.z] = 1; SC = null; P.sp = base(P.x); P.inv = .6; afterShowdown(s.z); }
}
const star = (x, y, r, n, c, a = 0) => { const p = []; for (let i = 0; i < n * 2; i++) { const q = i / n * Math.PI + a, k = i & 1 ? r * .52 : r; p.push([x + Math.cos(q) * k, y + Math.sin(q) * k]); } pol(g, p, c); };
function sceneArt() {
  if (SC.final) return finalArt(SC);
  const s = SC, t = s.t, o = s.ph == 'in' ? 1 - ez(s.ft / .5) : 0, X = s.m + 548 - cam + s.dx * o, Y = 240 + s.oy + s.dy * o, hx = s.m + 300 - cam, q = Z[s.z];
  if (s.ph != 'out') {                                 // the duel: he rides his platform; the throw flies between them
    const u = s.ph == 'flee' ? ez(s.ft / 1.5) : 0;
    bossAt(s.z, X + u * 560, Y - u * 280 + Math.sin(T * 1.7) * 5, s.ph == 'in' ? BP.idle : s.bf);
    if (s.ph == 'fight') throwArt(s);
    return;
  }
  // platform: sputters, tips, falls away
  { const u = Math.max(0, t - .85), j = t < .85 ? Math.sin(T * 70) * 4 : 0, y = Y + j + u * u * 1300; if (y < H + 80) { g.save(); g.translate(X, y + 7); g.rotate(Math.min(.9, Math.max(0, t - .55) * 1.1)); R(-66, -12, 132, 24, '#0a0409'); R(-63, -9, 126, 18, q.top); R(-63, -9, 126, 5, T * 18 & 1 ? q.lip : '#3a1526'); g.restore(); } }
  const V = (f, x, y, sc, r = 0) => { g.save(); g.translate(x, y - 80 * sc); g.rotate(r); g.translate(0, 80 * sc); Sprites.villain(g, q.id, f, 0, 0, sc); g.restore(); };
  if (t < .85) V(BP.startled, X + Math.sin(T * 60) * 3, Y, 1);
  else if (t < 1.25) { const u = (t - .85) / .4; V(BP.fall, X + (hx - X) * u, Y + (GY - Y) * u * u, 1, -u * .5); }
  else if (t < 3.13) {
    const j = t >= 2.95 ? Math.sin(T * 120) * 5 : 0; g.globalAlpha = .45; g.fillStyle = '#000'; g.beginPath(); g.ellipse(hx, GY + 4, 52, 7, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    V(t < 2.95 ? BP.dazed : BP.ko, hx + j, GY + 2, 1, t < 1.85 ? -.12 : t < 2.95 ? Math.sin(T * 5) * .05 : .16);
    if (t < 2.95) for (let i = 0; i < 4; i++) { const a = T * 5 + i * TAU / 4; star(hx + Math.cos(a) * 46, GY - 176 + Math.sin(a) * 11, 8, 5, '#ffc93c', T * 3); }
  }
  else { const u = t - 3.13; if (u < .95) V(BP.ko, hx + u * 470, GY - u * 560 + u * u * 120, Math.max(.12, 1 - u * .95), u * 11); else if (u < 1.5) { const k = Math.sin((u - .95) / .55 * Math.PI); star(hx + 446, GY - 425, 34 * k, 4, '#fff', T); star(hx + 446, GY - 425, 18 * k, 4, '#7de8ff', -T); } }
  for (const p of s.par) if (t > 3) junk(s.z, p.x - cam, p.y, p.s, p.r);
}
function sceneFront() {
  const s = SC, t = s.t, hx = s.m + 300 - cam;
  if (lossT > 0 && s.ph == 'fight') { g.globalAlpha = Math.min(1, lossT * 2); Tx('-' + lost, P.x - cam, P.y - 150 - (1.1 - lossT) * 34, 40, '#ff6f8a', 'center'); g.globalAlpha = 1; }
  if (s.ph != 'out') return;
  if (t > 2.95 && t < 3.5) { const k = Math.min(1, (t - 2.95) * 14); g.globalAlpha = Math.min(1, (3.5 - t) * 5); star(hx + 26, GY - 186, 88 * k, 11, '#12060d', .2); star(hx + 26, GY - 186, 79 * k, 11, '#ff4d6a', .2); star(hx + 26, GY - 186, 59 * k, 11, '#ffc93c', .35); Tx('POW!', hx + 26, GY - 186, 54 * k, '#fff', 'center'); g.globalAlpha = 1; }
  if (t > 3 && t < 4.3) { g.globalAlpha = Math.min(1, (4.3 - t) * 3); coinAt(P.x - cam - 34, GY - 150 - (t - 3) * 40, 15); Tx('+' + KO, P.x - cam - 14, GY - 150 - (t - 3) * 40, 40, '#ffe08a'); g.globalAlpha = 1; }
}
const zoomOf = () => SC ? 1 + .2 * ez((SC.t - .55) / .5) * (1 - ez((SC.t - 3.7) / .8)) + (SC.t > 2.95 ? .12 * Math.max(0, 1 - (SC.t - 2.95) * 2.2) : 0) : 1;
function sceneHud() {
  if (SC.final) return finalHud();
  const s = SC, t = s.t, q = Z[s.z], next = Z[s.z + 1], then = next ? 'Next up: ' + next.alias : 'All six faced. Run for the Brax Lab!';
  const e = s.ph == 'out' ? ez((SP - t) / .4) : s.ph == 'in' ? ez(s.ft / .4) : s.ph == 'flee' ? 1 - ez((s.ft - 1.2) / .4) : 1, b = 46 * e; R(0, 0, W, b, '#050208'); R(0, H - b, W, b, '#050208');
  const cap = (a, z, u, v, c) => { if (t > a && t < z) { g.globalAlpha = Math.min(1, (t - a) * 6, (z - t) * 6); Tx(u, W / 2, 96, 66, c, 'center'); Tx(v, W / 2, 142, 30, '#f9ead0', 'center'); g.globalAlpha = 1; } };
  if (s.ph == 'out') { cap(1.35, 2.5, q.alias, q.down, '#fff'); cap(3.55, SP - .1, q.ko, next ? 'Next up: ' + next.alias : 'All six down. Run for the Brax Lab!', '#ffc93c'); return; }
  g.globalAlpha = e; Tx('Showdown: ' + q.alias, W / 2, 23, 34, q.lip, 'center');
  if (s.ph == 'flee') { Tx('He got away!', W / 2, 110, 62, '#fff', 'center'); Tx(then, W / 2, 154, 30, '#f9ead0', 'center'); }
  else {
    Tx('Dash at the right moment to bat it back. Jump to dodge.', W / 2, H - 23, 26, '#f9ead0', 'center');
    for (let i = 0; i < HITS; i++) { const x = W / 2 - 44 + i * 44; g.beginPath(); g.arc(x, 74, 15, 0, TAU); g.fillStyle = '#12060d'; g.fill(); g.beginPath(); g.arc(x, 74, 11, 0, TAU); g.fillStyle = i < s.hits ? '#ffc93c' : '#3a1526'; g.fill(); }
    Tx('Throws left: ' + (SHOTS - s.shots), W / 2, 106, 22, '#c9a98f', 'center');
  }
  g.globalAlpha = 1;
}

// ---- extras ------------------------------------------------------------
// Coin streak multiplier, close calls, speed that builds while clean, magnet, double coins, hover ride, super dash, hero perks,
// three goals per run, B-R-A-X letters, special coins, spin tokens, the runaway chest, the perfect-stretch bonus room, the final
// showdown against all six, high scores with initials, the best run's ghost and two players taking turns.
const METER = 60, LETTERS = 'BRAX', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', RIDE = {a: -1e9, b: 1e9, y: GY, ride: 1};
const GOALS = [
  {text: 'Bat back 6 throws', n: 6, v: () => X.bats},
  {text: 'Knock out 3 bosses', n: 3, v: () => kos},
  {text: 'Finish a stretch without a hit', n: 1, v: () => X.cleanZones},
  {text: 'Find 4 special coins', n: 4, v: () => X.spc},
  {text: 'Dash through 6 hazards', n: 6, v: () => X.smash},
  {text: 'Reach a 60-coin streak', n: 60, v: () => X.bestStreak},
  {text: 'Get 4 close calls', n: 4, v: () => X.near},
  {text: 'Find 2 B-R-A-X letters', n: 2, v: () => X.letters.filter(Boolean).length},
  {text: 'Catch the runaway chest', n: 1, v: () => X.chestGot}
];
let X = {}, E = {}, TWO = {on: 0}, BR = null, GH = null, hiscores = scores();
function initExtras(m) {
  TWO = {on: 0}; BR = null; E = {};
  X = {streak: 0, bestStreak: 0, meter: 0, sup: 0, supT: 0, mag: 0, dbl: 0, ride: 0, rideT: 0, fast: 0, clean: 0, padAir: 0,
    near: 0, bats: 0, smash: 0, spc: 0, spcTotal: 0, letters: [0, 0, 0, 0], tokens: 0, cleanZones: 0, lvl: -1, pop: [], toast: null,
    chest: null, chestZ: 1 + Math.floor(Math.random() * 4), chestAt: 2600 + Math.random() * 2600, chestDone: 0, chestGot: 0,
    zh: Z.map(() => 0), zg: Z.map(() => 0), zc: Z.map(() => 0), finalDone: 0, finalWon: 0, rec: [], recT: 0, goals: pickGoals()};
  for (const k of K) { X.zc[zi(k.x)]++; if (k.sp) X.spcTotal++; }
  GH = m == 'play' ? loadGhost() : null;
}
function pickGoals() { const pool = GOALS.slice(), out = []; while (out.length < 3) out.push({...pool.splice(Math.floor(Math.random() * pool.length), 1)[0], done: 0}); return out; }
// every coin is worth more the longer the runner goes without a hit; double coins doubles it again
const tier = () => X.streak >= 90 ? 3 : X.streak >= 30 ? 2 : 1;
const value = () => tier() * (X.dbl > 0 ? 2 : 1);
const pop = (s, x, y, c = '#ffe08a') => X.pop.push({s, x, y, t: 1.2, c});
function gain(n) { coins += n; unlock(); }
function takeCoin(k) {
  k.got = 1; X.streak++; X.bestStreak = Math.max(X.bestStreak, X.streak); X.zg[zi(k.x)]++;
  X.meter = Math.min(METER, X.meter + (hero == 'linus' ? 1.5 : 1));
  if (k.sp) { X.spc++; const n = 10 * (X.dbl > 0 ? 2 : 1); gain(n); pop('+' + n, k.x, k.y - 24, '#e3a8ff'); burst(k.x, k.y, '#d98cff', 14, 220, 5); beep(1320, .2, 'triangle', .05, 1760); }
  else { gain(value()); burst(k.x, k.y, X.dbl > 0 ? '#ff9ae0' : '#ffe99a', 4, 120, 3); beep(880 + coins % 6 * 70, .07); }
}
function pickup(u) {
  const long = hero == 'edward' ? 2 : 1;
  switch (u.k) {
    case 'm': X.mag = 6 * long; pop('Magnet!', u.x, u.y - 50, '#ff8a6a'); break;
    case 'x': X.dbl = 6 * long; pop('Double coins!', u.x, u.y - 50, '#ff9ae0'); break;
    case 't': X.tokens++; pop('Spin token!', u.x, u.y - 50, '#7dfff0'); break;
    case 'k': X.ride = 1; X.rideT = 25; pop('Hover ride!', u.x, u.y - 50, '#c9cfff'); break;
    case 'L':
      X.letters[u.l] = 1; pop(LETTERS[u.l], u.x, u.y - 50, '#ffc93c');
      if (X.letters.every(Boolean)) { gain(100); X.toast = {s: 'B-R-A-X spelled!  +100', t: 3}; }
      break;
    default: P.gh = hero == 'rob' ? 8 : 5;
  }
  cue('shield'); beep(300, .5, 'triangle', .07, 1200);
}
// runs on every step of play, showdowns and bonus rooms included
function common(dt) {
  for (const p of X.pop) p.t -= dt; if (X.pop.length) X.pop = X.pop.filter(p => p.t > 0);
  if (X.toast && (X.toast.t -= dt) <= 0) X.toast = null;
  if (TWO.flash > 0) TWO.flash -= dt;
  for (const gl of X.goals) if (!gl.done && gl.v() >= gl.n) { gl.done = 1; gain(25); X.toast = {s: 'Goal complete: ' + gl.text + '  +25', t: 3}; cue('shield'); beep(660, .3, 'triangle', .05, 1320); }
}
// runs on steps of the run itself
function extrasStep(dt) {
  chestStep(dt);
  if (mode == 'play' && !TWO.on && (X.recT += dt) >= .1) { X.recT = 0; X.rec.push(Math.round(P.x), Math.round(P.y), poseOf()); }
  const lvl = X.streak >= 90 ? 3 : X.streak >= 30 ? 2 : X.streak >= 10 ? 1 : 0;
  if (lvl != X.lvl && mode == 'play') { X.lvl = lvl; ArcadeAudio.intensity?.(lvl); }
}
// once a run a coin chest runs off ahead; a dash into it bursts it
function chestStep(dt) {
  const c = X.chest;
  if (!c) {
    if (!X.chestDone && lap == 1 && zi(P.x) == X.chestZ && P.x - X.chestZ * ZL > X.chestAt && P.on && !P.on.d) {
      X.chest = {x: P.x + 330, t: 0}; X.chestDone = 1; X.toast = {s: 'A coin chest is getting away! Dash into it!', t: 2.6}; beep(500, .2, 'square', .04, 900);
    }
    return;
  }
  c.t += dt; c.x += base(P.x) * (c.t < 7 ? .9 : 1.9) * dt;
  if (!c.got && P.da > 0 && Math.abs(c.x - P.x) < 75) {
    c.got = 1; X.chestGot = 1; const n = 40 * (X.dbl > 0 ? 2 : 1); gain(n); pop('Jackpot!  +' + n, c.x, GY - 150, '#ffc93c');
    burst(c.x, GY - 40, '#ffc93c', 40, 500, 7); burst(c.x, GY - 40, '#fff', 14, 360, 5); shake = .3; cue('heavy'); beep(988, .4, 'triangle', .06, 1976);
  }
  if (c.got || c.x - P.x > 1100) X.chest = null;
}
// two players: each takes a stretch in turn, with his own coins, streak, meter and knock-outs
function swapPlayer() {
  Object.assign(TWO.p[TWO.cur], {coins, streak: X.streak, meter: X.meter, hits: P.hits, kos});
  TWO.cur ^= 1; const nx = TWO.p[TWO.cur];
  coins = nx.coins; X.streak = nx.streak; X.meter = nx.meter; P.hits = nx.hits; kos = nx.kos; hero = nx.hero;
  X.mag = X.dbl = X.sup = 0; X.ride = 0; P.gh = 0; TWO.flash = 2.4; ArcadeAudio.loadVoice(hero);
}
// a stretch with no hit and nearly every coin taken ends in a bonus room: six seconds of coins and nothing else
function afterShowdown(z) { if (z >= 0 && lap == 1 && !X.zh[z] && X.zg[z] >= .9 * X.zc[z]) bonusStart(z); }
function bonusStart(z) {
  const cs = []; for (let i = 0; i < 44; i++) cs.push({x: W + 60 + i * 46, y: GY - 40 - Math.abs(Math.sin(i * .42)) * 190, got: 0});
  BR = {t: 0, z, cs, n: 0}; P.vy = 0; P.y = GY; P.da = P.sl = 0; P.j = 0; cue('shield'); beep(523, .3, 'triangle', .05, 1046);
}
function bonusJump() { if (P.y >= GY) { P.vy = -760; P.j = 1; cue('jump'); } else if (P.j < 2) { P.vy = hero == 'richard' ? -790 : -650; P.j = 2; cue('jump'); } }
function bonusStep(dt) {
  const b = BR; b.t += dt; P.ph += dt; co -= co * Math.min(1, dt * 4);
  if (P.y < GY || P.vy < 0) { P.vy += 2100 * dt; P.y += P.vy * dt; if (P.y >= GY) { P.y = GY; P.vy = 0; P.j = 0; } }
  const px = P.x - cam;
  for (const c of b.cs) {
    c.x -= 360 * dt;
    if (!c.got && Math.abs(c.x - px) < 28 && c.y > P.y - 112 && c.y < P.y + 14) { c.got = 1; b.n++; gain(2 * value()); beep(1046 + b.n % 5 * 90, .06); burst(c.x + cam, c.y, '#ffe99a', 4, 120, 3); }
  }
  sparks(dt);
  if (b.t > 6.2) { BR = null; P.inv = .6; P.sp = base(P.x); }
}
// the final showdown: just before the Brax Lab door all six come back at once; six hits beats them
const FIN = i => [SC.m + 340 + (i % 3) * 95 + (i >= 3 ? 45 : 0), i >= 3 ? 272 : 150];
function finalShowdown() { X.finalDone = 1; showdown(NZ - 1); Object.assign(SC, {final: 1, need: 6, max: 10, thr: Math.floor(Math.random() * 6)}); }
function finalOut(dt, s) {
  P.y = GY; P.vy = 0; s.f = s.ft < 1 ? 18 : 13;
  if (!s.paid && s.ft > .3) {
    s.paid = 1; X.finalWon = 1; gain(60); flash = .2; shake = .6; cue('ko'); beep(90, .5, 'square', .08, 35);
    for (let i = 0; i < 6; i++) burst(FIN(i)[0], FIN(i)[1] - 50, Z[i].lip, 16, 420, 6);
    if (mode == 'play') ArcadeAudio.voice(hero, 'win');
  }
  if (s.ft > 3) { SC = null; P.sp = base(P.x); P.inv = .6; }
}
function poseOf() {
  if (SC) return SC.f; if (mode == 'win') return 13; if (P.hurt > 0) return 12; if (P.da > 0) return 11; if (P.sl > 0) return 10;
  if (P.cl) return 14 + (Math.floor(T * 8) & 1); if (P.surf) return 10; if (!P.on) return P.vy < 60 ? 8 : 9; return Math.floor(P.ph * 13) & 7;
}
// high scores and the best run's ghost live in this browser, which on the cabinet is its own Chrome profile
function scores() { try { const l = JSON.parse(localStorage.getItem('braxrun-scores')); return Array.isArray(l) ? l : []; } catch { return []; } }
const qualifies = n => n > 0 && (hiscores.length < 10 || n > hiscores[9].s);
function addScore(n, s, h) {
  const e = {n, s, h, t: Date.now()}, l = hiscores.concat(e).sort((a, b) => b.s - a.s).slice(0, 10);
  hiscores = l; try { localStorage.setItem('braxrun-scores', JSON.stringify(l)); } catch {}
  return l.indexOf(e);
}
function loadGhost() { try { const g = JSON.parse(localStorage.getItem('braxrun-ghost')); return g && Array.isArray(g.d) ? g : null; } catch { return null; } }
function saveGhost() {
  if (TWO.on || X.rec.length < 30) return; const old = loadGhost(); if (old && old.s >= coins) return;
  try { localStorage.setItem('braxrun-ghost', JSON.stringify({s: coins, hero, d: X.rec})); } catch {}
}
// the result screen in steps: spin tokens on the slot machine, the Mystery gift, initials for a high score, the table
function endBegin() {
  if (TWO.on) {
    Object.assign(TWO.p[TWO.cur], {coins, streak: X.streak, meter: X.meter, hits: P.hits, kos});
    const w = TWO.p[0].coins >= TWO.p[1].coins ? 0 : 1; E = {ph: 'two', w, score: TWO.p[w].coins, hero: TWO.p[w].hero, at: 0}; return;
  }
  E = {ph: X.tokens ? 'slot' : 'gift', left: X.tokens, reels: [0, 1, 2], res: [0, 1, 2], spin: 0, pay: 0, payT: 0, score: coins, hero, at: 0};
}
function endNext() {
  const ph = E.ph;
  if (ph == 'slot') E.ph = 'gift';
  else if (ph == 'gift' || ph == 'two') {
    if (!TWO.on) { E.score = coins; saveBest(); saveGhost(); }
    E.ph = qualifies(E.score) ? 'name' : 'table'; E.nm = [0, 0, 0]; E.ni = 0; E.nt = 0; E.rank = -1;
  }
  else if (ph == 'name') { E.rank = addScore(E.nm.map(i => ABC[i]).join(''), E.score, E.hero); E.ph = 'table'; }
  else { toSelect(); return; }
  E.at = endT;
}
function endStep(dt) {
  if (E.spin > 0 && (E.spin -= dt) <= 0) payout();
  if (E.payT > 0) E.payT -= dt;
  if (E.ph == 'name' && (E.nt += dt) > 40) endNext();
}
function pull() { E.left--; E.spin = 1.5; E.res = [0, 1, 2].map(() => Math.floor(Math.random() * 5)); cue('swing'); ArcadeAudio.tone(400, .2, 'square', .05, 800); }
function payout() {
  const r = E.res, same = r[0] == r[1] && r[1] == r[2] ? 3 : r[0] == r[1] || r[1] == r[2] || r[0] == r[2] ? 2 : 1, n = same == 3 ? 50 : same == 2 ? 15 : 5;
  E.reels = r.slice(); E.pay = n; E.payT = 1.4; coins += n; unlock();
  ArcadeAudio.effect(same == 3 ? 'win' : 'shield'); ArcadeAudio.tone(same == 3 ? 1046 : 660, .3, 'triangle', .08, same == 3 ? 2093 : 990);
}
function nameKey(k) {
  E.nt = 0;
  if (k == 'up') E.nm[E.ni] = (E.nm[E.ni] + 1) % 26;
  else if (k == 'down') E.nm[E.ni] = (E.nm[E.ni] + 25) % 26;
  else if (k == 'left' || k == 'back') E.ni = Math.max(0, E.ni - 1);
  else if (E.ni < 2) E.ni++;
  else { endNext(); return; }
  ArcadeAudio.tone(660 + E.ni * 110, .05, 'square', .05);
}

// ---- drawing -----------------------------------------------------------
const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, rnd = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
const FONT = '"Jersey 10",Impact,sans-serif';
const Tx = (s, x, y, z, c = '#f9ead0', al = 'left', o = '#12060d') => { g.font = z + 'px ' + FONT; g.textAlign = al; g.textBaseline = 'middle'; if (o) { g.strokeStyle = o; g.lineWidth = Math.max(3, z / 8); g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); };
const LOGO = new Path2D('M31.78 0H0V139H31.78V123.1L47.67 139H83.42L99.3 123.1V55.6L83.42 39.7H47.67L31.78 55.6V0ZM67.5 71.5V107.2H31.8V71.5H67.5Z');
const CO = [...Array(8)].map((_, i) => {
  const c = document.createElement('canvas'); c.width = c.height = 60; const q = c.getContext('2d'), s = Math.max(.14, Math.abs(Math.cos(i / 8 * Math.PI))); q.translate(30, 30); q.scale(s, 1);
  const d = (r, f) => { q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fillStyle = f; q.fill(); }; d(28, '#3b1a05'); d(25, '#e08a12'); d(22, '#ffc93c');
  q.beginPath(); q.arc(0, 0, 18, Math.PI * .8, Math.PI * 1.75); q.strokeStyle = '#fff2b8'; q.lineWidth = 4; q.stroke(); q.scale(.185, .185); q.translate(-50, -74); q.fillStyle = '#6b3404'; q.fill(LOGO, 'evenodd'); return c;
});
const coinAt = (x, y, r = 15, k = 0) => g.drawImage(CO[Math.floor(T * 10 + k) & 7], x - r, y - r, r * 2, r * 2);
const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const q = c.getContext('2d'); q.scale(2, 2); f(q); return c; };
const line = (q, p, c, w, b = 0) => { q.save(); q.strokeStyle = c; q.lineWidth = w; q.lineJoin = 'round'; if (b) { q.shadowColor = '#ff1f48'; q.shadowBlur = b * 2; } q.beginPath(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.stroke(); q.restore(); };
const pol = (q, p, f) => { q.fillStyle = f; q.beginPath(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.fill(); };
const lg = (q, x, y, X, Y, ...s) => { const l = q.createLinearGradient(x, y, X, Y); s.forEach((c, i) => l.addColorStop(i / (s.length - 1), c)); return l; };
// one wall bay: slanted steel frame, three neon tubes with bent ends, light pooling on the plinth
const BAY = sheet(460, 420, q => {
  pol(q, [[60, 0], [400, 0], [400, 300], [440, 400], [20, 400], [60, 300]], lg(q, 0, 0, 0, 400, '#06040b', '#0b0712', '#16060e'));
  const r = q.createRadialGradient(230, 170, 20, 230, 170, 210); r.addColorStop(0, '#7a0f2c66'); r.addColorStop(1, '#7a0f2c00'); q.fillStyle = r; q.fillRect(20, 0, 420, 400);
  pol(q, [[104, 36], [356, 36], [370, 60], [370, 262], [340, 292], [120, 292], [90, 262], [90, 60]], '#050308');
  for (let i = 0; i < 3; i++) { const x = 138 + i * 76, p = [[x + 22, 62], [x, 84], [x, 238], [x + 30, 268]]; line(q, p, '#ff2f55', 7, 16); line(q, p, '#ff6f8a', 4, 6); line(q, p, '#ffd9e0', 1.5); line(q, [[x + 9, 90], [x + 9, 234]], '#7d86d6', 3); }
  for (const m of [1, -1]) { q.save(); if (m < 0) { q.translate(460, 0); q.scale(-1, 1); } pol(q, [[44, 0], [64, 0], [64, 296], [26, 400], [0, 400], [44, 292]], lg(q, 0, 0, 66, 0, '#1a1c38', '#8c95e0', '#23254a')); line(q, [[64, 0], [64, 296], [26, 400]], '#b9c0ff', 1.5); line(q, [[70, 300], [34, 398]], '#4a51a0', 3); q.restore(); }
  pol(q, [[66, 300], [394, 300], [430, 400], [30, 400]], lg(q, 0, 300, 0, 400, '#10101f', '#34386e', '#1b0a16')); line(q, [[34, 397], [426, 397]], '#ff3b5c', 5, 14); line(q, [[34, 397], [426, 397]], '#ffc4ce', 1.5);
});
// One Braxtech room per boss, painted wide and tiled mirrored so it repeats without a seam. Rooms cross-fade at the pillars.
const SCN = Z.map(z => { const i = new Image(); i.src = 'assets/scene/' + z.scene + '.webp'; return i; });
function room(i, a) {
  const im = SCN[i]; if (!im?.naturalWidth || a <= 0) return 0;
  const h = 404, w = h * im.naturalWidth / im.naturalHeight, o = cam * .3, y = 372 + cy * .4 - h;
  g.globalAlpha = a;
  for (let k = Math.floor(o / w) - 1; k * w - o < W; k++) { const x = Math.round(k * w - o); if (k & 1) { g.save(); g.translate(x + w, 0); g.scale(-1, 1); g.drawImage(im, 0, y, w + 1, h); g.restore(); } else g.drawImage(im, x, y, w + 1, h); }
  g.globalAlpha = 1; return 1;
}
function back() {
  const X = W / 2;
  g.fillStyle = lg(g, 0, 0, 0, H, '#0c0c24', '#05040a', '#07050d', '#0a0a1c'); g.fillRect(0, 0, W, H);
  const q = g.createRadialGradient(X, 330, 20, X, 330, 430); q.addColorStop(0, '#2a2f7a88'); q.addColorStop(1, '#2a2f7a00'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = true;
  const row = (par, s, y, sp, a) => { g.globalAlpha = a; const o = cam * par; for (let k = Math.floor(o / sp) - 1; k * sp - o < W + 60; k++) g.drawImage(BAY, k * sp - o, y + cy * par, 460 * s, 420 * s); g.globalAlpha = 1; };
  const zr = zi(P.x), zb = clamp((P.x - ((zr + 1) * ZL - 300)) / 300);
  if (room(zr, 1)) { if (zr + 1 < NZ) room(zr + 1, zb); g.fillStyle = '#07061255'; g.fillRect(0, 0, W, 372); }
  else {
    row(.13, .44, 168, 250, .5); g.fillStyle = '#07061299'; g.fillRect(0, 0, W, 360);
    // ceiling beams running to the vanishing point
    const o1 = cam * .3, c0 = cy * .3; pol(g, [[0, -10], [W, -10], [W, 92 + c0], [X + 260, 150 + c0], [X - 260, 150 + c0], [0, 92 + c0]], lg(g, 0, 0, 0, 150, '#1d1f48', '#0b0a1a'));
    for (let k = Math.floor((o1 - 900) / 150); k * 150 - o1 < W + 900; k++) { const x = k * 150 - o1, xf = X + (x - X) * .5; line(g, [[x, -10], [xf, 150 + c0]], '#04030a', 9); line(g, [[x + 7, -10], [xf + 4, 150 + c0]], '#363b7c', 1.5); if (k % 2) continue; for (const [t, w] of [[.2, 54], [.55, 36], [.85, 24]]) { const bx = x + 75 + (X - x - 75) * .5 * t, by = -10 + (160 + c0) * t; line(g, [[bx - w / 2, by], [bx + w / 2, by]], '#ff6f8a', 3); g.globalAlpha = .25; line(g, [[bx - w / 2, by], [bx + w / 2, by]], '#ff2f55', 11); g.globalAlpha = 1; } }
    row(.36, .82, 42, 470, 1);
  }
  // blue steel floor tiles, with red cracked bays at intervals
  const hz = 366 + cy * .4, fl = GY + 20; pol(g, [[0, hz], [W, hz], [W, H], [0, H]], lg(g, 0, hz, 0, fl, '#191b40', '#5f68b8'));
  const o2 = cam, F = x => X + (x - X) * .46; for (let k = Math.floor((o2 - 700) / 96); k * 96 - o2 < W + 700; k++) { const x = k * 96 - o2; if ((k % 10 + 10) % 10 < 4) pol(g, [[F(x), hz], [F(x + 96), hz], [x + 96, fl], [x, fl]], lg(g, 0, hz, 0, fl, '#1d0610', '#7a1228')); line(g, [[F(x), hz], [x, fl]], '#0a0a1e', 2.5); }
  for (const t of [.16, .42, .74]) R(0, hz + (fl - hz) * t, W, 2, '#0a0a1e');
  const sh = g.createRadialGradient(X, hz + 30, 30, X, hz + 30, 520); sh.addColorStop(0, '#05040a00'); sh.addColorStop(1, '#05040ad8'); g.fillStyle = sh; g.fillRect(0, hz - 4, W, H);
  R(0, hz - 2, W, 3, '#0a0a1e'); g.imageSmoothingEnabled = false;
}
// ---- devices -----------------------------------------------------------
const rr = (q, x, y, w, h, r, f, s, lw = 2) => { q.beginPath(); q.roundRect(x, y, w, h, r); if (f) { q.fillStyle = f; q.fill(); } if (s) { q.strokeStyle = s; q.lineWidth = lw; q.stroke(); } };
const WORD = new Path2D('M31.7788 0H0V139H31.7788V123.114L47.6682 139H83.4193L99.3088 123.114V55.6L83.4193 39.7143H47.6682L31.7788 55.6V0ZM67.53 71.4857V107.229H31.7788V71.4857H67.53ZM188.687 39.7143H168.825L152.935 55.6V39.7143H121.157V139H152.935V71.4857H188.687V39.7143ZM299.912 39.7143H268.134V55.6L252.244 39.7143H216.493L200.604 55.6V123.114L216.493 139H252.244L268.134 123.114V139H299.912V39.7143ZM232.382 107.229V71.4857H268.134V107.229H232.382ZM431 39.7143H395.116L377.241 73.4714H365.589L347.978 39.7143H311.829L338.179 89.3571L311.829 139H347.713L365.589 105.243H377.241L394.852 139H431L404.65 89.3571L431 39.7143Z');
const word = (q, x, y, w, c) => { q.save(); q.translate(x, y); q.scale(w / 431, w / 431); q.fillStyle = c; q.fill(WORD, 'evenodd'); q.restore(); };
const txt = (q, s, x, y, z, c) => { q.font = z + 'px ' + FONT; q.textAlign = 'left'; q.textBaseline = 'middle'; q.fillStyle = c; q.fillText(s, x, y); };
const screw = (q, x, y) => { rr(q, x - 4, y - 4, 8, 8, 4, '#9aa0b4', '#0a0910', 1.5); line(q, [[x - 2, y], [x + 2, y]], '#2a2c38', 1.5); };
const board = (q, x, y, w, h, s) => { for (let i = 0; i < w * h / 260; i++) { const a = x + rnd(i + s) * w, b = y + rnd(i + s + 50) * h, l = 4 + rnd(i + s + 9) * 16; q.fillStyle = ['#4a5068', '#6b7290', '#363b50', '#8a6a3a'][i % 4]; q.fillRect(Math.min(a, x + w - l), Math.min(b, y + h - 5), l, 2 + rnd(i + s + 3) * 5); } };
const DEV = {}, DEF = {slate: [449, 290, '#ff6a45'], brax3: [440, 206, '#7de8ff'], post: [132, 150, '#ffd65a'], wink: [130, 210, '#c6ff00']};
function devices() {
  for (const up of [0, 1]) {
    const A = up ? 187 : 26, B = up ? 26 : 300, S = up ? 158 : 272;
    DEV[up ? 'slateUp' : 'slate'] = sheet(449, 290, q => {
      rr(q, 1.5, 1.5, 446, 287, 15, lg(q, 0, 0, 0, 290, '#6a7086', '#2c2f3c'), '#07060c', 3); rr(q, 12, 12, 425, 266, 8, '#23252f', '#0d0c14', 2);
      rr(q, A, 24, 236, 200, 5, lg(q, 0, 26, 0, 222, '#474c5e', '#2a2d39'), '#0d0c14', 2.5); word(q, A + (up ? 112 : 22), 34, 104, '#dfe4f5'); txt(q, 'open_slate', A + (up ? 112 : 22), 88, 31, '#ff8a68');
      rr(q, S, 40, 18, 46, 8, '#12121a', '#6b7290', 1.5); rr(q, S + 3, 43, 12, 22, 5, '#b4bacb'); rr(q, B, 24, 124, 200, 5, '#14151e', '#4d5266', 2); board(q, B + 8, 32, 108, 184, 3); rr(q, B + 18, 50, 62, 62, 2, '#777e98', '#0d0c14', 2); line(q, [[B + 49, 50], [B + 49, 112]], '#4a5068', 1.5); line(q, [[B + 18, 81], [B + 80, 81]], '#4a5068', 1.5); rr(q, B + 12, 166, 100, 22, 2, '#0f1a2a', '#6b7290', 1.5); txt(q, 'M.2 SSD', B + 30, 177, 17, '#dfe4f5');
      for (const x of [18, 225, 431]) for (const y of [18, 236]) screw(q, x, y);
    });
  }
  DEV.brax3 = sheet(440, 206, q => {
    rr(q, 1.5, 1.5, 437, 203, 30, lg(q, 0, 0, 0, 206, '#62687c', '#262833'), '#07060c', 3); rr(q, 9, 9, 422, 188, 24, '#15161f', '#383c4c', 2);
    rr(q, 22, 22, 120, 164, 16, '#1f222d', '#4d5266', 1.5); board(q, 66, 32, 68, 144, 21); for (const y of [62, 136]) { rr(q, 22, y - 32, 64, 64, 32, '#08080d', '#7b829c', 3); rr(q, 38, y - 16, 32, 32, 16, '#1b2a44', '#3f6fb0', 2); rr(q, 46, y - 9, 8, 8, 4, '#cfe6ff'); }
    rr(q, 154, 24, 222, 158, 8, '#1b1d27', '#4d5266', 2); word(q, 166, 30, 100, '#f4f6ff'); txt(q, 'BraX3', 168, 84, 36, '#7de8ff'); rr(q, 386, 30, 34, 146, 10, '#2a2d39');
  });
  DEV.post = sheet(132, 150, q => {
    rr(q, 1.5, 1.5, 129, 147, 24, lg(q, 0, 0, 0, 150, '#d8d0c4', '#857d78'), '#07060c', 3); rr(q, 9, 9, 114, 132, 18, lg(q, 0, 0, 0, 150, '#b9b0a6', '#8b827c'));
    rr(q, 16, 16, 42, 42, 21, '#14141c', '#efe8dc', 3); rr(q, 27, 27, 20, 20, 10, '#2c5f9c', '#7db4ee', 1.5); rr(q, 66, 26, 8, 8, 4, '#fff3c0'); txt(q, 'Posthuman', 18, 76, 24, '#17141c'); txt(q, '00', 82, 42, 38, '#17141c'); rr(q, 0, 30, 6, 26, 2, '#ffd65a', '#07060c', 1.5);
  });
  DEV.wink = sheet(130, 210, q => {
    rr(q, 1.5, 1.5, 127, 207, 10, lg(q, 0, 0, 130, 0, '#70758a', '#343744'), '#07060c', 3); rr(q, 8, 9, 114, 118, 5, '#06070c', '#4d5266', 1.5); pol(q, [[70, 10], [108, 10], [52, 126], [14, 126]], '#12151f'); word(q, 34, 40, 62, '#d4d9ea'); txt(q, 'Wink', 42, 88, 32, '#c6ff00');
    line(q, [[3, 133], [127, 133]], '#07060c', 2.5); for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { rr(q, 9 + c * 14.2, 139 + r * 16, 12.2, 13, 2, '#1a1c26', '#565c74', 1); if (r < 3) rr(q, 13 + c * 14.2, 143 + r * 16, 4, 4, 0, '#aab0c8'); } rr(q, -2, 34, 7, 34, 1, '#c6ff00', '#07060c', 1.5);
  });
}
function device(s) {
  const x = s.a - cam, w = s.b - s.a; if (x > W + 20 || x + w < -20) return; const d = DEF[s.d], L = s.y2 == null ? w : Math.hypot(w, s.y2 - s.y), an = s.y2 == null ? 0 : Math.atan2(s.y2 - s.y, w);
  g.save(); g.imageSmoothingEnabled = true; g.translate(x, s.y); g.rotate(an); g.drawImage(DEV[s.d == 'slate' && s.y2 < s.y ? 'slateUp' : s.d], 0, 0, L, d[1] * L / d[0]); g.globalAlpha = .3; R(6, -5, L - 12, 9, d[2]); g.globalAlpha = 1; R(6, -1, L - 12, 3.5, d[2]); g.restore(); g.imageSmoothingEnabled = false;
}
// Floating platforms by kind: light colour and label. A plain shelf is a BraX3.
const PLAT = {shelf: ['#7de8ff', 'BraX3'], stair: ['#c6ff00', 'Wink'], move: ['#39d6c4', 'Slide'], lift: ['#ffc93c', 'Lift'], crumb: ['#ff6a45', '']};
function pad(j) {
  const x = j.x - cam; if (x < -60 || x > W + 60) return; const h = 16 - (j.t > 0 ? j.t / .3 * 10 : 0);
  R(x - 32, GY - 5, 64, 9, '#12121a'); for (let i = 0; i < 3; i++) R(x - 14, GY - 5 - h * (i + 1) / 4, 28, 2, '#8b93e0');
  rr(g, x - 30, GY - 10 - h, 60, 9, 3, '#39d6c4', '#07060c', 2); pol(g, [[x - 9, GY - 13 - h], [x, GY - 24 - h], [x + 9, GY - 13 - h]], '#e9fffb');
}
function ground(s) {
  const a = s.a - cam, b = Math.min(s.b - cam, W + 60); if (a > W || b < 0) return; const x = Math.max(a, -60), w = b - x;
  if (s.p) {
    if (s.y > H + 40) return;
    const [c, name] = PLAT[s.k] || PLAT.shelf, crumb = s.k == 'crumb', A = a + (crumb && s.t ? Math.sin(T * 90) * Math.min(3, s.t * 9) : 0);
    rr(g, A - 2, s.y - 1, w + 4, 26, crumb ? 3 : 11, lg(g, 0, s.y, 0, s.y + 24, crumb ? '#9a7b62' : '#777e98', '#23252f'), '#07060c', 3); R(A + 8, s.y, w - 16, 3, c);
    if (crumb) { line(g, [[A + w * .3, s.y + 2], [A + w * .38, s.y + 12], [A + w * .32, s.y + 23]], '#12060d', 2); line(g, [[A + w * .66, s.y + 2], [A + w * .6, s.y + 10], [A + w * .7, s.y + 23]], '#12060d', 2); return; }
    R(A + 22, s.y + 10, 26, 6, '#12121a'); R(A + 54, s.y + 10, 12, 6, '#12121a'); Tx(name, A + w - 34, s.y + 14, 17, '#e8ecff', 'center');
    for (let i = 0; i < 3; i++) { g.globalAlpha = .6 - i * .18; R(A + w / 2 - 22 + i * 5, s.y + 30 + i * 8, 44 - i * 10, 5, s.k ? c : N); } g.globalAlpha = 1; return;
  }
  R(x, s.y, w, H, '#0a0810'); g.fillStyle = lg(g, 0, s.y, 0, s.y + 110, '#3a0c1a', '#0a0810'); g.fillRect(x, s.y + 22, w, 100);
  R(x, s.y, w, 15, '#3b4080'); R(x, s.y, w, 4, '#b4bcff'); R(x, s.y + 15, w, 7, '#12060d'); g.globalAlpha = .3; R(x, s.y + 13, w, 14, N); g.globalAlpha = 1; R(x, s.y + 18, w, 4, '#ff5d78');
  for (let m = Math.floor((x + cam) / 64); m * 64 - cam < b; m++) { const px = m * 64 - cam, r = rnd(m); if (px < x || px + 52 > b) continue; R(px, s.y + 4, 2, 11, '#14153a'); const X = px + 6, Y = s.y + 44 + r * 18; line(g, [[X, Y], [X + 14, Y - 9], [X + 34, Y - 9], [X + 46, Y + 2], [X + 46, Y + 16]], '#5a1526', 2); if (r > .5) line(g, [[X + 14, Y - 9], [X + 8, Y + 22], [X + 24, Y + 34]], '#3a0f1c', 2); }
  if (a > -60) { R(a - 2, s.y, 5, H, '#ff5d78'); R(a - 1, s.y, 12, 15, '#8b93e0'); } if (s.b - cam < W) R(b - 3, s.y, 5, H, '#ff5d78');
}
function voids() {
  const m = G.filter(s => !s.p && !s.d);
  for (let i = 1; i < m.length; i++) {
    const a = m[i - 1].b - cam, w = m[i].a - m[i - 1].b; if (a > W || a + w < 0) continue; g.fillStyle = lg(g, 0, GY - 8, 0, H, '#05030a00', '#05030a', '#4a0a1c'); g.fillRect(a, GY - 8, w, H);
    for (let k = 0; k < w / 22; k++) { const x = a + k * 22, y = H - 26 - rnd(k + i) * 20; pol(g, [[x, H + 80], [x + 11, y], [x + 22, H + 80]], '#12060d'); line(g, [[x, H + 80], [x + 11, y], [x + 22, H + 80]], N, 1.5); }
  }
}
// ---- hazards -----------------------------------------------------------
// Each boss throws his own things. Atlas items are [cell, width, height] in the signature-shots atlas;
// PrimeTimeBoss's parcels (an invented courier brand) and The Rocket Man's unbranded cars are drawn here.
const IT = {dialog: [6, 34, 23], bsod: [14, 38, 27], tokens: [7, 34, 25], cpu: [8, 32, 25], like: [9, 31, 25], dislike: [10, 31, 25], rocket: [12, 40, 25], brax3: [1, 19, 32]};
const SKIN = {
  bill: {a: IT.dialog, b: IT.bsod, dust: '#8fc0ff'},     // pop-up windows; blue screens for towers
  mark: {a: IT.like, b: IT.dislike, dust: '#aab2ff'},    // likes fly high, dislikes skim low
  sam: {a: IT.tokens, b: IT.tokens, dust: '#7de8d8'},
  jensen: {a: IT.cpu, b: IT.cpu, dust: '#b9ec7a'},
  jeff: {dust: '#d9985a'},
  elon: {dust: '#ff8a5c'}
};
// an atlas item, `h` world units tall, centred on (x, y)
const it = (item, x, y, h, turn = 0, flip = 0) => Sprites.shot(g, item, x, y, h / item[2], T, flip, turn);
const PAR = sheet(64, 52, q => {
  rr(q, 1.5, 1.5, 61, 49, 3, lg(q, 0, 0, 0, 52, '#dda164', '#a9652f'), '#1a0a05', 3); q.fillStyle = '#f0bd82'; q.fillRect(4, 4, 56, 4); q.fillStyle = '#12a596'; q.fillRect(3, 11, 58, 9); q.fillStyle = '#0c7a70'; q.fillRect(3, 18, 58, 2);
  q.strokeStyle = '#3a1a08'; q.lineWidth = 2.4; q.beginPath(); q.arc(46, 35, 8, 0, TAU); q.moveTo(46, 35); q.lineTo(46, 30); q.moveTo(46, 35); q.lineTo(50, 37); q.moveTo(43, 25); q.lineTo(49, 25); q.stroke(); for (const [x, y, w] of [[27, 30, 8], [23, 35, 12], [27, 40, 8]]) { q.fillStyle = '#3a1a08'; q.fillRect(x, y, w, 2.4); }
});
const parcel = (x, y, s = 1, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.imageSmoothingEnabled = true; g.drawImage(PAR, -32 * s, -26 * s, 64 * s, 52 * s); g.font = 12 * s + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('BOXRUSH', 0, -10.3 * s); g.restore(); g.imageSmoothingEnabled = false; };
const CAR = ['#d8283c', '#e9ecf5', '#3f66d8', '#5b6072'].map(c => sheet(128, 50, q => {
  q.beginPath(); q.moveTo(4, 38); q.quadraticCurveTo(2, 26, 16, 23); q.lineTo(36, 19); q.quadraticCurveTo(54, 4, 76, 5); q.quadraticCurveTo(98, 6, 112, 20); q.quadraticCurveTo(126, 22, 124, 38); q.closePath(); q.fillStyle = lg(q, 0, 4, 0, 40, '#ffffff', c, c, '#16121c'); q.fill(); q.strokeStyle = '#07060c'; q.lineWidth = 3; q.stroke();
  pol(q, [[42, 20], [58, 10], [72, 9], [72, 20]], '#10182e'); pol(q, [[76, 9], [92, 12], [104, 20], [76, 20]], '#10182e'); line(q, [[48, 18], [60, 11]], '#8fb4ff', 2); line(q, [[10, 30], [118, 30]], '#00000044', 2); pol(q, [[5, 26], [20, 24], [14, 30], [5, 31]], '#fff8cf'); pol(q, [[116, 24], [124, 25], [124, 31], [114, 29]], '#ff3b4e');
  for (const x of [28, 98]) { rr(q, x - 11, 27, 22, 22, 11, '#0b0a10', '#07060c', 2); rr(q, x - 6, 32, 12, 12, 6, '#b4bacb'); line(q, [[x - 5, 38], [x + 5, 38]], '#3a3e4e', 2); line(q, [[x, 33], [x, 43]], '#3a3e4e', 2); }
}));
const car = (i, x, y, fl, s = 1) => { g.save(); g.translate(x, y); if (fl) g.scale(-1, 1); g.imageSmoothingEnabled = true; g.drawImage(CAR[i & 3], -64 * s, -48 * s, 128 * s, 50 * s); g.restore(); g.imageSmoothingEnabled = false; };
// what flies out of a boss when he is knocked out
const junk = (z, x, y, s, r) => { const k = SKIN[Z[z].id]; if (k.a) it(k.a, x, y, 46 * s, r); else if (Z[z].id == 'elon') it(IT.rocket, x, y, 40 * s, r); else parcel(x, y, s, r); };
function giftBox(x, y, s, o = 0, off = 0) {
  g.save(); g.translate(x, y); g.scale(s, s); const c = off ? ['#3a3444', '#5a5266', '#6f667c'] : ['#8e1d43', '#ffc93c', '#d23a66'];
  if (o) for (let i = 0; i < 10; i++) { g.save(); g.rotate(i / 10 * TAU + T * .5); g.globalAlpha = .35 * Math.min(1, o * 2); pol(g, [[0, 0], [-7, -68], [7, -68]], '#ffe99a'); g.restore(); }
  rr(g, -30, -18, 60, 44, 3, lg(g, 0, -18, 0, 26, c[2], c[0]), '#12060d', 3); R(-6, -18, 12, 44, c[1]); const l = Math.min(1, o * 2); g.translate(l * 34, -l * 34); g.rotate(l * .7); rr(g, -34, -32, 68, 16, 3, c[2], '#12060d', 3); R(-6, -31, 12, 14, c[1]); g.strokeStyle = c[1]; g.lineWidth = 5; g.beginPath(); g.ellipse(-11, -39, 10, 6, .5, 0, TAU); g.ellipse(11, -39, 10, 6, -.5, 0, TAU); g.stroke(); g.restore();
}
const alertAt = (x, y) => { if (T * 8 & 1) { R(x - 19, y - 19, 38, 38, '#12060d'); R(x - 16, y - 16, 32, 32, '#ff3b4e'); Tx('!', x, y, 34, '#fff', 'center', 0); } };
const flame = (x, y, s, b) => { for (let j = 0; j < 8; j++) { g.globalAlpha = .55 - j * .065; R(x + s * j * 13, y - 5 - j + b * .3, 13, 10 + j * 2, j < 2 ? '#ffe08a' : '#ff7a3c'); } g.globalAlpha = 1; };
const streak = (x, y, c) => { for (let j = 0; j < 5; j++) { g.globalAlpha = .5 - j * .09; R(x + j * 15, y - 8 + j * 1.5 + Math.sin(T * 30 + j) * 2, 12, 16 - j * 3, c); } g.globalAlpha = 1; };
// oncoming cars announce themselves: light spills in from the right, flashes twice, then grows until the car arrives
const CS = 1.5, glow = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r * 3); q.addColorStop(0, '#fffdf0'); q.addColorStop(.16, '#fff3b8'); q.addColorStop(.4, '#ffe99a66'); q.addColorStop(1, '#ffe99a00'); g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); g.restore(); };
function beams(o, d) {
  const X = ox(o) - cam - 58 * CS, on = X < W + 4, x = Math.min(X, W + 4), y = GY - 21 * CS, u = Math.min(1, (920 - d) / 420), wink = on || d < 700 || (d > 860 ? 1 : d > 820 ? .15 : d > 770 ? 1 : .15), a = (on ? .75 : .25 + .6 * u) * wink, L = 180 + 300 * u;
  const q = g.createLinearGradient(x, 0, x - L, 0); q.addColorStop(0, '#fff6cc'); q.addColorStop(.35, '#ffeaa088'); q.addColorStop(1, '#ffeaa000'); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * .6; pol(g, [[x, y - 7], [x - L, y - 62 - 30 * u], [x - L, GY + 12], [x, GY - 4]], q); g.globalAlpha = a * .5; pol(g, [[x, GY - 2], [x - L, GY - 2], [x - L * .9, GY + 16], [x, GY + 16]], q); g.restore(); if (!on) glow(W + 2, y, 40 + 46 * u, a);
}
function ob(o) {
  const d = o.x - P.x, id = Z[o.z].id, k = SKIN[id];
  if (o.t == 'car' && d > 0 && d < 920 && !o.dead) beams(o, d);
  if (/high|low/.test(o.t) && d > 400 && d < 640) alertAt(W - 33, o.t == 'high' ? GY - 87 : GY - 26);
  if (o.t == 'ram' && d > 430 && d < 760) alertAt(W - 33, GY - 112);
  const x = ox(o) - cam; if (x < -150 || x > W + 150 || o.dead) return; const bob = Math.sin(T * 6 + o.s) * 4;
  switch (o.t) {
    case 'box': case 'nose': {
      const f = o.f || 0, dy = -(1 - f * f) * 480;
      if (f < 1) { g.globalAlpha = .25 + f * .4; g.fillStyle = o.t == 'nose' ? '#ff3b4e' : '#000'; g.beginPath(); g.ellipse(x, GY + 3, 46 * f + 8, 6, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
      if (o.t == 'box') { if (k.a) { it(k.a, x, GY - 21 + dy, 42); it(k.a, x + 3, GY - 59 + dy, 34, .05); } else { parcel(x, GY - 20 + dy, .84); parcel(x + 3, GY - 57 + dy, .66, .05); } }
      else {
        g.save(); g.translate(x, GY - 36 + dy); g.rotate(Math.PI / 2 + .12); Sprites.shot(g, k.b || IT.rocket, 0, 0, 2.1, T); g.restore();
        if (f < 1) for (let j = 0; j < 6; j++) { g.globalAlpha = .5 - j * .08; R(x - 8, GY - 84 + dy - j * 13, 16, 12, j < 2 ? '#ffe08a' : '#ff7a3c'); } else for (let j = 0; j < 4; j++) { g.globalAlpha = .3 - j * .06; R(x - 10 + Math.sin(T * 3 + j) * 6, GY - 92 - j * 16 - (T * 30 % 16), 20, 12, '#9aa0b4'); } g.globalAlpha = 1;
      }
      break;
    }
    case 'toss': {
      const u = 1 - clamp(d / 430), v = Math.min(1, u / .72), y = u < .72 ? 165 + (GY - 25 - 165) * v - Math.sin(v * Math.PI) * 95 * (1 - v * .4) : GY - 25 - Math.abs(Math.sin((u - .72) / .28 * Math.PI * 2)) * 16 * (1 - u);
      if (d > 450) break; g.globalAlpha = .4; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, GY + 3, 14 + 22 * v, 5, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      const turn = u >= 1 ? 0 : -u * 9.42; if (k.a) it(k.a, x, y + 3, 42, turn); else parcel(x, y, .86, turn); break;
    }
    case 'roll': { const y = GY - 25 - Math.abs(Math.sin(x * .045)) * 7, turn = (x + cam) * .035; if (k.b) it(k.b, x, y + 3, 42, turn); else parcel(x, y, .8, turn); break; }
    case 'drone': {
      const y = GY - 118 + bob * .6; for (const s of [-1, 1]) { R(x + s * 25 - 2, y - 12, 4, 10, '#8b93e0'); g.globalAlpha = .55; R(x + s * 25 - 17 + (T * 30 & 1) * 4, y - 15, 34, 3, '#dfe4f5'); g.globalAlpha = 1; }
      rr(g, x - 30, y - 6, 60, 10, 5, '#4d5266', '#07060c', 2); R(x - 4, y - 3, 8, 4, '#ff3b4e'); line(g, [[x - 14, y + 4], [x - 14, y + 16]], '#8b93e0', 2); line(g, [[x + 14, y + 4], [x + 14, y + 16]], '#8b93e0', 2);
      if (k.a) it(k.a, x, y + 32, 34); else parcel(x, y + 32, .72); break;
    }
    case 'wall':
      if (id == 'elon') for (let i = 0; i < 8; i++) car(i + o.s, x + (i % 2 ? 5 : -5), GY - i * 44, i & 1, .94);
      else if (k.a) for (let i = 0; i < 10; i++) it(id == 'mark' && i & 1 ? k.a : k.b, x + (i % 3 - 1) * 5, GY - 23 - i * 46, 46, (i % 3 - 1) * .03);
      else for (let i = 0; i < 10; i++) parcel(x + (i % 3 - 1) * 5, GY - 25 - i * 47, .95, (i % 3 - 1) * .03);
      Tx('Dash', x, GY - 205, 40, '#ffc93c', 'center'); break;
    case 'high': case 'low': {
      const y = o.t == 'high' ? GY - 87 : GY - 21;
      if (id == 'elon') { flame(x + 38, y, 1, bob); Sprites.shot(g, IT.rocket, x, y, 1.8, T, 1); }
      else { const item = o.t == 'high' ? k.a : k.b; streak(x + 34, y, k.dust); it(item, x, y + bob * .3, 40, 0, 1); }
      break;
    }
    case 'car': car(o.s, x, GY + bob * .2, 0, CS); glow(x - 58 * CS, GY - 21 * CS, 30, 1); break;
    case 'ram': streak(x + 60, GY - 120, k.dust); streak(x + 70, GY - 90, k.dust); bossAt(o.z, x, GY - 62, BP.charge); break;
    case 'wave': {
      const c = Z[o.z].lip;
      for (let i = 0; i < 3; i++) { g.globalAlpha = .95 - i * .28; g.strokeStyle = i ? c : '#fff'; g.lineWidth = 8 - i * 2; g.beginPath(); g.arc(x + 6 + i * 15, GY, 36 - i * 4, Math.PI, Math.PI * 1.62); g.stroke(); }
      g.globalAlpha = 1; for (let j = 0; j < 5; j++) R(x - 6 + j * 13, GY - 5 - (T * 60 + j * 9) % 26, 4, 4, j & 1 ? '#fff' : c); streak(x + 34, GY - 12, c);
    }
  }
}
// ---- the boss on his platform ------------------------------------------
// He patrols in his own pattern, flies to a spot that suits the next hazard, acts it out, and reacts to how the runner does.
// B holds his place on screen (feet), his pose and his mood. A ram is the boss himself: then the hazard draws him.
const BP = Sprites.bossPose;
// Idle flight per boss: home x, home y, sway x, sway y, and how fast he sways each way.
const FLY = {bill: [800, 212, 70, 30, .7, 1.3], mark: [690, 200, 180, 26, .55, 1.9], sam: [760, 205, 105, 55, 1, 1], jensen: [812, 190, 58, 66, 2.3, 1.7], jeff: [822, 214, 46, 90, .5, 1.1], elon: [600, 186, 290, 52, .45, 1.6]};
const bark = kind => { if (mode == 'play' && B) ArcadeAudio.voice?.(Z[B.z].id, kind); };
function bossStep(dt) {
  const z = zi(P.x), q = Z[z], lx = P.x - z * ZL;
  if (beaten[z] || lx < 20 || P.x > NZ * ZL) { B = null; return; }
  if (!B || B.z != z) { B = {z, x: W + 160, y: 200, f: 0, laugh: 0, mad: 0, bump: 0, ram: 0, said: T + .9}; if (mode == 'play' && Z[z + 1]) ArcadeAudio.loadVoice(Z[z + 1].id); }
  if (B.said && T > B.said) { B.said = 0; bark('intro'); }
  for (const k of ['laugh', 'mad', 'bump']) B[k] = Math.max(0, B[k] - dt);
  const n = O.find(o => o.x > P.x - 40 && !o.dead && o.z == z), d = n ? n.x - P.x : 9999, t = n && d < 780 ? n.t : '', was = B.f;
  if (t == 'ram' && d <= 430) { B.ram = 1; B.x = 300 + d * 1.6; B.y = GY - 62; B.f = BP.charge; return; }
  if (B.ram) {                                    // after the charge: off the left edge, then back in from the right
    if (B.bump > 0) { B.ram = 0; B.x = clamp(B.x, 120, W - 120); }
    else { B.x -= 620 * dt; B.f = BP.charge; if (B.x < -170) { B.ram = 0; B.x = W + 220; B.y = 190; } return; }
  }
  const F = FLY[q.id]; let tx = F[0] + Math.sin(T * F[4] + z) * F[2], ty = F[1] + Math.sin(T * F[5] + z * 2) * F[3], f = Math.floor(T / 1.3) & 1, k = 3.6;
  if (lx > ZL - 1250) { tx = W - 112; ty = 240; f = BP.tired; }                                    // the knock-out scene picks him up here
  else if (t == 'box') { tx = clamp(d + 300, 400, 880); ty = 165; if (d > 330) f = d > 620 ? BP.raise : BP.slam; }
  else if (t == 'nose') { tx = clamp(d + 380, 480, 880); ty = 170; if (d > 300) f = BP.command; }
  else if (t == 'toss') { tx = 850; ty = 236; if (d > 200) f = d > 440 ? BP.wind : BP.throw; }
  else if (t == 'roll' || t == 'low') { tx = 884; ty = GY - 8; if (d > 220) f = d > 430 ? BP.wind : BP.throw; }
  else if (t == 'high') { tx = 884; ty = GY - 8; if (d > 300) f = BP.aim; }
  else if (t == 'drone') { tx = 836; ty = 196; if (d > 150) f = BP.command; }
  else if (t == 'wall') { tx = clamp(d + 470, 520, 860); ty = 200; if (d > 120) f = BP.summon; }
  else if (t == 'car') { tx = 800; ty = 150; if (d > 200) f = BP.aim; }
  else if (t == 'wave') { tx = 872; ty = GY - 8; if (d > 170) f = d > 400 ? BP.raise : BP.slam; }
  else if (t == 'ram') { tx = W + 180; ty = GY - 62; f = BP.charge; k = 5; }                          // backs off screen for his run-up
  if (B.bump > 0) { f = BP.startled; ty -= 90; }
  else if (B.laugh > .55) f = BP.laugh;                                                                 // nothing is funnier than a hit
  else if (f < 2) { if (B.laugh > 0) f = B.laugh > .7 ? BP.laugh : BP.taunt; else if (B.mad > 0) f = BP.angry; else if (!t && Math.sin(T * .9 + z) > .9) f = BP.taunt; }
  B.x += (tx - B.x) * Math.min(1, k * dt); B.y += (ty - B.y) * Math.min(1, k * dt); B.f = f;
  if (f != was) { if (f == BP.laugh) bark('laugh'); else if (f == BP.angry) bark('angry'); else if (f == BP.tired) bark('tired'); else if (f == BP.taunt && !B.laugh) bark('taunt'); else if ([BP.wind, BP.raise, BP.aim, BP.command, BP.summon, BP.charge].includes(f)) bark('attack'); }
}
function bossAt(z, x, y, f) {
  const q = Z[z];
  g.save(); g.globalAlpha = .5; const r = g.createRadialGradient(x, y - 60, 10, x, y - 60, 150); r.addColorStop(0, q.lip + '99'); r.addColorStop(1, q.lip + '00'); g.fillStyle = r; g.fillRect(x - 160, y - 220, 320, 320); g.restore();
  Sprites.villain(g, q.id, f, x, y + 2, 1);
  R(x - 66, y - 5, 132, 24, '#0a0409'); R(x - 63, y - 2, 126, 18, q.top); R(x - 63, y - 2, 126, 5, q.lip); R(x - 34, y + 19, 68, 9, '#0a0409'); for (let i = 0; i < 3; i++) { g.globalAlpha = .7 - i * .2; R(x - 26 + i * 3, y + 28 + i * 8 + Math.sin(T * 20 + i) * 2, 52 - i * 6, 7, q.lip); } g.globalAlpha = 1;
}
function boss(z) { if (SC || !B || B.z != z || B.ram) return; bossAt(z, B.x, B.y + Math.sin(T * 1.7) * 5, B.f); }
const pose = (f, x, y) => Sprites.hero(g, hero, f, x, y);
function player() {
  const x = P.x - cam, y = P.y, f = poseOf();
  const gl = g.createRadialGradient(x, y - 55, 10, x, y - 55, 150); gl.addColorStop(0, P.gh > 0 ? '#7dfff055' : '#c9cfff55'); gl.addColorStop(1, '#fff0'); g.fillStyle = gl; g.fillRect(x - 160, y - 210, 320, 320);
  const s = G.filter(s => P.x > s.a && P.x < s.b && sy(s, P.x) >= P.y - 3).sort((a, b) => sy(a, P.x) - sy(b, P.x))[0]; if (s && !P.surf && !P.cl) { const Y = sy(s, P.x); g.globalAlpha = .45; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, Y + 4, Math.max(12, 32 - (Y - y) * .12), 5, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
  if (P.da > 0 || SC && f == 11) for (let i = 3; i; i--) { g.globalAlpha = .13 * (4 - i); pose(11, x - i * 34, y + 1); }
  runnerExtras(x, y);
  g.globalAlpha = P.inv > 0 && P.hurt <= 0 && (T * 14 & 1) ? .35 : P.gh > 0 ? .62 : 1;
  if (P.surf) { g.save(); g.imageSmoothingEnabled = true; g.translate(x, y); g.rotate(Math.atan2(P.on.y2 - P.on.y, P.on.b - P.on.a)); pose(f, 0, -1); g.restore(); g.imageSmoothingEnabled = false; } else pose(f, x, y); g.globalAlpha = 1;
  if (P.gh > 0) { g.strokeStyle = '#7dfff0'; g.lineWidth = 3; g.setLineDash([9, 7]); g.lineDashOffset = -T * 40; g.beginPath(); g.ellipse(x, y - 56, 46, 66, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
}
function hud() {
  const z = zi(P.x);
  const m = value(), gmax = hero == 'rob' ? 8 : 5, pmax = hero == 'edward' ? 12 : 6;
  R(14, 12, 176, 62, '#12060de0'); coinAt(38, 34, 16); Tx(coins, 62, 35, 40, '#ffe08a'); R(22, 57, 134, 9, '#3a1526');
  if (TWO.on) Tx('P' + (TWO.cur + 1), 182, 36, 30, TWO.cur ? '#7de8ff' : '#ffc93c', 'right');
  else { R(22, 57, 134 * Math.min(1, coins / GOAL), 9, gift ? '#39d6c4' : '#ffc93c'); giftBox(170, 56, .36, 0, !gift); if (!gift) Tx('/ ' + GOAL, 180, 36, 20, '#c9a98f', 'right'); }
  // streak and multiplier, the super-dash meter, then whichever timed power-ups are running
  let ry = 78;
  R(14, ry, 176, 24, '#12060dcc'); Tx('Streak ' + X.streak, 22, ry + 12, 20); if (m > 1) Tx('x' + m, 182, ry + 12, 26, X.dbl > 0 ? '#ff7ad9' : '#ffc93c', 'right'); ry += 27;
  const full = X.meter >= METER; R(14, ry, 176, 20, '#12060dcc'); R(18, ry + 4, 168 * Math.min(1, X.meter / METER), 12, full ? (T * 6 & 1 ? '#7dfff0' : '#39d6c4') : '#5b61b0'); Tx(full ? 'Super dash ready' : 'Super dash', 102, ry + 10, 16, full ? '#12060d' : '#fff', 'center', full ? 0 : '#12060d'); ry += 23;
  for (const [t, max, label, c] of [[P.gh, gmax, 'Ghost mode', '#39d6c4'], [X.mag, pmax, 'Magnet', '#ff6a45'], [X.dbl, pmax, 'Double coins', '#ff7ad9'], [X.ride ? X.rideT : 0, 25, 'Hover ride', '#8b93e0']]) if (t > 0) { R(14, ry, 176, 22, '#12060dcc'); R(18, ry + 4, 168 * Math.min(1, t / max), 14, c); Tx(label, 102, ry + 11, 17, '#fff', 'center'); ry += 25; }
  // the course: one segment per boss, lit in his colour as the runner gets through it
  const x0 = 226, w = 560, sw = w / NZ, mx = x0 + w * clamp(P.x / (NZ * ZL)); R(x0 - 4, 26, w + 8, 20, '#12060dcc');
  for (let i = 0; i < NZ; i++) { R(x0 + i * sw + 1, 30, sw - 2, 12, Z[i].top); R(x0 + i * sw + 1, 30, (sw - 2) * clamp(P.x / ZL - i), 12, Z[i].lip); }
  g.save(); g.beginPath(); g.arc(mx, 36, 17, 0, TAU); g.fillStyle = '#12060d'; g.fill(); g.beginPath(); g.arc(mx, 36, 14.5, 0, TAU); g.fillStyle = '#f9ead0'; g.fill(); g.clip(); g.imageSmoothingEnabled = true; const face = Sprites.portraits[hero]; if (face?.naturalWidth) g.drawImage(face, 18, 0, 116, 116, mx - 16, 20, 32, 32); g.restore(); g.imageSmoothingEnabled = false;
  for (let i = 0; i < 4; i++) { const lx = W / 2 - 75 + i * 30; R(lx - 12, 54, 24, 24, X.letters[i] ? '#ffc93c' : '#12060dcc'); Tx(LETTERS[i], lx, 66, 22, X.letters[i] ? '#12060d' : '#6a4658', 'center', 0); }
  if (X.tokens) { tokenAt(W / 2 + 72, 66, 10); Tx('x' + X.tokens, W / 2 + 88, 66, 22, '#7dfff0'); }
  if (lossT > 0 && endT == 0) { g.globalAlpha = Math.min(1, lossT * 2); Tx('-' + lost, P.x - cam, P.y - cy - 150 - (1.1 - lossT) * 34, 40, '#ff6f8a', 'center'); g.globalAlpha = 1; }
  if (flash > 0) { g.globalAlpha = Math.min(1, flash * 1.6); R(0, 0, W, H, '#e9fffb'); g.globalAlpha = 1; }
  const t = Math.ceil(tm), lo = tm <= 10 && mode == 'play'; R(W - 124, 12, 110, 46, lo && (T * 4 & 1) ? '#b3122e' : '#12060de0'); Tx(Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), W - 69, 36, 44, '#fff', 'center');
  if (gT > 0 && endT == 0) { const a = Math.min(1, gT * 2, (3.2 - gT) * 5); g.globalAlpha = a; giftBox(W / 2 - 205, 168 + Math.sin(T * 9) * 4, .95); Tx('Mystery gift unlocked', W / 2 + 10, 160, 50, '#ffc93c', 'center'); g.globalAlpha = 1; }
  else if (card > 0 && endT == 0) { const a = Math.min(1, card * 2, (2.6 - card) * 4); g.globalAlpha = a; Tx(Z[z].alias, W / 2 - 50, 140, 62, '#fff', 'center'); Tx(lap > 1 ? 'Lap ' + lap + ': grab the coins you missed' : Z[z].say, W / 2 - 50, 184, 30, Z[z].lip, 'center'); g.globalAlpha = 1; }
  if (X.toast && !(gT > 0)) { g.globalAlpha = Math.min(1, X.toast.t * 2); R(W / 2 - 280, 212, 560, 40, '#12060dd8'); Tx(X.toast.s, W / 2, 232, 26, '#7dfff0', 'center'); g.globalAlpha = 1; }
  if (TWO.on && TWO.flash > 0) { g.globalAlpha = Math.min(1, TWO.flash * 2); Tx('Player ' + (TWO.cur + 1) + ': ' + roster[hero].name, W / 2, 286, 50, TWO.cur ? '#7de8ff' : '#ffc93c', 'center'); g.globalAlpha = 1; }
  // the run's three goals: big for the first seconds, then small in the corner
  const since = RUN - tm;
  if (mode == 'play' && lap == 1 && since < 4) { g.globalAlpha = Math.min(1, (4 - since) * 2) * .92; R(W / 2 - 230, 222, 460, 90, '#12060d'); g.globalAlpha /= .92; Tx('Goals for this run', W / 2, 240, 24, '#ffc93c', 'center'); X.goals.forEach((gl, i) => Tx(gl.text + '   +25', W / 2, 264 + i * 20, 19, '#f9ead0', 'center')); g.globalAlpha = 1; }
  else if (mode == 'play' || attract) { g.globalAlpha = .9; goalsAt(22, H - 62, 17); g.globalAlpha = 1; }
}
function endCard() {
  R(0, 0, W, H, '#0a0409b0'); const x = W / 2; R(x - 310, 46, 620, 448, '#16070fee'); R(x - 310, 46, 620, 6, gift ? '#39d6c4' : N);
  if (E.ph == 'two') return twoCard(x);
  if (E.ph == 'name' || E.ph == 'table') return scoreCard(x);
  Tx('Time is up', x, 92, 58, '#fff', 'center'); Tx(coins + ' Brax Coins', x, 140, 40, '#ffc93c', 'center');
  const sum = [kos + '/' + NZ + ' bosses', X.spc + '/' + X.spcTotal + ' special coins', 'best streak ' + X.bestStreak]; if (X.finalWon) sum.push('all six beaten');
  Tx(sum.join('   ·   '), x, 176, 20, '#c9a98f', 'center');
  for (let i = 0; i < 4; i++) { const lx = x - 45 + i * 30; R(lx - 12, 194, 24, 24, X.letters[i] ? '#ffc93c' : '#2b0f1d'); Tx(LETTERS[i], lx, 206, 22, X.letters[i] ? '#12060d' : '#6a4658', 'center', 0); }
  goalsAt(x - 190, 240, 19);
  if (E.ph == 'slot') return slotArt(x, 380);
  if (gift) {
    const s = opened ? 0 : Math.sin(T * 22) * (T * 1.2 % 1 < .35 ? 3 : 0); giftBox(x + s, opened ? 378 : 364, opened ? 1.3 : 1.4, opened);
    if (opened > .3) star(x, 330, 30 + Math.sin(T * 6) * 3, 5, '#ffc93c', T);
    Tx(!opened ? 'Mystery gift unlocked' : 'Champion run!', x, 432, 36, '#39d6c4', 'center');
    Tx(!opened ? 'Open it!' : 'Continue', x, 468, 28, '#f9ead0', 'center');
  }
  else { giftBox(x, 364, 1.2, 0, 1); Tx(GOAL - coins + ' more to unlock the Mystery gift', x, 430, 32, '#f9ead0', 'center'); Tx('Continue', x, 468, 28, '#c9a98f', 'center'); }
}
function scene() {
  const z = zi(P.x); cam = P.x - 300 + co; const ty = Math.min(0, (P.y - 300) * .35); cy += (ty - cy) * .08;
  g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false; R(0, 0, W, H, '#0d0710');
  const zo = zoomOf(); if (zo > 1) { g.translate(480, 350); g.scale(zo, zo); g.translate(-480, -350); }
  back();
  g.save(); g.translate(shake ? Math.sin(T * 90) * shake * 18 : 0, -cy + (shake ? Math.cos(T * 70) * shake * 12 : 0));
  boss(z); for (const s of D) device(s); voids(); for (const s of G) if (!s.p && !s.d) ground(s);
  // a pillar marks where one boss's stretch ends and the next begins
  for (let i = 1; i < NZ; i++) { const X = i * ZL - cam; if (X > -80 && X < W + 80) { R(X - 22, -100, 44, GY + 100, '#0a0409'); g.globalAlpha = .3; R(X - 19, -100, 13, GY + 100, Z[i].lip); g.globalAlpha = 1; R(X - 15, -100, 5, GY + 100, Z[i].lip); R(X + 12, -100, 4, GY + 100, '#8b93e0'); } }
  for (const j of J) pad(j); for (const s of G) if (s.p) ground(s);
  const E = END + 120 - cam; if (E < W + 200) { R(E - 74, GY - 210, 148, 210, '#0a0409'); const d = g.createLinearGradient(0, GY - 200, 0, GY); d.addColorStop(0, '#39d6c4'); d.addColorStop(1, '#e9fffb'); g.fillStyle = d; g.fillRect(E - 62, GY - 198, 124, 198); R(E - 84, GY - 252, 168, 46, '#0a0409'); R(E - 80, GY - 248, 160, 38, '#8e1d43'); Tx('Brax Lab', E, GY - 228, 34, '#fff', 'center'); }
  coinsArt();
  for (const u of U) { const x = u.x - cam; if (!u.got && x > -40 && x < W + 40) pickupArt(u, x, u.y + Math.sin(T * 3 + u.x) * 6); }
  if (X.chest) chestArt();
  for (const o of O) ob(o); if (SC) sceneArt(); ghost(); player(); if (SC) sceneFront();
  for (const f of FX) { g.globalAlpha = f.l / f.m; R(f.x - cam - f.s / 2, f.y - f.s / 2, f.s, f.s, f.c); } g.globalAlpha = 1; popsArt(); g.restore();
  for (let i = 0; i < 34; i++) { const s = .3 + rnd(i) * .9, x = ((rnd(i + 50) * 1100 - cam * s * .6 - T * 12) % 1100 + 1100) % 1100 - 60, y = (rnd(i + 90) * H + Math.sin(T * .8 + i) * 18 - T * 8 * s % H + H) % H; g.globalAlpha = .2 + .4 * Math.abs(Math.sin(T + i)); R(x, y, s * 3, s * 3, i % 3 ? N : '#aab2ff'); } g.globalAlpha = 1;
  g.setTransform(2, 0, 0, 2, 0, 0);
  const v = g.createRadialGradient(W / 2, H / 2 - 20, 270, W / 2, H / 2, 620); v.addColorStop(0, '#05020800'); v.addColorStop(1, '#050208e8'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  if (BR) bonusArt(); else if (SC) { sceneHud(); if (flash > 0) { g.globalAlpha = Math.min(1, flash * 3); R(0, 0, W, H, '#fff'); g.globalAlpha = 1; } } else hud();
  if (attract) attractArt();
  if (pause && mode == 'play') R(0, 0, W, H, '#12060d99');
  if (endT > .7) endCard();
}

// ---- extras: drawing ---------------------------------------------------
const tokenAt = (x, y, r) => { g.beginPath(); g.arc(x, y, r + 2, 0, TAU); g.fillStyle = '#12060d'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#39d6c4'; g.fill(); star(x, y, r * .62, 5, '#e9fffb', -Math.PI / 2); };
const magnetAt = (x, y) => {
  g.save(); g.translate(x, y); g.lineCap = 'butt';
  for (const [w, c, e] of [[11, '#12060d', 15], [7, '#ff4d4d', 9]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(-13, e); g.lineTo(-13, -2); g.arc(0, -2, 13, Math.PI, 0); g.lineTo(13, e); g.stroke(); }
  R(-17, 9, 8, 7, '#dfe4f5'); R(9, 9, 8, 7, '#dfe4f5'); g.restore();
};
const crateAt = (x, y) => {
  rr(g, x - 19, y - 17, 38, 32, 3, '#b07a3c', '#12060d', 3); line(g, [[x - 16, y - 14], [x + 16, y + 12]], '#7a4f22', 3); line(g, [[x + 16, y - 14], [x - 16, y + 12]], '#7a4f22', 3);
  for (let i = 0; i < 2; i++) { g.globalAlpha = .7 - i * .25; R(x - 13 + i * 3, y + 19 + i * 6 + Math.sin(T * 20 + i) * 2, 26 - i * 6, 4, '#7de8ff'); } g.globalAlpha = 1;
};
function coinsArt() {
  const halo = X.dbl > 0;
  for (const k of K) {
    if (k.got) continue;
    let x = k.x - cam, y = k.y + Math.sin(T * 3 + k.x) * 3;
    if (k.fly) { const u = ez(k.fly); x = k.fx + (P.x - k.fx) * u - cam; y = k.fy + (P.y - 50 - k.fy) * u; }
    if (x < -30 || x > W + 30) continue;
    if (k.sp) { g.save(); g.shadowColor = '#d98cff'; g.shadowBlur = 18; coinAt(x, y, 21, k.x / 36); g.restore(); g.strokeStyle = '#e3a8ff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 25, 0, TAU); g.stroke(); continue; }
    if (halo) { g.globalAlpha = .4; g.fillStyle = '#ff7ad9'; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.fill(); g.globalAlpha = 1; }
    coinAt(x, y, 15, k.x / 36);
  }
}
function pickupArt(u, x, y) {
  const glow = c => { g.save(); g.shadowColor = c; g.shadowBlur = 26; };
  switch (u.k) {
    case 'm': glow('#ff6a45'); magnetAt(x, y); g.restore(); Tx('Magnet', x, y - 42, 19, '#ff8a6a', 'center'); break;
    case 'x': glow('#ff7ad9'); coinAt(x, y, 18); g.restore(); Tx('x2', x + 22, y - 14, 26, '#ff7ad9', 'center'); Tx('Double coins', x, y - 42, 19, '#ff9ae0', 'center'); break;
    case 't': glow('#39d6c4'); tokenAt(x, y, 16); g.restore(); Tx('Spin token', x, y - 40, 19, '#7dfff0', 'center'); break;
    case 'k': glow('#8b93e0'); crateAt(x, y); g.restore(); Tx('Hover ride', x, y - 44, 19, '#c9cfff', 'center'); break;
    case 'L': glow('#ffc93c'); R(x - 21, y - 21, 42, 42, '#12060d'); R(x - 18, y - 18, 36, 36, '#ffc93c'); g.restore(); Tx(LETTERS[u.l], x, y + 1, 36, '#12060d', 'center', 0); break;
    default: glow('#7dfff0'); Sprites.shot(g, IT.brax3, x, y, 1.7, T); g.restore(); Tx('BraX3', x, y - 44, 20, '#7dfff0', 'center');
  }
}
function chestArt() {
  const c = X.chest, x = c.x - cam, hop = Math.abs(Math.sin(c.t * 14)) * 10, y = GY - 8 - hop; if (x < -80 || x > W + 80) return;
  for (const s of [-1, 1]) { const k = Math.sin(c.t * 14 + (s > 0 ? Math.PI : 0)) * 7; line(g, [[x + s * 11, y - 6], [x + s * 11 + k, y + 6 + hop]], '#12060d', 6); }
  rr(g, x - 27, y - 36, 54, 32, 4, '#8a5a2b', '#12060d', 3); rr(g, x - 29, y - 48, 58, 15, 5, '#a8703a', '#12060d', 3); R(x - 4, y - 48, 8, 44, '#ffc93c'); R(x - 7, y - 31, 14, 9, '#ffe08a');
  R(x + 12, y - 27, 5, 5, '#fff'); R(x + 20, y - 27, 5, 5, '#fff');
  if (c.t < 2.6) Tx('Dash into it!', x, y - 74, 24, '#ffc93c', 'center');
}
function ghost() {
  if (!GH || mode != 'play' || SC || BR) return;
  const i = Math.floor((RUN - tm) / .1) * 3, d = GH.d; if (i + 2 >= d.length) return;
  const gx = d[i] - cam, gy = d[i + 1];
  if (gx > -60 && gx < W + 60) { g.globalAlpha = .3; Sprites.hero(g, GH.hero, d[i + 2], gx, gy); g.globalAlpha = .75; Tx('BEST', gx, gy - 132, 18, '#aab2ff', 'center'); g.globalAlpha = 1; }
  else if (gx >= W + 60) { g.globalAlpha = .75; Tx('Best run is ahead >', W - 16, GY - 190, 20, '#aab2ff', 'right'); g.globalAlpha = 1; }
}
function popsArt() { for (const p of X.pop) { g.globalAlpha = Math.min(1, p.t * 2); Tx(p.s, p.x - cam, p.y - (1.2 - p.t) * 40, 28, p.c, 'center'); } g.globalAlpha = 1; }
// runner extras: hover ride, super-dash glow, speed lines
function runnerExtras(x, y) {
  if (X.sup > 0) { g.save(); g.globalAlpha = .45; const r = g.createRadialGradient(x, y - 50, 10, x, y - 50, 90); r.addColorStop(0, '#7dfff0'); r.addColorStop(1, '#39d6c400'); g.fillStyle = r; g.fillRect(x - 100, y - 150, 200, 200); g.restore(); }
  if (X.fast > .04 && P.on && !SC) { g.globalAlpha = .3; for (let i = 0; i < 3; i++) R(x - 74 - i * 22 - (T * 700 % 24), y - 34 - i * 22, 44, 2, '#e9fffb'); g.globalAlpha = 1; }
  if (X.ride) {
    const yy = y + 2; R(x - 38, yy, 76, 12, '#0a0409'); R(x - 35, yy + 2, 70, 8, '#3b4080'); R(x - 35, yy + 2, 70, 3, '#aab2ff');
    for (let i = 0; i < 2; i++) { g.globalAlpha = .6 - i * .2; R(x - 18 + i * 3, yy + 14 + i * 6 + Math.sin(T * 20 + i) * 2, 36 - i * 6, 5, '#7de8ff'); } g.globalAlpha = 1;
  }
}
function goalsAt(x, y, sz) {
  X.goals.forEach((gl, i) => {
    const yy = y + i * (sz + 5), v = Math.min(gl.v(), gl.n);
    R(x - 2, yy - sz / 2, sz, sz, gl.done ? '#39d6c4' : '#12060dcc'); if (gl.done) Tx('+', x + sz / 2 - 2, yy, sz, '#12060d', 'center', 0);
    Tx(gl.text + (gl.done ? '' : '   ' + v + '/' + gl.n), x + sz + 6, yy, sz, gl.done ? '#7de8ff' : '#f9ead0');
  });
}
function bonusArt() {
  const b = BR; g.globalAlpha = .84; R(0, 0, W, H, '#140a24'); g.globalAlpha = 1;
  for (let i = 0; i < 12; i++) { g.save(); g.translate(W / 2, GY + 30); g.rotate(i / 12 * TAU + T * .3); g.globalAlpha = .08; pol(g, [[0, 0], [-60, -700], [60, -700]], '#ffc93c'); g.restore(); }
  g.globalAlpha = 1; R(0, GY, W, H - GY, '#2a1640'); R(0, GY, W, 4, '#ffc93c');
  for (const c of b.cs) if (!c.got && c.x > -20 && c.x < W + 20) coinAt(c.x, c.y, 15, c.x / 36);
  Sprites.hero(g, hero, P.y < GY ? (P.vy < 60 ? 8 : 9) : Math.floor(P.ph * 13) & 7, P.x - cam, P.y);
  Tx('Bonus room', W / 2, 70, 60, '#ffc93c', 'center'); Tx('A perfect stretch! Grab what you can', W / 2, 114, 26, '#f9ead0', 'center');
  R(W / 2 - 150, 134, 300, 8, '#3a1526'); R(W / 2 - 150, 134, 300 * Math.max(0, 1 - b.t / 6.2), 8, '#ffc93c');
  coinAt(W / 2 - 40, 170, 15); Tx('+' + b.n, W / 2 - 18, 171, 32, '#ffe08a');
}
function table(x, y, n, hi, row) {
  if (!hiscores.length) { Tx('No scores yet', x, y + 40, 26, '#c9a98f', 'center'); return; }
  for (let i = 0; i < Math.min(n, hiscores.length); i++) {
    const e = hiscores[i], yy = y + i * row, c = i == hi ? '#ffc93c' : '#f9ead0', sz = Math.min(30, row - 4);
    if (i == hi) R(x - 230, yy - row / 2 + 1, 460, row - 2, '#5c1230');
    Tx((i + 1) + '.', x - 190, yy, sz, c, 'right'); Tx(e.n, x - 172, yy, sz, c); Tx(roster[e.h]?.name.split(' ')[0] || '', x - 70, yy, sz - 4, '#c9a98f'); Tx(String(e.s), x + 220, yy, sz, c, 'right');
  }
}
function attractArt() {
  const cyc = T % 20;
  if (cyc > 13 && hiscores.length) {
    const a = Math.min(1, (cyc - 13) * 3, (20 - cyc) * 3); g.globalAlpha = a * .95; R(W / 2 - 260, 60, 520, 390, '#12060d'); g.globalAlpha = a;
    Tx('High scores', W / 2, 94, 44, '#ffc93c', 'center'); table(W / 2, 136, 10, -1, 30); g.globalAlpha = 1; return;
  }
  const top = hiscores[0];
  R(W / 2 - 250, 222, 500, 50, '#12060dd8'); Tx(top ? 'Beat ' + top.s + ' Brax Coins' : 'Set the first high score!', W / 2, 247, 38, T * 2 & 1 ? '#ffc93c' : '#fff', 'center');
  if (top) Tx('Best so far: ' + top.n, W / 2, 288, 22, '#f9ead0', 'center');
}
function throwArt(s) {
  const h = s.shot, px = s.m + 22 - cam, py = GY - 58;
  if (h && !h.back) {                                // a ring closes on the runner and turns gold when it is time to swing
    const left = (1 - h.u) * h.d, on = left <= s.win; g.strokeStyle = on ? '#ffc93c' : '#f9ead0'; g.globalAlpha = on ? 1 : .55; g.lineWidth = on ? 5 : 3; g.beginPath(); g.arc(px, py, 26 + left * 150, 0, TAU); g.stroke(); g.globalAlpha = 1;
    if (on) Tx('Dash!', px, py - 92, 36, '#ffc93c', 'center');
  }
  if (h) { const [x, y] = shotAt(s); if (h.back) streak(x - cam + 20, y, '#fff'); junk(s.final ? h.i : s.z, x - cam, y, .95, h.r); }
}
function finalArt(s) {
  const inn = s.ph == 'in' ? 1 - ez(s.ft / .6) : 0, u = s.ph == 'flee' ? ez(s.ft / 1.5) : s.ph == 'fin' ? ez(s.ft / 1.8) : 0;
  for (let i = 0; i < 6; i++) {
    const [fx, fy] = FIN(i), x = fx - cam + inn * 520, y = fy + Math.sin(T * 1.7 + i) * 4;
    if (s.ph == 'fin') { g.save(); g.translate(x + u * (180 + i * 70), y - u * 380 + u * u * 140 - 50); g.rotate(u * (5 + i)); g.translate(0, 50); Sprites.villain(g, Z[i].id, BP.ko, 0, 0, .62 * Math.max(.2, 1 - u * .7)); g.restore(); continue; }
    const X0 = x + u * 600, Y0 = y - u * 260;
    const f = s.hitT > 0 && s.hitI == i ? BP.startled : s.thr == i && s.ph == 'fight' && (s.bt > 0 || s.cool < .5) ? s.bf : s.ph == 'flee' ? BP.laugh : (i + Math.floor(T / .8)) % 4 == 0 ? BP.taunt : BP.idle;
    R(X0 - 44, Y0 - 3, 88, 14, '#0a0409'); R(X0 - 41, Y0, 82, 9, Z[i].top); R(X0 - 41, Y0, 82, 3, Z[i].lip);
    Sprites.villain(g, Z[i].id, f, X0, Y0 + 2, .62);
  }
  if (s.ph == 'fight') throwArt(s);
}
function finalHud() {
  const s = SC, e = s.ph == 'in' ? ez(s.ft / .4) : s.ph == 'fin' ? 1 - ez((s.ft - 2.5) / .5) : s.ph == 'flee' ? 1 - ez((s.ft - 1.2) / .4) : 1, b = 46 * e;
  R(0, 0, W, b, '#050208'); R(0, H - b, W, b, '#050208');
  g.globalAlpha = e; Tx('Final showdown: all six', W / 2, 23, 34, '#ffc93c', 'center');
  if (s.ph == 'fin') { Tx('All six down!', W / 2, 108, 66, '#fff', 'center'); Tx('+60 Brax Coins', W / 2, 154, 32, '#ffc93c', 'center'); }
  else if (s.ph == 'flee') { Tx('They got away!', W / 2, 110, 62, '#fff', 'center'); Tx('Run for the Brax Lab!', W / 2, 154, 30, '#f9ead0', 'center'); }
  else {
    Tx('Bat their throws back. Six hits wins it.', W / 2, H - 23, 26, '#f9ead0', 'center');
    for (let i = 0; i < s.need; i++) { const x = W / 2 - 110 + i * 44; g.beginPath(); g.arc(x, 74, 15, 0, TAU); g.fillStyle = '#12060d'; g.fill(); g.beginPath(); g.arc(x, 74, 11, 0, TAU); g.fillStyle = i < s.hits ? Z[i].lip : '#3a1526'; g.fill(); }
    Tx('Throws left: ' + (s.max - s.shots), W / 2, 106, 22, '#c9a98f', 'center');
  }
  g.globalAlpha = 1;
}
const SYM = ['7', 'B', '$', 'X', 'c'], SYMC = ['#ff4d6a', '#ffc93c', '#39d6c4', '#8f9bff'];
function slotArt(x, y) {
  rr(g, x - 160, y - 64, 320, 116, 10, '#2b0f1d', '#ffc93c', 4);
  for (let i = 0; i < 3; i++) {
    const rx = x - 100 + i * 100, moving = E.spin > [1.0, .55, .1][i], sym = moving ? Math.floor(T * 16 + i * 2) % 5 : E.spin > 0 ? E.res[i] : E.reels[i];
    rr(g, rx - 40, y - 48, 80, 84, 6, '#f9ead0', '#12060d', 3);
    if (SYM[sym] == 'c') coinAt(rx, y - 6, 24); else Tx(SYM[sym], rx, y - 4, 64, SYMC[sym], 'center');
  }
  if (E.payT > 0) Tx('+' + E.pay, x + 205, y - 8, 52, '#ffe08a', 'center');
  Tx('Spin tokens left: ' + E.left, x, y + 72, 24, '#7dfff0', 'center');
  Tx(E.spin > 0 ? '' : E.left > 0 ? 'Pull!' : 'Continue', x, y + 102, 30, '#f9ead0', 'center');
}
function scoreCard(x) {
  if (E.ph == 'name') {
    Tx('New high score!', x, 92, 54, '#ffc93c', 'center'); Tx(E.score + ' Brax Coins', x, 136, 32, '#fff', 'center');
    for (let i = 0; i < 3; i++) {
      const cx = x - 76 + i * 76, on = i == E.ni;
      rr(g, cx - 30, 168, 60, 72, 6, on ? '#8e1d43' : '#2b0f1d', on ? '#ffc93c' : '#5c1230', 3); Tx(ABC[E.nm[i]], cx, 205, 60, '#fff', 'center');
      if (on && T * 3 & 1) { pol(g, [[cx - 11, 162], [cx + 11, 162], [cx, 151]], '#ffc93c'); pol(g, [[cx - 11, 246], [cx + 11, 246], [cx, 257]], '#ffc93c'); }
    }
    Tx('Enter your initials', x, 284, 26, '#c9a98f', 'center'); table(x, 322, 5, -1, 30);
    return;
  }
  Tx('High scores', x, 92, 54, '#ffc93c', 'center'); table(x, 140, 10, E.rank, 30); Tx('Play again?', x, 468, 28, '#f9ead0', 'center');
}
function twoCard(x) {
  const [a, b] = TWO.p;
  Tx('Time is up', x, 92, 58, '#fff', 'center');
  for (let i = 0; i < 2; i++) {
    const p = TWO.p[i], cx = x - 150 + i * 300;
    Tx('Player ' + (i + 1), cx, 150, 34, i ? '#7de8ff' : '#ffc93c', 'center'); Tx(roster[p.hero].name, cx, 184, 24, '#c9a98f', 'center');
    Tx(p.coins + ' coins', cx, 232, 44, '#fff', 'center'); Tx(p.kos + ' bosses knocked out', cx, 268, 22, '#c9a98f', 'center');
  }
  Tx(a.coins == b.coins ? "It's a tie!" : 'Player ' + (E.w + 1) + ' wins!', x, 350, 60, '#ffc93c', 'center');
  Tx('Continue', x, 468, 28, '#f9ead0', 'center');
}

// ---- screens -----------------------------------------------------------
const pausePanel = $('pause-panel');
function syncUi() {
  document.body.dataset.screen = attract ? 'attract' : screen == 'select' ? 'select' : mode == 'play' ? 'play' : 'over';
  pausePanel.hidden = !(pause && mode == 'play');
}
// Back to the start screen: the bot runs behind it as the runner being picked.
function toSelect() { attract = false; screen = 'select'; reset('demo', 420); ArcadeAudio.sync(false); ArcadeAudio.rewind(); ArcadeAudio.intensity?.(3); syncUi(); Menu.open(); }
function start() {
  if (hooks.modal?.()) return;
  ArcadeAudio.start(); attract = false; screen = 'run'; Menu.close(); reset('play'); ArcadeAudio.sync(true); syncUi(); C.focus({preventScroll: true});
  if ($('players')?.value == '2') {               // two players: the second gets another runner, picked at random
    const others = heroIds.filter(h => h != lineup.player), blank = h => ({hero: h, coins: 0, streak: 0, meter: 0, hits: 0, kos: 0});
    TWO = {on: 1, cur: 0, flash: 2.4, p: [blank(lineup.player), blank(others[Math.floor(Math.random() * others.length)])]}; GH = null; ArcadeAudio.loadVoice(TWO.p[1].hero);
  }
  ArcadeAudio.loadVoice(hero); ArcadeAudio.loadVoice(Z[0].id); const who = hero; setTimeout(() => { if (mode == 'play' && hero == who && T < 3) ArcadeAudio.voice(who, 'start'); }, 900);
}
// Attract mode: the start screen steps aside and the bot plays a whole run with a random runner.
function setAttract(on) { if (on == attract) return; if (!on) return toSelect(); attract = true; screen = 'run'; Menu.close(); reset('demo'); syncUi(); }
function toggle() {
  if (mode != 'play') return; pause = !pause; ArcadeAudio.sync(!pause); syncUi();
  if (pause) $('resume').focus({preventScroll: true}); else C.focus({preventScroll: true});
}
// Any button on the end card: open the gift first, then, once it has had a moment on screen, back to the start screen.
function openGift() { if (!gift || opened) return; opened = .01; ArcadeAudio.effect('shield'); ArcadeAudio.tone(400, .6, 'triangle', .1, 1600); }
function endAction() {
  if (endT < 1 || endT - (E.at || 0) < .35) return;
  if (E.ph == 'slot') { if (E.spin > 0) return; if (E.left > 0) pull(); else endNext(); return; }
  if (E.ph == 'gift') { if (gift && !opened) { openGift(); return; } if (opened && opened < .8) return; endNext(); return; }
  if (E.ph == 'name') { nameKey('ok'); return; }
  endNext();
}
function press(n) {
  if (hooks.modal?.() || screen == 'select' || attract) return;
  if (mode == 'play') { if (pause) return; if (BR) { if (n == 'jump') bonusJump(); return; } if (SC) duel(n); else A[n](); }
  else if (mode == 'win') endAction();
}

// Every run gets a song picked at random; Next song in the pause menu, or N, skips to the next one.
const showSong = () => { for (const el of document.querySelectorAll('.song-name')) el.textContent = ArcadeAudio.title; };
function nextSong() { ArcadeAudio.start(); ArcadeAudio.nextTrack(); showSong(); }

// ---- input -------------------------------------------------------------
// Old cabinets are wired for the fighter's keys, so those still work: J jumps, K and I dash, L and U slide.
const KEY = {Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyJ: 'jump', ArrowDown: 'slide', KeyS: 'slide', KeyL: 'slide', KeyU: 'slide', ArrowRight: 'dash', KeyD: 'dash', ShiftLeft: 'dash', KeyK: 'dash', KeyI: 'dash'};
const bindings = {pause: 'KeyP'};
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || hooks.modal?.() || attract) return;
  ArcadeAudio.start();
  if (e.code == 'KeyN' && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); if (!e.repeat) nextSong(); return; }
  if (screen == 'select') { Menu.key(e, $('select')); return; }
  if (mode == 'play' && (e.code == bindings.pause || e.code == 'Escape')) { e.preventDefault(); if (!e.repeat) toggle(); return; }
  if (pause) { Menu.key(e, pausePanel); return; }
  if (mode == 'win' && E.ph == 'name') { const m = {ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyJ: 'ok', Backspace: 'back'}[e.code]; if (m) { e.preventDefault(); if (!e.repeat) nameKey(m); } return; }
  const k = KEY[e.code] || (e.code == 'Enter' && mode == 'win' ? 'jump' : '');
  if (k) { e.preventDefault(); if (!e.repeat) press(k); }
});
addEventListener('keyup', e => { if (e.code == 'Space' && mode == 'play') e.preventDefault(); });
C.onpointerdown = () => { ArcadeAudio.start(); press('jump'); };
$('resume').onclick = toggle; $('quit').onclick = toSelect; $('pause-song').onclick = nextSong; showSong();
document.addEventListener('visibilitychange', () => { if (document.hidden && mode == 'play' && !pause) toggle(); });
// The page is nothing but the game, so it takes the whole screen at the first press a browser will accept.
let wentFull = false;
function goFull() { if (wentFull || document.fullscreenElement || !document.fullscreenEnabled) return; wentFull = true; document.documentElement.requestFullscreen().catch(() => {}); }
addEventListener('keydown', goFull); addEventListener('pointerdown', goFull);
// Game controller: A jump, B slide, X or Y dash, stick and D-pad too, Start to begin or pause.
// On the start screen Start begins the run when it is released, so holding it can still open the staff menu.
let padWas = {}, startDown = 0;
function pollPad() {
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (!pad || hooks.modal?.() || attract) { padWas = {}; startDown = 0; return; }
  const b = n => !!pad.buttons[n]?.pressed, ax = pad.axes;
  const now = {a: b(0), b: b(1), x: b(2) || b(3) || b(5) || b(7), lb: b(4) || b(6), up: b(12) || ax[1] < -.55, down: b(13) || ax[1] > .55, left: b(14) || ax[0] < -.55, right: b(15) || ax[0] > .55, start: b(9)};
  const tap = k => now[k] && !padWas[k], menu = screen == 'select' ? $('select') : pause ? pausePanel : null;
  if (Object.keys(now).some(tap)) ArcadeAudio.start();
  if (menu) {
    for (const [k, d] of [['up', [0, -1]], ['down', [0, 1]], ['left', [-1, 0]], ['right', [1, 0]]]) if (tap(k)) Menu.move(menu, ...d);
    if (tap('a')) Menu.confirm(menu);
    if (pause && (tap('start') || tap('b'))) toggle();
    if (screen == 'select') { if (tap('start')) startDown = performance.now(); if (!now.start && padWas.start && startDown && performance.now() - startDown < 700) Menu.go(); }
  }
  else if (mode == 'play') { if (tap('start')) toggle(); if (tap('a') || tap('up')) press('jump'); if (tap('b') || tap('down') || tap('lb')) press('slide'); if (tap('x') || tap('right')) press('dash'); }
  else if (mode == 'win') {
    if (E.ph == 'name') { for (const k of ['up', 'down', 'left', 'right']) if (tap(k)) nameKey(k); if (tap('a') || tap('x') || tap('start')) nameKey('ok'); if (tap('b')) nameKey('back'); }
    else if (['a', 'b', 'x', 'start'].some(tap)) endAction();
  }
  padWas = now;
}

// ---- go ----------------------------------------------------------------
Menu.onStart = start;
Menu.onHero = id => { if (mode == 'demo' && !attract) hero = id; };
Promise.all([Sprites.ready, document.fonts.load('30px "Jersey 10"').catch(() => 0)]).then(() => {
  devices(); reset('demo', 420); syncUi(); Menu.open();
  let last = 0, acc = 0;
  const loop = t => {
    if (window.__stop) return;
    const d = Math.min(.05, (t - last) / 1000 || 0); last = t; pollPad();
    if (!pause && !(still && mode == 'demo')) { acc += d; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
    scene(); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});

return {
  start, toSelect, attract: setAttract, hooks, bindings,
  clearScores() { hiscores = []; GH = null; try { localStorage.removeItem('braxrun-scores'); localStorage.removeItem('braxrun-ghost'); } catch {} },
  playing: () => mode == 'play',
  state: () => attract ? 'attract' : screen == 'select' ? 'select' : mode == 'play' ? 'play' : 'over',
  // Automated checks only: drives the game without a display. Present only when the page is opened with ?test.
  test: !new URLSearchParams(location.search).has('test') ? undefined : {step, scene, reset, bot, A, press, pad: pollPad, get s() { return {x: P.x, y: P.y, hits: P.hits, lap, coins, n: K.length, mode, tm, gift, opened, hero, zone: zi(P.x), beaten: beaten.filter(Boolean).length, kos, scene: !!SC, phase: SC ? SC.ph : '', END, ZL}; }, O: () => O, K: () => K, G: () => G, U: () => U, J: () => J, SC: () => SC, X: () => X, E: () => E, BR: () => BR, TWO: () => TWO, final: () => { finalShowdown(); }, put(c, t) { coins = c; if (c >= GOAL) gift = 1; if (t != null) tm = t; }, set miss(v) { botMiss = v; }, set loss(v) { loss = v; }}
};
})();

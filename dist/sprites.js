'use strict';

// Sprite sheets and how to draw from them.
//   Fighter sheets (assets/roster/<id>-moves.webp): 216 px tiles, 6 columns, feet at (106, 172). Only a hero's fallback now.
//   Boss sheets (assets/boss/<id>.webp): 6 columns x 3 rows of 580 x 450 cells at double size, feet centred on (290, 430).
//   Run sheets (assets/run/<id>-run.webp): 7 columns x 3 rows of 200 x 170 tiles, stored at double size. A hero without one falls back to his fighter sheet.
//   Shots atlas: 40 x 32 cells, 7 columns, two animation frames stacked 96 px apart.
const Sprites = (() => {
  const TAU = Math.PI * 2, tile = 216, columns = 6, anchorX = 106, anchorY = 172;
  const pending = [];
  function image(src) {
    const img = new Image();
    pending.push(new Promise(done => { img.onload = img.onerror = done; }));
    img.src = src;
    return img;
  }
  const fighters = {}, portraits = {}, runSheets = {};
  const bossSheets = {};
  for (const id of heroIds) fighters[id] = image('assets/roster/' + id + '-moves.webp');
  for (const v of villains) bossSheets[v.id] = image('assets/boss/' + v.id + '.webp');
  for (const id of heroIds) runSheets[id] = image('assets/run/' + id + '-run.webp');
  for (const id of heroIds) portraits[id] = image('assets/roster/' + id + '-portrait.webp');
  const shots = image('assets/projectiles/signature-shots.png?v=9');
  const ready = Promise.all(pending);

  // Runner poses: 0-7 run cycle, 8 rise, 9 fall, 10 slide, 11 dash, 12 hurt, 13 win, 14-15 climb, 16 wind-up, 17 punch, 18 stand.
  // For a fighter sheet each pose borrows the nearest fighting frame:
  // step1-4 twice, rise, fall, low, drive, recoil, up, rise, ledge, wind, drive, idle.
  const fighterPose = [1, 2, 3, 4, 1, 2, 3, 4, 5, 6, 15, 13, 9, 14, 5, 10, 11, 13, 0];
  const cell = (q, sheet, index) => q.drawImage(sheet, index % columns * tile, Math.floor(index / columns) * tile, tile, tile, -anchorX, -anchorY, tile, tile);

  // Draws the hero with his feet at (x, y).
  function hero(q, id, pose, x, y, s = 1) {
    const run = runSheets[id];
    if (run?.naturalWidth) {
      // Sheets are drawn at double size (2800 x 1020) so they stay sharp on the 1920 x 1080 canvas; an older 1400 x 510 sheet still works.
      const w = run.naturalWidth / 7, h = run.naturalHeight / 3, smooth = q.imageSmoothingEnabled;
      q.imageSmoothingEnabled = true;
      q.drawImage(run, pose % 7 * w, Math.floor(pose / 7) * h, w, h, Math.round((x - 96 * s) * 2) / 2, Math.round((y + 3 - 160 * s) * 2) / 2, 200 * s, 170 * s);
      q.imageSmoothingEnabled = smooth;
      return;
    }
    const sheet = fighters[id];
    if (!sheet?.naturalWidth) return;
    q.save();
    q.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
    // A fighting stance is upright: lean into the run and bob so it reads as a sprint.
    if (pose < 8) { q.translate(0, -Math.abs(Math.sin(pose / 8 * TAU)) * 3); q.rotate(.1); }
    else if (pose === 10) q.scale(1.06, .8);
    else if (pose === 11) q.rotate(.1);
    q.scale(s, s);
    cell(q, sheet, fighterPose[pose]);
    q.restore();
  }

  // Boss poses, in sheet order. Bosses are drawn facing left, toward the runner; `s` 1 makes him about 160 units tall.
  const bossPose = {idle: 0, idle2: 1, taunt: 2, laugh: 3, wind: 4, throw: 5, angry: 6, command: 7, raise: 8, slam: 9,
    aim: 10, summon: 11, charge: 12, tired: 13, startled: 14, fall: 15, dazed: 16, ko: 17};
  // Draws the boss with his feet at (x, y). The fall and ko poses are airborne: their middle sits 75 units above (x, y).
  function villain(q, id, pose, x, y, s = 1) {
    const sheet = bossSheets[id];
    if (!sheet?.naturalWidth) return;
    const smooth = q.imageSmoothingEnabled;
    q.imageSmoothingEnabled = true;
    q.drawImage(sheet, pose % 6 * 580, Math.floor(pose / 6) * 450, 580, 450, x - 145 * s, y - 215 * s, 290 * s, 225 * s);
    q.imageSmoothingEnabled = smooth;
  }

  // One atlas cell, centred on (x, y). `item` is [cell, width, height]; `time` picks the animation frame.
  function shot(q, item, x, y, s, time, flip, turn) {
    const [index, w, h] = item;
    q.save();
    q.translate(x, y);
    if (turn) q.rotate(turn);
    if (flip) q.scale(-1, 1);
    q.drawImage(shots, index % 7 * 40, Math.floor(index / 7) * 32 + (Math.floor(time * 8) & 1) * 96, w, h, -w * s / 2, -h * s / 2, w * s, h * s);
    q.restore();
  }

  return {ready, hero, villain, shot, portraits, bossPose, hasRunSheet: id => !!runSheets[id]};
})();

'use strict';

const drawBraxScenery = (() => {
  // The logo and transparent rear view are the official Brax storefront assets.
  const source = new URL('assets/brax/', document.currentScript.src);
  const mark = new Image();
  const device = new Image();
  mark.src = new URL('wordmark.svg', source);
  device.src = new URL('brax3.png', source);
  const fixtures = new Map();

  function pixelCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function box(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function label(g, value, x, y, color, size = 9) {
    g.font = 'bold ' + size + 'px monospace';
    g.fillStyle = color;
    g.textBaseline = 'top';
    g.fillText(value, x, y);
  }

  function logo(g, x, y, w, color) {
    const tile = pixelCanvas(w, Math.round(w * 139 / 431));
    const ink = tile.getContext('2d');
    ink.drawImage(mark, 0, 0, tile.width, tile.height);
    ink.globalCompositeOperation = 'source-in';
    box(ink, 0, 0, tile.width, tile.height, color);
    g.drawImage(tile, x, y);
  }

  function phone(g, x, y, height) {
    const smallH = Math.round(height / 1.5);
    const phoneSprite = pixelCanvas(Math.round(smallH * 104 / 288), smallH);
    const ink = phoneSprite.getContext('2d');
    ink.drawImage(device, 122, 36, 104, 288, 0, 0, phoneSprite.width, smallH);
    g.drawImage(phoneSprite, x, y, Math.round(height * 104 / 288), height);
  }

  function pin(g, x, y, edge, glint) {
    box(g, x, y, 4, 4, edge);
    box(g, x + 1, y, 2, 1, glint);
  }

  function desktop(g) {
    // Match the square corners and two-pixel bevels of the illustrated desktop.
    box(g, 4, 5, 151, 92, '#075259');
    box(g, 0, 0, 151, 92, '#063a46');
    box(g, 2, 2, 146, 87, '#ffffbc');
    box(g, 4, 4, 142, 83, '#b8ccae');
    box(g, 5, 5, 140, 13, '#186b87');
    label(g, 'BRAX3.SYS', 9, 7, '#fff3bf');
    box(g, 132, 7, 9, 8, '#d6d89d');
    box(g, 134, 11, 5, 2, '#1d5862');
    box(g, 7, 22, 136, 60, '#306967');
    box(g, 9, 24, 132, 56, '#e8e4ae');
    box(g, 12, 27, 38, 50, '#a7c7a8');
    phone(g, 22, 28, 48);
    logo(g, 57, 34, 72, '#1a5d65');
    label(g, 'BraX3', 58, 61, '#245e68', 11);
  }

  function lab(g) {
    // One of the pinned service sheets on the grid behind the hardware workbench.
    box(g, 3, 5, 147, 104, '#837c5f');
    box(g, 0, 0, 147, 104, '#b9aa81');
    box(g, 2, 1, 142, 100, '#dad0a4');
    const pencil = '#8f9a78';
    for (let x = 9; x < 142; x += 9) box(g, x, 20, 1, 74, '#c6c6a0');
    for (let y = 22; y < 94; y += 9) box(g, 6, y, 134, 1, '#c1c19b');
    box(g, 6, 9, 135, 9, '#6c8065');
    label(g, 'DEVICE ASSEMBLY', 11, 9, '#e6deb9', 8);
    phone(g, 18, 22, 73);
    box(g, 13, 30, 1, 55, pencil);
    box(g, 11, 30, 5, 1, pencil);
    box(g, 11, 84, 5, 1, pencil);
    box(g, 39, 45, 17, 1, pencil);
    box(g, 54, 41, 1, 4, pencil);
    logo(g, 62, 33, 72, '#4b6457');
    label(g, 'BraX3', 64, 62, '#536857', 13);
    box(g, 64, 80, 57, 1, pencil);
    for (const x of [3, 139]) pin(g, x, 3, '#73533c', '#f1d586');
  }

  function rack(g) {
    // A removable backlit nameplate on the upper face of the second rack.
    g.scale(.82, .82);
    box(g, 0, 0, 94, 44, '#0c102f');
    box(g, 1, 1, 92, 40, '#465592');
    box(g, 3, 4, 88, 34, '#202954');
    box(g, 8, 8, 77, 25, '#10223f');
    logo(g, 18, 9, 61, '#92dcea');
    for (const x of [4, 87]) {
      pin(g, x, 5, '#14182f', '#7b80ad');
      pin(g, x, 32, '#121831', '#697ba5');
    }
    for (let i=0;i<5;i++) box(g, 27+i*8, 36, 4, 1, i<3?'#549bba':'#39436d');
  }

  function harbor(g) {
    // Enamel sign on a steel gantry bolted to the warehouse's flat roof.
    for (const x of [18, 103]) {
      box(g, x+2, 44, 5, 29, '#553b46');
      box(g, x, 44, 3, 28, '#a37161');
      box(g, x-4, 69, 13, 4, '#58434a');
    }
    box(g, 1, 2, 124, 49, '#573940');
    box(g, 0, 0, 123, 48, '#ab7259');
    box(g, 2, 2, 119, 44, '#67494d');
    box(g, 5, 5, 113, 37, '#8a5350');
    box(g, 7, 6, 110, 1, '#cf9870');
    box(g, 8, 40, 108, 1, '#bc8570');
    logo(g, 21, 10, 82, '#efd29a');
    for (const x of [6, 112]) {
      pin(g, x, 8, '#553d43', '#c18763');
      box(g, x+1, 14, 1, 5, '#a26750');
    }
    box(g, 11, 34, 5, 1, '#b67a61');
    box(g, 99, 7, 7, 1, '#ab785f');
  }

  function archive(g) {
    // Brass-and-walnut museum lectern with an original phone behind glass.
    box(g, 20, 146, 78, 4, '#644735');
    box(g, 41, 95, 29, 47, '#684730');
    box(g, 42, 97, 5, 45, '#a67842');
    box(g, 66, 94, 5, 47, '#4c362c');
    box(g, 27, 139, 57, 7, '#856039');
    box(g, 25, 144, 62, 3, '#50382c');
    box(g, 0, 4, 110, 93, '#4f3729');
    box(g, 0, 0, 108, 91, '#b48c4e');
    box(g, 3, 3, 101, 84, '#d3b777');
    box(g, 5, 6, 97, 78, '#88704c');
    box(g, 8, 9, 91, 47, '#685746');
    box(g, 10, 11, 87, 43, '#9a8865');
    phone(g, 45, 12, 40);
    box(g, 39, 51, 24, 3, '#564632');
    box(g, 12, 13, 2, 29, '#bfac80');
    box(g, 16, 13, 13, 1, '#c8b58c');
    logo(g, 26, 60, 59, '#e9d29b');
    for (const x of [8, 96]) pin(g, x, 72, '#795435', '#c8a562');
  }

  function orbital(g) {
    // A recessed instrument clipped to the upper window rail.
    for (const x of [18, 106]) {
      box(g, x, 0, 7, 26, '#29233f');
      box(g, x+1, 0, 2, 25, '#716384');
    }
    box(g, 3, 25, 127, 65, '#201b34');
    box(g, 0, 21, 128, 65, '#635777');
    box(g, 2, 22, 123, 2, '#a494a8');
    box(g, 4, 26, 119, 55, '#312a49');
    box(g, 8, 30, 110, 46, '#35475a');
    box(g, 10, 32, 106, 42, '#1c3646');
    label(g, 'UPLINK', 15, 35, '#8badb1', 8);
    logo(g, 16, 46, 64, '#a2dbc6');
    for(let i=0;i<4;i++) box(g,90+i*5,64-i*4,3,3+i*4,i<3?'#8ac8b9':'#4c7477');
    for(const x of [3,119]) pin(g, x, 78, '#29253d', '#9786a5');
  }

  const fixturesByStage = {
    'system-95': [168, 112, 156, 98, desktop],
    'braxtech-lab': [371, 99, 151, 110, lab],
    'server-vault': [748, 184, 79, 38, rack],
    'dialup-harbor': [176, 210, 126, 74, harbor],
    'archive-hall': [603, 229, 111, 152, archive],
    'orbital-uplink': [627, 39, 131, 92, orbital]
  };

  return function drawBraxScenery(ctx, backdropId) {
    const fixture = fixturesByStage[backdropId];
    if (!fixture || !mark.naturalWidth || !device.naturalWidth) return;
    let art = fixtures.get(backdropId);
    if (!art) {
      const [, , width, height, paint] = fixture;
      art = pixelCanvas(width, height);
      const ink = art.getContext('2d');
      ink.imageSmoothingEnabled = false;
      paint(ink);
      fixtures.set(backdropId, art);
    }
    ctx.drawImage(art, fixture[0], fixture[1]);return true;
  };
})();

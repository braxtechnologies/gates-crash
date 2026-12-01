'use strict';

const Arenas = (() => {
  const stages = [
    {
      id: 'system-95',
      name: 'System 95',
      description: 'Twin platforms over the classic desktop keyboard.',
      color: '#218d85',
      platforms: [
        { x: 145, y: 405, w: 670 },
        { x: 280, y: 305, w: 145 },
        { x: 535, y: 305, w: 145 }
      ]
    },
    {
      id: 'braxtech-lab',
      name: 'Braxtech Lab',
      description: 'Rob Braxman and Dominic Gingras of Braxtech share this hardware workbench. A single shelf controls the center.',
      color: '#847f62',
      platforms: [
        { x: 122, y: 405, w: 716 },
        { x: 364, y: 312, w: 232 }
      ]
    },
    {
      id: 'server-vault',
      name: 'Server Vault',
      description: 'Climb from the lower rack to the high relay above the tape drives.',
      color: '#162951',
      platforms: [
        { x: 148, y: 405, w: 664 },
        { x: 248, y: 324, w: 176 },
        { x: 500, y: 270, w: 177 }
      ]
    },
    {
      id: 'dialup-harbor',
      name: 'Dial-Up Harbor',
      description: 'An open pier under the telephone lines. The flat deck leaves room for a running start.',
      color: '#78546a',
      platforms: [
        { x: 105, y: 405, w: 750 }
      ]
    },
    {
      id: 'archive-hall',
      name: 'Archive Hall',
      description: 'Two reading balconies lead to the upper stacks of the internet archive.',
      color: '#725941',
      platforms: [
        { x: 129, y: 405, w: 702 },
        { x: 223, y: 323, w: 140 },
        { x: 597, y: 323, w: 140 },
        { x: 415, y: 237, w: 130 }
      ]
    },
    {
      id: 'orbital-uplink',
      name: 'Orbital Uplink',
      description: 'Two narrow side consoles overlook Earth. Each hangs past the edge of the main deck.',
      color: '#1e2048',
      platforms: [
        { x: 196, y: 405, w: 568 },
        { x: 151, y: 311, w: 127 },
        { x: 682, y: 311, w: 127 }
      ]
    }
  ];

  return stages.map(stage => {
    const original = stage.id === 'system-95';
    const preview = original ? 'assets/arena.png' : 'assets/' + stage.id + '.webp';
    let backdrop;
    return {
      ...stage,
      preview,
      draw(ctx, art) {
        if (!backdrop) {
          if (original) {
            backdrop = art.arena;
          } else {
            backdrop = new Image();
            backdrop.src = preview;
          }
        }
        if (backdrop?.complete && backdrop.naturalWidth) {
          ctx.drawImage(backdrop, 0, 0, 960, 540);return true;
        } else {
          ctx.fillStyle = stage.color;
          ctx.fillRect(0, 0, 960, 540);return false;
        }
      }
    };
  });
})();

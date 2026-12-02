'use strict';

// Two animation frames per projectile. Each frame occupies a 40 × 32 atlas cell.
const signatureShotAtlas = new Image();
signatureShotAtlas.src = new URL('assets/projectiles/signature-shots.png?v=9', document.currentScript.src);

function shotVariant(id, name, cell, spriteWidth, spriteHeight, speed, damage, width, height, faceTravel = true) {
  return {id, name, cell, spriteWidth, spriteHeight, speed, damage, width, height, faceTravel};
}

const RosterMoves = {
  rob: {name:'Privacy packet', variants:[
    shotVariant('shield-packet','Privacy packet',0,29,29,6.6,6,25,25,false)
  ]},
  dominic: {name:'BraX3 toss', variants:[
    shotVariant('brax3','BraX3 phone',1,19,32,7.2,6,17,29,false)
  ]},
  linus: {name:'Penguin rush', variants:[
    shotVariant('penguin','Penguin',2,32,27,6.8,6,28,24)
  ]},
  phil: {name:'PGP key', variants:[
    shotVariant('pgp-key','PGP key',3,38,16,7.8,5,32,14)
  ]},
  edward: {name:'Redacted file', variants:[
    shotVariant('redacted-file','Redacted file',4,25,28,7.1,5,21,24,false)
  ]},
  richard: {name:'GNU stampede', variants:[
    shotVariant('gnu','GNU head',5,33,28,6.6,7,28,24)
  ]},
  bill: {name:'System errors', variants:[
    shotVariant('dialog','Pop-up window',6,34,23,6.3,6,29,20,false),
    shotVariant('blue-screen','Blue Screen of Death',14,38,27,5.6,8,36,26,false)
  ]},
  sam: {name:'Token burst', variants:[
    shotVariant('tokens','Token burst',7,34,25,7.7,5,30,22)
  ]},
  jensen: {name:'CPU launch', variants:[
    shotVariant('cpu','CPU chip',8,32,25,6.7,7,28,22,false)
  ]},
  mark: {name:'Reaction feed', variants:[
    shotVariant('like','Thumbs up',9,31,25,7.3,5,28,23),
    shotVariant('dislike','Thumbs down',10,31,25,6.7,7,28,23)
  ]},
  jeff: {name:'Amazon parcel', variants:[
    shotVariant('parcel','Amazon parcel',11,31,27,5.9,8,30,26,false)
  ]},
  elon: {name:'Rocket / Tesla', variants:[
    shotVariant('rocket','Rocket',12,40,25,8.2,5,36,22),
    shotVariant('tesla','Tesla car',13,38,21,6.0,7,35,19)
  ]}
};

function drawRosterShot(ctx, q) {
  const variant = q.variant || RosterMoves.bill.variants[0];
  const {width, height} = variant;
  ctx.save();
  ctx.translate(Math.round(q.x), Math.round(q.y));
  if (variant.faceTravel && q.vx < 0) ctx.scale(-1, 1);
  const x = -width / 2, y = -height / 2;
  if (signatureShotAtlas.complete && signatureShotAtlas.naturalWidth) {
    const frame = Math.floor(q.life / 5) & 1;
    const sx = (variant.cell % 7) * 40;
    const sy = Math.floor(variant.cell / 7) * 32 + frame * signatureShotAtlas.naturalHeight / 2;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(signatureShotAtlas, sx, sy, variant.spriteWidth, variant.spriteHeight, x, y, width, height);
  } else {
    ctx.fillStyle = '#144653';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = '#f4d57d';
    ctx.fillRect(x+2, y+2, width-4, height-4);
  }
  ctx.restore();
}

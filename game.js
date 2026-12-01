'use strict';

const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),overlay=document.querySelector('#overlay');

const start=document.querySelector('#start'),trainingButton=document.querySelector('#training'),difficulty=document.querySelector('#difficulty'),hitboxes=document.querySelector('#hitboxes'),bindingsBox=document.querySelector('#bindings');

const art={};for(const name of ['arena','hero','boss','hero-windup','hero-active','hero-recover','boss-windup','boss-active','boss-recover']){art[name]=new Image();art[name].src='assets/'+name+'.png'}

const defaultBindings={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',jump:'Space',hit:'KeyJ',smash:'KeyI',special:'KeyK',guard:'KeyL',grab:'KeyU',pause:'KeyP',reset:'KeyR'};

let bindings={...defaultBindings};try{let saved=JSON.parse(localStorage.getItem('gates-bindings')||'null');if(saved&&Object.keys(defaultBindings).every(k=>typeof saved[k]==='string'))bindings={...defaultBindings,...saved}}catch(e){}

document.querySelector('#menu').onclick=()=>{

  match=false; paused=false; ArcadeAudio.sync(false); document.querySelector('#ringside').hidden=true; pressed={}; previous={}; rebinding=null;

  heldCodes.clear(); touchActions.clear(); renderBindings();

  document.querySelector('#lab').hidden=true;document.querySelector('#resume-overlay').hidden=true;

  overlay.querySelector('.eyebrow').textContent='GATES CRASH';

  overlay.querySelector('h1').textContent='Desktop duel';

  overlay.querySelector('p').textContent='Build damage, then launch your opponent past the arena boundary. Last fighter with a stock wins.';

  start.textContent='START FIGHT';overlay.style.display='grid';arenaPicker.focus();

};

const actionNames={left:'LEFT',right:'RIGHT',up:'UP',down:'DOWN',jump:'JUMP',hit:'HIT',smash:'SMASH',special:'SPECIAL',guard:'GUARD',grab:'GRAB',pause:'PAUSE',reset:'RESET'};

function label(code){return code.replace('Key','').replace('Arrow','').replace('Digit','').replace('Space','SPACE')}

let rebinding=null;function renderBindings(){bindingsBox.innerHTML='';for(const action of Object.keys(bindings)){let button=document.createElement('button');button.type='button';button.textContent=actionNames[action]+': '+(rebinding===action?'PRESS KEY':label(bindings[action]));button.onclick=()=>{rebinding=action;document.querySelector('#rebind-status').textContent='Press a key for '+actionNames[action]+' (Escape cancels).';renderBindings()};bindingsBox.appendChild(button)}document.querySelector('#control-help').textContent='MOVE '+label(bindings.left)+' / '+label(bindings.right)+' · JUMP '+label(bindings.jump)+' · HIT '+label(bindings.hit)+' · SMASH '+label(bindings.smash)+' · SPECIAL '+label(bindings.special)+' · SHIELD '+label(bindings.guard)+' · GRAB '+label(bindings.grab)+' · PAUSE '+label(bindings.pause)}

document.querySelector('#defaults').onclick=()=>{bindings={...defaultBindings};rebinding=null;try{localStorage.setItem('gates-bindings',JSON.stringify(bindings))}catch(e){}renderBindings()};renderBindings();

const heldCodes=new Set(),touchActions=new Set();let state={},pressed={},previous={},paused=false,match=false,training=false,frame=0,shake=0,particles=[],shots=[],p,b,stocks=[3,3],last=0,acc=0,camera={x:480,y:270,scale:1},audio=null;

const arenaPicker=document.querySelector('#arena');

let arena=Arenas[0], platforms=arena.platforms;

for (const stage of Arenas) {

  const option=document.createElement('option');option.value=stage.id;option.textContent=stage.name;

  arenaPicker.appendChild(option);

}

try {arenaPicker.value=localStorage.getItem('gates-arena') || Arenas[0].id;} catch {}

function selectArena() {

  arena=Arenas.find(stage=>stage.id===arenaPicker.value) || Arenas[0];

  arenaPicker.value=arena.id; platforms=arena.platforms;

  document.querySelector('#stage-description').textContent=arena.description;

  restartFighters();

}

arenaPicker.onchange=()=>{selectArena();try {localStorage.setItem('gates-arena',arena.id);} catch {}};

let pilot='player';
function setPilot(value) {
  pilot=['player','bill','cpu'].includes(value)?value:'player';
  for(const a of [p,b]) if(a){a.queue=null;a.aiGuard=0;a.aiWait=0;a.aiJumpHold=0;}
  heldCodes.clear();touchActions.clear();pressed={};previous={};
  document.querySelector('#pilot').value=pilot;
}
function isHuman(a) { return training?a===p:(a===p?pilot==='player':pilot==='bill'); }
document.querySelector('#pilot').onchange=e=>{setPilot(e.target.value);canvas.focus();};
function sound(type) {ArcadeAudio.effect(type);}
function audioStart() {ArcadeAudio.start();}
const musicLevel=document.querySelector('#music-level'), effectsLevel=document.querySelector('#effects-level');
function setMix() {
  ArcadeAudio.levels(Number(musicLevel.value)/100,Number(effectsLevel.value)/100);
  try {localStorage.setItem('gates-mix',JSON.stringify([+musicLevel.value,+effectsLevel.value]));} catch {}
}
try {
  const saved=JSON.parse(localStorage.getItem('gates-mix'));
  if(Array.isArray(saved) && saved.length===2 && saved.every(n=>Number.isFinite(n) && n>=0 && n<=100)){
    musicLevel.value=saved[0];effectsLevel.value=saved[1];
  }
} catch {}
setMix();musicLevel.oninput=setMix;effectsLevel.oninput=setMix;
document.addEventListener('visibilitychange',()=>{if(document.hidden){suspendInput();ArcadeAudio.sync(false);}else ArcadeAudio.sync(match&&!paused);});
start.onclick=()=>{setPilot('player');reset(false);};
trainingButton.onclick=()=>{setPilot('player');reset(true);};
document.querySelector('#watch').onclick=()=>{setPilot('cpu');reset(false);};
function setPaused(value){
  last=performance.now();acc=0;paused=value;pressed={};
  document.querySelector('#resume-overlay').hidden=!(match&&paused&&!training);
  document.querySelector('#ringside-pause').textContent=paused?'Resume':'Pause';
  ArcadeAudio.sync(match&&!paused&&!document.hidden);
}
function suspendInput(){
  pressed={};heldCodes.clear();touchActions.clear();
  if(match && (training||pilot!=='cpu'))setPaused(true);
}
document.querySelector('#ringside-pause').onclick=()=>{setPaused(!paused);canvas.focus();};
document.querySelector('#resume-overlay').onclick=()=>{setPaused(false);canvas.focus();};
window.addEventListener('keydown',e=>{if(!rebinding&&e.code==='Period'&&match&&training&&!e.repeat){e.preventDefault();manualStep();return}if(!rebinding&&e.code==='KeyH'&&training&&match&&!e.repeat){hitboxes.checked=!hitboxes.checked;return}if(rebinding){e.preventDefault();if(e.code==='Escape'){rebinding=null;renderBindings();return}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyH','Period'].includes(e.code)||Object.entries(bindings).some(([k,v])=>k!==rebinding&&v===e.code)){document.querySelector('#rebind-status').textContent='That key is reserved or already assigned. Choose another key.';return}document.querySelector('#rebind-status').textContent='Control updated.';bindings[rebinding]=e.code;rebinding=null;try{localStorage.setItem('gates-bindings',JSON.stringify(bindings))}catch(err){}renderBindings();return}if(!match || ['SELECT','INPUT','BUTTON','SUMMARY'].includes(e.target?.tagName))return;if(Object.values(bindings).includes(e.code)||['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();heldCodes.add(e.code);if(!e.repeat){for(const [action,code] of Object.entries(bindings))if(code===e.code)pressed[action]=true;const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};if(arrows[e.code])pressed[arrows[e.code]]=true}audioStart()});

window.addEventListener('keyup',e=>{heldCodes.delete(e.code)});window.addEventListener('blur',suspendInput);

document.querySelectorAll('[data-action]').forEach(el=>{el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touchActions.add(el.dataset.action);pressed[el.dataset.action]=true;audioStart()};el.onpointerup=()=>touchActions.delete(el.dataset.action);el.onpointercancel=()=>touchActions.delete(el.dataset.action)});

function readInput(){let next={};for(const a of Object.keys(bindings))next[a]=heldCodes.has(bindings[a])||touchActions.has(a);next.left||=heldCodes.has('ArrowLeft');next.right||=heldCodes.has('ArrowRight');next.up||=heldCodes.has('ArrowUp');next.down||=heldCodes.has('ArrowDown');let pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);if(pad){let btn=n=>!!pad.buttons[n]?.pressed,ax=pad.axes[0]||0,ay=pad.axes[1]||0;if(Math.abs(ax)>.4&&!next.left&&!next.right&&!btn(14)&&!btn(15))next.throttle=Math.abs(ax);next.left||=ax<-.4||btn(14);next.right||=ax>.4||btn(15);next.up||=ay<-.4||btn(12);next.down||=ay>.4||btn(13);next.jump||=btn(0);next.hit||=btn(2);next.smash||=btn(3);next.special||=btn(1);next.guard||=btn(7)||btn(5);next.grab||=btn(4);next.pause||=btn(9)}for(const a in next)if(next[a]&&!previous[a])pressed[a]=true;state=next;previous={...next}}

function burst(x,y,col,n=12){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*9,vy:(Math.random()-.5)*9,life:16+Math.random()*17,col})}

function rect(a,b,w,h,col){ctx.fillStyle=col;ctx.fillRect(a,b,w,h)}

function drawLaunch(a) {
  if (!a.stun || !a.lastHit || a.lastHit.speed<12) return;
  const colors=a.boss?['#de5177','#ffa76d','#fff3bd']:['#288ca5','#6aefe3','#fff3bd'];
  for(let i=3;i>0;i--) {
    const n=i*1.35;
    rect(a.x-a.vx*n-4,a.y-46-a.vy*n-3,13-i*2,9-i,colors[3-i]);
  }
}
function drawF(a) {
  ctx.save();
  if (a.inv && Math.floor(a.inv/5)%2) ctx.globalAlpha=.55;
  drawFighterPose(ctx,a,art,frame);
  ctx.restore();
  if(a.guard){
    ctx.save();ctx.strokeStyle=a.shieldStun?'#fffbd8':'#b3ffff';ctx.lineWidth=a.shieldStun?6:3;
    ctx.fillStyle='#70eafa44';ctx.beginPath();ctx.arc(a.x,a.y-46,34+a.shield*.18,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  }
  if(training&&hitboxes.checked){
    const r=hurtbox(a);ctx.strokeStyle='#40d7ff';ctx.lineWidth=2;ctx.strokeRect(r.x,r.y,r.w,r.h);
    const m=a.move;
    if(m&&(m.damage||m.grab)&&m.t>=m.startup&&m.t<m.startup+m.active){
      const h=hitbox(a,m);ctx.strokeStyle='#ff426b';ctx.strokeRect(h.x,h.y,h.w,h.h);
    }
  }
}
function trackCamera() {
  const xMin=Math.min(p.x,b.x),xMax=Math.max(p.x,b.x);
  const yMin=Math.min(p.y,b.y)-108,yMax=Math.max(platforms[0].y+22,p.y,b.y);
  const scale=Math.max(.65,Math.min(1,835/(xMax-xMin+165),465/(yMax-yMin+60)));
  camera.scale+=(scale-camera.scale)*.12;
  const x=Math.max(280,Math.min(680,(xMin+xMax)/2));
  const y=Math.max(140,Math.min(380,(yMin+yMax)/2));
  camera.x+=(x-camera.x)*.09;camera.y+=(y-camera.y)*.09;
}
function draw(){
ctx.clearRect(0,0,960,540);ctx.imageSmoothingEnabled=false;
ctx.save();
const sceneryScale=1.07+(camera.scale-.65)*.04;
ctx.translate(480-(camera.x-480)*.12,270-(camera.y-270)*.09);ctx.scale(sceneryScale,sceneryScale);ctx.translate(-480,-270);
arena.draw(ctx,art);ctx.restore();ctx.save();if(shake>.1)ctx.translate(Math.sin(frame*4.2)*shake*.45,Math.cos(frame*3.1)*shake*.45);ctx.translate(480,270);ctx.scale(camera.scale,camera.scale);ctx.translate(-camera.x,-camera.y);ctx.imageSmoothingEnabled=false;for(const pl of platforms){rect(pl.x+4,pl.y+6,pl.w,18,'#093b54');rect(pl.x,pl.y,pl.w,18,'#f5e7b0');rect(pl.x+3,pl.y+3,pl.w-6,8,'#2764a5');rect(pl.x+3,pl.y+13,pl.w-6,3,'#bdcfb0');rect(pl.x+pl.w-15,pl.y+4,9,6,'#ffdb7e')}drawLaunch(p);drawLaunch(b);drawF(p);drawF(b);shots.forEach(q=>{rect(q.x-11,q.y-9,22,18,q.boss?'#eacda7':'#ffe479');rect(q.x-8,q.y-6,16,4,q.boss?'#b75169':'#226299')});particles.forEach(q=>rect(q.x,q.y,4,4,q.col));ctx.restore();

for(const a of [p,b]){let sx=480+(a.x-camera.x)*camera.scale,sy=270+(a.y-50-camera.y)*camera.scale;if(sx<20||sx>940||sy<20||sy>520){ctx.fillStyle=a.boss?'#ff7791':'#fff27d';ctx.beginPath();ctx.arc(Math.max(18,Math.min(942,sx)),Math.max(18,Math.min(522,sy)),14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#123a4c';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText(a.boss?'B':'P',Math.max(18,Math.min(942,sx)),Math.max(22,Math.min(526,sy)));ctx.textAlign='left'}}

rect(12,9,176,69,'#f4e8ba');rect(772,9,176,69,'#f4e8ba');rect(16,13,168,18,'#225d9c');rect(776,13,168,18,'#a74e67');ctx.fillStyle='#fff9d7';ctx.font='bold 13px monospace';ctx.fillText(!training&&pilot!=='player'?'CPU · PLAYER.EXE':'P1 · PLAYER.EXE',22,27);ctx.textAlign='right';ctx.fillText(training?'TRAINING DUMMY':pilot==='bill'?'P1 · BILL GATES':'CPU · BILL GATES',938,27);ctx.font='bold 30px monospace';ctx.textAlign='left';ctx.fillStyle=p.damage>=100?'#c84855':'#126b6a';ctx.fillText(p.damage+'%',20,60);ctx.textAlign='right';ctx.fillStyle=b.damage>=100?'#df334f':'#a2465d';ctx.fillText(b.damage+'%',940,60);ctx.font='15px monospace';ctx.fillStyle='#c68726';ctx.textAlign='left';ctx.fillText(training?'∞':'◆ '.repeat(stocks[0]),105,60);ctx.textAlign='right';ctx.fillText(training?'∞':'◆ '.repeat(stocks[1]),855,60);ctx.textAlign='left';if(training){rect(325,9,310,24,'#f4e8ba');ctx.textAlign='center';ctx.font='bold 12px monospace';ctx.fillStyle='#174d53';ctx.fillText('TRAINING · '+label(bindings.reset)+' RESET · H HITBOXES '+(hitboxes.checked?'ON':'OFF'),480,26);ctx.textAlign='left'}if(paused&&!training)rect(0,0,960,540,'#003c3c66');}

const labPause=document.querySelector('#lab-pause'),labInfo=document.querySelector('#lab-info');

function showLab() {

  if (!training || !match) return;

  labPause.textContent=paused?'Resume':'Pause';

  const hit=b.lastHit, m=p.move;

  const phase=m?(m.t<m.startup?'startup':m.t<m.startup+m.active?'active':'recovery'):'';

  labInfo.textContent='Frame '+frame+' · '+(m?m.kind+' '+phase+' '+m.t:p.landing?'landing '+p.landing:'ready')+

    (hit?' · Last hit '+hit.speed.toFixed(1)+' px/tick at '+hit.angle+'° · '+hit.lag+' freeze / '+hit.stun+' stun':'');

}

labPause.onclick=()=>{if(training&&match){setPaused(!paused);canvas.focus();}};

function manualStep(){if(training&&match){if(!paused)setPaused(true);readInput();step();trackCamera();pressed={};draw();showLab();}}

document.querySelector('#lab-step').onclick=manualStep;

document.querySelector('#dummy-percent').onchange=()=>{restartFighters();pressed={};canvas.focus();};

document.querySelector('#lab-reset').onclick=()=>{if(training&&match){restartFighters();pressed={};draw();showLab();}};

// Spectators can switch tabs. Use the same clock for visible and hidden ticks
// so a throttled browser can catch up once without advancing the match twice.
function advanceClock(t) {
  if(!last)last=t;
  const delta=Math.max(0,(t-last)/1000);
  last=t;
  if(!match || paused){acc=0;return;}
  const watching=pilot==='cpu'&&!training;
  acc+=watching?delta:Math.min(delta,.1);
  // Bound work per callback after a suspended tab wakes. Carry the remaining debt.
  let budget=watching?600:6;
  while(match && !paused && acc>=1/60 && budget-->0){
    step();trackCamera();pressed={};acc-=1/60;
  }
}
function loop(t) {
  readInput();
  if (pressed.pause && match) setPaused(!paused);
  advanceClock(t);
  if (!match || (paused&&!training)) pressed={};
  ArcadeAudio.sync(match&&!paused&&!document.hidden);
  if (p) {draw();showLab();}
  requestAnimationFrame(loop);
}
let backgroundClock=null;
document.addEventListener('visibilitychange',()=>{
  if(backgroundClock!==null){clearInterval(backgroundClock);backgroundClock=null;}
  if(document.hidden && match && !training && pilot==='cpu'){
    backgroundClock=setInterval(()=>{
      if(!match){clearInterval(backgroundClock);backgroundClock=null;return;}
      if(pilot==='cpu' && !training)advanceClock(performance.now());
    },250);
  }
});
selectArena();requestAnimationFrame(loop);

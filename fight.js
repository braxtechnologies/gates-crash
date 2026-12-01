'use strict';

// World distances are canvas pixels. Timings are simulation ticks at 60 Hz.
const profiles = {
  player: {weight: 1, run: 6.1, air: 4.4, drive: 1.0, drift: .36, traction: .78, jump: 12.9, airJump: 11.6, gravity: .53, fall: 12, fast: 17},
  boss: {weight: 1.17, run: 5.3, air: 4.0, drive: .82, drift: .31, traction: .84, jump: 12.5, airJump: 11.3, gravity: .55, fall: 13, fast: 18}
};
function strike(startup, active, end, damage, power, scale, angle, zone, range, landing = 0) {
  return {startup, active, end, damage, power, scale, angle, zone, range, landing};
}
const moves = {
  jab: strike(3,3,9,5,4.0,.078,30,'front',57),
  side: strike(6,4,13,9,5.6,.089,35,'front',75),
  dash: strike(6,5,18,10,5.8,.081,58,'front',79),
  up: strike(6,5,14,8,5.3,.09,82,'up',62),
  down: strike(5,4,12,7,5,.078,24,'low',65),
  neutralAir: strike(4,8,10,7,5,.075,48,'around',53,6),
  forwardAir: strike(7,5,16,11,6,.092,40,'front',77,11),
  backAir: strike(5,4,14,10,6.1,.09,33,'back',69,9),
  upAir: strike(5,6,13,9,5.8,.091,84,'up',63,8),
  downAir: strike(9,5,18,12,6.4,.09,-68,'down',55,14),
  smash: strike(13,4,24,16,8,.106,35,'front',90),
  upSmash: strike(11,6,23,14,7.8,.104,83,'up',78),
  downSmash: strike(11,5,21,13,7.3,.102,27,'sweep',79),
  grab: {...strike(6,3,17,0,0,0,0,'front',45), grab:true},
  throw: strike(1,1,16,8,6.8,.084,48,'front',55),
  blast: {startup:10,active:1,end:20},
  shot: strike(0,1,0,6,3.8,.065,32,'front',20),
  recovery: strike(2,12,17,8,5.9,.079,72,'around',54,12)
};
function fighter(x, boss = false) {
  const rosterId=boss?lineup.enemy:lineup.player;
  const isTech=roster[rosterId].team==='bosses';
  return {x,y:platforms[0].y,vx:0,vy:0,boss,rosterId,isTech,shotIndex:0,profile:isTech?profiles.boss:profiles.player,
    face:boss?-1:1, ground:true, floor:platforms[0], ignoreFloor:null, jumps:1, squat:0, short:false, fast:false,
    damage:0, stun:0, lag:0, inv:0, landing:0, shieldStun:0, shield:100, guard:false, dodge:0,
    airDodge:true, recovery:true, helpless:false, move:null, capture:null, captor:null, hold:0,
    ledge:0, ledgeSide:0, ledgeLock:0, aiWait:0, aiGuard:0, queue:null, di:false,
    crouch:false, landPose:0, techWindow:0, techLock:0, techDir:0, aiRetreat:0, aiJumpHold:0, aiApproach:0, throwPose:null, lastHit:null, recentHits:[], landingGuard:0, spawnProtection:false};
}
function spawn(boss) {
  const floor = platforms[0];
  return fighter(floor.x + floor.w * (boss ? .73 : .27), boss);
}
function restartFighters() {
  p = spawn(false); b = spawn(true); shots=[]; particles=[]; shake=0; frame=0;
  if (training) b.damage=Number(document.querySelector('#dummy-percent').value) || 0;
  camera={x:480,y:270,scale:1};
}
function reset(isTraining=false) {
  introTicks=0;training=isTraining; match=true; paused=false; rebinding=null;
  menuPadReady=false;setPaused(false);stocks=[3,3]; restartFighters(); previous={}; pressed={}; state={};
  heldCodes.clear();touchActions.clear();readInput();pressed={};acc=0;
  document.querySelector('.frame').classList.remove('selecting');overlay.style.display='none'; document.querySelector('#lab').hidden=!training;
  document.querySelector('#ringside').hidden=training;canvas.focus({preventScroll:true});audioStart();ArcadeAudio.sync(!document.hidden);
}
function blocked(a) {
  return a.stun || a.landing || a.dodge || a.squat || a.ledge || a.shieldStun || a.move || a.captor || a.capture || a.helpless;
}
function attack(a,kind) {
  if (blocked(a) || a.guard || (kind==='grab' && !a.ground)) return false;
  const spec = moves[kind];
  if (!spec) return false;
  a.move={...spec,kind,t:0,hit:false};a.crouch=false;
  if (a.spawnProtection) {a.inv=0;a.spawnProtection=false;}
  if (a.isTech && ['jab','side','smash'].includes(kind)) {
    a.move.startup+=2; a.move.damage+=2; a.move.range+=6;
  }
  if (a.ground) a.vx*=kind==='dash'?.94:.43;
  return true;
}
function special(a,upward) {
  if (!upward) return attack(a,'blast');
  if (!a.recovery || !attack(a,'recovery')) return false;
  a.ground=false; a.floor=null; a.recovery=false; a.fast=false; a.jumps=0;
  a.vy=-14.4; a.vx=a.face*3.4; burst(a.x,a.y,'#82f7ec',10); sound('recovery'); return true;
}
function hitbox(a,m) {
  const dir=m.zone==='back'?-a.face:a.face, r=m.range;
  switch (m.zone) {
    case 'up': return {x:a.x-35,y:a.y-80-r,w:70,h:r+31};
    case 'down': return {x:a.x-29,y:a.y-34,w:58,h:r+13};
    case 'around': return {x:a.x-r,y:a.y-88,w:2*r,h:88};
    case 'sweep': return {x:a.x-r,y:a.y-35,w:2*r,h:35};
    default: return {x:dir>0?a.x:a.x-r,y:a.y-(m.zone==='low'?36:83),w:r,h:m.zone==='low'?33:61};
  }
}
function hurtbox(a) {
  const height=a.crouch||a.squat?65:a.ledge?72:91;
  return {x:a.x-23,y:a.y-height,w:46,h:height};
}
function overlaps(r,z) {
  const body=hurtbox(z);
  return r.x<body.x+body.w && r.x+r.w>body.x && r.y<body.y+body.h && r.y+r.h>body.y;
}
function release(a) {
  if (a.capture) a.capture.captor=null;
  if (a.captor) a.captor.capture=null;
  a.capture=a.captor=null; a.hold=0;
}
function impact(z,a,m,dir,projectile=false) {
  if (z.inv || z.captor) return false;
  if (m.grab) {
    if (!z.ground || a.captor || a.capture || a.stun) return false;
    a.move=null; a.capture=z; a.hold=20; z.captor=a; z.guard=false; z.move=null;
    z.squat=0; z.ledge=0; z.vx=z.vy=0; sound('grab'); return true;
  }
  const hitLag = Math.min(11,3+Math.floor(m.damage/3));
  if (!projectile) a.lag=Math.max(a.lag,hitLag);
  z.lag=Math.max(z.lag,hitLag);
  if (z.guard && z.ground) {
    z.shield=Math.max(0,z.shield-m.damage*2.7); z.shieldStun=3+Math.floor(m.damage*.55);
    z.vx=dir*(1+m.damage*.13); burst(z.x,z.y-48,'#a8f6ff',7); sound('shield');
    if (!z.shield) {z.guard=false; z.shieldStun=0; z.stun=75;sound('break');}
    return true;
  }
  release(z);
  const kind=m.kind || (projectile?'shot':'throw');
  const repeatCount=a.recentHits.filter(name=>name===kind).length;
  const damage=Math.max(1,Math.round(m.damage*(1-.07*repeatCount)));
  a.recentHits=[kind,...a.recentHits].slice(0,4);
  z.damage=Math.min(999,z.damage+damage);
  const speed=(m.power+z.damage*m.scale*(.65+damage/24))/z.profile.weight;
  const angle=(m.angle<0 && z.ground?58:m.angle)*Math.PI/180;
  z.vx=dir*Math.cos(angle)*speed; z.vy=-Math.sin(angle)*speed;
  z.stun=Math.max(7,Math.round(speed*2.15)); z.lastHit={lag:hitLag,stun:z.stun,speed,angle:Math.round(angle*180/Math.PI)};
  z.crouch=false;z.techWindow=0;z.move=null; z.ground=false; z.floor=null; z.guard=false; z.fast=false; z.squat=0;
  z.ledge=0; z.ledgeLock=15; z.dodge=0; z.shieldStun=0; z.landing=0; z.helpless=false; z.di=false;
  shake=Math.min(13,2+speed*.45); burst(z.x,z.y-48,'#fff19b',m.damage>=13?21:10); sound(m.kind==='throw'?'throw':m.damage>=13?'heavy':'hit');
  return true;
}
function throwFighter(a,back) {
  const target=a.capture;
  if (!target) return;
  release(a); const dir=back?-a.face:a.face;
  a.throwPose={back,until:frame+12};impact(target,a,{...moves.throw,kind:'throw',angle:back?39:48},dir);
  a.landing=moves.throw.end;
}
function dodge(a,dir) {
  if (blocked(a) || (!a.ground&&!a.airDodge)) return false;
  a.guard=false; a.dodge=a.ground?22:27; a.inv=a.ground?12:14; a.vx=dir*5.8;
  if (!a.ground) {a.airDodge=false; a.vy=-2; a.fast=false;}
  sound('dodge'); return true;
}
function chooseAttack(a,input) {
  const dir=Number(!!input.right)-Number(!!input.left);
  if (a.ground) {
    if (input.up) return 'up'; if (input.down) return 'down';
    if (dir && Math.abs(a.vx)>a.profile.run*.77) return 'dash';
    return dir?'side':'jab';
  }
  if (input.up) return 'upAir'; if (input.down) return 'downAir';
  return dir ? (dir===a.face?'forwardAir':'backAir') : 'neutralAir';
}
function climb(a) {
  const base=platforms[0];
  a.x=a.ledgeSide<0?base.x+23:base.x+base.w-23; a.y=base.y; a.face=-a.ledgeSide;
  a.ledge=0; a.ledgeLock=45; a.ground=true; a.floor=base; a.vx=a.vy=0;
  a.landing=a.damage>=100?12:7;
}
function ledgeInput(a,edge,dir) {
  if (edge.down || dir===a.ledgeSide) {
    a.ledge=0; a.ledgeLock=35; a.vy=2;
  } else if (edge.jump) {
    a.ledge=0; a.ledgeLock=35; a.vy=-a.profile.airJump; a.face=-a.ledgeSide; a.vx=a.face*3;
  } else if (edge.hit || edge.guard || edge.up || edge.special || dir===-a.ledgeSide) {
    climb(a);
    if (edge.hit) {a.landing=0; attack(a,'side');}
    if (edge.guard) {a.landing=0; dodge(a,a.face);}
  }
}
const difficulties={
  easy:{delay:26,react:.23,pace:.73},normal:{delay:15,react:.51,pace:.93},hard:{delay:9,react:.75,pace:1}
};
function aiInput(a,z) {
  const held={},edge={};
  if(training) return {held,edge};
  const cfg=difficulties[difficulty.value] || difficulties.normal;
  const dx=z.x-a.x,dist=Math.abs(dx),toward=Math.sign(dx)||a.face,dy=z.y-a.y;
  const base=platforms[0], left=base.x,right=left+base.w;
  const outside=a.x<left || a.x>right;
  const rearRoom=toward>0?a.x-left:right-a.x;
  let dir=0;
  a.aiWait=Math.max(0,a.aiWait-1);
  a.aiApproach=Math.max(0,a.aiApproach-1);
  if(a.ledge) {
    if(a.ledge<(a.damage>=100?62:80)){
      if(dist<95 && z.ground) { if(a.shield>40)edge.guard=true;else edge.hit=true; }
      else edge.up=true;
    }
  } else if(a.captor) {
    return {held,edge};
  } else if(a.capture) {
    if(a.hold<=14) dir=(a.x-left<right-a.x)?-1:1;
  } else if(outside&&!a.ground) {
    dir=a.x<left?1:-1;a.face=dir;
    if(a.vy>=0 && a.y>base.y-58 && a.jumps) edge.jump=true;
    else if(!a.jumps && a.vy>=0 && a.y>base.y+6) {held.up=true;edge.special=true;}
  } else if(a.stun) {
    if(!a.ground && a.vy>2 && a.stun>6 && !a.techLock && platforms.some(pl=>a.x>=pl.x&&a.x<=pl.x+pl.w&&pl.y>=a.y&&pl.y-a.y<a.vy*4) && Math.random()<cfg.react){
      edge.guard=true;dir=rearRoom>100?-toward:0;
    }
  } else if(a.aiGuard>0 && a.ground && !a.shieldStun) {
    a.aiGuard--;held.guard=true;
    if(z.guard && dist<60 && !a.aiWait){edge.grab=true;a.aiGuard=0;}
  } else if(a.aiRetreat>0 && rearRoom>68 && a.ground && !blocked(a)){
    dir=-toward;a.aiRetreat--;
  } else if(!a.ground && z.ground && a.jumps && dy< -10 && dist<155 && !blocked(a)) {
    dir=dist>25?toward:0;if(a.vy>=-2.5) edge.jump=true;
  } else {
    const punish=z.landing>3 || (z.move && z.move.t>=z.move.startup+z.move.active);
    const threat=z.move && z.move.damage && z.move.t<z.move.startup+z.move.active && Math.abs(dy)<72 && dist<z.move.range+27;
    const missile=shots.some(q=>q.boss!==a.boss && Math.sign(a.x-q.x)===Math.sign(q.vx) && Math.abs(a.x-q.x)<106 && Math.abs(a.y-48-q.y)<48);
    const spacing=a.isTech?61:53;
    if(dist>spacing){
      const target=Math.max(left+12,Math.min(right-12,z.x-toward*(spacing-13)));
      dir=Math.abs(target-a.x)>7?Math.sign(target-a.x):0;
    }
    if(!a.aiWait && !blocked(a)){
      if(a.ground) a.face=toward;
      if((threat||missile) && a.ground && a.shield>15 && Math.random()<cfg.react){
        dir=0;
        if(missile && dist>160 && Math.random()<.48) edge.jump=true;
        else {held.guard=true;a.aiGuard=6+Math.floor(Math.random()*7);}
      } else if(z.guard && a.ground && dist<66 && Math.abs(dy)<50){
        edge.grab=true;dir=0;
      } else if(dy < -55 && dist<180 && a.ground && (dy< -91||dist>55)){
        edge.jump=true;
      } else if(dy>65 && a.ground && a.floor!==base){
        edge.down=true;dir=0;
      } else if(dist<=(punish?91:80) && dy> -113 && dy<93){
        const roll=Math.random();
        held.up=dy< -38 || (dy<10 && z.stun>4 && roll<.35);
        held.down=!held.up && (dy>29 || (a.ground && roll<.29));
        if(a.ground && (punish||z.damage>85) && roll<(a.isTech?.72:.58)) edge.smash=true;
        else if(a.ground && dist<42 && !held.up && !held.down && roll>.86) edge.grab=true;
        else edge.hit=true;
        if(!held.up&&!held.down) dir=dist>48?toward:0;
        if(a.ground && rearRoom>100 && !punish && roll>.73) a.aiRetreat=6;
      } else if(a.ground && dist>86 && dist<200 && Math.abs(dy)<60 && !a.aiApproach && Math.random()<(a.isTech?.26:.55)){
        edge.jump=true;a.aiApproach=48;dir=toward;
      } else if(dist>175 && dist<450 && Math.abs(dy)<67 && Math.random()<(a.isTech?.50:.30)){
        edge.special=true;
      } else if(!a.ground && dy>25 && Math.abs(dx)<55 && a.vy>1) edge.down=true;
      if(Object.keys(edge).length||held.guard) a.aiWait=cfg.delay;
    }
  }
  if(edge.jump) a.aiJumpHold=4;
  if(a.aiJumpHold>0){held.jump=true;a.aiJumpHold--;}
  held.left=dir<0;held.right=dir>0;held.throttle=cfg.pace;
  return {held,edge};
}
function remember(a,input,edge) {
  const action=['grab','special','smash','hit','jump'].find(k=>edge[k]) || (edge.up?'jump':null);
  if (action) a.queue={action,input:{...input},ttl:5};
}
function drive(a,input,edge) {
  const dir=Number(!!input.right)-Number(!!input.left);
  a.crouch=!!input.down && a.ground && !a.move && !a.stun && !a.dodge && !a.landing && !a.captor && !a.capture && !input.guard;
  if(edge.guard && a.stun && !a.ground && !a.techLock){
    a.techWindow=7;a.techLock=28;a.techDir=dir;
  }
  if (a.captor) return;
  if (a.capture) {if (--a.hold<=0 || edge.hit || edge.grab || dir) throwFighter(a,dir===-a.face);return;}
  if (a.ledge) {ledgeInput(a,edge,dir); a.queue=null; return;}
  remember(a,input,edge);
  if (a.squat && !input.jump && !input.up) a.short=true;
  if (!a.shieldStun) a.guard=!!input.guard && a.ground && !blocked(a) && a.shield>0;
  if (edge.guard && !a.ground && a.move?.landing) a.landingGuard=6;
  else if (edge.guard && (dir || !a.ground)) dodge(a,dir || a.face);
  const q=a.queue;
  if (q && !blocked(a)) {
    let used=false; const hand=q.input;
    if (q.action==='grab') {a.guard=false;used=attack(a,'grab');}
    else if (q.action==='jump') {
      a.guard=false;
      if (a.ground) {a.squat=3;a.short=!input.jump&&!input.up;used=true;}
      else if (a.jumps>0) {a.vy=-a.profile.airJump;a.jumps--;a.fast=false;used=true;sound('jump');}
    } else if (!a.guard) {
      if (a.ground && (hand.left || hand.right)) a.face=hand.left?-1:1;
      if (q.action==='special') used=special(a,hand.up);
      if (q.action==='hit') used=attack(a,chooseAttack(a,hand));
      if (q.action==='smash' && a.ground) used=attack(a,hand.up?'upSmash':hand.down?'downSmash':'smash');
      if (q.action==='smash' && !a.ground) used=attack(a,chooseAttack(a,hand));
    }
    if (used) a.queue=null;
  }
  if (a.queue && --a.queue.ttl<=0) a.queue=null;
  if (edge.down && !a.move && !q && !blocked(a) && !a.guard) {
    if (a.ground && a.floor!==platforms[0]) {a.ignoreFloor=a.floor;a.floor=null;a.ground=false;a.y+=2;}
    else if (!a.ground && a.vy>0) a.fast=true;
  }
  if (a.stun || a.dodge || a.squat || a.shieldStun || a.landing || a.guard || a.helpless || (a.ground && a.move)) {
    if (a.ground && !a.dodge) a.vx*=a.profile.traction;
    return;
  }
  if (a.crouch) {a.vx*=a.profile.traction;return;}
  if (dir) {
    if (a.ground) a.face=dir;
    const cap=(a.ground?a.profile.run:a.profile.air)*(input.throttle || 1);
    const target=dir*cap, delta=(a.ground?a.profile.drive:a.profile.drift);
    a.vx+=Math.max(-delta,Math.min(delta,target-a.vx));
  } else a.vx*=a.ground?a.profile.traction:.986;
}
function tickPhysics(a,other) {
  for (const key of ['inv','ledgeLock','dodge','landing','shieldStun','landingGuard','techWindow','techLock','landPose']) if (a[key]>0) a[key]--;
  if (a.captor) {a.x=a.captor.x+a.captor.face*35;a.y=a.captor.y;return;}
  if (a.ledge) {if (--a.ledge===0) {a.ledgeLock=35;a.vy=2;}return;}
  if (a.squat && --a.squat===0) {
    a.vy=-a.profile.jump*(a.short?.68:1);a.ground=false;a.floor=null;a.jumps=1;
    burst(a.x,a.y,'#96fff0',5);sound('jump');
  }
  if (a.stun) {a.stun--;a.vx*=a.ground?.87:.985;}
  if (a.guard) {
    a.shield=Math.max(0,a.shield-.30);
    if (!a.shield) {a.guard=false;a.stun=75;sound('break');}
  } else if (!a.stun) a.shield=Math.min(100,a.shield+.16);
  const oldY=a.y, oldX=a.x, wasGround=a.ground;
  a.vy=a.fast?a.profile.fast:Math.min(a.profile.fall,a.vy+a.profile.gravity);
  a.x+=a.vx; a.y+=a.vy; a.ground=false; a.floor=null;
  if (a.vy>=0) {
    let surface=null;
    for (const pl of platforms) {
      if (pl===a.ignoreFloor || pl.y<oldY || pl.y>a.y) continue;
      const frac=a.y===oldY?1:(pl.y-oldY)/(a.y-oldY);
      const atX=oldX+(a.x-oldX)*frac;
      if (atX>=pl.x && atX<=pl.x+pl.w && a.x>=pl.x && a.x<=pl.x+pl.w && (!surface || pl.y<surface.y)) surface=pl;
    }
    if (surface) {
      if(!wasGround && a.vy>3.5){a.landPose=Math.min(6,Math.round(a.vy*.5));sound('land');}
      if(!wasGround && a.stun>0 && a.techWindow>0){
        a.stun=0;a.techWindow=0;a.inv=9;a.dodge=a.techDir?15:10;a.vx=a.techDir*4.8;
        burst(a.x,surface.y-3,'#9bfff2',6);
      }
      a.floor=surface;a.ground=true;a.y=surface.y;a.vy=0;a.fast=false;a.jumps=1;a.airDodge=true;a.recovery=true;
      if (!wasGround && (a.move?.landing || a.helpless)) {
        a.landing=a.landingGuard && a.move?.kind!=='recovery'?3:(a.move?.landing || 12);
        a.move=null;a.landingGuard=0;
      }
      a.helpless=false;
    }
  }
  if (a.ignoreFloor && a.y>a.ignoreFloor.y+5) a.ignoreFloor=null;
  const base=platforms[0], right=base.x+base.w;
  if (!a.ground && !a.stun && !a.ledgeLock && !a.dodge && a.vy>=0 && a.y>=base.y && a.y<=base.y+60) {
    const side=a.x<base.x && a.x>=base.x-36?-1:a.x>right && a.x<=right+36?1:0;
    if (side && !(other.ledge && other.ledgeSide===side)) {
      a.ledge=a.damage>=100?70:90;a.ledgeSide=side;a.face=-side;
      a.x=side<0?base.x-10:right+10;a.y=base.y+30;a.vx=a.vy=0;
      a.move=null;a.inv=18;a.recovery=a.airDodge=true;a.jumps=1;a.helpless=a.fast=false;sound('ledge');
    }
  }
}
function advanceMove(a,z,contacts) {
  const m=a.move;if (!m) return;
  m.t++;
  if(m.t===m.startup && (m.damage||m.grab) && m.kind!=='recovery') sound('swing');
  if (m.kind==='blast' && m.t===m.startup) {
    const variants=RosterMoves[a.rosterId].variants;
    const variant=variants[a.shotIndex++ % variants.length];
    shots.push({x:a.x+a.face*38,y:a.y-48,vx:a.face*variant.speed,boss:a.boss,variant,life:100});
    sound('blast');
  }
  if ((m.damage || m.grab) && !m.hit && m.t>=m.startup && m.t<m.startup+m.active && overlaps(hitbox(a,m),z)) {
    const dir=m.zone==='back'?-a.face:['around','sweep','up','down'].includes(m.zone)?Math.sign(z.x-a.x)||a.face:a.face;
    contacts.push({a,z,m,dir});
  }
  if (m.t>=m.startup+m.active+m.end) {if (m.kind==='recovery') a.helpless=true;a.move=null;}
}
function out(a) {return a.x< -100 || a.x>1060 || a.y>600 || a.y< -150;}
function endMatch(result) {
  menuPadReady=false;
  ArcadeAudio.sync(false);sound(result==='DRAW'?'draw':(pilot==='cpu'||result==='YOU WIN!')?'win':'lose');
  document.querySelector('#ringside').hidden=true;document.querySelector('#resume-overlay').hidden=true;
  match=false;document.querySelector('.frame').classList.add('selecting');overlay.style.display='grid';document.querySelector('#lab').hidden=true;
  overlay.querySelector('.eyebrow').textContent='MATCH RESULT';
  overlay.querySelector('h1').textContent=result;

  start.textContent='REMATCH';showSetup('stage',false,result);start.focus({preventScroll:true});
}
function checkStocks() {
  const fallen=[p,b].map(out);
  if (!fallen.some(Boolean)) return;
  sound('ko');shake=12;
  for (let i=0;i<2;i++) if (fallen[i]) {
    const old=i?b:p;release(old);
    if (!training) stocks[i]--;
    shots=shots.filter(q=>q.boss!==old.boss);
    burst(Math.max(10,Math.min(950,old.x)),Math.max(14,Math.min(524,old.y)),old.boss?'#98c9ff':'#ffe479',24);
    const fresh=spawn(!!i);fresh.shotIndex=old.shotIndex;fresh.inv=75;fresh.spawnProtection=true;fresh.y-=80;fresh.ground=false;fresh.floor=null;
    if (i) b=fresh;else p=fresh;
  }
  if (!training && Math.min(...stocks)===0) {
    const winner=stocks[0]>0?'player':'bill';
    endMatch(stocks[0]===stocks[1]?'DRAW':pilot==='cpu'?(roster[winner==='bill'?lineup.enemy:lineup.player].name+' wins'):winner===pilot?'YOU WIN!':'GAME OVER');
  }
}
function step() {
  if (training && pressed.reset) {restartFighters();return;}
  frame++;shake*=.8;
  const actors=[p,b], contacts=[], advancing=[];
  const inputs=actors.map((a,i)=>isHuman(a)?{held:state,edge:pressed}:a.lag?{held:{},edge:{}}:aiInput(a,actors[1-i]));
  for (let i=0;i<actors.length;i++) {
    const a=actors[i],other=actors[1-i],{held,edge}=inputs[i];
    if (a.lag) {
      if (isHuman(a)) {
        remember(a,state,pressed);
        if (a.stun && !a.di && (pressed.left || pressed.right || pressed.up || pressed.down)) {
          a.x+=3*(Number(!!pressed.right)-Number(!!pressed.left));
          const shift=3*(Number(!!pressed.down)-Number(!!pressed.up));
          // Keep the displacement above a nearby floor.
          const crossed=platforms.some(pl=>a.x>=pl.x && a.x<=pl.x+pl.w && a.y<=pl.y && a.y+shift>pl.y);
          if (!crossed) a.y+=shift;
          a.di=true;
        }
      }
      a.lag--;continue;
    }
    drive(a,held,edge);tickPhysics(a,other);
    advancing.push(a);
  }
  if (p.ground && p.floor===b.floor && !p.capture && !p.captor && !p.lag && !b.lag && !p.dodge && !b.dodge) {
    const gap=b.x-p.x;
    if (Math.abs(gap)<32) {
      const shift=(32-Math.abs(gap))*.16*(Math.sign(gap)||p.face);
      const floor=p.floor;
      p.x=Math.max(floor.x,Math.min(floor.x+floor.w,p.x-shift));
      b.x=Math.max(floor.x,Math.min(floor.x+floor.w,b.x+shift));
    }
  }
  // Both positions and both attack volumes must be sampled before damage changes either move.
  for (const a of advancing) if (!a.lag && !a.captor) advanceMove(a,a===p?b:p,contacts);
  const grabs=contacts.filter(c=>c.m.grab);
  for (const c of contacts.filter(c=>!c.m.grab)) c.m.hit=impact(c.z,c.a,c.m,c.dir);
  if (grabs.length===1) {const c=grabs[0];c.m.hit=impact(c.z,c.a,c.m,c.dir);}
  else if (grabs.length===2) for (const c of grabs) {c.m.hit=true;c.a.vx=-c.a.face*2.5;}
  for (const q of shots) {
    q.x+=q.vx;q.life--;const z=q.boss?p:b;
    const shot=q.variant || moves.shot;
    const w=shot.width || 18,h=shot.height || 14;
    if(overlaps({x:q.x-w/2,y:q.y-h/2,w,h},z) && impact(z,q.boss?b:p,{...moves.shot,damage:shot.damage,kind:'shot'},Math.sign(q.vx),true)) q.life=0;
  }
  shots=shots.filter(q=>q.life>0 && q.x>-110 && q.x<1070);
  for (const q of particles) {q.x+=q.vx;q.y+=q.vy;q.vy+=.12;q.life--;}
  particles=particles.filter(q=>q.life>0);checkStocks();
}

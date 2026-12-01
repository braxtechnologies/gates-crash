'use strict';

// Each athlete has an atlas rigged from their own full-body selection painting.
// The anchor is at the feet. Transparent margins accommodate kicks and raised props.
const RosterSprites = (() => {
  const tile = 216, columns = 6, anchorX = 106, anchorY = 172;
  const ids = new Set(['rob','dominic','linus','phil','edward','richard','bill','sam','jensen','mark','jeff','elon']);
  const frames = [
    'idle','step1','step2','step3','step4','rise','fall','brace','guard','recoil','ledge',
    'wind','jab','drive','up','low','back','down','spin','charge','blast','grab','throw','roll','land','recover'
  ];
  const cells = new Map(frames.map((name,index) => [name, {x:index%columns*tile, y:Math.floor(index/columns)*tile}]));
  const atlases = new Map();
  function load(id) {
    if (!ids.has(id)) return null;
    if (!atlases.has(id)) {
      const image = new Image();
      image.src = 'assets/roster/'+id+'-moves.webp';
      atlases.set(id,image);
    }
    return atlases.get(id);
  }
  function attackPose(m) {
    if (m.t < m.startup) return m.kind==='blast' || m.kind==='recovery' ? 'charge' : 'wind';
    if (m.t >= m.startup+m.active+Math.ceil(m.end*.42)) return 'brace';
    if (m.kind==='blast' || m.kind==='recovery') return m.kind==='blast'?'blast':'recover';
    if (m.grab) return 'grab';
    if (m.zone==='up') return 'up';
    if (m.zone==='down') return 'down';
    if (m.zone==='low' || m.zone==='sweep') return 'low';
    if (m.zone==='back') return 'back';
    if (m.zone==='around') return 'spin';
    return m.kind==='jab' ? 'jab' : 'drive';
  }
  function posture(a,frame) {
    if (a.ledge) return 'ledge';
    if (a.captor || a.stun) return 'recoil';
    if (a.capture) return 'grab';
    if (a.throwPose && frame<a.throwPose.until) return 'throw';
    if (a.dodge) return 'roll';
    if (a.move) return attackPose(a.move);
    if (a.guard || a.shieldStun) return 'guard';
    if (a.squat || a.crouch) return 'brace';
    if (a.landing || a.landPose) return 'land';
    if (!a.ground) return a.vy<0?'rise':'fall';
    if (Math.abs(a.vx)>1) return 'step'+(1+((Math.floor(a.x*a.face/11)%4)+4)%4);
    return 'idle';
  }
  function draw(ctx,a,frame) {
    const sheet=load(a.rosterId);
    if (!sheet?.naturalWidth) return false;
    const name=posture(a,frame), source=cells.get(name);
    ctx.save();
    ctx.translate(a.x,a.y);
    ctx.scale(a.face,1);
    // The ledge hang anchor is thirty world pixels below the platform lip.
    if (name==='ledge') ctx.translate(-7,43);
    if (name==='idle') ctx.translate(0,Math.round(Math.sin(frame*.115)*.8));
    if (name==='brace' && (a.squat || a.crouch)) ctx.scale(1,.80);
    if (name==='roll') {
      const duration=a.ground?22:27;
      ctx.translate(0,-37);
      ctx.rotate((1-a.dodge/duration)*Math.PI*2*Math.sign(a.vx*a.face||1));
      ctx.translate(0,37);
    }
    if (name==='throw' && a.throwPose.back) ctx.scale(-1,1);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sheet,source.x,source.y,tile,tile,-anchorX,-anchorY,tile,tile);
    ctx.restore();
    return true;
  }
  return {draw,load};
})();

function drawRosterFighter(ctx,a,art,frame) {
  return RosterSprites.draw(ctx,a,frame);
}

function preloadRosterFighter(id) {
  return RosterSprites.load(id);
}

'use strict';

// Joint coordinates use the original 128-pixel portraits. Each limb retains its
// painted sleeves, fabric, shoes and highlights as it turns around its joints.
const FighterAnimation = (() => {
  const rigs = {
    hero: {
      hip:[64,80],
      core:[[0,0],[127,0],[127,45],[100,45],[84,53],[82,61],[81,71],[85,76],[82,84],[66,88],[56,87],[45,84],[41,80],[49,73],[57,66],[55,60],[59,51],[58,46],[46,44],[31,51],[0,51]],
      farArm:{j:[[55,49],[43,55],[32,63]], masks:[
        [[51,43],[58,45],[57,53],[51,62],[44,64],[37,58],[38,54],[45,48]],
        [[43,51],[48,56],[43,63],[38,67],[30,71],[23,68],[21,61],[26,55],[32,53]]]},
      nearArm:{j:[[83,58],[97,65],[114,56]],masks:[
        [[80,54],[88,52],[98,53],[100,60],[99,68],[95,73],[82,70],[80,67]],
        [[96,61],[106,58],[108,51],[113,47],[120,48],[124,53],[123,61],[117,65],[110,66],[101,70],[96,70]]]},
      farLeg:{j:[[55,82],[39,95],[26,111]],masks:[
        [[47,75],[56,73],[64,78],[64,86],[51,93],[48,99],[37,102],[30,98],[32,91],[39,84]],
        [[35,89],[47,93],[46,99],[40,105],[33,107],[31,113],[24,116],[19,111],[24,104],[25,98]],
        [[20,104],[29,103],[34,107],[32,115],[36,119],[34,126],[9,128],[7,124],[11,115],[15,111]]]},
      nearLeg:{j:[[78,81],[96,93],[100,110]],masks:[
        [[71,76],[82,72],[91,74],[98,79],[103,86],[102,95],[98,101],[87,98],[82,92],[76,90],[71,88]],
        [[87,90],[99,86],[108,88],[108,98],[105,106],[105,112],[96,114],[92,107],[90,102],[85,101]],
        [[93,104],[103,103],[108,105],[109,111],[114,116],[123,119],[124,125],[120,128],[91,127],[90,121],[93,116]]]}
    },
    boss: {
      hip:[60,87],
      core:[[22,0],[104,0],[104,50],[85,55],[78,57],[77,65],[76,77],[82,86],[78,90],[58,94],[35,88],[33,83],[34,71],[36,61],[36,53],[34,49],[25,44]],
      farArm:{j:[[35,54],[18,60],[19,74]],masks:[
        [[27,48],[35,46],[41,49],[38,57],[34,63],[23,66],[16,70],[9,69],[9,62],[15,55]],
        [[11,60],[22,59],[25,66],[26,71],[28,75],[26,80],[21,84],[14,83],[12,79],[8,74],[6,67]]]},
      nearArm:{j:[[77,60],[92,69],[109,61]],masks:[
        [[75,55],[81,56],[88,59],[98,59],[101,66],[96,73],[90,77],[83,76],[74,71]],
        [[90,64],[98,60],[101,54],[106,50],[113,50],[119,53],[121,61],[119,70],[113,73],[105,73],[101,76],[92,77]]]},
      farLeg:{j:[[48,87],[31,103],[23,119]],masks:[
        [[38,84],[49,85],[57,87],[55,95],[47,99],[36,106],[28,108],[23,103],[24,96],[28,90]],
        [[23,97],[32,96],[38,101],[35,107],[32,114],[32,120],[27,125],[17,124],[14,117],[17,108]],
        [[16,115],[25,115],[32,118],[32,124],[31,128],[7,128],[6,122],[10,119]]]},
      nearLeg:{j:[[70,87],[88,100],[96,118]],masks:[
        [[63,85],[72,83],[79,86],[87,90],[94,94],[97,100],[92,107],[84,107],[79,102],[70,97],[66,96]],
        [[84,98],[93,95],[97,98],[99,105],[103,111],[104,119],[99,123],[89,121],[87,113],[83,109]],
        [[88,116],[97,114],[104,115],[105,117],[113,121],[116,123],[115,128],[88,128],[87,124]]]}
    }
  };
  const bones = ['farArm','nearArm','farLeg','nearLeg'];
  const cache = new Map();
  function layer() {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    return canvas;
  }
  function polygon(g, points) {
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  }
  function prepare(name, image) {
    if (!image?.naturalWidth) return null;
    if (cache.has(name)) return cache.get(name);
    const spec=rigs[name], body=layer(), bodyCtx=body.getContext('2d');
    bodyCtx.save();polygon(bodyCtx,spec.core);bodyCtx.clip();bodyCtx.drawImage(image,0,0,128,128);bodyCtx.restore();
    const parts={};
    for (const key of bones) {
      parts[key]=spec[key].masks.map(mask=>{
        const tile=layer(), g=tile.getContext('2d');
        g.save();polygon(g,mask);g.clip();g.drawImage(image,0,0,128,128);g.restore();

        return tile;
      });
    }
    const rig={body,spec,parts,boss:name==='boss'};cache.set(name,rig);return rig;
  }
  const pt=(x,y)=>[x,y];
  const add=(a,x,y)=>[a[0]+x,a[1]+y];
  const mix=(a,b,t)=>a+(b-a)*t;
  function posture(spec,a,t) {
    const wrists=[spec.farArm.j[2],spec.nearArm.j[2]], feet=[spec.farLeg.j[2],spec.nearLeg.j[2]];
    const pose={dx:0,dy:0,lean:0,wrists:wrists.slice(),feet:feet.slice(),shoes:[0,0],arms:[1,1],knees:[1,-1],reach:1};
    const m=a.move, hero=!a.boss;
    const brace=(depth)=>{
      pose.dy+=depth;pose.lean=.05;
      pose.wrists=[pt(49,62+depth),pt(92,53+depth)];
    };
    if (a.ledge) {
      // The physics origin hangs 30 world pixels below the lip.
      pose.dx=-10;pose.dy=49;pose.lean=-.08;
      pose.wrists=[pt(65,91),pt(82,91)];
      pose.feet=[pt(39,155),pt(65,153)];pose.knees=[-1,-1];
    } else if (a.captor || a.stun) {
      const knock=a.vx*a.face>=0?1:-1;
      pose.lean=knock*.3;pose.dy=-3;
      pose.wrists=[pt(23,47),pt(109,39)];pose.feet=[pt(36,111),pt(88,103)];
      pose.shoes=[-.22,.34];pose.knees=[-1,-1];
    } else if (a.capture) {
      brace(5);pose.dx=5;pose.wrists=[pt(97,57),pt(115,67)];pose.reach=1.4;
    } else if (a.throwPose && t<a.throwPose.until) {
      const u=(a.throwPose.until-t)/12, side=a.throwPose.back?-1:1;
      pose.dx=side*7*u;pose.lean=side*.18*u;pose.dy=4;
      pose.wrists=[pt(67+side*36,49),pt(74+side*47,43)];
    } else if (a.dodge) {
      const u=a.dodge/(a.ground?22:27);
      brace(17);pose.dx=4;pose.lean=.3;pose.wrists=[pt(54,63),pt(82,61)];
      if(!a.ground) {pose.feet=[pt(49,104),pt(73,98)];pose.knees=[-1,-1];}
      pose.spin=(1-u)*Math.PI*2*Math.sign(a.vx*a.face || 1);
    } else if (m) {
      const strike=m.t<m.startup ? 0 : m.t<m.startup+m.active ? 1 :
        Math.max(0,1-(m.t-m.startup-m.active)/Math.max(1,m.end*.78));
      const wind=m.t<m.startup ? Math.min(1,(m.t+1)/m.startup) : 0;
      const heavy=m.kind.toLowerCase().includes('smash');
      brace(wind*(heavy?11:5));pose.lean=-wind*(heavy?.16:.08);
      pose.reach=1+(heavy?.71:.48)*strike;
      let target, support=pt(49,62),toe=null;
      switch(m.zone || m.kind) {
        case 'up':
          target=pt(78,2);support=pt(49,43);pose.lean-=strike*.10;
          pose.dy-=strike*5;break;
        case 'down':
          target=pt(88,95);toe=pt(77,139);support=pt(35,42);
          pose.feet[0]=pt(39,101);pose.knees=[-1,-1];break;
        case 'back':
          target=pt(24,62);toe=pt(-4,73);support=pt(96,47);pose.lean+=strike*.2;
          pose.feet[1]=pt(90,112);pose.knees=[-1,-1];break;
        case 'low': case 'sweep':
          pose.dy+=strike*20;pose.dx-=strike*5;target=pt(106,91);
          toe=pt(130,113);support=pt(36,80);pose.knees=[-1,-1];break;
        case 'around':
          target=pt(117,46);support=pt(18,46);
          pose.feet=[pt(31,101),pt(108,96)];
          if(m.kind==='recovery') {target=pt(88,8);pose.feet=[pt(40,128),pt(94,117)];}
          break;
        case 'blast':
          target=pt(123,68);support=pt(102,68);pose.lean-=strike*.10;break;
        default:
          target=m.grab?pt(125,68):pt(133,58);pose.dx+=strike*(heavy?13:7);
          pose.lean+=strike*(heavy?.24:.16);support=m.grab?pt(104,60):pt(39,60);
          if(m.kind==='forwardAir') {toe=pt(125,72);pose.feet[0]=pt(44,106);}
      }
      const prepFront=pt(82-(heavy?11:4)*wind,57+6*wind);
      pose.wrists=[pt(mix(wrists[0][0],support[0],strike),mix(wrists[0][1],support[1],strike)),
        pt(mix(prepFront[0],target[0],strike),mix(prepFront[1],target[1],strike))];
      if(toe) {const i=m.zone==='back'?0:1;pose.feet[i]=[mix(feet[i][0],toe[0],strike),mix(feet[i][1],toe[1],strike)];pose.shoes[i]=(i===0?-.3:-.19)*strike;}
    } else if (a.guard || a.shieldStun) {
      brace(a.shieldStun?14:8);pose.wrists=[pt(64,58),pt(84,46)];pose.lean=-.08;
    } else if (a.squat || a.landing || a.crouch || a.landPose) {
      brace(a.crouch?14:a.squat?12:Math.min(16,3+(a.landing || a.landPose)*1.25));pose.wrists=[pt(37,79),pt(98,75)];
    } else if (!a.ground) {
      const rising=a.vy<0;
      pose.dy=-2;pose.lean=rising?.1:-.09;
      pose.wrists=rising?[pt(39,71),pt(93,34)]:[pt(27,48),pt(110,44)];
      pose.feet=rising?[pt(39,119),pt(83,98)]:[pt(39,108),pt(89,120)];
      pose.knees=[-1,-1];pose.shoes=rising?[.43,-.35]:[.12,.2];
    } else if (Math.abs(a.vx)>1) {
      // Distance drives stride so a stopped fighter never runs in place.
      const stride=a.x*.065*a.face, wave=Math.sin(stride), speed=Math.min(1,Math.abs(a.vx)/4);
      pose.lean=.18*speed;pose.dx=2;pose.dy=1+3*Math.abs(wave);
      pose.knees=[-1,-1];
      for(let i=0;i<2;i++) {
        const c=i?1:-1, lift=Math.max(0,Math.cos(stride)*c);
        pose.feet[i]=pt((hero?65:60)+c*wave*31*speed,feet[i][1]-lift*15*speed);
        pose.shoes[i]=c*wave*.24;
        pose.wrists[i]=pt(69-c*wave*23*speed,58+Math.max(0,c*wave)*11);
      }
    } else {
      pose.dy=Math.sin(t*.12+(hero?0:1))*.9;
    }
    return pose;
  }
  function jointPose(spec,pose,p) {
    const h=spec.hip, cs=Math.cos(pose.lean), sn=Math.sin(pose.lean), x=p[0]-h[0],y=p[1]-h[1];
    return [h[0]+pose.dx+x*cs-y*sn,h[1]+pose.dy+x*sn+y*cs];
  }
  function segment(g,tile,base,end,origin,dest) {
    const dx=end[0]-base[0],dy=end[1]-base[1],x=dest[0]-origin[0],y=dest[1]-origin[1];
    g.save();g.translate(origin[0],origin[1]);g.rotate(Math.atan2(y,x)-Math.atan2(dy,dx));
    const stretch=Math.hypot(x,y)/Math.hypot(dx,dy);
    if(Math.abs(stretch-1)>.006) {const ref=Math.atan2(dy,dx);g.rotate(ref);g.scale(stretch,1);g.rotate(-ref);}
    g.drawImage(tile,-base[0],-base[1]);g.restore();
  }
  function limb(g,rig,pose,key,i,foot) {
    const joints=rig.spec[key].j, pieces=rig.parts[key], origin=jointPose(rig.spec,pose,joints[0]);
    const goal=(foot?pose.feet:pose.wrists)[i];
    const x=goal[0]-origin[0],y=goal[1]-origin[1],dir=Math.atan2(y,x);
    const l1=Math.hypot(joints[1][0]-joints[0][0],joints[1][1]-joints[0][1]);
    const l2=Math.hypot(joints[2][0]-joints[1][0],joints[2][1]-joints[1][1]);
    const dist=Math.max(Math.abs(l1-l2)+.01,Math.min((l1+l2)*(foot?1.07:pose.reach),Math.hypot(x,y)));
    const extend=Math.max(1,dist/(l1+l2)),upper=l1*extend,lower=l2*extend;
    const bend=(foot?pose.knees:pose.arms)[i]*Math.acos(Math.max(-1,Math.min(1,(dist*dist+upper*upper-lower*lower)/(2*dist*upper))));
    const mid=add(origin,Math.cos(dir+bend)*upper,Math.sin(dir+bend)*upper);
    const tip=add(origin,Math.cos(dir)*dist,Math.sin(dir)*dist);
    // Underpaint the joint overlaps. They keep the cloth continuous when the
    // knees and elbows bend beyond the angle in the photographed sprite.
    g.save();g.lineCap='round';g.lineJoin='round';
    g.lineWidth=foot?9:6;g.strokeStyle=rig.boss?(foot?'#8a562e':'#254a96'):(foot?'#332b50':'#ad6120');
    g.beginPath();g.moveTo(origin[0],origin[1]);g.lineTo(mid[0],mid[1]);g.lineTo(tip[0],tip[1]);g.stroke();
    g.restore();
    segment(g,pieces[0],joints[0],joints[1],origin,mid);
    segment(g,pieces[1],joints[1],joints[2],mid,tip);
    if (foot) {
      g.save();g.translate(tip[0],tip[1]);g.rotate(pose.shoes[i]);g.drawImage(pieces[2],-joints[2][0],-joints[2][1]);g.restore();
    }
  }
  function draw(g,a,art,t) {
    const name=a.boss?'boss':'hero', rig=prepare(name,art[name]);
    if(!rig) return;
    const pose=posture(rig.spec,a,t), h=rig.spec.hip;
    g.save();g.translate(a.x,a.y);g.scale(a.face*(a.boss?91:100)/128,(a.boss?102:110)/128);
    if(a.crouch || a.squat) g.scale(1,.76);
    g.translate(-64,-126);g.imageSmoothingEnabled=false;
    if (a.ground && Math.abs(a.vx)<=1 && !a.move && !a.capture && !a.captor && !a.stun &&
        !a.ledge && !a.dodge && !a.guard && !a.shieldStun && !a.squat && !a.landing &&
        !a.crouch && !a.landPose && !(a.throwPose && t<a.throwPose.until)) {
      // Preserve the artist's entire resting silhouette, including fine hair.
      g.drawImage(art[name],0,Math.round(pose.dy),128,128);g.restore();return;
    }
    if (a.move?.kind==='smash') {
      const m=a.move, phase=m.t<m.startup?'windup':m.t<m.startup+m.active?'active':'recover';
      const keyframe=art[name+'-'+phase];
      if(keyframe?.naturalWidth) {
        const shift=phase==='active'?10:phase==='windup'?-4:3;
        g.drawImage(keyframe,shift-4,-3,136,131);g.restore();return;
      }
    }
    if(pose.spin) {g.translate(64,88);g.rotate(pose.spin);g.translate(-64,-88);}
    limb(g,rig,pose,'farLeg',0,true);limb(g,rig,pose,'farArm',0,false);limb(g,rig,pose,'nearLeg',1,true);
    g.save();g.translate(h[0]+pose.dx,h[1]+pose.dy);g.rotate(pose.lean);g.drawImage(rig.body,-h[0],-h[1]);g.restore();
    limb(g,rig,pose,'nearArm',1,false);
    g.restore();
  }
  return {draw};
})();
function drawFighterPose(ctx, fighter, art, frame) {
  FighterAnimation.draw(ctx,fighter,art,frame);
}

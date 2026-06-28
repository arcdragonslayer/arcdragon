/* ============================================================
   ROOM: MONSTER ARENA — 3rd-person shooter w/ your real avatar.
   Survive waves of voxel monsters, then the MONSTER KING boss.
   ============================================================ */
(function(){
  const T=window.THREE;
  const ARENA_R=15;
  let group, player, gun=null;
  let bullets=[], monsters=[], boss=null;
  let hp, maxhp, score, wave, cycle, cooldown, spawnGap, alive, shooting;
  let md, mu, deadTimer, victoryTimer, victory;

  function mkMon(tier, cycle){
    const cols=['#ff6b35','#a14bff','#16f4d0'];
    const c=cols[tier%3], hex=new T.Color(c).getHex();
    const g=new T.Group();
    const m=new T.MeshLambertMaterial({color:c,emissive:hex,emissiveIntensity:0.45});
    const body=new T.Mesh(new T.BoxGeometry(0.8,0.8,0.8),m); body.position.y=0.6; g.add(body);
    [-1,1].forEach(s=>{const h=new T.Mesh(new T.BoxGeometry(0.14,0.3,0.14),m);h.position.set(s*0.2,1.1,0);h.rotation.z=-s*0.3;g.add(h);});
    [-0.18,0.18].forEach(x=>{const e=new T.Mesh(new T.BoxGeometry(0.14,0.14,0.06),new T.MeshBasicMaterial({color:0xffffff}));e.position.set(x,0.66,0.42);g.add(e);
      const p=new T.Mesh(new T.BoxGeometry(0.06,0.08,0.05),new T.MeshBasicMaterial({color:0xff0033}));p.position.set(x,0.66,0.45);g.add(p);});
    [-0.22,0.22].forEach(x=>{const l=new T.Mesh(new T.BoxGeometry(0.18,0.3,0.18),m);l.position.set(x,0.15,0);g.add(l);});
    const spd=(1.6+tier*0.5)*(1+cycle*0.18);
    return {mesh:g, hp:(2+tier*2), r:0.7, spd, touch:0.6+tier*0.2, points:(10+tier*10), ph:Math.random()*6, kb:0};
  }

  function mkBoss(cycle){
    const g=new T.Group();
    const hex=0xff2d95;
    const m=new T.MeshLambertMaterial({color:'#ff2d95',emissive:hex,emissiveIntensity:0.5});
    const body=new T.Mesh(new T.BoxGeometry(2.2,2.0,2.0),m); body.position.y=1.5; g.add(body);
    const head=new T.Mesh(new T.BoxGeometry(1.4,1.2,1.2),m); head.position.y=3.0; g.add(head);
    // crown
    const band=new T.Mesh(new T.BoxGeometry(1.5,0.3,1.5),new T.MeshBasicMaterial({color:0xffe14d})); band.position.y=3.8; g.add(band);
    for(let i=-1;i<=1;i++){const sp=new T.Mesh(new T.BoxGeometry(0.25,0.4,0.25),new T.MeshBasicMaterial({color:0xffe14d}));sp.position.set(i*0.45,4.1,0);g.add(sp);}
    [-0.4,0.4].forEach(x=>{const e=new T.Mesh(new T.BoxGeometry(0.3,0.3,0.1),new T.MeshBasicMaterial({color:0xffffff}));e.position.set(x,3.1,0.62);g.add(e);
      const p=new T.Mesh(new T.BoxGeometry(0.12,0.16,0.08),new T.MeshBasicMaterial({color:0xff0033}));p.position.set(x,3.1,0.66);g.add(p);});
    [-1.5,1.5].forEach(s=>{const arm=new T.Mesh(new T.BoxGeometry(0.5,1.6,0.5),m);arm.position.set(s,1.6,0);g.add(arm);});
    const max=60+cycle*40;
    return {mesh:g, hp:max, max, r:1.8, spd:1.0+cycle*0.15, touch:1.4, ph:0};
  }

  ROOMS.register({
    id:'arena', name:'MONSTER ARENA', accent:'#ff2d95',
    build(ctx){
      group=ctx.group;
      const disc=new T.Mesh(new T.CircleGeometry(ARENA_R,48),
        new T.MeshLambertMaterial({color:0x1a0420,emissive:0x33060f,emissiveIntensity:0.4}));
      disc.rotation.x=-Math.PI/2; disc.position.y=0.03; group.add(disc);
      const ring=new T.Mesh(new T.TorusGeometry(ARENA_R,0.18,8,64),new T.MeshBasicMaterial({color:0xff2d95}));
      ring.rotation.x=Math.PI/2; ring.position.y=0.1; group.add(ring);
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; const x=Math.cos(a)*8.5, z=Math.sin(a)*8.5;
        const pil=new T.Mesh(new T.BoxGeometry(1,3,1),new T.MeshLambertMaterial({color:0x12082e,emissive:0x3a0ca3,emissiveIntensity:0.3}));
        pil.position.set(x,1.5,z); group.add(pil); ctx.addCollider(x,z,0.8); }
      const sign=ctx.makeSign('MONSTER ARENA','SURVIVE THE SWARM','#ff2d95',4.2); sign.position.set(0,7.4,-11); group.add(sign);

      // ---- DECOR (static, edges/background/overhead — center kept clear) ----
      const PINK=0xff2d95, RED=0xff1f4f, HOT=0xff6b9d, YEL=0xffe14d;
      const matPink=new T.MeshBasicMaterial({color:PINK});
      const matRed=new T.MeshBasicMaterial({color:RED});
      const matDark=new T.MeshLambertMaterial({color:0x100018,emissive:0x2a0414,emissiveIntensity:0.35});
      const matSteel=new T.MeshLambertMaterial({color:0x1b1622,emissive:0x140310,emissiveIntensity:0.2});
      const matChain=new T.MeshLambertMaterial({color:0x3a3340,emissive:0x120208,emissiveIntensity:0.15});

      // Hanging JUMBOTRON over center (high overhead — does not block play)
      (function(){
        const jt=new T.Group(); jt.position.set(0,14,0);
        const housing=new T.Mesh(new T.BoxGeometry(6.4,3.2,6.4),matDark); jt.add(housing);
        // four glowing screens
        [[0,0,3.25,0],[0,0,-3.25,Math.PI],[3.25,0,0,Math.PI/2],[-3.25,0,0,-Math.PI/2]].forEach(s=>{
          const sc=new T.Mesh(new T.PlaneGeometry(5.4,2.4),new T.MeshBasicMaterial({color:0x2a0010}));
          sc.position.set(s[0],0,s[2]); sc.rotation.y=s[3]; jt.add(sc);
          const grid=new T.Mesh(new T.PlaneGeometry(5.4,0.18),matPink);
          grid.position.set(s[0],0.7,s[2]); grid.rotation.y=s[3]; jt.add(grid);
          const grid2=new T.Mesh(new T.PlaneGeometry(5.4,0.18),matRed);
          grid2.position.set(s[0],-0.7,s[2]); grid2.rotation.y=s[3]; jt.add(grid2);
        });
        const trim=new T.Mesh(new T.BoxGeometry(6.7,0.25,6.7),matPink); trim.position.y=1.7; jt.add(trim);
        // suspension cables to ceiling
        [[2.6,2.6],[-2.6,2.6],[2.6,-2.6],[-2.6,-2.6]].forEach(c=>{
          const cab=new T.Mesh(new T.CylinderGeometry(0.06,0.06,8,5),matChain);
          cab.position.set(c[0],5.6,c[1]); jt.add(cab);
        });
        group.add(jt);
      })();

      // Floodlights on poles around the rim
      for(let i=0;i<8;i++){
        const a=(i/8)*Math.PI*2 + Math.PI/8;
        const x=Math.cos(a)*(ARENA_R+3.2), z=Math.sin(a)*(ARENA_R+3.2);
        const pole=new T.Mesh(new T.CylinderGeometry(0.22,0.28,9,8),matSteel);
        pole.position.set(x,4.5,z); group.add(pole);
        const head=new T.Group(); head.position.set(x,9.2,z); head.lookAt(0,2,0);
        const rig=new T.Mesh(new T.BoxGeometry(2.0,0.5,0.5),matDark); head.add(rig);
        for(let k=-1;k<=1;k++){
          const lamp=new T.Mesh(new T.BoxGeometry(0.55,0.55,0.3),new T.MeshBasicMaterial({color:0xfff0f6}));
          lamp.position.set(k*0.7,0,0.25); head.add(lamp);
        }
        group.add(head);
      }

      // Hazard-stripe wall panels ringing the arena (just outside rim, no colliders)
      for(let i=0;i<16;i++){
        const a=(i/16)*Math.PI*2;
        const x=Math.cos(a)*(ARENA_R+1.4), z=Math.sin(a)*(ARENA_R+1.4);
        const panel=new T.Mesh(new T.BoxGeometry(0.4,2.2,3.4),matDark);
        panel.position.set(x,1.1,z); panel.lookAt(0,1.1,0); group.add(panel);
        const stripe=new T.Mesh(new T.PlaneGeometry(3.2,0.45),(i%2?matYel(YEL):matRed));
        stripe.position.set(Math.cos(a)*(ARENA_R+1.2),1.5,Math.sin(a)*(ARENA_R+1.2));
        stripe.lookAt(0,1.5,0); group.add(stripe);
        const stripe2=new T.Mesh(new T.PlaneGeometry(3.2,0.45),matPink);
        stripe2.position.set(Math.cos(a)*(ARENA_R+1.2),0.7,Math.sin(a)*(ARENA_R+1.2));
        stripe2.lookAt(0,0.7,0); group.add(stripe2);
      }
      function matYel(c){ return new T.MeshBasicMaterial({color:c}); }

      // Chained barrier / cage posts around the rim, linked by neon "chains"
      const postN=12;
      for(let i=0;i<postN;i++){
        const a=(i/postN)*Math.PI*2;
        const x=Math.cos(a)*(ARENA_R+0.6), z=Math.sin(a)*(ARENA_R+0.6);
        const post=new T.Mesh(new T.CylinderGeometry(0.16,0.16,2.6,6),matSteel);
        post.position.set(x,1.3,z); group.add(post);
        const cap=new T.Mesh(new T.BoxGeometry(0.4,0.3,0.4),matPink); cap.position.set(x,2.7,z); group.add(cap);
        // chain link to next post (two strands)
        const a2=((i+1)/postN)*Math.PI*2;
        const x2=Math.cos(a2)*(ARENA_R+0.6), z2=Math.sin(a2)*(ARENA_R+0.6);
        [1.0,1.9].forEach(y=>{
          const dx=x2-x, dz=z2-z, len=Math.hypot(dx,dz);
          const chain=new T.Mesh(new T.CylinderGeometry(0.05,0.05,len,4),matChain);
          chain.position.set((x+x2)/2,y,(z+z2)/2);
          chain.rotation.z=Math.PI/2; chain.rotation.y=-Math.atan2(dz,dx);
          group.add(chain);
        });
      }

      // Skull / totem props ringing the perimeter (beyond the rim — play area clear)
      for(let i=0;i<6;i++){
        const a=i/6*Math.PI*2 + Math.PI/6;
        const x=Math.cos(a)*(ARENA_R+2.2), z=Math.sin(a)*(ARENA_R+2.2);
        const totem=new T.Group(); totem.position.set(x,0,z); totem.lookAt(0,0,0);
        const base=new T.Mesh(new T.BoxGeometry(0.9,1.1,0.9),matSteel); base.position.y=0.55; totem.add(base);
        const skull=new T.Mesh(new T.BoxGeometry(0.7,0.7,0.7),new T.MeshLambertMaterial({color:0xf2e9e4,emissive:0x331020,emissiveIntensity:0.3}));
        skull.position.y=1.5; totem.add(skull);
        [-0.16,0.16].forEach(ex=>{const eye=new T.Mesh(new T.BoxGeometry(0.16,0.16,0.05),matRed);eye.position.set(ex,1.55,0.36);totem.add(eye);});
        const jaw=new T.Mesh(new T.BoxGeometry(0.5,0.18,0.1),matDark); jaw.position.set(0,1.2,0.34); totem.add(jaw);
        // glowing horns
        [-1,1].forEach(s=>{const horn=new T.Mesh(new T.ConeGeometry(0.12,0.55,5),matPink);horn.position.set(s*0.32,2.0,0);horn.rotation.z=s*0.5;totem.add(horn);});
        group.add(totem);
      }

      // Glowing floor hazard rings (flat, decorative — center stays open)
      [4.5,7.0,9.5,12.0].forEach((r,idx)=>{
        const hz=new T.Mesh(new T.RingGeometry(r-0.06,r+0.06,64),
          new T.MeshBasicMaterial({color:idx%2?RED:HOT,side:T.DoubleSide,transparent:true,opacity:0.55}));
        hz.rotation.x=-Math.PI/2; hz.position.y=0.05; group.add(hz);
      });
      // hazard tick marks on the outer ring
      for(let i=0;i<24;i++){
        const a=(i/24)*Math.PI*2;
        const tick=new T.Mesh(new T.BoxGeometry(0.14,0.02,0.8),matPink);
        tick.position.set(Math.cos(a)*12.0,0.06,Math.sin(a)*12.0);
        tick.rotation.y=-a; group.add(tick);
      }
    },

    enter(ctx){
      player=ctx.player;
      ctx.setSpawn(0,10,Math.PI); ctx.setCam({y:12.5,back:13.5,follow:0.5}); ctx.setWeapon(true);
      bullets.length=0; monsters.length=0; boss=null;
      hp=maxhp=100; score=0; wave=0; cycle=0; cooldown=0; spawnGap=0; alive=true; shooting=false; deadTimer=0; victoryTimer=0; victory=false;
      gun=new T.Mesh(new T.BoxGeometry(0.2,0.2,0.7),new T.MeshLambertMaterial({color:0x222222,emissive:0xff2d95,emissiveIntensity:0.6}));
      gun.position.set(0.4,1.05,0.35); player.add(gun);
      md=(e)=>{ if(e.button===0) shooting=true; }; mu=(e)=>{ if(e.button===0) shooting=false; };
      window.addEventListener('mousedown',md); window.addEventListener('mouseup',mu);
      ctx.hud.set({label:'WAVE 1',score:0,hp:1});
      ctx.hud.banner('MONSTER ARENA','CLICK = blast • SPACE = jump • WASD = dodge',2000);
      nextWave(ctx);
    },

    update(ctx,dt,t){
      if(!group) return;
      const px=player.position.x, pz=player.position.z;

      if(alive){
        cooldown-=dt;
        if(shooting && cooldown<=0){ shoot(ctx); cooldown=0.2; }
      }
      // bullets
      for(const b of bullets){ if(b.dead)continue; b.mesh.position.x+=b.vx*dt; b.mesh.position.z+=b.vz*dt; b.life-=dt; if(b.life<=0)b.dead=true; }

      // monsters
      for(const mo of monsters){
        if(mo.dead)continue;
        const dx=px-mo.mesh.position.x, dz=pz-mo.mesh.position.z, d=Math.hypot(dx,dz)||1;
        mo.mesh.position.x+=dx/d*mo.spd*dt; mo.mesh.position.z+=dz/d*mo.spd*dt;
        mo.mesh.rotation.y=Math.atan2(dx,dz);
        mo.mesh.position.y=Math.abs(Math.sin(t*6+mo.ph))*0.14;
        if(alive && d<1.1){ hp-=mo.touch*dt*22; }
        for(const b of bullets){ if(b.dead)continue;
          if(Math.hypot(b.mesh.position.x-mo.mesh.position.x,b.mesh.position.z-mo.mesh.position.z)<mo.r){
            b.dead=true; mo.hp-=b.dmg; if(mo.hp<=0) killMon(ctx,mo); } }
      }
      // boss
      if(boss && !boss.dead){
        const dx=px-boss.mesh.position.x, dz=pz-boss.mesh.position.z, d=Math.hypot(dx,dz)||1;
        boss.mesh.position.x+=dx/d*boss.spd*dt; boss.mesh.position.z+=dz/d*boss.spd*dt;
        boss.mesh.rotation.y=Math.atan2(dx,dz);
        if(alive && d<2.4){ hp-=boss.touch*dt*22; }
        for(const b of bullets){ if(b.dead)continue;
          if(Math.hypot(b.mesh.position.x-boss.mesh.position.x,b.mesh.position.z-boss.mesh.position.z)<boss.r){
            b.dead=true; boss.hp-=b.dmg; flashColor(boss.mesh);
            if(boss.hp<=0){ winBoss(ctx); break; } } }
      }

      // cull
      for(let i=bullets.length-1;i>=0;i--){ if(bullets[i].dead){ group.remove(bullets[i].mesh); bullets.splice(i,1); } }
      for(let i=monsters.length-1;i>=0;i--){ if(monsters[i].dead) monsters.splice(i,1); }

      // wave progression
      if(alive && !boss && monsters.length===0){ spawnGap-=dt; if(spawnGap<=0) nextWave(ctx); }

      // hud + death
      if(alive){
        ctx.hud.set({ label: boss&&!boss.dead?'★ MONSTER KING ★':'WAVE '+wave, score,
          hp:Math.max(0,hp)/maxhp, boss: boss&&!boss.dead?boss.hp/boss.max:undefined });
        if(hp<=0) die(ctx);
      } else if(victory){
        victoryTimer-=dt; if(victoryTimer<=0){ victory=false; alive=true; nextWave(ctx); }
      } else {
        deadTimer-=dt; if(deadTimer<=0) resetFight(ctx);
      }
    },

    exit(){ cleanup(); }
  });

  function shoot(ctx){
    const yaw=ctx.player.rotation.y;
    const fx=Math.sin(yaw), fz=Math.cos(yaw);
    const b=new T.Mesh(new T.BoxGeometry(0.2,0.2,0.5),new T.MeshBasicMaterial({color:0x16f4d0}));
    b.position.set(ctx.player.position.x+fx*0.9, 1.05, ctx.player.position.z+fz*0.9);
    b.rotation.y=yaw; group.add(b);
    bullets.push({mesh:b, vx:fx*24, vz:fz*24, life:1.3, dmg:2.4, dead:false});
  }
  function killMon(ctx,mo){
    mo.dead=true; group.remove(mo.mesh); score+=mo.points;
  }
  function flashColor(mesh){ mesh.traverse(o=>{ if(o.material&&o.material.emissive){ o.material.emissiveIntensity=1.0; setTimeout(()=>{ if(o.material&&o.material.emissive) o.material.emissiveIntensity=0.5; },60);} }); }

  function nextWave(ctx){
    wave++;
    if(wave>=4){ spawnBoss(ctx); return; }
    const n=3+wave*2;
    for(let i=0;i<n;i++){
      const a=Math.random()*Math.PI*2, R=ARENA_R-1.5;
      const mo=mkMon((Math.random()*Math.min(3,wave))|0, cycle);
      mo.mesh.position.set(Math.cos(a)*R,0,Math.sin(a)*R); group.add(mo.mesh); monsters.push(mo);
    }
    ctx.hud.banner('WAVE '+wave, n+' monsters', 1400);
    spawnGap=1.2;
  }
  function spawnBoss(ctx){
    boss=mkBoss(cycle);
    boss.mesh.position.set(0,0,-ARENA_R+3); group.add(boss.mesh);
    ctx.hud.banner('★ MONSTER KING ★','BOSS — blast it down!',2000);
  }
  function winBoss(ctx){
    if(boss){ group.remove(boss.mesh); boss.dead=true; boss=null; }
    const reward=80+cycle*40;
    ctx.award(reward, '👑 KING DOWN! +'+reward+' DRAGO');
    ctx.hud.banner('VICTORY!','+'+reward+' DRAGO • next cycle harder',2200);
    cycle++; wave=0; hp=Math.min(maxhp,hp+40); spawnGap=2.0;
    alive=false; victory=true; victoryTimer=2.2;
  }
  function die(ctx){
    alive=false; deadTimer=3.2;
    const reward=Math.max(5,Math.floor(score/4));
    ctx.award(reward, '+'+reward+' DRAGO');
    ctx.hud.banner('DEFEATED','SCORE '+score+'  +'+reward+' DRAGO • retrying...',3000);
    ctx.hud.set({label:'DOWN',score,hp:0});
  }
  function resetFight(ctx){
    for(const mo of monsters){ group&&group.remove(mo.mesh); } monsters.length=0;
    for(const b of bullets){ group&&group.remove(b.mesh); } bullets.length=0;
    if(boss){ group.remove(boss.mesh); boss=null; }
    hp=maxhp; score=0; wave=0; alive=true; victory=false; victoryTimer=0; spawnGap=0; cooldown=0;
    nextWave(ctx);
  }
  function cleanup(){
    if(md){ window.removeEventListener('mousedown',md); md=null; }
    if(mu){ window.removeEventListener('mouseup',mu); mu=null; }
    if(gun && player){ player.remove(gun); gun=null; }
    bullets.length=0; monsters.length=0; boss=null; shooting=false; victory=false; victoryTimer=0; group=null;
  }
})();

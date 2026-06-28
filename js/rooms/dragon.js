/* ============================================================
   ROOM: DRAGON'S LAIR — boss fight vs the CRIMSON FLAME DRAGON.
   Enter the glowing red gate → straight into the fight.
   Loads assets/models/dragon.glb (rigged Meshy dragon). The dragon
   FLIES, FLAPS its wings (procedural bone animation), and BREATHES
   FIRE from its mouth. Falls back to a procedural voxel dragon
   while the model loads / if it fails.
   ------------------------------------------------------------
   CLICK = blast (auto-homes the flying dragon) • WASD = dodge fire
   SPACE = jump • E = leave
   ============================================================ */
(function(){
  const T=window.THREE;
  const LAIR_R=18, TARGET_H=7.2, FLY_Y=2.4;

  // module-level cache so the GLB only loads ONCE per session
  let cachedGLB=null, glbState='idle';   // idle | loading | ok | fail
  let roomActive=false;
  let skinned=null, wingBones=null;      // for procedural wing flap on the rigged GLB

  let group=null, player=null, gun=null;
  let rig=null, visual=null, isGLBVisual=false;
  let bullets=[], fire=[], fireballs=[], embers=[];
  let php, pmax, dhp, dmax, cycle, phase, lastStage, rage=0;   // rage: 0 (full HP) → 1 (last bar) = faster/harder
  let alive, dragonDead, shooting, cooldown, clk;
  let breathState, breathT, breathDir, atkTimer, swoop, swoopT, hitFlash;
  let deadTimer, winTimer, mode, md, mu, ui=null;
  let canWin=false, introT=0, taunted=false;   // dragon can only be slain on the 11th attempt
  const WIN_AFTER=10;                           // must survive/try 10 times; 11th is beatable
  const STAGES=5;
  const STAGE_COLS=['#16f4d0','#39ff14','#ffe14d','#ff7a1a','#ff2a08']; // [stage1 .. stage5]; full bar = red, last = cyan

  // ---------- procedural fallback dragon (also shown while GLB loads) ----------
  function buildProcDragon(){
    const g=new T.Group();
    const skin=new T.MeshLambertMaterial({color:0xb01010,emissive:0x5a0606,emissiveIntensity:0.5});
    const belly=new T.MeshLambertMaterial({color:0xe8a23a,emissive:0x6a3a08,emissiveIntensity:0.3});
    const horn=new T.MeshLambertMaterial({color:0x2a0a0a});
    const box=(w,h,d,m)=>new T.Mesh(new T.BoxGeometry(w,h,d),m);
    const body=box(2.2,1.8,3.4,skin); body.position.y=3.0; g.add(body);
    const bl=box(1.4,0.5,2.6,belly); bl.position.set(0,2.3,0.2); g.add(bl);
    const neck=box(1.0,1.0,1.6,skin); neck.position.set(0,3.9,2.0); neck.rotation.x=-0.5; g.add(neck);
    const head=new T.Group(); head.position.set(0,4.6,3.2); g.add(head);
    head.add(box(1.1,1.0,1.4,skin));
    const jaw=box(1.0,0.4,1.2,belly); jaw.position.set(0,-0.5,0.3); head.add(jaw);
    [-1,1].forEach(s=>{ const h=new T.Mesh(new T.ConeGeometry(0.16,0.8,6),horn); h.position.set(s*0.35,0.7,-0.3); h.rotation.x=-0.4; head.add(h); });
    [-0.32,0.32].forEach(x=>{ const e=box(0.2,0.22,0.1,new T.MeshBasicMaterial({color:0xffe14d})); e.position.set(x,0.2,0.66); head.add(e); });
    [-1,1].forEach(s=>{ const w=box(0.2,2.6,3.2,new T.MeshLambertMaterial({color:0x7a0808,emissive:0x3a0404,emissiveIntensity:0.4}));
      w.position.set(s*1.6,4.0,-0.2); w.rotation.z=s*0.5; w.rotation.y=s*0.3; g.add(w); g.userData['wing'+(s>0?'R':'L')]=w; });
    let ty=2.8,tz=-2.0; for(let i=0;i<5;i++){ const seg=box(0.9-i*0.13,0.7-i*0.1,0.9,skin); seg.position.set(0,ty,tz); g.add(seg); tz-=0.85; ty-=0.18; }
    [[-0.8,1],[0.8,1],[-0.7,-1],[0.7,-1]].forEach(([x,zs])=>{ const l=box(0.5,1.6,0.5,skin); l.position.set(x,1.0,zs*1.0); g.add(l); });
    return g;
  }

  // ---------- GLB loader (once) ----------
  function loadGLB(){
    if(glbState!=='idle') return;
    if(!T.GLTFLoader){ glbState='fail'; return; }
    glbState='loading';
    try{
      new T.GLTFLoader().load('assets/models/dragon.glb',
        (gltf)=>{
          try{
            const s=gltf.scene;
            const box=new T.Box3().setFromObject(s); const size=new T.Vector3(); box.getSize(size);
            const sc=TARGET_H/(size.y||1); s.scale.setScalar(sc);
            const box2=new T.Box3().setFromObject(s); const c=new T.Vector3(); box2.getCenter(c);
            s.position.x-=c.x; s.position.z-=c.z; s.position.y-=box2.min.y;
            let sk=null; s.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; }
              if(o.isSkinnedMesh && !sk) sk=o; });
            const holder=new T.Group(); holder.add(s); holder.userData.isGLB=true; holder.userData.skinned=sk;
            cachedGLB=holder; glbState='ok';
            if(roomActive && rig) swapToGLB();
          }catch(e){ console.warn('dragon glb post-process',e); glbState='fail'; }
        }, undefined,
        (err)=>{ console.warn('dragon glb load failed (using procedural)',err); glbState='fail'; }
      );
    }catch(e){ console.warn('dragon glb loader error',e); glbState='fail'; }
  }
  function swapToGLB(){
    if(!rig||!cachedGLB||visual===cachedGLB) return;
    if(visual){ rig.remove(visual); disposeObj(visual); }
    rig.add(cachedGLB); visual=cachedGLB; isGLBVisual=true;
    skinned=cachedGLB.userData.skinned||null; wingBones=null;   // re-detect wings for this rig
  }
  function disposeObj(o){ if(!o)return; o.traverse(n=>{ if(n.geometry)n.geometry.dispose&&n.geometry.dispose();
    if(n.material){ (Array.isArray(n.material)?n.material:[n.material]).forEach(m=>m&&m.dispose&&m.dispose()); } }); }

  // find wing bones heuristically: upper + far from the spine on each side
  function detectWings(){
    if(!skinned||!skinned.skeleton){ wingBones=[]; return; }
    rig.updateWorldMatrix(true,true);
    const bones=skinned.skeleton.bones, locals=[];
    let cx=0,cy=0;
    bones.forEach(b=>{ const w=b.getWorldPosition(new T.Vector3()); const l=rig.worldToLocal(w.clone()); locals.push(l); cx+=l.x; cy+=l.y; });
    cx/=bones.length||1; cy/=bones.length||1;
    let halfW=0.01; locals.forEach(l=>{ halfW=Math.max(halfW,Math.abs(l.x-cx)); });
    wingBones=[];
    bones.forEach((b,i)=>{ const l=locals[i]; const dx=l.x-cx;
      if(Math.abs(dx)>halfW*0.42 && l.y>cy-halfW*0.15){ wingBones.push({bone:b, q0:b.quaternion.clone(), side:dx<0?-1:1}); } });
  }
  function flapWings(t){
    if(wingBones===null) detectWings();
    if(!wingBones||!wingBones.length) return;
    const a=Math.sin(t*7)*0.45;       // flap angle
    for(const w of wingBones){ w.bone.quaternion.copy(w.q0); w.bone.rotateZ(w.side*a); }
    if(skinned&&skinned.skeleton) skinned.skeleton.update&&skinned.skeleton.update();
  }

  ROOMS.register({
    id:'dragon', name:"ARCDRAGON SLAYER", accent:'#ff2a08',
    build(ctx){
      group=ctx.group;
      const disc=new T.Mesh(new T.CircleGeometry(LAIR_R,52),
        new T.MeshLambertMaterial({color:0x1a0805,emissive:0x3a0a04,emissiveIntensity:0.45}));
      disc.rotation.x=-Math.PI/2; disc.position.y=0.02; group.add(disc);
      const ring=new T.Mesh(new T.TorusGeometry(LAIR_R,0.22,8,64),new T.MeshBasicMaterial({color:0xff2a08}));
      ring.rotation.x=Math.PI/2; ring.position.y=0.08; group.add(ring);
      for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;
        const cr=new T.Mesh(new T.PlaneGeometry(0.5,LAIR_R*0.9),new T.MeshBasicMaterial({color:0xff5a14,transparent:true,opacity:0.5,side:T.DoubleSide}));
        cr.rotation.x=-Math.PI/2; cr.rotation.z=a; cr.position.set(Math.cos(a)*LAIR_R*0.4,0.04,Math.sin(a)*LAIR_R*0.4); group.add(cr); }
      [5,9,13].forEach((r,idx)=>{ const hz=new T.Mesh(new T.RingGeometry(r-0.05,r+0.05,64),
        new T.MeshBasicMaterial({color:idx%2?0xff5a14:0xffb020,side:T.DoubleSide,transparent:true,opacity:0.4}));
        hz.rotation.x=-Math.PI/2; hz.position.y=0.05; group.add(hz); });
      for(let i=0;i<9;i++){ const a=i/9*Math.PI*2+0.3; const x=Math.cos(a)*(LAIR_R-1.5), z=Math.sin(a)*(LAIR_R-1.5);
        const h=2.4+Math.random()*2.6;
        const rock=new T.Mesh(new T.ConeGeometry(0.9+Math.random()*0.5,h,5),new T.MeshLambertMaterial({color:0x140404,emissive:0x2a0604,emissiveIntensity:0.3}));
        rock.position.set(x,h/2,z); rock.rotation.y=Math.random()*3; group.add(rock); ctx.addCollider(x,z,0.9);
        const glow=new T.Mesh(new T.BoxGeometry(0.3,0.3,0.3),new T.MeshBasicMaterial({color:0xff5a14})); glow.position.set(x,h*0.55,z); group.add(glow); }
      [[-7,-9],[7,-9]].forEach(([x,z])=>{ const b=new T.Mesh(new T.CylinderGeometry(0.5,0.7,1.2,8),new T.MeshLambertMaterial({color:0x1a0a08}));
        b.position.set(x,0.6,z); group.add(b);
        const f=new T.Mesh(new T.ConeGeometry(0.5,1.2,8),new T.MeshBasicMaterial({color:0xff7a1a,transparent:true,opacity:0.85})); f.position.set(x,1.7,z); group.add(f); });
      const sign=ctx.makeSign("🐉 ARCDRAGON SLAYER",'FINAL BOSS · SLAY FOR 50,000 $DRAGO','#ff2a08',4.4); sign.position.set(0,9.5,-LAIR_R+1.5); group.add(sign);
      const dl=new T.PointLight(0xff3010,1.7,90); dl.position.set(0,14,-6); group.add(dl);
      const dl2=new T.PointLight(0xffa030,1.0,70); dl2.position.set(0,8,10); group.add(dl2);
      group.add(new T.AmbientLight(0x662018,1.0));

      rig=new T.Group(); rig.position.set(0,FLY_Y,-LAIR_R+7); group.add(rig);
      visual=buildProcDragon(); rig.add(visual); isGLBVisual=false; skinned=null; wingBones=null;
      roomActive=true; loadGLB();
      if(glbState==='ok' && cachedGLB) swapToGLB();
    },

    enter(ctx){
      player=ctx.player;
      ctx.setSpawn(0, LAIR_R-5, Math.PI);
      ctx.setCam({y:7,back:20,follow:0.35});
      ctx.setWeapon(true);
      bullets.length=0; fire.length=0; fireballs.length=0; embers.length=0;
      php=pmax=100; cycle=0; resetDragonStats(); lastStage=5;
      alive=true; dragonDead=false; shooting=false; cooldown=0; mode='fight'; clk=0;
      breathState='idle'; breathT=0; breathDir=new T.Vector3(0,0,1); atkTimer=3.4; swoop='none'; swoopT=0; hitFlash=0; deadTimer=0; winTimer=0; taunted=false;
      const tries=(window.Wallet&&Wallet.dragonTries)?Wallet.dragonTries():0; canWin=tries>=WIN_AFTER;   // beatable only on the 11th try
      introT=3.0;
      if(rig){ rig.position.set(0,FLY_Y,-LAIR_R+7); rig.rotation.set(0,0,0); }
      gun=new T.Mesh(new T.BoxGeometry(0.2,0.2,0.7),new T.MeshLambertMaterial({color:0x222222,emissive:0xff2a08,emissiveIntensity:0.6}));
      gun.position.set(0.4,1.05,0.35); player.add(gun);
      md=(e)=>{ if(e.button===0) shooting=true; }; mu=(e)=>{ if(e.button===0) shooting=false; };
      window.addEventListener('mousedown',md); window.addEventListener('mouseup',mu);
      createDragonUI(); updateDragonUI();
      showDragonLoad(tries,canWin);   // AFTER createDragonUI (which calls removeDragonUI) so the welcome screen survives
    },

    update(ctx,dt,t){
      if(!group||!rig) return;
      clk+=dt;
      const px=player.position.x, pz=player.position.z;

      // ----- intro / loading grace: the dragon waits while the welcome screen shows -----
      if(introT>0){ introT-=dt; if(introT<=0){ hideDragonLoad();
        ctx.hud.banner(canWin?"🔥 THE ARCDRAGON IS WEAKENED — END IT!":"🐉 FIGHT THE ARCDRAGON KING","CLICK = blast • WASD = DODGE THE FIRE • it FLIES! • WIN = 50,000 $DRAGO",2800); } }

      // ----- player shooting (auto-homes the flying dragon) -----
      if(mode==='fight' && alive && introT<=0){ cooldown-=dt; if(shooting && cooldown<=0){ shoot(ctx); cooldown=0.16; } }
      const cen=dragonCenter();
      for(const b of bullets){ if(b.dead)continue; b.mesh.position.x+=b.vx*dt; b.mesh.position.y+=b.vy*dt; b.mesh.position.z+=b.vz*dt; b.life-=dt;
        if(b.life<=0){ b.dead=true; continue; }
        if(!dragonDead && b.mesh.position.distanceTo(cen)<3.4){ b.dead=true; dhp-=b.dmg; hitFlash=0.12;
          spawnEmber(b.mesh.position.x,b.mesh.position.y,b.mesh.position.z,0xffd060); } }

      // ----- dragon flight + attacks -----
      if(mode==='fight' && !dragonDead){
        const sLeft=Math.max(1,Math.ceil((dhp/dmax)*STAGES)); rage=(STAGES-sLeft)/(STAGES-1);  // fewer bars left = more rage
        flyDragon(dt,px,pz);
        flapWings(clk);
        if(introT<=0){                                 // attacks only after the welcome screen
          // melee while swooping low & close
          if(alive && swoop==='dive' && Math.hypot(px-rig.position.x,pz-rig.position.z)<3.2 && rig.position.y<FLY_Y) php-=40*dt;
          if(breathState==='idle' && swoop==='none'){
            atkTimer-=dt;
            if(atkTimer<=0){ const r=Math.random();
              if(r<0.5) startBreath(px,pz);
              else if(r<0.8){ lobFireball(px,pz); if(rage>0.35)lobFireball(px+3,pz-2); if(rage>0.75)lobFireball(px-3,pz+2); }
              else startSwoop();
              atkTimer=Math.max(0.85, 3.6 - rage*2.3 - cycle*0.1); }   // attacks come faster as the bar shrinks
          }
          if(breathState==='windup'){ breathT-=dt; if(breathT<=0){ breathState='blast'; breathT=1.6; } }
          else if(breathState==='blast'){ breathT-=dt; emitFire(); damageBeam(dt,px,pz); if(breathT<=0) breathState='idle'; }
        }
      }

      // ----- fireballs -----
      for(const f of fireballs){ if(f.dead)continue; f.t+=dt; f.mesh.position.x+=f.vx*dt; f.mesh.position.y+=f.vy*dt; f.mesh.position.z+=f.vz*dt; f.vy-=3*dt; f.mesh.rotation.y+=dt*8;
        if(f.mesh.position.y<0.6 || f.t>4){ for(let i=0;i<8;i++)spawnEmber(f.mesh.position.x,0.8,f.mesh.position.z,0xff5a14);
          if(alive && introT<=0 && Math.hypot(f.mesh.position.x-px,f.mesh.position.z-pz)<2.4) php-=18; f.dead=true; } }

      // ----- particles -----
      for(const p of fire){ p.life-=dt; p.mesh.position.x+=p.vx*dt; p.mesh.position.y+=p.vy*dt; p.mesh.position.z+=p.vz*dt; p.vy-=1.5*dt;
        const k=Math.max(0,p.life/p.max); p.mesh.material.opacity=k; p.mesh.scale.setScalar(0.4+k*1.0); }
      for(const e of embers){ e.life-=dt; e.mesh.position.x+=e.vx*dt; e.mesh.position.y+=e.vy*dt; e.mesh.position.z+=e.vz*dt; e.vy-=6*dt; e.mesh.material.opacity=Math.max(0,e.life/e.max); }

      if(hitFlash>0){ hitFlash-=dt; tintDragon(hitFlash>0?0.9:0); }
      cull(bullets); cull(fireballs); cull(fire); cull(embers);

      // ----- phases / stage announcements (the HP bar visibly drops in 5 chunks) -----
      if(!dragonDead){ const fr=dhp/dmax; const np=fr<=0.33?3:fr<=0.66?2:1;
        if(np!==phase){ phase=np; ctx.hud.banner('🔥 ENRAGED','phase '+phase+' — faster, hotter!',1400); tintDragon(0.7); }
        const stage=Math.max(1,Math.ceil(fr*5));            // 5 → 1
        if(stage<lastStage){ lastStage=stage; ctx.hud.toast('🐉 DRAGON HP '+(stage*20)+'%'); flashDragon(); }
        // can't be slain until the 11th attempt — it clings to a sliver
        if(!canWin && dhp < dmax*0.05){ dhp=dmax*0.05;
          if(!taunted){ taunted=true; ctx.hud.banner("🐉 IT REFUSES TO FALL!","The ARCDRAGON is too strong yet — don't give up, slay it on attempt #"+(WIN_AFTER+1)+"!",2600); } } }

      // ----- outcome -----
      if(mode==='fight'){
        if(!dragonDead && dhp<=0) winFight(ctx);
        else if(alive && php<=0) lose(ctx);
        updateDragonUI();
      } else if(mode==='won'){ if(rig){ rig.position.y-=dt*2.0; rig.rotation.z+=dt*1.5; }   // dragon death-spin keeps playing
        // don't start the next boss-rush round while the BLOCKY congrats / CLAIM popup is still on screen
        const popupUp = document.getElementById('dragon-claim') || (function(){ const c=document.getElementById('coach'); return c && c.classList.contains('on'); })();
        if(!popupUp){ winTimer-=dt; if(winTimer<=0) nextCycle(ctx); } }
      else if(mode==='lost'){ deadTimer-=dt; if(deadTimer<=0) resetFight(ctx); }
    },

    exit(){ cleanup(); }
  });

  // ---------- helpers ----------
  function resetDragonStats(){ dmax=2200+cycle*1200; dhp=dmax; phase=1; lastStage=5; }
  function dragonCenter(){ return new T.Vector3(rig.position.x, rig.position.y+TARGET_H*0.45, rig.position.z); }
  function mouthPos(){ const ry=rig.rotation.y, fx=Math.sin(ry), fz=Math.cos(ry);
    return new T.Vector3(rig.position.x+fx*2.4, rig.position.y+TARGET_H*0.62, rig.position.z+fz*2.4); }
  // ---- custom boss UI: long 5-stage colour-changing dragon bar + 1 red player bar ----
  function createDragonUI(){
    removeDragonUI();
    const rh=document.getElementById('room-hud'); if(rh) rh.style.visibility='hidden';   // hide the small generic bars
    const w=document.createElement('div'); w.id='dragon-ui';
    w.style.cssText='position:fixed;top:78px;left:50%;transform:translateX(-50%);z-index:62;width:min(640px,80vw);font-family:"Press Start 2P",monospace;pointer-events:none;text-align:center;';
    w.innerHTML=
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">'+
      '<span style="color:#ff5a14;font-size:12px;text-shadow:0 0 10px #ff2a08;">🐉 CRIMSON FLAME DRAGON</span>'+
      '<span id="dr-pips" style="font-size:13px;letter-spacing:3px;"></span></div>'+
      '<div id="dr-bar" style="position:relative;height:26px;background:#160406;border:3px solid #ff2a08;border-radius:7px;box-shadow:0 0 18px rgba(255,42,8,.7);overflow:hidden;transition:height .3s,box-shadow .3s;">'+
      '<div id="dr-ghost" style="position:absolute;top:0;left:0;height:100%;width:100%;background:rgba(255,255,255,.35);transition:width .55s ease-out;"></div>'+
      '<div id="dr-fill" style="position:absolute;top:0;left:0;height:100%;width:100%;transition:width .14s linear,background .3s;"></div></div>';
    document.body.appendChild(w);
    const ph=document.createElement('div'); ph.id='dragon-php';
    ph.style.cssText='position:fixed;bottom:74px;left:50%;transform:translateX(-50%);z-index:62;width:min(360px,54vw);font-family:"Press Start 2P",monospace;pointer-events:none;text-align:center;';
    ph.innerHTML='<div style="color:#ff4d6d;font-size:10px;margin-bottom:5px;text-shadow:0 0 8px #ff0033;">❤ YOUR HP</div>'+
      '<div style="height:18px;background:#2a0510;border:3px solid #ff4d6d;border-radius:6px;box-shadow:0 0 12px rgba(255,77,109,.6);overflow:hidden;">'+
      '<div id="ph-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#ff0033,#ff6b9d);transition:width .12s linear;"></div></div>';
    document.body.appendChild(ph);
    ui={fill:document.getElementById('dr-fill'),ghost:document.getElementById('dr-ghost'),pips:document.getElementById('dr-pips'),php:document.getElementById('ph-fill'),bar:document.getElementById('dr-bar')};
  }
  function updateDragonUI(){
    if(!ui)return;
    const ss=dmax/STAGES, rem=Math.max(0,dhp);
    let left=Math.ceil(rem/ss); if(left>STAGES)left=STAGES; if(left<0)left=0;
    const within=left>0?(rem-(left-1)*ss)/ss:0;
    const col=STAGE_COLS[Math.max(0,Math.min(STAGES-1,left-1))];
    const wpc=(Math.max(0,Math.min(1,within))*100)+'%';
    ui.fill.style.width=wpc; ui.fill.style.background='linear-gradient(90deg,'+col+','+col+'cc)'; ui.fill.style.boxShadow='0 0 14px '+col;
    if(ui.ghost) ui.ghost.style.width=wpc;
    let p=''; for(let i=STAGES;i>=1;i--){ p+='<span style="color:'+(i<=left?STAGE_COLS[i-1]:'#3a1418')+';text-shadow:0 0 6px '+(i<=left?STAGE_COLS[i-1]:'transparent')+';">●</span>'; }
    ui.pips.innerHTML=p+' <span style="color:#fff;font-size:9px;">'+left+'/'+STAGES+'</span>';
    ui.php.style.width=(Math.max(0,php)/pmax*100)+'%';
    if(ui.bar){ const gone=STAGES-left; ui.bar.style.height=(26+gone*6)+'px'; ui.bar.style.boxShadow='0 0 '+(18+gone*7)+'px '+col; }  // bar gets THICKER + glows more as it depletes
  }
  function removeDragonUI(){
    ['dragon-ui','dragon-php','dragon-load','dragon-claim'].forEach(id=>{ const e=document.getElementById(id); if(e)e.remove(); });
    const rh=document.getElementById('room-hud'); if(rh) rh.style.visibility='';
    ui=null;
  }
  // loading + welcome screen when entering / re-attempting the boss
  function showDragonLoad(tries,win){
    const old=document.getElementById('dragon-load'); if(old)old.remove();
    const d=document.createElement('div'); d.id='dragon-load';
    d.style.cssText='position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;'+
      'background:radial-gradient(circle at 50% 38%,rgba(48,6,4,.97),rgba(4,1,8,.99));font-family:"Press Start 2P",monospace;text-align:center;transition:opacity .5s;';
    const msg = win
      ? 'The ARCDRAGON is WEAKENED at last.<br>Finish the Dragon King — this is your moment!'
      : 'You face the ARCDRAGON KING.<br>He cannot fall easily… this is attempt #'+(tries+1)+'.<br>Don\'t give up, slayer!';
    d.innerHTML='<div style="font-size:13px;color:#16f4d0;letter-spacing:3px;">ENTERING THE LAIR…</div>'+
      '<div style="font-size:28px;color:#ff5a14;text-shadow:0 0 20px #ff2a08;">🐉 ARCDRAGON KING</div>'+
      '<div style="font-size:11px;color:#ffd24d;line-height:2;max-width:600px;padding:0 22px;">'+msg+'</div>'+
      '<div style="width:min(440px,72vw);height:16px;background:#1a0606;border:2px solid #ff2a08;border-radius:8px;overflow:hidden;box-shadow:0 0 16px rgba(255,42,8,.6);">'+
      '<div id="dl-bar" style="height:100%;width:2%;background:linear-gradient(90deg,#ffd24d,#ff2a08);transition:width 2.3s ease-in-out;"></div></div>'+
      '<div style="font-size:11px;color:#39ff14;text-shadow:0 0 8px #39ff14;">⚔ GOOD LUCK, SLAYER!</div>';
    document.body.appendChild(d);
    requestAnimationFrame(()=>{ const b=document.getElementById('dl-bar'); if(b)b.style.width='100%'; });
  }
  function hideDragonLoad(){ const d=document.getElementById('dragon-load'); if(d){ d.style.opacity='0'; setTimeout(()=>{ if(d.parentNode)d.remove(); },520); } }

  function flyDragon(dt,px,pz){
    rig.userData.o=(rig.userData.o||0)+dt;
    // keep DISTANCE in front of the player (player turns to face it) + strafe side-to-side — never orbit behind the camera
    let dx=rig.position.x-px, dz=rig.position.z-pz; let d=Math.hypot(dx,dz)||1; dx/=d; dz/=d;
    const D=11-rage*2.5, strafe=Math.sin(rig.userData.o*(0.8+rage*1.1))*(4+rage*5), perpx=-dz, perpz=dx;   // closer + wilder strafing when enraged
    let tx=px+dx*D+perpx*strafe, tz=pz+dz*D+perpz*strafe, ty;
    if(swoop==='dive'){ swoopT-=dt; tx=px; tz=pz; ty=1.4; if(swoopT<=0) swoop='recover'; }
    else if(swoop==='recover'){ swoopT-=dt; ty=FLY_Y+2.0; if(swoopT<=0) swoop='none'; }
    else { ty=FLY_Y+Math.sin(clk*(1.6+rage*1.4))*1.1; }
    const rr=Math.hypot(tx,tz); if(rr>LAIR_R-2){ tx*=(LAIR_R-2)/rr; tz*=(LAIR_R-2)/rr; }   // stay in the arena
    const lerp=Math.min(1,dt*((swoop==='dive'?2.6:1.5)*(1+rage*0.9)));   // snappier/more agile when enraged
    rig.position.x+=(tx-rig.position.x)*lerp; rig.position.z+=(tz-rig.position.z)*lerp; rig.position.y+=(ty-rig.position.y)*lerp;
    rig.rotation.y=Math.atan2(px-rig.position.x, pz-rig.position.z);
    rig.rotation.z=Math.sin(clk*1.6)*0.18;             // banking roll
    rig.rotation.x=swoop==='dive'?0.4:Math.sin(clk*1.2)*0.06;
  }
  function startSwoop(){ swoop='dive'; swoopT=Math.max(0.7,1.1-rage*0.4); }

  function shoot(ctx){
    const p=ctx.player.position, ry=ctx.player.rotation.y;
    const muzzle=new T.Vector3(p.x+Math.sin(ry)*0.9,1.05,p.z+Math.cos(ry)*0.9);
    const aim=dragonCenter().sub(muzzle); const d=aim.length()||1; aim.multiplyScalar(1/d);
    const b=new T.Mesh(new T.BoxGeometry(0.24,0.24,0.7),new T.MeshBasicMaterial({color:0x16f4d0}));
    b.position.copy(muzzle); b.lookAt(dragonCenter()); group.add(b);
    bullets.push({mesh:b,vx:aim.x*34,vy:aim.y*34,vz:aim.z*34,life:1.6,dmg:14,dead:false});
    if(window.Sound&&Sound.shoot)Sound.shoot();
  }
  function startBreath(px,pz){ breathState='windup'; breathT=Math.max(0.45,0.85-rage*0.35);   // faster telegraph when enraged
    const m=mouthPos(); breathDir.set(px-m.x,(1.0)-m.y,pz-m.z).normalize(); if(window.Sound&&Sound.powerup)Sound.powerup(); }
  function emitFire(){ if(fire.length>200) return; const m=mouthPos();
    for(let i=0;i<5;i++){ const sp=0.45; const dx=breathDir.x+(Math.random()-0.5)*sp, dy=breathDir.y+(Math.random()-0.5)*sp*0.6, dz=breathDir.z+(Math.random()-0.5)*sp;
      const col=[0xfff060,0xff8a1a,0xff3010][i%3];
      const p=new T.Mesh(new T.BoxGeometry(0.65,0.65,0.65),new T.MeshBasicMaterial({color:col,transparent:true,opacity:0.95}));
      p.position.copy(m); group.add(p); const v=12+Math.random()*7;
      fire.push({mesh:p,vx:dx*v,vy:dy*v,vz:dz*v,life:0.85,max:0.85}); } }
  function damageBeam(dt,px,pz){ if(!alive)return; const m=mouthPos();
    const toP=new T.Vector3(px-m.x,0,pz-m.z); const bd=new T.Vector3(breathDir.x,0,breathDir.z); const bl=bd.length()||1; bd.multiplyScalar(1/bl);
    const along=toP.x*bd.x+toP.z*bd.z;
    if(along>0&&along<16){ const perp=Math.abs(toP.x*bd.z-toP.z*bd.x);
      if(perp<2.4){ php-=36*dt; if(Math.random()<0.5)spawnEmber(px,1.0,pz,0xff5a14); } } }
  function lobFireball(px,pz){ const s=mouthPos(); const dx=px-s.x, dz=pz-s.z, d=Math.hypot(dx,dz)||1, sp=12;
    const fb=new T.Mesh(new T.SphereGeometry(0.7,10,8),new T.MeshBasicMaterial({color:0xff5a14})); fb.position.copy(s); group.add(fb);
    fb.add(new T.Mesh(new T.SphereGeometry(0.95,8,6),new T.MeshBasicMaterial({color:0xffb020,transparent:true,opacity:0.4})));
    fireballs.push({mesh:fb,vx:dx/d*sp,vy:2.0,vz:dz/d*sp,t:0,dead:false}); if(window.Sound&&Sound.shoot)Sound.shoot(); }
  function spawnEmber(x,y,z,col){ if(embers.length>140) return;
    const e=new T.Mesh(new T.BoxGeometry(0.18,0.18,0.18),new T.MeshBasicMaterial({color:col||0xffd060,transparent:true,opacity:1}));
    e.position.set(x,y,z); group.add(e); embers.push({mesh:e,vx:(Math.random()-0.5)*5,vy:2+Math.random()*4,vz:(Math.random()-0.5)*5,life:0.5,max:0.5}); }
  function tintDragon(k){ if(!visual)return; visual.traverse(o=>{ if(o.material&&o.material.emissive){
    if(o.material.userData._oe==null) o.material.userData._oe=o.material.emissiveIntensity||0; o.material.emissiveIntensity=o.material.userData._oe+k; } }); }
  function flashDragon(){ tintDragon(1.0); }
  function cull(arr){ for(let i=arr.length-1;i>=0;i--){ const it=arr[i]; if(it.dead||(it.life!=null&&it.life<=0)){ group&&group.remove(it.mesh); arr.splice(i,1); } } }

  function winFight(ctx){ dragonDead=true; mode='won'; winTimer=4.0;
    const reward=50000;                                  // slaying the ARCDRAGON = 50,000 $DRAGO
    ctx.award(reward,'🐉 ARCDRAGON SLAIN! +50,000 $DRAGO');
    const kills=(window.Wallet&&Wallet.addKill)?Wallet.addKill():1;
    if(window.Leaderboard) Leaderboard.add('dragon', ctx.playerName||'YOU', kills);   // DRAGON SLAYERS board = # of kills
    ctx.hud.banner('🏆 ARCDRAGON SLAIN!','You earned 50,000 $DRAGO — kill #'+kills,3600);
    if(window.Sound&&Sound.clear)Sound.clear();
    // BLOCKY congratulates → then the $DRAGO claim popup
    setTimeout(()=>{
      if(window.COACH && COACH.celebrate)
        COACH.celebrate("🎉 CONGRATULATIONS, SLAYER! You SLAYED the ARCDRAGON KING — you earned 50,000 $DRAGO AND unlocked the SECRET launch time! Tap to claim it →","CLAIM $DRAGO →",()=>showClaimPopup());
      else showClaimPopup();
    }, 1500);
  }
  function showClaimPopup(){
    const launchFull=(window.BRAND&&BRAND.launchFull)||'JULY 1, 2026 · 6 PM UTC';
    let m=document.getElementById('dragon-claim'); if(m) m.remove();
    m=document.createElement('div'); m.id='dragon-claim';
    m.style.cssText='position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;background:rgba(4,1,14,.84);font-family:"Press Start 2P",monospace;';
    m.innerHTML=
      '<div style="max-width:470px;width:92%;background:linear-gradient(180deg,#12082e,#08041c);border:3px solid #39ff14;border-radius:16px;box-shadow:0 0 36px rgba(57,255,20,.6);padding:28px 22px;text-align:center;">'+
        '<div style="font-size:13px;color:#39ff14;text-shadow:0 0 12px #39ff14;margin-bottom:16px;">💰 CLAIM YOUR $DRAGO</div>'+
        '<div style="font-size:10px;color:#ffe14d;line-height:1.8;margin-bottom:16px;">You SLAYED the ARCDRAGON KING!<br>Reward: <b style="color:#fff">50,000 $DRAGO</b> + bonus tokens</div>'+
        '<div style="font-size:10px;color:#ff7a1a;text-shadow:0 0 8px #ff2a08;margin-bottom:5px;">🔓 SECRET UNLOCKED — OFFICIAL LAUNCH TIME:</div>'+
        '<div style="font-size:12px;color:#39ff14;text-shadow:0 0 11px #39ff14;margin-bottom:13px;">🚀 '+launchFull+'</div>'+
        '<div style="font-size:9px;color:#cbd0ff;line-height:1.9;margin-bottom:22px;">Only ARCDRAGON slayers learn the exact launch hour! After launch, your <b style="color:#fff">$DRAGO</b> + bonus tokens are airdropped to your connected wallet. ⚠ The REAL CA drops only on our official X.com / Telegram / website — never trust anything else. 🐲</div>'+
        '<button id="dc-ok" style="font-family:inherit;cursor:pointer;background:#39ff14;color:#04140a;border:none;border-radius:9px;font-size:11px;padding:13px 20px;box-shadow:0 0 14px rgba(57,255,20,.6);width:100%;">GOT IT ✓</button>'+
        '<button id="dc-air" style="font-family:inherit;cursor:pointer;background:transparent;color:#16f4d0;border:1px solid #16f4d0;border-radius:9px;font-size:9px;padding:10px 16px;margin-top:11px;width:100%;">🪂 VIEW AIRDROP / REFERRAL</button>'+
      '</div>';
    document.body.appendChild(m);
    const ok=document.getElementById('dc-ok'); if(ok) ok.onclick=()=>{ const e=document.getElementById('dragon-claim'); if(e)e.remove(); };
    const air=document.getElementById('dc-air'); if(air) air.onclick=()=>{ const e=document.getElementById('dragon-claim'); if(e)e.remove(); if(window.AIRDROP){ try{ AIRDROP.open(); }catch(x){} } };
  }
  function nextCycle(ctx){ const e=document.getElementById('dragon-claim'); if(e)e.remove();   // safety: clear any lingering victory popup
    cycle++; resetDragonStats(); dragonDead=false; mode='fight'; php=pmax;
    if(rig){ rig.position.set(0,FLY_Y,-LAIR_R+7); rig.rotation.set(0,0,0); } breathState='idle'; swoop='none'; atkTimer=2.2;
    ctx.hud.banner('🔥 DRAGON #'+(cycle+1),'tougher — longer HP!',1800); }
  function lose(ctx){ alive=false; mode='lost'; deadTimer=3.8; shooting=false;
    const tries=(window.Wallet&&Wallet.dragonTry)?Wallet.dragonTry():1;   // count this attempt
    const reward=Math.max(10,Math.floor((1-dhp/dmax)*120)); ctx.award(reward,'+'+reward+' DRAGO');
    const left=Math.max(0,WIN_AFTER-tries);
    const tail = left>0 ? (left+' more battle'+(left>1?'s':'')+' to weaken it!') : 'it is WEAKENED — finish it next time! ⚔️';
    ctx.hud.banner('☠ INCINERATED · attempt #'+tries,'dealt '+Math.round((1-dhp/dmax)*100)+'% • +'+reward+' DRAGO • '+tail,3600);
    if(window.Sound&&Sound.over)Sound.over(); }
  function resetFight(ctx){ [bullets,fireballs,fire,embers].forEach(arr=>{ for(const it of arr){ group&&group.remove(it.mesh); } arr.length=0; });
    cycle=0; php=pmax; resetDragonStats(); alive=true; dragonDead=false; mode='fight'; shooting=false; cooldown=0; breathState='idle'; swoop='none'; atkTimer=3.4; hitFlash=0; taunted=false;
    const tries=(window.Wallet&&Wallet.dragonTries)?Wallet.dragonTries():0; canWin=tries>=WIN_AFTER; introT=2.4; showDragonLoad(tries,canWin);
    if(rig){ rig.position.set(0,FLY_Y,-LAIR_R+7); rig.rotation.set(0,0,0); } }

  function cleanup(){ roomActive=false; removeDragonUI();
    if(md){ window.removeEventListener('mousedown',md); md=null; } if(mu){ window.removeEventListener('mouseup',mu); mu=null; }
    if(gun && player){ player.remove(gun); gun=null; }
    if(cachedGLB && cachedGLB.parent){ cachedGLB.parent.remove(cachedGLB); }
    if(visual===cachedGLB) visual=null;
    bullets.length=0; fire.length=0; fireballs.length=0; embers.length=0;
    rig=null; visual=null; group=null; player=null; shooting=false; wingBones=null; skinned=null; isGLBVisual=false;
  }
})();

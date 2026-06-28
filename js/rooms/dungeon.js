/* ============================================================
   ROOM: CO-OP DUNGEON — dark voxel crawl. Fight green slimes &
   skeletons, loot glowing chests, attack with SPACE (melee swing
   + short projectile). Clear all chests => next floor (harder).
   Torchlit neon-green theme.
   ============================================================ */
(function(){
  const T=window.THREE;
  const ACCENT=0x39ff14;
  // wall layout: [x,z,w,d] axis-aligned segments (centered) forming corridors/rooms
  const WALLS=[
    // outer ring (gaps left for movement near spawn at z~+16)
    [-16,0,1.2,34],[16,0,1.2,34],[0,-16,34,1.2],
    [-9,16,15,1.2],[9,16,15,1.2],
    // inner dividers creating rooms/corridors (clear paths between)
    [-6,-6,1.2,12],[6,6,1.2,12],
    [-2,8,9,1.2],[2,-2,9,1.2],
  ];
  const MAXCHESTS=5;
  let group, player, sword=null;
  let chests=[], enemies=[], swings=[], bolts=[], chestSlots=[];
  let hp, maxhp, score, floor, alive, deadTimer, swingCD, spawnTimer, torches=[];
  let md=null, attackQueued=false, pendingFloor=null;

  function mkChest(x,z){
    const g=new T.Group();
    const base=new T.Mesh(new T.BoxGeometry(1.0,0.7,0.7),
      new T.MeshLambertMaterial({color:0x3b2a12,emissive:ACCENT,emissiveIntensity:0.25}));
    base.position.y=0.45; g.add(base);
    const lid=new T.Mesh(new T.BoxGeometry(1.04,0.4,0.74),
      new T.MeshLambertMaterial({color:0x5a3d18,emissive:ACCENT,emissiveIntensity:0.35}));
    lid.position.set(0,0.9,-0.35); g.add(lid);
    const lock=new T.Mesh(new T.BoxGeometry(0.18,0.22,0.1),new T.MeshBasicMaterial({color:0x39ff14}));
    lock.position.set(0,0.6,0.36); g.add(lock);
    const glow=new T.PointLight(ACCENT,0.6,5); glow.position.y=1; g.add(glow);
    g.position.set(x,0,z);
    return {mesh:g, lid, x, z, open:false};
  }

  function mkTorch(x,z){
    const g=new T.Group();
    const stick=new T.Mesh(new T.BoxGeometry(0.14,1.0,0.14),new T.MeshLambertMaterial({color:0x2a1a08}));
    stick.position.y=0.5; g.add(stick);
    const flame=new T.Mesh(new T.BoxGeometry(0.3,0.4,0.3),new T.MeshBasicMaterial({color:0x9bff5a}));
    flame.position.y=1.15; g.add(flame);
    const light=new T.PointLight(ACCENT,0.9,8); light.position.y=1.2; g.add(light);
    g.position.set(x,0,z);
    return {mesh:g, flame, light, ph:Math.random()*6};
  }

  function mkEnemy(kind,fl){
    const g=new T.Group();
    const green=new T.Color(0x39ff14).getHex();
    const m=new T.MeshLambertMaterial({color:0x2eff10,emissive:green,emissiveIntensity:0.5});
    if(kind==='slime'){
      const body=new T.Mesh(new T.BoxGeometry(0.8,0.6,0.8),m); body.position.y=0.4; g.add(body);
      const top=new T.Mesh(new T.BoxGeometry(0.5,0.35,0.5),m); top.position.y=0.8; g.add(top);
      [-0.18,0.18].forEach(x=>{const e=new T.Mesh(new T.BoxGeometry(0.12,0.12,0.06),new T.MeshBasicMaterial({color:0x000000}));e.position.set(x,0.5,0.42);g.add(e);});
    } else { // skeleton — taller, bony
      const dk=new T.MeshLambertMaterial({color:0x163b0a,emissive:green,emissiveIntensity:0.35});
      const torso=new T.Mesh(new T.BoxGeometry(0.5,0.7,0.3),dk); torso.position.y=0.85; g.add(torso);
      const head=new T.Mesh(new T.BoxGeometry(0.45,0.45,0.4),m); head.position.y=1.45; g.add(head);
      [-0.1,0.1].forEach(x=>{const e=new T.Mesh(new T.BoxGeometry(0.1,0.1,0.05),new T.MeshBasicMaterial({color:0x39ff14}));e.position.set(x,1.5,0.22);g.add(e);});
      [-0.35,0.35].forEach(s=>{const arm=new T.Mesh(new T.BoxGeometry(0.12,0.55,0.12),m);arm.position.set(s,0.85,0);g.add(arm);});
      [-0.15,0.15].forEach(s=>{const leg=new T.Mesh(new T.BoxGeometry(0.14,0.5,0.14),m);leg.position.set(s,0.25,0);g.add(leg);});
    }
    const spd=(kind==='slime'?1.5:2.2)*(1+fl*0.16);
    const ehp=(kind==='slime'?3:4)+fl;
    return {mesh:g, kind, hp:ehp, r:0.6, spd, points:(kind==='slime'?12:20), ph:Math.random()*6, aggro:false, touch:(kind==='slime'?10:14)};
  }

  function clearPath(x,z){
    // keep enemies/chests off walls
    for(const w of WALLS){
      const hw=w[2]/2+0.7, hd=w[3]/2+0.7;
      if(Math.abs(x-w[0])<hw && Math.abs(z-w[1])<hd) return false;
    }
    return true;
  }
  function randSpot(){
    for(let i=0;i<30;i++){
      const x=(Math.random()*2-1)*13, z=(Math.random()*2-1)*13;
      if(clearPath(x,z) && Math.hypot(x,z-14)>5) return {x,z};
    }
    return {x:0,z:-8};
  }

  ROOMS.register({
    id:'dungeon', name:'CO-OP DUNGEON', accent:'#39ff14',
    build(ctx){
      group=ctx.group;
      // dim dungeon floor
      const fl=new T.Mesh(new T.PlaneGeometry(34,34),
        new T.MeshLambertMaterial({color:0x07140a,emissive:0x081a0c,emissiveIntensity:0.25}));
      fl.rotation.x=-Math.PI/2; fl.position.y=0.02; group.add(fl);
      // stone walls + colliders
      for(const w of WALLS){
        const wall=new T.Mesh(new T.BoxGeometry(w[2],2.6,w[3]),
          new T.MeshLambertMaterial({color:0x14241a,emissive:ACCENT,emissiveIntensity:0.08}));
        wall.position.set(w[0],1.3,w[1]); group.add(wall);
        // approximate box collider with a line of circles
        const steps=Math.max(1,Math.ceil(Math.max(w[2],w[3])/1.4));
        const along=w[2]>=w[3];
        for(let i=0;i<steps;i++){
          const f=steps===1?0.5:i/(steps-1);
          const cx=along? w[0]-w[2]/2+f*w[2] : w[0];
          const cz=along? w[1] : w[1]-w[3]/2+f*w[3];
          ctx.addCollider(cx,cz,(along?w[3]:w[2])/2+0.3);
        }
      }
      // flickering torches on inner pillars
      [[-13,-13],[13,-13],[-13,13],[13,13],[-6,2],[6,-2],[0,-13]].forEach(p=>{
        const tr=mkTorch(p[0],p[1]); group.add(tr.mesh); torches.push(tr);
      });
      const sign=ctx.makeSign('CO-OP DUNGEON','SPACE = SWING','#39ff14',4.2);
      sign.position.set(0,6.6,-15.2); group.add(sign);

      // ---------- crypt decor (pure decoration, added to ctx.group) ----------
      // shared materials (reuse to keep it light)
      const stoneM=new T.MeshLambertMaterial({color:0x14241a,emissive:ACCENT,emissiveIntensity:0.07});
      const mossM=new T.MeshLambertMaterial({color:0x1d4022,emissive:ACCENT,emissiveIntensity:0.18});
      const boneM=new T.MeshLambertMaterial({color:0xcfe8c0,emissive:ACCENT,emissiveIntensity:0.12});
      const woodM=new T.MeshLambertMaterial({color:0x3a2a14,emissive:ACCENT,emissiveIntensity:0.06});
      const chainM=new T.MeshLambertMaterial({color:0x1a2a1e,emissive:ACCENT,emissiveIntensity:0.1});
      const webM=new T.MeshBasicMaterial({color:0xbfe8b0,transparent:true,opacity:0.16,side:T.DoubleSide});
      const glowM=new T.MeshBasicMaterial({color:0x9bff5a});

      // cracked stone pillars + carved capstones in the corners (clear of paths)
      [[-13.4,-13.4],[13.4,-13.4],[-13.4,13.4],[13.4,13.4]].forEach(p=>{
        const col=new T.Mesh(new T.CylinderGeometry(0.78,0.95,5.0,8),stoneM);
        col.position.set(p[0],2.5,p[1]); group.add(col);
        const cap=new T.Mesh(new T.BoxGeometry(2.0,0.5,2.0),mossM);
        cap.position.set(p[0],5.1,p[1]); group.add(cap);
        const base=new T.Mesh(new T.BoxGeometry(2.0,0.5,2.0),stoneM);
        base.position.set(p[0],0.25,p[1]); group.add(base);
        // a crack rune ring of moss on each pillar
        const ring=new T.Mesh(new T.TorusGeometry(0.85,0.07,4,12),mossM);
        ring.rotation.x=Math.PI/2; ring.position.set(p[0],3.4,p[1]); group.add(ring);
      });

      // overhead stone archways spanning the back, with hanging glow drip
      [[-9,-15.4],[9,-15.4],[0,-15.4]].forEach((p,i)=>{
        const arch=new T.Mesh(new T.BoxGeometry(0.6,0.6,5.5),stoneM);
        arch.position.set(p[0],4.2,0); arch.rotation.z=0; group.add(arch);
      });
      const beamA=new T.Mesh(new T.BoxGeometry(20,0.55,0.55),stoneM);
      beamA.position.set(0,4.5,-15.0); group.add(beamA);
      const beamB=new T.Mesh(new T.BoxGeometry(20,0.55,0.55),mossM);
      beamB.position.set(0,4.5,15.4); group.add(beamB);

      // hanging chains with a small weight on the ends (overhead, edges only)
      [[-12,-12],[12,-12],[-12,12],[12,12],[-4,-15],[4,-15]].forEach(p=>{
        const links=3+(Math.random()*3|0);
        for(let k=0;k<links;k++){
          const lk=new T.Mesh(new T.TorusGeometry(0.12,0.04,4,8),chainM);
          lk.position.set(p[0],4.4-k*0.32,p[1]); lk.rotation.x=k%2?0:Math.PI/2; group.add(lk);
        }
        const wt=new T.Mesh(new T.BoxGeometry(0.22,0.3,0.22),chainM);
        wt.position.set(p[0],4.4-links*0.32-0.15,p[1]); group.add(wt);
      });

      // dripping glow orbs near the back arch (static neon ooze)
      [[-7,-14.6],[7,-14.6],[0,-14.6],[-3,-15],[3,-15]].forEach(p=>{
        const drip=new T.Mesh(new T.SphereGeometry(0.13,6,6),glowM);
        drip.position.set(p[0],3.9-Math.random()*0.6,p[1]); group.add(drip);
      });

      // mossy brick patches embedded along the inner walls (flat, no collision)
      [[-15.3,-6,0],[-15.3,6,0],[15.3,-2,0],[15.3,8,0],[-6,-1,1],[6,1,1]].forEach(p=>{
        const brick=new T.Mesh(new T.BoxGeometry(0.1,1.1,1.4),mossM);
        if(p[2]===1){ brick.geometry=new T.BoxGeometry(1.4,1.1,0.1); }
        brick.position.set(p[0],1.0,p[1]); group.add(brick);
      });

      // skulls + scattered bones piled in corners and along edges
      const skullPos=[[-14,-3],[-3,-14.5],[14,3],[3,-14.5],[-14,11],[13.6,-11],[-13.6,-2]];
      skullPos.forEach(p=>{
        const sk=new T.Mesh(new T.BoxGeometry(0.34,0.34,0.34),boneM);
        sk.position.set(p[0],0.3,p[1]); sk.rotation.y=Math.random()*3; group.add(sk);
        [-0.08,0.08].forEach(ex=>{ const eye=new T.Mesh(new T.BoxGeometry(0.07,0.07,0.04),glowM); eye.position.set(p[0]+ex,0.34,p[1]+0.18); group.add(eye); });
        const jaw=new T.Mesh(new T.BoxGeometry(0.3,0.1,0.28),boneM); jaw.position.set(p[0],0.13,p[1]); group.add(jaw);
        // a couple of bones beside each skull
        for(let b=0;b<2;b++){ const bone=new T.Mesh(new T.CylinderGeometry(0.05,0.05,0.5,5),boneM); bone.rotation.z=Math.PI/2; bone.rotation.y=Math.random()*3; bone.position.set(p[0]+(Math.random()-0.5)*0.9,0.08,p[1]+(Math.random()-0.5)*0.9); group.add(bone); }
      });

      // wall braziers (bowls of green coals) flanking the back arch
      [[-9,-14.6],[9,-14.6]].forEach(p=>{
        const stand=new T.Mesh(new T.CylinderGeometry(0.12,0.18,1.1,6),woodM); stand.position.set(p[0],0.55,p[1]); group.add(stand);
        const bowl=new T.Mesh(new T.CylinderGeometry(0.42,0.22,0.3,8),stoneM); bowl.position.set(p[0],1.2,p[1]); group.add(bowl);
        for(let c=0;c<5;c++){ const coal=new T.Mesh(new T.BoxGeometry(0.14,0.14,0.14),glowM); coal.position.set(p[0]+(Math.random()-0.5)*0.4,1.35+Math.random()*0.15,p[1]+(Math.random()-0.5)*0.4); group.add(coal); }
        const bl=new T.PointLight(ACCENT,0.5,6); bl.position.set(p[0],1.5,p[1]); group.add(bl);
      });

      // scattered crates & barrels stacked against the corners (edges only)
      const props=[[-13.6,-9],[-13.7,-7.3],[13.6,9],[13.5,7.4],[-13.6,9.5],[13.4,-9],[-9,-14.5]];
      props.forEach((p,i)=>{
        if(i%2===0){
          const crate=new T.Mesh(new T.BoxGeometry(1.0,1.0,1.0),woodM); crate.position.set(p[0],0.5,p[1]); crate.rotation.y=Math.random()*0.5; group.add(crate);
          const band=new T.Mesh(new T.BoxGeometry(1.02,0.12,1.02),mossM); band.position.set(p[0],0.5,p[1]); band.rotation.y=crate.rotation.y; group.add(band);
        } else {
          const barrel=new T.Mesh(new T.CylinderGeometry(0.45,0.45,1.1,10),woodM); barrel.position.set(p[0],0.55,p[1]); group.add(barrel);
          const hoop=new T.Mesh(new T.TorusGeometry(0.47,0.05,4,12),mossM); hoop.rotation.x=Math.PI/2; hoop.position.set(p[0],0.85,p[1]); group.add(hoop);
          const hoop2=new T.Mesh(new T.TorusGeometry(0.47,0.05,4,12),mossM); hoop2.rotation.x=Math.PI/2; hoop2.position.set(p[0],0.25,p[1]); group.add(hoop2);
        }
      });

      // cobwebs in the top corners (triangular planes, decorative)
      [[-15,-15,1,1],[15,-15,-1,1],[-15,15,1,-1],[15,15,-1,-1]].forEach(c=>{
        const web=new T.Mesh(new T.PlaneGeometry(2.6,2.6),webM);
        web.position.set(c[0]+c[2]*1.0,3.6,c[1]+c[3]*1.0);
        web.lookAt(c[0]+c[2]*4,3.6,c[1]+c[3]*4); group.add(web);
      });
      // ---------- end crypt decor ----------
      // fixed pool of chest interactables (engine has no remove API) — bound per floor,
      // unused ones parked far off-map so they never become the action target.
      chestSlots.length=0;
      for(let i=0;i<MAXCHESTS;i++){
        const slot={ x:9999, z:9999, radius:1.6, kind:'loot',
          label:'OPEN CHEST', chest:null,
          onAction:()=>{
            const c=slot.chest; if(!c||c.open) return; c.open=true;
            const coins=8+floor*4+(Math.random()*8|0), pts=30;
            score+=pts; ctx.award(coins,'💰 +'+coins+' DRAGO');
            ctx.hud.toast('Chest looted! +'+pts+' score',1200);
            checkCleared(ctx);
          } };
        chestSlots.push(slot); ctx.addInteractable(slot);
      }
    },

    enter(ctx){
      player=ctx.player;
      ctx.setSpawn(0,15,Math.PI); ctx.setCam({y:13,back:13,follow:0.5}); ctx.setWeapon(true);
      chests.length=0; enemies.length=0; swings.length=0; bolts.length=0;
      hp=maxhp=100; score=0; floor=1; alive=true; deadTimer=0; swingCD=0; spawnTimer=0; attackQueued=false; pendingFloor=null;
      // sword on avatar
      sword=new T.Mesh(new T.BoxGeometry(0.14,0.14,1.0),
        new T.MeshLambertMaterial({color:0xcfffcf,emissive:ACCENT,emissiveIntensity:0.7}));
      sword.position.set(0.45,1.0,0.4); player.add(sword);
      md=(e)=>{ if(e.button===0){ attackQueued=true; } };
      window.addEventListener('mousedown',md);
      buildFloor(ctx);
      ctx.hud.set({label:'FLOOR 1',score:0,hp:1});
      ctx.hud.banner('CO-OP DUNGEON','CLICK = swing • SPACE = jump • WASD = move • E = loot',2200);
    },

    update(ctx,dt,t){
      if(!group) return;
      const px=player.position.x, pz=player.position.z;
      const yaw=player.rotation.y, fx=Math.sin(yaw), fz=Math.cos(yaw);

      // torch flicker
      for(const tr of torches){ const f=0.6+Math.sin(t*12+tr.ph)*0.3+Math.random()*0.1; tr.light.intensity=f; tr.flame.scale.y=0.8+f*0.5; }

      // attack: spawn a swing arc + a short bolt in front
      swingCD-=dt;
      if(alive && attackQueued && swingCD<=0){
        swingCD=0.35; attackQueued=false;
        sword.rotation.x=-1.2;
        swings.push({x:px+fx*1.1, z:pz+fz*1.1, life:0.18, r:1.5, hit:[]});
        const b=new T.Mesh(new T.BoxGeometry(0.25,0.25,0.6),new T.MeshBasicMaterial({color:0x9bff5a}));
        b.position.set(px+fx*1.1,1.0,pz+fz*1.1); b.rotation.y=yaw; group.add(b);
        bolts.push({mesh:b, vx:fx*18, vz:fz*18, life:0.5, dmg:3});
      }
      attackQueued=false;
      if(sword){ sword.rotation.x+=(0-sword.rotation.x)*Math.min(1,dt*8); }

      // bolts
      for(let i=bolts.length-1;i>=0;i--){ const b=bolts[i];
        b.mesh.position.x+=b.vx*dt; b.mesh.position.z+=b.vz*dt; b.life-=dt;
        if(b.life<=0){ group.remove(b.mesh); disposeMesh(b.mesh); bolts.splice(i,1); }
      }
      // swings fade
      for(let i=swings.length-1;i>=0;i--){ swings[i].life-=dt; if(swings[i].life<=0) swings.splice(i,1); }

      // enemies AI
      for(const en of enemies){
        if(en.dead) continue;
        const dx=px-en.mesh.position.x, dz=pz-en.mesh.position.z, d=Math.hypot(dx,dz)||1;
        if(d<7) en.aggro=true;
        if(en.aggro){
          en.mesh.position.x+=dx/d*en.spd*dt; en.mesh.position.z+=dz/d*en.spd*dt;
        } else {
          en.mesh.position.x+=Math.sin(t*0.7+en.ph)*en.spd*0.3*dt;
          en.mesh.position.z+=Math.cos(t*0.6+en.ph)*en.spd*0.3*dt;
        }
        en.mesh.rotation.y=Math.atan2(dx,dz);
        en.mesh.position.y=Math.abs(Math.sin(t*7+en.ph))*(en.kind==='slime'?0.18:0.08);
        // contact damage
        if(alive && d<1.0){ hp-=en.touch*dt; }
        // melee swing hits
        for(const sw of swings){
          if(sw.hit.indexOf(en)>=0) continue;
          if(Math.hypot(sw.x-en.mesh.position.x,sw.z-en.mesh.position.z)<sw.r){ sw.hit.push(en); en.hp-=4; flash(en.mesh); }
        }
        // bolt hits
        for(const b of bolts){
          if(Math.hypot(b.mesh.position.x-en.mesh.position.x,b.mesh.position.z-en.mesh.position.z)<en.r+0.3){ en.hp-=b.dmg; b.life=0; flash(en.mesh); }
        }
        if(en.hp<=0) killEnemy(en);
      }
      for(let i=enemies.length-1;i>=0;i--){ if(enemies[i].dead) enemies.splice(i,1); }

      // chest lid animation
      for(const c of chests){ if(c.open && c.lid.rotation.x>-1.2) c.lid.rotation.x-=dt*4; }

      // pending next-floor build (frame-driven so it can't fire after exit())
      if(pendingFloor!=null){
        pendingFloor-=dt;
        if(pendingFloor<=0){ pendingFloor=null; buildFloor(ctx); }
      }

      // steady reinforcement spawns so it stays active
      if(alive && pendingFloor==null){
        spawnTimer-=dt;
        if(spawnTimer<=0 && enemies.length<5+floor){
          spawnEnemy();
          spawnTimer=Math.max(1.2, 3.2-floor*0.25);
        }
      }

      // hud / death
      if(alive){
        const opened=chests.filter(c=>c.open).length;
        ctx.hud.set({label:'FLOOR '+floor+' • '+opened+'/'+chests.length+' chests', score, hp:Math.max(0,hp)/maxhp});
        if(hp<=0) die(ctx);
      } else {
        deadTimer-=dt; if(deadTimer<=0) resetRun(ctx);
      }
    },

    exit(){ cleanup(); }
  });

  // ----- helpers -----
  function disposeMesh(m){
    if(!m) return;
    m.traverse(o=>{
      if(o.geometry) o.geometry.dispose();
      if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(x=>x.dispose&&x.dispose()); }
    });
  }
  function buildFloor(ctx){
    if(!group) return;
    // chests — reuse the fixed interactable pool (no new listeners/interactables added)
    const nC=Math.min(MAXCHESTS, 2+floor);
    for(let i=0;i<chestSlots.length;i++){
      const slot=chestSlots[i];
      if(i<nC){
        const s=randSpot(); const c=mkChest(s.x,s.z); group.add(c.mesh); chests.push(c);
        slot.chest=c; slot.x=s.x; slot.z=s.z;
      } else { slot.chest=null; slot.x=9999; slot.z=9999; }
    }
    // starting enemies
    const nE=3+floor;
    for(let i=0;i<nE;i++) spawnEnemy();
    spawnTimer=2.5;
  }
  function spawnEnemy(){
    const s=randSpot();
    const en=mkEnemy(Math.random()<0.6?'slime':'skeleton', floor);
    en.mesh.position.set(s.x,0,s.z); group.add(en.mesh); enemies.push(en);
  }
  function killEnemy(en){ en.dead=true; group.remove(en.mesh); disposeMesh(en.mesh); score+=en.points; }
  function flash(mesh){ mesh.traverse(o=>{ if(o.material&&o.material.emissive){ o.material.emissiveIntensity=1.2; setTimeout(()=>{ if(o.material) o.material.emissiveIntensity=0.5; },70);} }); }

  function wipeFloor(){
    for(const c of chests){ group&&group.remove(c.mesh); disposeMesh(c.mesh); } chests.length=0;
    for(const en of enemies){ group&&group.remove(en.mesh); disposeMesh(en.mesh); } enemies.length=0;
    for(const b of bolts){ group&&group.remove(b.mesh); disposeMesh(b.mesh); } bolts.length=0; swings.length=0;
    for(const s of chestSlots){ s.chest=null; s.x=9999; s.z=9999; }
  }
  function checkCleared(ctx){
    if(chests.length && chests.every(c=>c.open) && pendingFloor==null){
      const reward=40+floor*20;
      ctx.award(reward,'🏆 FLOOR CLEAR +'+reward+' DRAGO');
      ctx.hud.banner('DUNGEON CLEARED','Floor '+floor+' • descending deeper...',2400);
      floor++;
      hp=Math.min(maxhp,hp+30);
      wipeFloor();
      pendingFloor=0.4; // build next floor after a short delay (frame-driven, cleanup-safe)
    }
  }
  function die(ctx){
    alive=false; deadTimer=3.4;
    const reward=Math.max(5,Math.floor(score/4));
    ctx.award(reward,'+'+reward+' DRAGO');
    if(ctx.Leaderboard) ctx.Leaderboard.add('dungeon', ctx.playerName, score);
    ctx.hud.banner('YOU DIED','SCORE '+score+'  +'+reward+' DRAGO • respawning...',3200);
    ctx.hud.set({label:'DOWN',score,hp:0});
  }
  function resetRun(ctx){
    wipeFloor();
    hp=maxhp; score=0; floor=1; alive=true; swingCD=0; spawnTimer=0; pendingFloor=null; attackQueued=false;
    buildFloor(ctx);
    ctx.hud.banner('CO-OP DUNGEON','New crawl — good luck!',1600);
  }
  function cleanup(){
    if(md){ window.removeEventListener('mousedown',md); md=null; }
    if(sword && player){ player.remove(sword); sword=null; }
    chests.length=0; enemies.length=0; swings.length=0; bolts.length=0; torches.length=0; chestSlots.length=0;
    attackQueued=false; pendingFloor=null; group=null; player=null;
  }
})();

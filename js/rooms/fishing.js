/* ============================================================
   ROOM: FISHING COVE — charge-cast + tap-reel fishing.
   HOLD SPACE to charge the cast (longer hold = farther throw),
   release to cast. When a fish BITES, TAP SPACE to reel it in
   little-by-little (the fish pulls back) — land it for DRAGO.
   ============================================================ */
(function(){
  const T=window.THREE;
  const ACCENT='#16f4d0', HEX=0x16f4d0, DOCK_H=0.42;
  let group, player, rod=null, line=null, bobber=null;
  let water=[], fishShadows=[], anglers=[];
  let decor=[], buoys=[], lanterns=[];
  let kd=null, ku=null;
  // state machine
  let mode='idle';        // idle | charge | wait | reel
  let power=0, charging=false, biteAt=0, fightUntil=0, reel=0, decay=0;
  let castPos={x:0,z:0}, curFish=null, caught=0, target=5, session=0;

  const FISH=[
    {n:'SARDINE',w:5,v:40,dif:0.05},{n:'COD',w:5,v:60,dif:0.05},
    {n:'BASS',w:3.2,v:130,dif:0.07},{n:'TUNA',w:2.6,v:230,dif:0.09},
    {n:'MARLIN',w:1.4,v:650,dif:0.12},{n:'ANGLERFISH',w:1,v:1000,dif:0.13},
    {n:'GOLDEN KOI',w:0.4,v:2600,dif:0.15},{n:'KRAKEN SPAWN',w:0.18,v:5000,dif:0.17}
  ];
  const FW=FISH.reduce((s,f)=>s+f.w,0);
  function pickFish(){ let r=Math.random()*FW; for(const f of FISH){ if((r-=f.w)<=0) return f; } return FISH[0]; }

  function box(w,h,d,col,em,emi){ return new T.Mesh(new T.BoxGeometry(w,h,d),
    new T.MeshLambertMaterial({color:col,emissive:em||0x000000,emissiveIntensity:emi||0})); }
  function clk(){ return (window.performance&&performance.now)?performance.now()/1000:(Date.now()/1000); }
  function groundAt(x,z){ if(x>=-2.6&&x<=2.6&&z>=-3.5&&z<=16) return DOCK_H; return 0; }
  function idleHud(ctx){ ctx.hud.set({label:'🎣 FISH '+caught+'/'+target+'  ·  HOLD SPACE to cast'}); }

  ROOMS.register({
    id:'fishing', name:'FISHING COVE', accent:ACCENT,
    build(ctx){
      group=ctx.group; ctx.setGround(groundAt);
      // water
      water=[];
      for(let ix=0;ix<9;ix++)for(let iz=0;iz<9;iz++){
        const tile=box(4.6,0.2,4.6,0x0a4a5a,HEX,0.16);
        tile.position.set((ix-4)*4.5,0,(iz-4)*4.5-4); tile.userData.k=ix*0.7+iz*0.9; group.add(tile); water.push(tile);
      }
      // dock
      for(let z=15;z>=-3;z-=1.5){ const p=box(5.2,DOCK_H,1.35,0x6a4a26); p.position.set(0,DOCK_H/2,z); group.add(p); }
      [-2.5,2.5].forEach(rx=>{ for(let z=14;z>=-2;z-=3){ const po=box(0.18,1.1,0.18,0x4a3018); po.position.set(rx,DOCK_H+0.5,z); group.add(po);} });
      [[-2.5,12],[2.5,4],[-2.5,-2]].forEach(([lx,lz])=>{ const pole=box(0.16,2.4,0.16,0x2a2a4a); pole.position.set(lx,DOCK_H+1.2,lz); group.add(pole);
        const lamp=box(0.5,0.5,0.5,'#16f4d0',HEX,0.8); lamp.position.set(lx,DOCK_H+2.5,lz); group.add(lamp); });
      const hull=box(1.6,0.6,3.2,0x3a2410); hull.position.set(5.5,0.3,2); group.add(hull);
      // fish shadows
      fishShadows=[];
      for(let i=0;i<7;i++){ const sh=new T.Mesh(new T.CircleGeometry(0.5+Math.random()*0.4,12),
        new T.MeshBasicMaterial({color:0x031a22,transparent:true,opacity:0.55}));
        sh.rotation.x=-Math.PI/2; sh.position.set((Math.random()*2-1)*14,0.12,-(Math.random()*16)-2);
        sh.userData={vx:(Math.random()*2-1)*0.5,vz:(Math.random()*2-1)*0.5}; group.add(sh); fishShadows.push(sh); }
      // other anglers
      anglers=[];
      [['Kai',-2.0,9],['Pearl',2.0,6],['Sol',-2.0,2]].forEach(([nm,x,z])=>{
        const a=ctx.Avatar.build(ctx.Avatar.randomConfig()); a.position.set(x,DOCK_H,z); a.rotation.y=x<0?Math.PI*0.5:-Math.PI*0.5;
        const r=box(0.08,0.08,1.6,0x6a4a2e); r.position.set(0,1.1,0.6); r.rotation.x=-0.6; a.add(r);
        const tag=ctx.Avatar.makeNameTag(nm,ACCENT); tag.position.set(0,2.3,0); a.add(tag); group.add(a); anglers.push(a); });
      // ---- DECOR: cozy neon harbor (decorative only) ----
      decor=[]; buoys=[]; lanterns=[];
      const cyl=(rt,rb,h,col,em,emi)=> new T.Mesh(new T.CylinderGeometry(rt,rb,h,12),
        new T.MeshLambertMaterial({color:col,emissive:em||0x000000,emissiveIntensity:emi||0}));
      const cone=(r,h,col,em,emi)=> new T.Mesh(new T.ConeGeometry(r,h,10),
        new T.MeshLambertMaterial({color:col,emissive:em||0x000000,emissiveIntensity:emi||0}));

      // LIGHTHOUSE off to the side, on its own little rock island (out of play area)
      const lh=new T.Group(); lh.position.set(-16,0,-12); group.add(lh);
      const rock=cyl(2.2,3.0,1.4,0x2a3a40); rock.position.y=0.7; lh.add(rock);
      const tower=cyl(0.85,1.25,5.2,0xf2f5f7); tower.position.y=4.0; lh.add(tower);
      [1.7,3.0,4.4].forEach(yy=>{ const band=cyl(0.86+(4.0-yy)*0.04,0.86+(4.0-yy)*0.04,0.5,0xff2d95);
        band.position.y=yy; lh.add(band); });
      const lhGlass=cyl(0.7,0.7,1.0,'#16f4d0',HEX,0.9); lhGlass.position.y=6.9; lh.add(lhGlass);
      const lhTop=cone(0.95,1.0,0x222233); lhTop.position.y=7.9; lh.add(lhTop);
      const beacon=box(0.5,0.5,0.5,'#16f4d0',HEX,1.0); beacon.position.set(-16,6.9,-12); group.add(beacon); decor.push(beacon);

      // BUOYS bobbing on the water (clear of casting lane + off to sides)
      [[-9,-4],[9,-7],[-12,-14],[11,-13],[6,-3]].forEach(([bx,bz],i)=>{
        const b=new T.Group(); b.position.set(bx,0.2,bz); group.add(b);
        const body=cyl(0.32,0.42,0.7,i%2?0xff2d95:0xffe14d,i%2?0xff2d95:0xffe14d,0.35); body.position.y=0.1; b.add(body);
        const cap=cone(0.36,0.4,0x16f4d0,HEX,0.5); cap.position.y=0.6; b.add(cap);
        const lt=box(0.16,0.16,0.16,'#16f4d0',HEX,0.9); lt.position.y=0.95; b.add(lt);
        b.userData={ph:i*1.3,bx:bx,bz:bz}; buoys.push(b);
      });

      // CRATES & BARRELS on the dock edges (along rails, not in walk path)
      [[-2.1,13.3,0],[-2.05,11.9,0.5],[2.1,13.0,0.7]].forEach(([cx,cz,ry])=>{
        const cr=box(0.7,0.7,0.7,0x7a5024); cr.position.set(cx,DOCK_H+0.35,cz); cr.rotation.y=ry; group.add(cr);
        const tx=box(0.74,0.1,0.74,0x16f4d0,HEX,0.25); tx.position.set(cx,DOCK_H+0.72,cz); tx.rotation.y=ry; group.add(tx);
      });
      [[2.1,11.6],[-2.15,14.4]].forEach(([bx,bz])=>{
        const bar=cyl(0.36,0.4,0.9,0x55402a); bar.position.set(bx,DOCK_H+0.45,bz); group.add(bar);
        const ring=cyl(0.41,0.41,0.08,0x16f4d0,HEX,0.3); ring.position.set(bx,DOCK_H+0.6,bz); group.add(ring);
      });

      // NET draped between two rail posts (a thin glowing plane)
      const net=new T.Mesh(new T.PlaneGeometry(2.4,0.9),
        new T.MeshBasicMaterial({color:0x16f4d0,transparent:true,opacity:0.18,wireframe:true,side:T.DoubleSide}));
      net.position.set(2.5,DOCK_H+0.7,8.5); net.rotation.y=-Math.PI/2; group.add(net);

      // HANGING LANTERNS on the lamp poles (warm neon glow)
      [[-2.5,12],[2.5,4],[-2.5,-2]].forEach(([lx,lz])=>{
        const lan=box(0.22,0.3,0.22,0xffe14d,0xffe14d,0.85); lan.position.set(lx,DOCK_H+2.1,lz); group.add(lan); lanterns.push(lan);
      });

      // REEDS & LILY PADS along the water edges (kept out of casting lane)
      [[-7,2],[7,3],[-8,-2],[8,-1.5],[-6,-16],[6,-17]].forEach(([rx,rz])=>{
        for(let k=0;k<3;k++){ const reed=cyl(0.04,0.06,1.0+Math.random()*0.6,0x1f7a4a);
          reed.position.set(rx+(Math.random()*0.6-0.3),0.55,rz+(Math.random()*0.6-0.3)); reed.rotation.z=(Math.random()*0.3-0.15); group.add(reed); }
      });
      [[-5,-5],[5,-6],[-10,-9],[10,-10],[-4,-12]].forEach(([px,pz])=>{
        const pad=new T.Mesh(new T.CircleGeometry(0.5+Math.random()*0.3,10),
          new T.MeshLambertMaterial({color:0x227a44,emissive:HEX,emissiveIntensity:0.12}));
        pad.rotation.x=-Math.PI/2; pad.position.set(px,0.15,pz); group.add(pad);
      });

      // DISTANT BOATS on the horizon (background silhouettes)
      [[-19,-19,0.4],[18,-20,-0.3],[3,-21,0.1]].forEach(([dx,dz,ry])=>{
        const boat=new T.Group(); boat.position.set(dx,0.25,dz); boat.rotation.y=ry; group.add(boat);
        const dh=box(0.9,0.5,2.2,0x2a2440); boat.add(dh);
        const mast=box(0.08,1.8,0.08,0x16f4d0,HEX,0.4); mast.position.y=1.0; boat.add(mast);
        const sail=box(0.05,0.9,0.7,0xff2d95,0xff2d95,0.2); sail.position.set(0,1.0,0.0); boat.add(sail);
      });

      // BAIT SHACK sign at the dock entrance
      const shack=ctx.makeSign('🪱 BAIT & TACKLE','fresh worms · cold DRAGO',ACCENT,2.2);
      shack.position.set(3.4,DOCK_H+2.0,14); group.add(shack);

      const sign=ctx.makeSign('🎣 FISHING COVE','HOLD SPACE = cast · TAP = reel',ACCENT,4.0); sign.position.set(0,6.4,-12); group.add(sign);
    },

    enter(ctx){
      player=ctx.player;
      ctx.setSpawn(0,8,Math.PI); ctx.setCam({y:8,back:12});
      ctx.setWeapon(true); ctx.lockJump(true);
      mode='idle'; power=0; charging=false; reel=0; caught=0; target=5; session=0; curFish=null;
      rod=new T.Group();
      const stick=box(0.07,0.07,1.8,0x8a5a2e); stick.position.set(0,0,0.9); stick.rotation.x=-0.5; rod.add(stick);
      const rl=box(0.16,0.16,0.16,0x222222,HEX,0.5); rl.position.set(0,0,0.2); rod.add(rl);
      rod.position.set(0.42,1.05,0.2); player.add(rod);
      const g=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);
      line=new T.Line(g,new T.LineBasicMaterial({color:0xeafffb,transparent:true,opacity:0.75})); line.visible=false; group.add(line);
      bobber=box(0.24,0.24,0.24,'#ff2d95',0xff2d95,0.6); bobber.visible=false; group.add(bobber);
      kd=(e)=>{ if(e.code==='Space'||e.key===' '){ e.preventDefault&&e.preventDefault();
        if(mode==='idle'){ mode='charge'; power=0; charging=true; }
        else if(mode==='reel' && !e.repeat){ reel=Math.min(1, reel+0.085); } } };
      ku=(e)=>{ if(e.code==='Space'||e.key===' '){ if(mode==='charge'&&charging){ charging=false; cast(ctx); } } };
      window.addEventListener('keydown',kd); window.addEventListener('keyup',ku);
      idleHud(ctx);
      ctx.hud.banner('FISHING COVE','HOLD SPACE to cast (longer = farther), TAP to reel',2600);
    },

    update(ctx,dt,t){
      if(!group) return;
      for(const w of water){ w.material.emissiveIntensity=0.12+0.14*(0.5+0.5*Math.sin(t*1.5+w.userData.k)); }
      for(const sh of fishShadows){ sh.position.x+=sh.userData.vx*dt; sh.position.z+=sh.userData.vz*dt;
        if(sh.position.x>15||sh.position.x<-15) sh.userData.vx*=-1; if(sh.position.z>-1||sh.position.z<-19) sh.userData.vz*=-1; }
      anglers.forEach((a,i)=>{ a.position.y=DOCK_H+Math.abs(Math.sin(t*2+i))*0.06; });
      // decor-only ambient motion (buoys bob, beacon pulses, lanterns flicker)
      for(const b of buoys){ b.position.y=0.2+Math.sin(t*1.6+b.userData.ph)*0.1; b.rotation.z=Math.sin(t*1.2+b.userData.ph)*0.08; }
      for(const d of decor){ if(d.material) d.material.emissiveIntensity=0.6+0.4*(0.5+0.5*Math.sin(t*2.4)); }
      for(let i=0;i<lanterns.length;i++){ lanterns[i].material.emissiveIntensity=0.6+0.3*(0.5+0.5*Math.sin(t*3+i*1.7)); }

      if(mode==='charge' && charging){
        power=Math.min(1, power+dt*0.85);
        ctx.hud.set({label:'⟫ CAST POWER — release! '+Math.round(power*100)+'%', hp:power});
      } else if(mode==='wait'){
        if(bobber) bobber.position.y=0.18+Math.sin(t*3)*0.05;
        if(clk()>=biteAt) bite(ctx);
      } else if(mode==='reel'){
        if(!curFish){ escape(ctx,'it got away…'); }   // guard: never deref a null fish in the reel block
        else if(reel>=0.999){ land(ctx); }       // check land BEFORE decay so a tap that hits 100% always lands
        else {
          reel=Math.max(0, reel-decay*dt);
          // bobber reels toward the player
          const fwd=new T.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));
          const nx=player.position.x+fwd.x*1.6, nz=player.position.z+fwd.z*1.6;
          bobber.position.x=nx+(castPos.x-nx)*(1-reel);
          bobber.position.z=nz+(castPos.z-nz)*(1-reel);
          bobber.position.y=0.18+Math.sin(t*20)*0.12;
          ctx.hud.set({label:'🎣 REEL! tap SPACE  ('+curFish.n+')', hp:reel});
          if(clk()>fightUntil) escape(ctx,'it broke the line…');
        }
      }
      // line
      if(line && line.visible && bobber){
        const tip=new T.Vector3(0,0,1.8); rod.localToWorld(tip);
        const a=line.geometry.attributes.position.array;
        a[0]=tip.x;a[1]=tip.y;a[2]=tip.z;a[3]=bobber.position.x;a[4]=bobber.position.y;a[5]=bobber.position.z;
        line.geometry.attributes.position.needsUpdate=true;
      }
    },

    exit(ctx){
      if(kd){ window.removeEventListener('keydown',kd); kd=null; }
      if(ku){ window.removeEventListener('keyup',ku); ku=null; }
      if(rod&&player){ player.remove(rod); rod=null; }
      if(line){ if(line.geometry)line.geometry.dispose(); group&&group.remove(line); line=null; }
      bobber=null; water=[]; fishShadows=[]; anglers=[]; decor=[]; buoys=[]; lanterns=[]; mode='idle'; charging=false;
      try{ ctx.setWeapon(false); ctx.lockJump(false); }catch(e){}
      group=null;
    }
  });

  function cast(ctx){
    const dist=3+power*7.5;
    const fwd=new T.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));
    castPos={x:player.position.x+fwd.x*dist, z:player.position.z+fwd.z*dist};
    bobber.position.set(castPos.x,0.18,castPos.z); bobber.material.color.setHex(0xff2d95); bobber.visible=true; line.visible=true;
    mode='wait'; biteAt=clk()+1.0+Math.random()*1.8;
    ctx.hud.set({label:'… waiting for a bite ('+Math.round(dist)+'m)'});
    ctx.hud.toast('cast '+Math.round(dist)+'m — wait for a bite…',1400);
  }
  function bite(ctx){
    curFish=pickFish(); mode='reel'; reel=0.12; decay=curFish.dif; if(!isFinite(decay)||decay<0) decay=0.1; fightUntil=clk()+10;
    if(bobber) bobber.material.color.setHex(0xffe14d);
    ctx.hud.banner('! FISH ON !','tap SPACE fast to reel!',1100);
  }
  function escape(ctx,msg){ mode='idle'; if(bobber)bobber.visible=false; if(line)line.visible=false; power=0; ctx.hud.toast(msg||'it got away…',1300); idleHud(ctx); }
  function land(ctx){
    mode='idle';                                  // set state FIRST so a later exception can't leave us stuck in reel
    const f=curFish; if(!f){ escape(ctx,'it got away…'); return; }
    const val=f.v + (Math.random()*f.v*0.25|0);
    if(bobber)bobber.visible=false; if(line)line.visible=false; power=0;
    caught++; session+=val;
    ctx.award(val, '🎣 '+f.n+'! +'+val+' DRAGO');
    ctx.Leaderboard.add('fishing', ctx.playerName, session);
    if(caught>=target){ const bonus=target*70; ctx.award(bonus,'MISSION! +'+bonus+' DRAGO');
      ctx.hud.banner('MISSION COMPLETE!','caught '+target+' fish • +'+bonus+' DRAGO',3200); target+=5; }
    else ctx.hud.banner('LANDED '+f.n+'!','+'+val+' DRAGO',1500);
    idleHud(ctx);
  }
})();

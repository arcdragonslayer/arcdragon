/* ============================================================
   ROOM: NEON STAGE — walk up onto the stage & PERFORM.
   Raised stage (ramp + platform), live band, a cheering crowd,
   an animated light-tile dance floor, and an ARROW-KEY rhythm show.
   ============================================================ */
(function(){
  const T=window.THREE;
  const ACCENT='#ff2d95', HEX=0xff2d95;
  const STAGE_H=1.4, SONG_LEN=28, BEAT=0.56;
  let group, tiles=[], spots=[], band=[], fans=[], micLight;
  let decoSpots=[], decoBars=[], decoLasers=[], decoFootlights=[], decoBanners=[];
  let kd=null;
  // performance state
  let performing=false, songT=0, beatT=0, cur=null, hitThisBeat=false, combo=0, applause=0, beatColor=HEX;
  let rhEl=null, ctxRef=null;

  const ARROWS={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
  const GLYPH={up:'▲',down:'▼',left:'◀',right:'▶'};

  function groundAt(x,z){
    if(z>=-15 && z<=-8 && x>=-7 && x<=7) return STAGE_H;          // platform
    if(z>-8 && z<=-5 && x>=-3 && x<=3){ let p=(z+5)/(-3); p=Math.max(0,Math.min(1,p)); return STAGE_H*p; } // ramp
    return 0;
  }
  function box(w,h,d,col,em,emi){ return new T.Mesh(new T.BoxGeometry(w,h,d),
    new T.MeshLambertMaterial({color:col,emissive:em||0x000000,emissiveIntensity:emi||0})); }
  function hsl(h,s,l){ const c=new T.Color(); c.setHSL(((h%1)+1)%1,s,l); return c.getHex(); }

  ROOMS.register({
    id:'stage', name:'NEON STAGE', accent:ACCENT,
    build(ctx){
      group=ctx.group; ctxRef=ctx;
      ctx.setGround(groundAt);

      const fl=box(40,0.1,40,0x0a0220); fl.position.set(0,0.02,0); group.add(fl);

      // ---- stage platform + ramp ----
      const plat=box(14,STAGE_H,7,0x1a0a2e,HEX,0.15); plat.position.set(0,STAGE_H/2,-11.5); group.add(plat);
      const lip=box(14.3,0.18,7.3,HEX); lip.position.set(0,STAGE_H,-11.5); group.add(lip);
      const ramp=box(6,0.16,3.4,0x241038,HEX,0.2); ramp.position.set(0,STAGE_H/2,-6.5);
      ramp.rotation.x=Math.atan2(STAGE_H,3.2); group.add(ramp);

      // ---- backdrop screens + amps ----
      for(let i=-1;i<=1;i++){ const sc=box(3.6,3.2,0.2, i?0x2a0a55:0x3a0ca3, i?0xa14bff:0x16f4d0, 0.5);
        sc.position.set(i*4.2,STAGE_H+2.0,-14.6); group.add(sc); }
      [-6,6].forEach(sx=>{ for(let k=0;k<2;k++){ const amp=box(1.8,1.3,1.0,0x0c0414,HEX,0.2);
        amp.position.set(sx,STAGE_H+0.65+k*1.34,-13.6); group.add(amp); } });

      // ---- the BAND ----
      band=[];
      const drummer=ctx.Avatar.build({skin:'#f2b48a',shirt:'#16f4d0',pants:'#222',hair:'#1a1a1a',hairStyle:'spiky',accessory:'shades',name:'DRUMS'});
      drummer.position.set(0,STAGE_H,-13.4); group.add(drummer); band.push(drummer);
      [[-0.7,'#ff2d95'],[0.7,'#ffe14d']].forEach(([dx,c])=>{ const drum=new T.Mesh(new T.CylinderGeometry(0.4,0.4,0.5,12),
        new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).getHex(),emissiveIntensity:0.3}));
        drum.position.set(dx,STAGE_H+0.45,-12.7); group.add(drum); });
      const cymbal=new T.Mesh(new T.CylinderGeometry(0.5,0.5,0.04,16),new T.MeshLambertMaterial({color:'#ffe14d',emissive:0xffe14d,emissiveIntensity:0.4}));
      cymbal.position.set(1.0,STAGE_H+1.0,-12.9); group.add(cymbal);
      const guitarist=ctx.Avatar.build({skin:'#c98a5e',shirt:'#a14bff',pants:'#1b1140',hair:'#ff2d95',hairStyle:'mohawk',accessory:'none',name:'GUITAR'});
      guitarist.position.set(-3.5,STAGE_H,-11); guitarist.rotation.y=0.2; group.add(guitarist); band.push(guitarist);
      const guitar=box(0.3,1.1,0.12,'#ff2d95',0xff2d95,0.4); guitar.position.set(-3.1,STAGE_H+1.0,-10.7); guitar.rotation.z=0.5; group.add(guitar);
      const keysM=ctx.Avatar.build({skin:'#ffd9b3',shirt:'#39ff14',pants:'#222',hair:'#16f4d0',hairStyle:'long',accessory:'visor',name:'KEYS'});
      keysM.position.set(3.5,STAGE_H,-11); keysM.rotation.y=-0.2; group.add(keysM); band.push(keysM);
      const kb=box(1.6,0.16,0.5,'#0c0414',0x16f4d0,0.3); kb.position.set(3.5,STAGE_H+0.9,-10.4); group.add(kb);

      // ---- overhead truss + spotlights ----
      const truss=box(15,0.25,0.25,0x222244); truss.position.set(0,6.2,-11.5); group.add(truss);
      spots=[];
      const spotCols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d,0x39ff14];
      for(let i=0;i<5;i++){ const c=spotCols[i];
        const cone=new T.Mesh(new T.ConeGeometry(0.9,2.6,4,1,true),
          new T.MeshBasicMaterial({color:c,transparent:true,opacity:0.28,side:T.DoubleSide}));
        cone.position.set(-6+i*3,5.0,-11.5); cone.userData.base=c; group.add(cone); spots.push(cone);
        const lamp=box(0.4,0.3,0.4,0x111111,c,0.6); lamp.position.set(-6+i*3,6.1,-11.5); group.add(lamp); }

      // ---- animated light-tile DANCE FLOOR ----
      tiles=[];
      const TX=11, TZ=8, TS=1.25;
      for(let ix=0;ix<TX;ix++)for(let iz=0;iz<TZ;iz++){
        const tile=box(TS*0.9,0.08,TS*0.9,0x111133,0x3a0ca3,0.3);
        tile.position.set((ix-(TX-1)/2)*TS, 0.06, -4.5 + iz*TS);
        tile.userData.k=ix*0.6+iz*0.9; group.add(tile); tiles.push(tile);
      }

      // ---- crowd of fans facing the stage ----
      fans=[];
      for(let i=0;i<16;i++){
        const cfg=ctx.Avatar.randomConfig();
        const f=ctx.Avatar.build(cfg);
        const col=(i%8), row=Math.floor(i/8);
        f.position.set((col-3.5)*1.5 + (i%2?0.3:-0.3), 0, 1.2 + row*1.7);
        f.rotation.y=Math.PI; f.scale.set(0.92,0.92,0.92);
        f.userData.ph=Math.random()*6; group.add(f); fans.push(f);
      }

      // mic + PERFORM trigger
      const stand=box(0.06,1.0,0.06,'#888888'); stand.position.set(0,STAGE_H+0.5,-10.6); group.add(stand);
      const mic=box(0.16,0.2,0.16,'#222222',HEX,0.6); mic.position.set(0,STAGE_H+1.05,-10.6); group.add(mic); micLight=mic;
      ctx.addInteractable({x:0,z:-10.6,radius:2.4,kind:'perform',label:'PERFORM ♪ (arrow keys)',onAction:()=>startShow(ctx)});

      // ============================================================
      //  EXTRA CONCERT DECOR (decorative only — added to ctx.group)
      // ============================================================
      decoSpots=[]; decoBars=[]; decoLasers=[]; decoFootlights=[]; decoBanners=[];
      const trussCol=0x222244, trussMat=new T.MeshLambertMaterial({color:trussCol});

      // ---- layered overhead TRUSS grid (front + side rails + verticals) ----
      const trussFront=new T.Mesh(new T.BoxGeometry(17,0.22,0.22),trussMat); trussFront.position.set(0,7.0,-9.5); group.add(trussFront);
      const trussMid=new T.Mesh(new T.BoxGeometry(17,0.18,0.18),trussMat); trussMid.position.set(0,5.4,-9.5); group.add(trussMid);
      [-7.6,7.6].forEach(sx=>{ const rail=new T.Mesh(new T.BoxGeometry(0.2,0.2,5.4),trussMat); rail.position.set(sx,6.6,-12); group.add(rail);
        [6.6,6.2].forEach((py,j)=>{ const post=new T.Mesh(new T.BoxGeometry(0.22,py,0.22),trussMat); post.position.set(sx,py/2,j?-14.6:-9.5); group.add(post); }); });
      // truss diagonal cross-braces for a built look
      for(let i=-3;i<=3;i++){ const br=new T.Mesh(new T.BoxGeometry(0.08,0.08,1.7),trussMat); br.position.set(i*2.4,6.2,-9.5); br.rotation.x=0.6; group.add(br); }

      // ---- extra MOVING spotlights on the front truss (animated in update) ----
      const moveCols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d,0x39ff14,0xff2d95];
      for(let i=0;i<6;i++){ const c=moveCols[i];
        const yoke=box(0.34,0.34,0.34,0x0a0a14,c,0.5); yoke.position.set(-6.5+i*2.6,6.85,-9.5); group.add(yoke);
        const cone=new T.Mesh(new T.ConeGeometry(0.6,4.2,4,1,true),
          new T.MeshBasicMaterial({color:c,transparent:true,opacity:0.16,side:T.DoubleSide}));
        cone.position.set(0,-2.1,0); cone.userData.base=c; cone.userData.ph=i*0.9; yoke.add(cone);
        decoSpots.push({yoke:yoke,cone:cone,base:c,ph:i*0.9}); }

      // ---- backdrop VIDEO-WALL of neon bars (animated in update) ----
      const wall=box(15,5.2,0.2,0x05030f); wall.position.set(0,STAGE_H+2.0,-14.95); group.add(wall);
      const BCOLS=18;
      for(let i=0;i<BCOLS;i++){ const c=hsl(i/BCOLS,1,0.5);
        const bar=box(0.62,0.4,0.18,0x111122,c,0.6);
        bar.position.set(-6.6 + i*(13.2/(BCOLS-1)), STAGE_H+1.0, -14.82);
        bar.userData.ph=i*0.5; bar.userData.base=c; group.add(bar); decoBars.push(bar); }

      // ---- tall SPEAKER / AMP stacks flanking the stage ----
      [-7.2,7.2].forEach(sx=>{
        for(let k=0;k<4;k++){ const cab=box(2.0,1.5,1.4,0x080410,HEX,0.12);
          cab.position.set(sx,0.75+k*1.5,-13.4); group.add(cab);
          // twin cone speakers per cabinet
          [-0.42,0.42].forEach(dy0=>{ const cone=new T.Mesh(new T.CylinderGeometry(0.36,0.5,0.18,14),
            new T.MeshLambertMaterial({color:0x1a1a22,emissive:HEX,emissiveIntensity:0.18}));
            cone.rotation.x=Math.PI/2; cone.position.set(sx + (k<2?-0.001:0.001), 0.75+k*1.5+dy0, -12.68); group.add(cone); }); }
        const horn=new T.Mesh(new T.ConeGeometry(0.55,0.7,16,1,true),
          new T.MeshLambertMaterial({color:0x14141c,emissive:0x16f4d0,emissiveIntensity:0.3}));
        horn.rotation.x=-Math.PI/2; horn.position.set(sx,6.5,-13.4); group.add(horn);
      });

      // ---- hanging BANNERS / flags from the truss (gentle sway in update) ----
      const banCols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d];
      [-5.4,-1.8,1.8,5.4].forEach((bx,i)=>{ const c=banCols[i%banCols.length];
        const ban=box(1.5,3.4,0.06,0x0a0518,c,0.35); ban.position.set(bx,4.6,-9.4);
        ban.userData.ph=i*1.3; group.add(ban); decoBanners.push(ban);
        const star=box(0.5,0.5,0.05,0x000000,c,0.8); star.position.set(0,0.6,0.05); star.rotation.z=Math.PI/4; ban.add(star); });

      // ---- FOOTLIGHTS along the stage lip (pulse in update) ----
      const fCols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d,0x39ff14];
      for(let i=0;i<13;i++){ const c=fCols[i%fCols.length];
        const fl2=new T.Mesh(new T.CylinderGeometry(0.16,0.16,0.34,10),
          new T.MeshLambertMaterial({color:0x111111,emissive:c,emissiveIntensity:0.5}));
        fl2.rotation.x=0.5; fl2.position.set(-6 + i*1.0, STAGE_H+0.18, -8.05);
        fl2.userData.ph=i*0.7; fl2.userData.base=c; group.add(fl2); decoFootlights.push(fl2); }

      // ---- thin LASER beams sweeping over the crowd (animated in update) ----
      const laserCols=[0xff2d95,0x16f4d0,0x39ff14,0xa14bff];
      for(let i=0;i<4;i++){ const c=laserCols[i];
        const beam=new T.Mesh(new T.CylinderGeometry(0.03,0.03,12,6),
          new T.MeshBasicMaterial({color:c,transparent:true,opacity:0.45}));
        beam.position.set(-4.5+i*3,6.4,-9.5); beam.rotation.z=Math.PI/2.4;
        beam.userData.ph=i*1.6; beam.userData.dir=i%2?1:-1; group.add(beam); decoLasers.push(beam); }

      // ---- floor confetti / glow studs scattered behind the crowd ----
      const studCols=[0xff2d95,0x16f4d0,0xffe14d,0x39ff14,0xa14bff];
      for(let i=0;i<22;i++){ const c=studCols[i%studCols.length];
        const stud=box(0.22,0.05,0.22,0x000000,c,0.6);
        const ang=Math.random()*Math.PI*2, rad=8+Math.random()*9;
        stud.position.set(Math.sin(ang)*rad, 0.05, 3 + Math.cos(ang)*0.5*rad + Math.random()*4);
        stud.rotation.y=Math.random()*Math.PI; group.add(stud); }

      // ---- PA delay towers at the back corners ----
      [-12,12].forEach(sx=>{ const tower=box(0.4,7.5,0.4,0x14141c); tower.position.set(sx,3.75,2); group.add(tower);
        for(let k=0;k<3;k++){ const sp=box(1.2,1.0,0.9,0x0a0a12,HEX,0.18); sp.position.set(sx,5.0+k*1.1,2); sp.rotation.y=sx<0?0.3:-0.3; group.add(sp); }
        const beacon=box(0.3,0.3,0.3,0x000000,0xff2d95,0.9); beacon.position.set(sx,7.7,2); group.add(beacon); });

      const sign=ctx.makeSign('♪ NEON STAGE ♪','WALK UP & PERFORM',ACCENT,4.4); sign.position.set(0,8.6,-14.6); group.add(sign);
    },

    enter(ctx){
      ctxRef=ctx;
      ctx.setSpawn(0,8,Math.PI);
      ctx.setCam({y:8.5,back:13});
      performing=false; combo=0; applause=0; cur=null; songT=0; beatT=0; hitThisBeat=false;
      kd=(e)=>{ if(!performing) return; const a=ARROWS[e.key]; if(a){ e.preventDefault&&e.preventDefault(); judge(a); } };
      window.addEventListener('keydown',kd);
      ctx.hud.set({label:'NEON STAGE'});
      ctx.hud.banner('NEON STAGE','walk up the ramp → press E at the mic',2400);
    },

    update(ctx,dt,t){
      if(!group) return;
      const pulse = performing ? (1-Math.min(1,beatT/BEAT)) : 0.5+0.5*Math.sin(t*2);
      for(const tile of tiles){
        const col=hsl(t*0.12 + tile.userData.k*0.05,1,0.5);
        tile.material.color.setHex(col);
        tile.material.emissive.setHex(performing?beatColor:col);
        tile.material.emissiveIntensity=0.3+pulse*0.7;
      }
      spots.forEach((s,i)=>{ s.rotation.z=Math.sin(t*1.5+i)*0.3; s.material.opacity=0.18+pulse*0.3;
        s.material.color.setHex(performing?beatColor:s.userData.base); });
      band.forEach((b,i)=>{ b.position.y=STAGE_H+Math.abs(Math.sin(t*(performing?9:3)+i))*0.12; });
      fans.forEach((f,i)=>{ f.position.y=Math.abs(Math.sin(t*(performing?7:2.4)+f.userData.ph))*(performing?0.34:0.12); });
      if(micLight) micLight.material.emissiveIntensity=0.4+pulse*0.6;

      // ---- animate new concert decor (decorative only) ----
      decoSpots.forEach((s,i)=>{ s.yoke.rotation.z=Math.sin(t*1.3+s.ph)*0.5; s.yoke.rotation.x=0.2+Math.sin(t*0.9+s.ph)*0.25;
        s.cone.material.opacity=0.1+pulse*0.22; s.cone.material.color.setHex(performing?beatColor:s.base);
        s.yoke.material.emissive.setHex(performing?beatColor:s.base); });
      decoBars.forEach((b,i)=>{ const h=0.4+(0.6+0.6*Math.sin(t*4+b.userData.ph))*(performing?2.4:1.4);
        b.scale.y=h/0.4; b.position.y=STAGE_H+1.0+(h-0.4)/2;
        b.material.emissive.setHex(performing?beatColor:b.userData.base);
        b.material.emissiveIntensity=0.4+pulse*0.5; });
      decoLasers.forEach((l,i)=>{ l.rotation.y=Math.sin(t*0.8*l.userData.dir+l.userData.ph)*0.7;
        l.material.opacity=(0.25+pulse*0.45)*(performing?1:0.7); });
      decoFootlights.forEach((f,i)=>{ f.material.emissiveIntensity=0.3+(0.5+0.5*Math.sin(t*3+f.userData.ph))*(0.5+pulse*0.6);
        if(performing) f.material.emissive.setHex(beatColor); });
      decoBanners.forEach((b,i)=>{ b.rotation.z=Math.sin(t*1.1+b.userData.ph)*0.06; });

      if(performing){
        songT+=dt; beatT+=dt;
        if(beatT>=BEAT){ beatT-=BEAT; nextBeat(); }
        if(songT>=SONG_LEN){ endShow(ctx); return; }
        drawRhythm();
      }
    },

    exit(ctx){
      if(kd){ window.removeEventListener('keydown',kd); kd=null; }
      if(rhEl){ rhEl.remove(); rhEl=null; }
      if(ctxRef){ try{ ctxRef.lockMovement(false); }catch(e){} }
      performing=false; tiles=[]; spots=[]; band=[]; fans=[]; micLight=null;
      decoSpots=[]; decoBars=[]; decoLasers=[]; decoFootlights=[]; decoBanners=[];
      group=null; ctxRef=null;
    }
  });

  function startShow(ctx){
    ctxRef=ctx;
    performing=true; songT=0; beatT=0; combo=0; applause=0; cur=null; hitThisBeat=false; beatColor=HEX;
    ctx.lockMovement(true);
    ctx.player.position.set(0,STAGE_H,-10.2); ctx.player.rotation.y=0;   // at the mic, facing the crowd
    ensureRhythmEl();
    ctx.hud.set({label:'♪ PERFORMING',score:0});
    ctx.hud.banner('SHOWTIME!','hit the ARROW keys to the beat',1600);
    nextBeat();
  }
  function endShow(ctx){
    performing=false;
    if(rhEl) rhEl.classList.remove('on');
    ctx.lockMovement(false);
    const coins=Math.floor(applause/2);
    ctx.award(coins, '+'+coins+' DRAGO');
    const rank=ctx.Leaderboard.add('stage', ctx.playerName, applause);
    ctx.hud.set({label:'NEON STAGE'});
    ctx.hud.banner('APPLAUSE '+applause, (rank?('#'+rank+' on stage • '):'')+'+'+coins+' DRAGO', 4000);
  }
  function nextBeat(){
    if(cur && !hitThisBeat){ combo=0; }
    const keys=['up','down','left','right'];
    cur=keys[(Math.random()*4)|0]; hitThisBeat=false;
    const cols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d,0x39ff14];
    beatColor=cols[(Math.random()*cols.length)|0];
  }
  function judge(a){
    if(!cur || hitThisBeat) return;
    if(a===cur){ hitThisBeat=true; combo++; applause += 10 + combo*2;
      if(ctxRef) ctxRef.hud.set({label:'♪ COMBO x'+combo,score:applause}); }
    else { combo=0;
      if(ctxRef) ctxRef.hud.set({label:'COMBO x0',score:applause}); }
  }

  function ensureRhythmEl(){
    if(rhEl){ rhEl.classList.add('on'); return; }
    if(!document.getElementById('stage-rh-style')){
      const st=document.createElement('style'); st.id='stage-rh-style';
      st.textContent='#stage-rhythm{position:fixed;left:50%;top:28%;transform:translateX(-50%);z-index:24;display:none;text-align:center;font-family:var(--font-pixel,monospace);pointer-events:none;}'+
        '#stage-rhythm.on{display:block;}'+
        '#stage-rhythm .arrow{font-size:88px;color:#fff;text-shadow:0 0 18px #ff2d95,0 0 36px #ff2d95;line-height:1;}'+
        '#stage-rhythm .bar{width:210px;height:12px;margin:14px auto 6px;border:2px solid #16f4d0;border-radius:6px;overflow:hidden;background:rgba(0,0,0,.5);}'+
        '#stage-rhythm .fill{height:100%;background:linear-gradient(90deg,#ff2d95,#ffe14d);}'+
        '#stage-rhythm .cmb{font-size:13px;color:#ffe14d;text-shadow:0 0 8px #ffe14d;}';
      document.head.appendChild(st);
    }
    rhEl=document.createElement('div'); rhEl.id='stage-rhythm';
    rhEl.innerHTML='<div class="arrow" id="rh-arrow">▲</div><div class="bar"><div class="fill" id="rh-fill"></div></div><div class="cmb" id="rh-cmb"></div>';
    document.body.appendChild(rhEl); rhEl.classList.add('on');
  }
  function drawRhythm(){
    if(!rhEl) return;
    const ar=document.getElementById('rh-arrow'), fi=document.getElementById('rh-fill'), cm=document.getElementById('rh-cmb');
    if(ar){ ar.textContent=GLYPH[cur]||'▲'; ar.style.color=hitThisBeat?'#39ff14':'#fff'; }
    if(fi){ fi.style.width=Math.max(0,(1-beatT/BEAT))*100+'%'; }
    if(cm){ cm.textContent='COMBO x'+combo+'  •  APPLAUSE '+applause; }
  }
})();

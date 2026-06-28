/* ============================================================
   ROOM: PRIZE VAULT — neon claw-machine prize cabinet.
   Spend 30 coins, AIM the claw (A/D or ←/→), SPACE to DROP.
   Win rare pets / accessories / coin jackpots. Replay with E.
   ============================================================ */
(function(){
  const T=window.THREE;
  const ACCENT='#ffe14d', ACC_HEX=0xffe14d;
  // claw rail geometry (in room-space, machine centered near origin)
  const RAIL_Y=4.6, RAIL_MINX=-2.0, RAIL_MAXX=2.0, RAIL_Z=0;
  const CLAW_REST_Y=3.9, CLAW_BOT_Y=1.0;

  let group, player, claw=null, clawX=0, aimDir=1;
  let prizes=[];                 // {mesh, x} prize blobs at the bottom
  let phase, dropT, clawY, openAmt, targetX, wins;
  let banner;                    // last result info
  let keydown=null, dropFlag=false;
  // decorative-only refs (no gameplay) for light animation
  let decorBulbs=[], decorBalloons=[], decorMarquee=null;

  // pretty prize-blob colors
  const BLOB_COLS=['#ff2d95','#16f4d0','#a14bff','#39ff14','#ff8c00','#eafffb','#ffe14d'];

  function mkClaw(){
    const g=new T.Group();
    const steel=new T.MeshLambertMaterial({color:0x2b2b3a,emissive:ACC_HEX,emissiveIntensity:0.35});
    const cord=new T.Mesh(new T.BoxGeometry(0.08,1.0,0.08),new T.MeshBasicMaterial({color:0xffffaa}));
    cord.position.y=0.7; cord.userData.cord=true; g.add(cord);
    const head=new T.Mesh(new T.BoxGeometry(0.55,0.4,0.55),steel); head.position.y=0; g.add(head);
    const knob=new T.Mesh(new T.BoxGeometry(0.22,0.18,0.22),new T.MeshBasicMaterial({color:0xffffff})); knob.position.y=0.28; g.add(knob);
    // 3 finger boxes
    const fingers=[];
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2;
      const f=new T.Mesh(new T.BoxGeometry(0.12,0.6,0.12),steel);
      f.position.set(Math.cos(a)*0.22,-0.45,Math.sin(a)*0.22);
      f.userData.ang=a; g.add(f); fingers.push(f);
    }
    g.userData.fingers=fingers;
    return g;
  }
  function setClawOpen(g,open){ // open: 1=spread, 0=closed
    g.userData.fingers.forEach(f=>{
      const a=f.userData.ang, spread=0.05+open*0.32;
      f.position.set(Math.cos(a)*spread, -0.45, Math.sin(a)*spread);
      f.rotation.z=-Math.cos(a)*(1-open)*0.5; f.rotation.x=Math.sin(a)*(1-open)*0.5;
    });
  }

  ROOMS.register({
    id:'prizevault', name:'PRIZE VAULT', accent:ACCENT,

    build(ctx){
      group=ctx.group;
      prizes.length=0; claw=null;   // defensive: build re-runs on every entry; never stack
      phase='idle'; dropFlag=false;
      // glowing floor pad
      const pad=new T.Mesh(new T.CircleGeometry(8,48),
        new T.MeshLambertMaterial({color:0x241a02,emissive:0x5a4300,emissiveIntensity:0.5}));
      pad.rotation.x=-Math.PI/2; pad.position.y=0.03; group.add(pad);
      const ring=new T.Mesh(new T.TorusGeometry(8,0.16,8,64),new T.MeshBasicMaterial({color:ACC_HEX}));
      ring.rotation.x=Math.PI/2; ring.position.y=0.08; group.add(ring);

      // ---- CABINET base ----
      const base=new T.Mesh(new T.BoxGeometry(5.4,1.2,4.0),
        new T.MeshLambertMaterial({color:0x1a1206,emissive:ACC_HEX,emissiveIntensity:0.25}));
      base.position.set(0,0.6,0); group.add(base);
      // glass box (low-opacity) around the prize chamber
      const glassMat=new T.MeshLambertMaterial({color:0xbfe8ff,emissive:0x224455,emissiveIntensity:0.3,transparent:true,opacity:0.16});
      const glass=new T.Mesh(new T.BoxGeometry(5.2,5.2,3.8),glassMat);
      glass.position.set(0,3.7,0); group.add(glass);
      // neon wireframe edges of the glass box
      const wire=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(5.2,5.2,3.8)),
        new T.LineBasicMaterial({color:ACC_HEX})); wire.position.set(0,3.7,0); group.add(wire);
      // top crown bar
      const crown=new T.Mesh(new T.BoxGeometry(5.6,0.5,4.2),new T.MeshLambertMaterial({color:0x2a1d00,emissive:ACC_HEX,emissiveIntensity:0.5}));
      crown.position.set(0,6.5,0); group.add(crown);
      ctx.addCollider(0,0,3.0); // can't walk through the cabinet

      // ---- horizontal rail near the top ----
      const rail=new T.Mesh(new T.BoxGeometry(RAIL_MAXX-RAIL_MINX+0.6,0.12,0.18),
        new T.MeshBasicMaterial({color:0xffffff}));
      rail.position.set(0,RAIL_Y+0.5,RAIL_Z); group.add(rail);

      // ---- pile of colorful prize blobs at the bottom ----
      for(let i=0;i<22;i++){
        const c=BLOB_COLS[i%BLOB_COLS.length];
        const sz=0.4+Math.random()*0.35;
        const b=new T.Mesh(new T.SphereGeometry(sz,8,6),
          new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).getHex(),emissiveIntensity:0.55}));
        const px=RAIL_MINX-0.2+Math.random()*(RAIL_MAXX-RAIL_MINX+0.4);
        b.position.set(px,1.0+Math.random()*0.3,(Math.random()-0.5)*2.4);
        group.add(b); prizes.push({mesh:b,x:px});
      }

      // ---- claw assembly hanging from rail ----
      claw=mkClaw(); claw.position.set(0,CLAW_REST_Y,RAIL_Z); setClawOpen(claw,1); group.add(claw);

      // ---- neon decor: prize pedestals showing what's inside ----
      const peds=[[-6.5,-5,'drake'],[6.5,-5,'bot'],[-6.5,5.5,'ghostpet'],[6.5,5.5,'bat']];
      peds.forEach(([x,z,id])=>{
        const ped=new T.Mesh(new T.CylinderGeometry(0.7,0.9,1.2,12),
          new T.MeshLambertMaterial({color:0x1a1206,emissive:ACC_HEX,emissiveIntensity:0.4}));
        ped.position.set(x,0.6,z); group.add(ped); ctx.addCollider(x,z,0.9);
        const pet=ctx.Avatar.buildPet(id); pet.position.set(x,1.3,z); pet.scale.setScalar(1.3); group.add(pet);
      });
      // neon star spotlights around
      for(let i=0;i<10;i++){ const a=i/10*Math.PI*2;
        const s=new T.Mesh(new T.OctahedronGeometry(0.3),new T.MeshBasicMaterial({color:i%2?0xff2d95:ACC_HEX}));
        s.position.set(Math.cos(a)*7.4,5.5+Math.sin(i)*0.6,Math.sin(a)*7.4); s.userData.spin=true; group.add(s); }

      const sign=ctx.makeSign('PRIZE VAULT','WIN RARE PETS','#ffe14d',4.4); sign.position.set(0,8.2,-7); group.add(sign);
      const sub=ctx.makeSign('30 DRAGO PER PLAY','A/D = aim · SPACE = drop','#ff2d95',2.4); sub.position.set(0,7.1,-7); group.add(sub);

      // interactable trigger in front of the machine
      ctx.addInteractable({ x:0, z:3.6, radius:2.4, label:'PLAY CLAW (30 DRAGO)', kind:'play',
        onAction:()=>startPlay(ctx) });

      // =========================================================
      //  DECOR — flashy carnival prize-room dressing (build only)
      //  All meshes go to ctx.group; play area near origin kept clear.
      // =========================================================
      decorBulbs.length=0; decorBalloons.length=0; decorMarquee=null;
      const B=ctx.bound||21;
      const goldEm = new T.MeshLambertMaterial({color:0x2a1d00,emissive:ACC_HEX,emissiveIntensity:0.5});
      const goldDim = new T.MeshLambertMaterial({color:0x1a1206,emissive:ACC_HEX,emissiveIntensity:0.3});
      const pinkHex=0xff2d95;

      // ---- side claw/prize machines lined along the back & side walls ----
      // Mini claw cabinet builder (decorative only, no rail logic)
      function miniMachine(x,z,rotY,tint){
        const m=new T.Group();
        const body=new T.Mesh(new T.BoxGeometry(2.4,4.2,1.8),goldDim);
        body.position.y=2.1; m.add(body);
        const glassMini=new T.Mesh(new T.BoxGeometry(2.2,2.4,1.6),
          new T.MeshLambertMaterial({color:0xbfe8ff,emissive:0x224455,emissiveIntensity:0.3,transparent:true,opacity:0.18}));
        glassMini.position.y=3.0; m.add(glassMini);
        const edge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.2,2.4,1.6)),
          new T.LineBasicMaterial({color:tint})); edge.position.y=3.0; m.add(edge);
        const cap=new T.Mesh(new T.BoxGeometry(2.6,0.4,2.0),new T.MeshLambertMaterial({color:0x2a1d00,emissive:tint,emissiveIntensity:0.6}));
        cap.position.y=4.4; m.add(cap);
        // little prize blobs inside
        for(let i=0;i<5;i++){
          const c=BLOB_COLS[(i*3)%BLOB_COLS.length];
          const blob=new T.Mesh(new T.SphereGeometry(0.28,6,5),
            new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).getHex(),emissiveIntensity:0.5}));
          blob.position.set((Math.random()-0.5)*1.4,2.1+Math.random()*0.5,(Math.random()-0.5)*1.0); m.add(blob);
        }
        // coin slot panel
        const slot=new T.Mesh(new T.BoxGeometry(0.9,0.5,0.1),new T.MeshBasicMaterial({color:tint}));
        slot.position.set(0,1.2,0.95); m.add(slot);
        m.position.set(x,0,z); m.rotation.y=rotY; group.add(m);
        ctx.addCollider(x,z,1.4);
      }
      miniMachine(-12,-12,Math.PI*0.18,ACC_HEX);
      miniMachine( 12,-12,-Math.PI*0.18,pinkHex);
      miniMachine(-13.5,2,Math.PI*0.5,0x16f4d0);
      miniMachine( 13.5,2,-Math.PI*0.5,0xa14bff);
      miniMachine(-9,-15,0,0x39ff14);
      miniMachine( 9,-15,0,ACC_HEX);

      // ---- shelves of plush / trophy props along the back wall ----
      function trophy(x,y,z,tint){
        const tg=new T.Group();
        const cup=new T.Mesh(new T.CylinderGeometry(0.32,0.18,0.5,10),
          new T.MeshLambertMaterial({color:0x554400,emissive:tint,emissiveIntensity:0.7}));
        cup.position.y=0.55; tg.add(cup);
        const stem=new T.Mesh(new T.CylinderGeometry(0.07,0.07,0.25,8),goldEm); stem.position.y=0.25; tg.add(stem);
        const foot=new T.Mesh(new T.BoxGeometry(0.4,0.12,0.4),goldEm); foot.position.y=0.06; tg.add(foot);
        tg.position.set(x,y,z); group.add(tg);
      }
      function plush(x,y,z,c){
        const pg=new T.Group();
        const cm=new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).getHex(),emissiveIntensity:0.45});
        const bdy=new T.Mesh(new T.BoxGeometry(0.5,0.5,0.45),cm); bdy.position.y=0.25; pg.add(bdy);
        const hd=new T.Mesh(new T.BoxGeometry(0.42,0.4,0.4),cm); hd.position.y=0.66; pg.add(hd);
        const earL=new T.Mesh(new T.BoxGeometry(0.13,0.2,0.1),cm); earL.position.set(-0.14,0.92,0); pg.add(earL);
        const earR=earL.clone(); earR.position.x=0.14; pg.add(earR);
        pg.position.set(x,y,z); group.add(pg);
      }
      // two shelf planks behind the cabinet
      [{z:-9.5,y:1.4},{z:-9.5,y:3.2}].forEach(sh=>{
        const plank=new T.Mesh(new T.BoxGeometry(11,0.18,0.7),goldEm);
        plank.position.set(0,sh.y,sh.z); group.add(plank);
        for(let i=0;i<6;i++){
          const px=-4.6+i*1.84;
          if((i+ (sh.y>2?1:0))%2===0) plush(px,sh.y+0.1,sh.z, BLOB_COLS[i%BLOB_COLS.length]);
          else trophy(px,sh.y+0.1,sh.z, i%2?pinkHex:ACC_HEX);
        }
      });

      // ---- neon PRIZE / JACKPOT vertical signs on the side walls ----
      const sJack=ctx.makeSign('JACKPOT','★ WIN BIG ★',ACCENT,2.8); sJack.position.set(-13.5,6.4,-6); group.add(sJack);
      const sPrize=ctx.makeSign('PRIZES','GRAB A PRIZE','#ff2d95',2.8); sPrize.position.set(13.5,6.4,-6); group.add(sPrize);
      const sTickets=ctx.makeSign('TICKETS','REDEEM HERE','#16f4d0',2.2); sTickets.position.set(0,5.2,-9.4); group.add(sTickets);

      // ---- marquee light bulbs framing the main cabinet arch ----
      decorMarquee=new T.Group();
      const bulbGeo=new T.SphereGeometry(0.16,7,6);
      const arch=[]; const N=26;
      for(let i=0;i<N;i++){
        // arc over the top of the cabinet from -3.6..3.6 x, rising to ~8.6
        const u=i/(N-1), ax=-3.6+u*7.2, ay=6.9+Math.sin(u*Math.PI)*1.9;
        arch.push([ax,ay,-0.2]);
      }
      arch.forEach((p,i)=>{
        const col=i%2?pinkHex:ACC_HEX;
        const bulb=new T.Mesh(bulbGeo,new T.MeshBasicMaterial({color:col}));
        bulb.position.set(p[0],p[1],p[2]); bulb.userData.phase=i*0.4; bulb.userData.base=col;
        decorMarquee.add(bulb); decorBulbs.push(bulb);
      });
      group.add(decorMarquee);

      // ---- floating balloons clustered in the corners ----
      function balloon(x,z,c,h){
        const bg=new T.Group();
        const mat=new T.MeshLambertMaterial({color:c,emissive:new T.Color(c).getHex(),emissiveIntensity:0.5});
        const body=new T.Mesh(new T.SphereGeometry(0.6,10,9),mat); body.scale.y=1.25; body.position.y=h; bg.add(body);
        const knot=new T.Mesh(new T.ConeGeometry(0.12,0.22,6),mat); knot.position.y=h-0.78; knot.rotation.x=Math.PI; bg.add(knot);
        const str=new T.Mesh(new T.CylinderGeometry(0.015,0.015,h-0.9,4),new T.MeshBasicMaterial({color:0xffffaa}));
        str.position.y=(h-0.9)/2; bg.add(str);
        bg.position.set(x,0,z); bg.userData.phase=Math.random()*6.28; bg.userData.baseY=0;
        group.add(bg); decorBalloons.push(bg);
      }
      const balloonCols=['#ff2d95','#16f4d0','#a14bff','#39ff14','#ffe14d','#ff8c00'];
      [[-15,-15],[ -16.5,-13.5],[15,-15],[16.5,-13.5],[-16,8],[16,8],[-15.5,14],[15.5,14]].forEach((p,i)=>{
        balloon(p[0],p[1],balloonCols[i%balloonCols.length], 6.5+(i%3)*0.9);
      });

      // ---- ticket-confetti decor scattered on the floor edges ----
      const confCols=[0xff2d95,0x16f4d0,0xa14bff,0x39ff14,ACC_HEX,0xff8c00];
      for(let i=0;i<60;i++){
        const a=Math.random()*Math.PI*2, r=9+Math.random()*(B-10);
        const cx=Math.cos(a)*r, cz=Math.sin(a)*r;
        const conf=new T.Mesh(new T.PlaneGeometry(0.35,0.22),
          new T.MeshBasicMaterial({color:confCols[i%confCols.length],side:T.DoubleSide}));
        conf.rotation.x=-Math.PI/2; conf.rotation.z=Math.random()*Math.PI;
        conf.position.set(cx,0.05,cz); group.add(conf);
      }

      // ---- tall striped carnival poles at the four far corners ----
      function pole(x,z){
        const pg=new T.Group();
        const post=new T.Mesh(new T.CylinderGeometry(0.22,0.22,9,10),
          new T.MeshLambertMaterial({color:0xffffff,emissive:ACC_HEX,emissiveIntensity:0.4}));
        post.position.y=4.5; pg.add(post);
        for(let s=0;s<5;s++){
          const band=new T.Mesh(new T.CylinderGeometry(0.24,0.24,0.7,10),new T.MeshBasicMaterial({color:pinkHex}));
          band.position.y=0.7+s*1.7; pg.add(band);
        }
        const top=new T.Mesh(new T.ConeGeometry(0.5,1.0,8),new T.MeshLambertMaterial({color:0x2a1d00,emissive:ACC_HEX,emissiveIntensity:0.7}));
        top.position.y=9.5; pg.add(top);
        pg.position.set(x,0,z); group.add(pg);
        ctx.addCollider(x,z,0.5);
      }
      pole(-17,-17); pole(17,-17); pole(-17,15); pole(17,15);
    },

    enter(ctx){
      player=ctx.player;
      ctx.setSpawn(0,6,Math.PI); ctx.setCam({y:11,back:13,follow:0.5});
      phase='idle'; dropT=0; clawY=CLAW_REST_Y; openAmt=1; aimDir=1; clawX=0; targetX=0;
      dropFlag=false; banner=null;
      wins=0;
      if(claw){ claw.position.set(0,CLAW_REST_Y,RAIL_Z); setClawOpen(claw,1); }
      keydown=(e)=>{ if((e.code==='Space'||e.key===' ') && phase==='aim') dropFlag=true; };
      window.addEventListener('keydown',keydown);
      ctx.hud.set({label:'PRIZES WON 0',score:0});
      ctx.hud.banner('PRIZE VAULT','Stand at the machine · press E to play',2000);
    },

    update(ctx,dt,t){
      if(!group) return;
      // spin decor stars
      group.children.forEach(c=>{ if(c.userData&&c.userData.spin){ c.rotation.y+=dt*2; c.rotation.x+=dt*1.3; } });
      // bob prize blobs subtly
      for(let i=0;i<prizes.length;i++){ prizes[i].mesh.position.y=1.0+Math.abs(Math.sin(t*2+i))*0.12; }
      // DECOR-ONLY: chase the marquee bulbs + drift balloons (no game state)
      for(let i=0;i<decorBulbs.length;i++){
        const lit=(Math.sin(t*4+decorBulbs[i].userData.phase)+1)*0.5;
        decorBulbs[i].material.color.setHex(decorBulbs[i].userData.base);
        decorBulbs[i].material.color.multiplyScalar(0.4+lit*0.6);
      }
      for(let i=0;i<decorBalloons.length;i++){
        const b=decorBalloons[i];
        b.position.y=Math.sin(t*0.8+b.userData.phase)*0.35;
        b.rotation.z=Math.sin(t*0.6+b.userData.phase)*0.08;
      }

      if(phase==='aim'){
        // slide the claw left/right along the rail
        let dir=0;
        if(ctx.keys['a']||ctx.keys['arrowleft']) dir=-1;
        else if(ctx.keys['d']||ctx.keys['arrowright']) dir=1;
        if(dir!==0){ clawX+=dir*4.2*dt; }
        else { // auto-sweep so it's lively even without input
          clawX+=aimDir*2.6*dt;
          if(clawX>RAIL_MAXX){ clawX=RAIL_MAXX; aimDir=-1; }
          if(clawX<RAIL_MINX){ clawX=RAIL_MINX; aimDir=1; }
        }
        clawX=Math.max(RAIL_MINX,Math.min(RAIL_MAXX,clawX));
        claw.position.set(clawX,CLAW_REST_Y,RAIL_Z); setClawOpen(claw,1);
        ctx.hud.set({label:'AIM! A/D move · SPACE drop',score:wins});
        if(dropFlag){ dropFlag=false; targetX=clawX; phase='drop'; dropT=0; ctx.hud.banner(null); }
      }
      else if(phase==='drop'){
        dropT+=dt;
        // 0-0.9: descend, 0.9-1.4: close, 1.4-2.3: lift, then resolve
        if(dropT<0.9){ clawY=CLAW_REST_Y-(CLAW_REST_Y-CLAW_BOT_Y)*(dropT/0.9); openAmt=1; }
        else if(dropT<1.4){ clawY=CLAW_BOT_Y; openAmt=1-(dropT-0.9)/0.5; }
        else if(dropT<2.3){ clawY=CLAW_BOT_Y+(CLAW_REST_Y-CLAW_BOT_Y)*((dropT-1.4)/0.9); openAmt=0; }
        else { resolvePlay(ctx); }
        claw.position.set(targetX,clawY,RAIL_Z); setClawOpen(claw,openAmt);
      }
      else if(phase==='result'){
        dropT-=dt;
        // gently return claw to rest
        claw.position.set(targetX, claw.position.y+(CLAW_REST_Y-claw.position.y)*Math.min(1,dt*4), RAIL_Z);
        setClawOpen(claw, Math.min(1,openAmt+dt*1.5)); openAmt=Math.min(1,openAmt+dt*1.5);
        if(dropT<=0){ phase='idle'; claw.position.set(0,CLAW_REST_Y,RAIL_Z); setClawOpen(claw,1);
          ctx.hud.set({label:'PRIZES WON '+wins,score:wins}); ctx.hud.banner('PLAY AGAIN?','press E at the machine',1600); }
      }
    },

    exit(){ cleanup(); }
  });

  function startPlay(ctx){
    if(phase!=='idle'){ ctx.hud.toast('Claw is busy…',900); return; }
    if(ctx.Wallet.coins()<30){ ctx.hud.toast('Need 30 DRAGO — go play the cabinets!',2200); return; }
    if(!ctx.Wallet.spend(30)){ ctx.hud.toast('Need 30 DRAGO — go play the cabinets!',2200); return; }
    phase='aim'; clawX=0; aimDir=1; dropFlag=false;
    if(claw){ claw.position.set(0,CLAW_REST_Y,RAIL_Z); setClawOpen(claw,1); }
    ctx.hud.banner('AIM THE CLAW','A/D (or ←/→) move · SPACE drop',1800);
  }

  function resolvePlay(ctx){
    // find nearest prize blob to the claw x; win if close enough (+RNG ~40-50%)
    let best=99, bx=0;
    for(const p of prizes){ const d=Math.abs(p.x-targetX); if(d<best){ best=d; bx=p.x; } }
    // grab radius ~0.85 gives a generous-but-not-certain catch; RNG fudge keeps it ~40-50%
    const grabbed = best<0.85 && Math.random()<0.62;
    phase='result'; dropT=1.0; openAmt=0;
    if(grabbed){ awardPrize(ctx); }
    else {
      ctx.hud.banner('SO CLOSE!','the claw slipped — try again',2000);
      ctx.hud.toast('SO CLOSE! 😩',1500);
    }
  }

  function awardPrize(ctx){
    wins++;
    ctx.Leaderboard.add('prizevault', ctx.playerName, wins);
    const roll=Math.random();
    if(roll<0.40){
      // coin jackpot
      const amt=[60,90,120,180][(Math.random()*4)|0];
      ctx.award(amt,'💰 +'+amt+' DRAGO');
      ctx.hud.banner('YOU WON: '+amt+' DRAGO JACKPOT!','sweet haul!',2600);
    } else if(roll<0.72){
      // pet
      const pets=['drake','bot','ghostpet','bat'];
      const id=pets[(Math.random()*pets.length)|0];
      const names={drake:'VOXEL DRAKE',bot:'MINI BOT',ghostpet:'WISP',bat:'BYTE BAT'};
      ctx.Wallet.grantPet(id);
      ctx.hud.banner('YOU WON: '+names[id]+'!','🐾 new pet unlocked',2600);
      ctx.hud.toast('Pet added — equip it in the shop!',2000);
    } else {
      // accessory
      const accs=['halo','wizard','tophat','horns'];
      const id=accs[(Math.random()*accs.length)|0];
      const names={halo:'HALO',wizard:'WIZARD HAT',tophat:'TOP HAT',horns:'DEVIL HORNS'};
      ctx.Wallet.grantAcc(id);
      ctx.hud.banner('YOU WON: '+names[id]+'!','🎩 new accessory unlocked',2600);
      ctx.hud.toast('Accessory added — equip it in the shop!',2000);
    }
  }

  function cleanup(){
    if(keydown){ window.removeEventListener('keydown',keydown); keydown=null; }
    prizes.length=0; claw=null; player=null; group=null;
    phase='idle'; dropFlag=false; banner=null;
    decorBulbs.length=0; decorBalloons.length=0; decorMarquee=null;
  }
})();

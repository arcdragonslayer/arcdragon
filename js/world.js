/* ============================================================
   World — 3D voxel neon arcade + ROOM MANAGER (THREE r128)
   ------------------------------------------------------------
   ROOM CONTRACT — js/rooms/<id>.js calls:
     ROOMS.register({
       id, name, accent,                  // id, display name, neon hex accent
       build(ctx){ ... },                 // add meshes to ctx.group + ctx.addInteractable / addCollider
       enter(ctx){ ... },                 // set spawn (ctx.setSpawn), start minigame state
       update(ctx,dt,t){ ... },           // per-frame; read ctx.keys / ctx.player
       exit(ctx){ ... },                  // cleanup transient state + remove your own listeners
     });
   ctx = { THREE, scene, group, player, keys, camera, Avatar, Wallet,
           addInteractable(it), addCollider(x,z,r), setSpawn(x,z,yaw), setCam(o),
           makeSign, hud, goLobby(), award(coins,msg), bound }
   ============================================================ */
(function(){
  const T = window.THREE;
  const BOUND = 21;
  const PIXEL = 0.62;

  let renderer, scene, camera, clock;
  let player, playerCfg, pet=null, yaw=0;
  let nameTag=null, tagLevel=-1;
  const keys = {};
  let lobbyGroup, roomGroup=null, currentRoom=null, lastDoorSide=null;
  let interactables = [], colliders = [], actionTarget=null;
  let running=false, raf=0;
  const tmp = new T.Vector3();
  let world_logo=null;
  let camCfg = {y:9.5, back:12};
  // free-look + platforming state
  let camYaw = Math.PI;        // camera orbit yaw (mouse/trackpad steered)
  let vy = 0, grounded = true;  // vertical velocity + grounded flag (jump)
  let groundFn = null;          // per-room ground-height(x,z); null => flat 0
  let movementLocked = false;   // rooms can freeze WASD (e.g. during a rhythm minigame)
  let sprinting = false, lastWtap = 0, lastTapKey = '';  // double-tap ANY direction to run
  const MOVEK = ['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'];
  let punchT = 0, weaponActive = false; // click-to-punch when unarmed
  let jumpLocked = false;               // rooms can claim SPACE (e.g. fishing cast/reel)
  let stepT = 0;                        // footstep SFX timer
  let particles = [];                   // coin/reward juice particles
  const SENS = 0.0042;          // mouse steer sensitivity

  const GAMES = [
    {id:'serpent',  title:'SERPENT',      zone:'NEON GROVE',  color:'#39ff14'},
    {id:'paddle',   title:'PADDLE WAR',   zone:'VERSUS PIT',  color:'#16f4d0'},
    {id:'blockfall',title:'BLOCKFALL',    zone:'BLOCK TOWER', color:'#a14bff'},
    {id:'invaders', title:'STAR INVADERS',zone:'SPACE DOME',  color:'#3a86ff'},
    {id:'chomp',    title:'CHOMP',        zone:'MAZE HALL',   color:'#ffe14d'},
    {id:'kong',     title:'KONG CLIMB',   zone:'IRON GIRDER', color:'#ff6b35'},
  ];
  // lobby door -> room mapping (rooms register their content separately)
  const DOORS = [
    {side:'north', x:0, z:-(BOUND-2.5), rot:0,          roomId:'stage'},
    {side:'east',  x:(BOUND-2.5), z:0,  rot:-Math.PI/2, roomId:'arena'},
    {side:'south', x:0, z:(BOUND-2.5),  rot:Math.PI,    roomId:'dungeon'},
    {side:'west',  x:-(BOUND-2.5), z:0, rot:Math.PI/2,  roomId:'prizevault'},
  ];

  // ===== ROOMS registry =====
  const rooms = {};
  window.ROOMS = { register(def){ rooms[def.id]=def; }, get(id){ return rooms[id]; }, all(){ return rooms; } };

  // ---------------------------------------------------------
  function init(canvas, cfg){
    playerCfg = cfg || Avatar.randomConfig();
    renderer = new T.WebGLRenderer({canvas, antialias:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5)*PIXEL);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x05010f);
    scene = new T.Scene();
    scene.fog = new T.FogExp2(0x140a33, 0.013);
    camera = new T.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 200);
    clock = new T.Clock();

    buildShell();
    lobbyGroup = new T.Group(); scene.add(lobbyGroup);
    buildLobby();
    buildPlayer();
    if(window.MMO) MMO.init(lobbyGroup, BOUND);
    buildLobbyInteractables();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup',   onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    ARCADE.onClose = ()=>resume();
    ARCADE.onScoreboardChange = (id)=>{ const c=cabinetByGame[id]; if(c) refreshSign(c); };
    if(window.SHOP) SHOP.onClose = ()=>resume();
    if(window.Wallet){ Wallet.onChange=updateCoinHUD; updateCoinHUD(); }
    applyPet(Wallet&&Wallet.activePet());
    mmCanvas=document.getElementById('minimap-canvas'); if(mmCanvas) mmCtx=mmCanvas.getContext('2d');
    mmShow(true);
  }
  let mmCanvas=null, mmCtx=null;
  function mmShow(on){ const m=document.getElementById('minimap'); if(m) m.classList.toggle('on',!!on); }
  function drawMinimap(){
    if(!mmCtx||!player) return;
    const S=150/(2*(BOUND+3)), c=75;
    const X=x=>c+x*S, Z=z=>c+z*S;
    mmCtx.clearRect(0,0,150,150);
    mmCtx.fillStyle='rgba(58,12,163,0.22)'; mmCtx.fillRect(0,0,150,150);
    mmCtx.strokeStyle='#16f4d0'; mmCtx.lineWidth=1; mmCtx.strokeRect(X(-BOUND),Z(-BOUND),2*BOUND*S,2*BOUND*S);
    mmCtx.fillStyle='#a14bff'; cabinets.forEach(cb=>mmCtx.fillRect(X(cb.x)-1.5,Z(cb.z)-1.5,3,3));
    mmCtx.fillStyle='#ff2d95'; doors.forEach(d=>mmCtx.fillRect(X(d.x)-2.5,Z(d.z)-2.5,5,5));
    shops.forEach(s=>{ mmCtx.fillStyle=s.which==='acc'?'#ffe14d':'#39ff14'; mmCtx.fillRect(X(s.x)-2.5,Z(s.z)-2.5,5,5); });
    mmCtx.fillStyle='#ffe14d'; mmCtx.fillRect(X(rankSpot.x)-2.5,Z(rankSpot.z)-2.5,5,5);
    mmCtx.fillStyle='#16f4d0'; mmCtx.beginPath(); mmCtx.arc(X(portalSpot.x),Z(portalSpot.z),3.5,0,7); mmCtx.fill();
    mmCtx.fillStyle='#ff2a08'; mmCtx.beginPath(); mmCtx.arc(X(dragonSpot.x),Z(dragonSpot.z),3.5,0,7); mmCtx.fill();
    const px=X(player.position.x), pz=Z(player.position.z);
    mmCtx.fillStyle='#fff'; mmCtx.beginPath(); mmCtx.arc(px,pz,3,0,7); mmCtx.fill();
    mmCtx.strokeStyle='#fff'; mmCtx.lineWidth=1.5; mmCtx.beginPath(); mmCtx.moveTo(px,pz);
    mmCtx.lineTo(px+Math.sin(yaw)*8, pz+Math.cos(yaw)*8); mmCtx.stroke();
  }

  // ===== persistent shell (shared by all rooms) =====
  function buildShell(){
    // brighter lighting so the worlds aren't too dark
    scene.add(new T.AmbientLight(0x8a8ab0, 1.55));
    scene.add(new T.HemisphereLight(0xc4b0ff, 0x352060, 1.15));
    const p1=new T.PointLight(0xff2d95,1.25,70); p1.position.set(-12,9,-12); scene.add(p1);
    const p2=new T.PointLight(0x16f4d0,1.25,70); p2.position.set(12,9,12);  scene.add(p2);
    const p3=new T.PointLight(0xffffff,1.05,80); p3.position.set(0,13,0);   scene.add(p3);
    const p4=new T.PointLight(0xa14bff,0.9,80);  p4.position.set(0,11,10);  scene.add(p4);

    const floor=new T.Mesh(new T.PlaneGeometry((BOUND+2)*2,(BOUND+2)*2),
      new T.MeshLambertMaterial({color:0x180c3a}));
    floor.rotation.x=-Math.PI/2; scene.add(floor);
    const grid=new T.GridHelper((BOUND+2)*2,(BOUND+2)*2,0x35ffe0,0x6a3ce0);
    grid.material.opacity=0.55; grid.material.transparent=true; grid.position.y=0.02; scene.add(grid);
    const ceil=new T.Mesh(new T.PlaneGeometry((BOUND+2)*2,(BOUND+2)*2),
      new T.MeshLambertMaterial({color:0x160a40}));
    ceil.rotation.x=Math.PI/2; ceil.position.y=10; scene.add(ceil);

    const wallMat=new T.MeshLambertMaterial({color:0x140738});
    const L=(BOUND+1)*2;
    [[0,-(BOUND+1),0],[0,(BOUND+1),Math.PI],[-(BOUND+1),0,Math.PI/2],[(BOUND+1),0,-Math.PI/2]].forEach(w=>{
      const wall=new T.Mesh(new T.BoxGeometry(L,10,0.6),wallMat);
      wall.position.set(w[0],5,w[1]); wall.rotation.y=w[2]; scene.add(wall);
      [1.2,8.5].forEach((y,i)=>{ const trim=new T.Mesh(new T.BoxGeometry(L,0.16,0.7),
        new T.MeshBasicMaterial({color:i?0xff2d95:0x16f4d0}));
        trim.position.set(w[0],y,w[1]); trim.rotation.y=w[2]; scene.add(trim); });
    });
    [[-16,-16],[16,-16],[-16,16],[16,16]].forEach((c,i)=>{
      const pil=new T.Mesh(new T.BoxGeometry(0.5,9,0.5),
        new T.MeshBasicMaterial({color:i%2?0x16f4d0:0xff2d95}));
      pil.position.set(c[0],4.5,c[1]); scene.add(pil);
    });
  }

  // ===== LOBBY content =====
  const cabinets=[]; const cabinetByGame={}; const npcs=[]; const doors=[]; const shops=[];
  const ambient=[]; const spinLights=[];
  function buildLobby(){
    // plaza pad + ring + logo
    const pad=new T.Mesh(new T.CylinderGeometry(4.6,4.6,0.08,40),
      new T.MeshLambertMaterial({color:0x1a0a40,emissive:0x2a0a55,emissiveIntensity:0.5}));
    pad.position.y=0.0; lobbyGroup.add(pad);                       // flush so it never hides the player's legs
    const ring=new T.Mesh(new T.TorusGeometry(4.6,0.12,8,48),new T.MeshBasicMaterial({color:0xa14bff}));
    ring.rotation.x=Math.PI/2; ring.position.y=0.05; lobbyGroup.add(ring);
    // $DRAGO + launch text painted on the purple pad
    (function(){
      const cv=document.createElement('canvas'); cv.width=1024; cv.height=512; const x=cv.getContext('2d');
      x.clearRect(0,0,1024,512); x.textAlign='center'; x.textBaseline='middle';
      function fit(t,max,start){ let s=start; do{ x.font='bold '+s+'px "Press Start 2P",monospace'; if(x.measureText(t).width<=max)break; s-=2; }while(s>10); return s; }
      // $DRAGO (big, green glow, drawn twice for punch)
      fit('$DRAGO',880,150); x.shadowColor='#39ff14'; x.shadowBlur=34; x.fillStyle='#bfffce'; x.fillText('$DRAGO',512,180);
      x.shadowBlur=12; x.fillStyle='#39ff14'; x.fillText('$DRAGO',512,180);
      // LAUNCH SOON (yellow)
      fit('LAUNCH SOON',820,46); x.shadowColor='#ffe14d'; x.shadowBlur=20; x.fillStyle='#fff3b0'; x.fillText('LAUNCH SOON',512,320);
      // date (pink)
      fit('JULY 1, 2026',820,54); x.shadowColor='#ff2d95'; x.shadowBlur=20; x.fillStyle='#ffd0e8'; x.fillText('JULY 1, 2026',512,400);
      const tex=new T.CanvasTexture(cv); tex.anisotropy=4;
      const decal=new T.Mesh(new T.PlaneGeometry(8.2,4.1), new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
      decal.rotation.x=-Math.PI/2; decal.position.set(0,0.07,0); decal.renderOrder=3; lobbyGroup.add(decal);
    })();
    world_logo=makeSign('★ ARCDRAGON SLAYER ★','SLAY THE DRAGON KING · $DRAGO','#ff2d95',6.2);
    world_logo.position.set(0,7.4,0); lobbyGroup.add(world_logo);

    buildCabinets();
    buildDoors();
    buildShops();
    buildRankPodium();
    buildFishingPortal();
    buildDragonGate();
    buildAmbiance();
  }

  // ---- plaza ambiance: drifting neon sparks + rotating spotlights + corner plants ----
  function buildAmbiance(){
    const cols=[0xff2d95,0x16f4d0,0xa14bff,0xffe14d];
    for(let i=0;i<44;i++){
      const m=new T.Mesh(new T.BoxGeometry(0.12,0.12,0.12),
        new T.MeshBasicMaterial({color:cols[i%4],transparent:true,opacity:0.7}));
      m.position.set((Math.random()*2-1)*BOUND, Math.random()*9, (Math.random()*2-1)*BOUND);
      m.userData={vy:0.4+Math.random()*0.7, sway:Math.random()*6, sx:0.2+Math.random()*0.5};
      lobbyGroup.add(m); ambient.push(m);
    }
    [[0xff2d95,0],[0x16f4d0,Math.PI]].forEach(([c,off])=>{
      const cone=new T.Mesh(new T.ConeGeometry(2.4,7.5,4,1,true),
        new T.MeshBasicMaterial({color:c,transparent:true,opacity:0.12,side:T.DoubleSide}));
      cone.position.set(0,7.5,0); cone.userData.off=off; lobbyGroup.add(cone); spinLights.push(cone);
    });
    [[-18,-18],[18,-18],[-18,18],[18,18]].forEach(p=>{
      const pot=new T.Mesh(new T.CylinderGeometry(0.5,0.62,0.9,8),new T.MeshLambertMaterial({color:0x12082e}));
      pot.position.set(p[0],0.45,p[1]); lobbyGroup.add(pot);
      for(let j=0;j<5;j++){ const leaf=new T.Mesh(new T.BoxGeometry(0.16,1.5,0.16),
        new T.MeshLambertMaterial({color:0x39ff14,emissive:0x1a7a0a,emissiveIntensity:0.45}));
        leaf.position.set(p[0]+(Math.random()-0.5)*0.5,1.45,p[1]+(Math.random()-0.5)*0.5);
        leaf.rotation.z=(Math.random()-0.5)*0.6; lobbyGroup.add(leaf); }
    });
  }

  // ---- 5th world: freestanding FISHING portal (warp gate) ----
  const portalSpot={x:-9,z:-9};
  let fishPortalMesh=null;
  function buildFishingPortal(){
    const room=rooms['fishing'];
    const accent=room?room.accent:'#16f4d0'; const hex=new T.Color(accent).getHex();
    const g=new T.Group();
    const ring=new T.Mesh(new T.TorusGeometry(2.0,0.22,10,32),new T.MeshBasicMaterial({color:hex}));
    ring.position.y=2.4; g.add(ring);
    const portal=new T.Mesh(new T.CircleGeometry(1.8,28),new T.MeshBasicMaterial({color:hex,transparent:true,opacity:0.4,side:T.DoubleSide}));
    portal.position.y=2.4; g.add(portal); g.userData.portal=portal;
    const base=new T.Mesh(new T.CylinderGeometry(2.2,2.4,0.4,8),new T.MeshLambertMaterial({color:0x12082e,emissive:hex,emissiveIntensity:0.2}));
    base.position.y=0.2; g.add(base);
    const sign=makeSign('🎣 '+(room?room.name:'FISHING COVE'),'WARP ▸ E',accent,3.0); sign.position.set(0,5.0,0); g.add(sign);
    g.position.set(portalSpot.x,0,portalSpot.z); lobbyGroup.add(g);
    fishPortalMesh=g;
  }

  // ---- 6th world: glowing RED DRAGON GATE (enter straight into the boss) ----
  const dragonSpot={x:9,z:-6};
  let dragonGateMesh=null, lastGateCount=-1;
  // arcade progress gate: the dragon's lair unlocks only after ALL 6 cabinets are played
  function gamesPlayedCount(){ if(!window.Wallet||!Wallet.played) return 0; const p=Wallet.played(); return GAMES.filter(g=>p.indexOf(g.id)>=0).length; }
  function dragonUnlocked(){ return gamesPlayedCount()>=GAMES.length; }
  function disposeSprite(s){ if(s&&s.material){ if(s.material.map)s.material.map.dispose(); s.material.dispose(); } }
  function refreshDragonGate(){
    if(!dragonGateMesh) return;
    const g=dragonGateMesh, done=dragonUnlocked(), n=gamesPlayedCount(), tot=GAMES.length;
    const room=rooms['dragon']; const nm=room?room.name:'ARCDRAGON SLAYER';
    if(g.userData.sign){ g.remove(g.userData.sign); disposeSprite(g.userData.sign); }
    const sign = done ? makeSign('🐉 '+nm, 'FINAL BOSS · ENTER ▸ E', '#ff2a08', 3.2)
                      : makeSign('🔒 '+nm, 'PLAY ALL '+tot+' ARCADES  '+n+'/'+tot, '#ff7a1a', 3.0);
    sign.position.set(0,6.9,0); g.add(sign); g.userData.sign=sign;
    if(g.userData.lock) g.userData.lock.visible=!done;
    if(g.userData.portal) g.userData.portal.material.color.set(done?0xff2a08:0x4a1208);
  }
  function buildDragonGate(){
    const room=rooms['dragon'];
    const accent=room?room.accent:'#ff2a08'; const hex=new T.Color(accent).getHex();
    const g=new T.Group(); g.userData.flames=[];
    const frameMat=new T.MeshLambertMaterial({color:0x1a0604,emissive:0x3a0a04,emissiveIntensity:0.4});
    [-1.7,1.7].forEach(px=>{ const p=new T.Mesh(new T.BoxGeometry(0.7,5.8,0.9),frameMat); p.position.set(px,2.9,0); g.add(p); });
    const lintel=new T.Mesh(new T.BoxGeometry(4.2,0.8,0.9),frameMat); lintel.position.set(0,5.7,0); g.add(lintel);
    // glowing red portal
    const portal=new T.Mesh(new T.PlaneGeometry(2.8,5.2),
      new T.MeshBasicMaterial({color:hex,transparent:true,opacity:0.55,side:T.DoubleSide}));
    portal.position.set(0,2.9,0.06); g.add(portal); g.userData.portal=portal;
    for(let i=0;i<3;i++){ const bar=new T.Mesh(new T.BoxGeometry(2.8,0.12,0.06),new T.MeshBasicMaterial({color:hex}));
      bar.position.set(0,1.5+i*1.5,0.12); g.add(bar); }
    // skull keystone
    const skull=new T.Mesh(new T.BoxGeometry(0.8,0.8,0.6),new T.MeshLambertMaterial({color:0xf2e9e4,emissive:0x3a0a04,emissiveIntensity:0.4}));
    skull.position.set(0,5.7,0.5); g.add(skull);
    // licking flames at the base
    [-1.4,-0.5,0.5,1.4].forEach(fx=>{ const f=new T.Mesh(new T.ConeGeometry(0.35,1.3,7),
      new T.MeshBasicMaterial({color:0xff5a14,transparent:true,opacity:0.85}));
      f.position.set(fx,0.7,0.4); g.add(f); g.userData.flames.push(f); });
    // LOCK overlay (shown until all arcades are cleared): crossed bars + padlock
    const lock=new T.Group();
    [-0.7,0.7].forEach(rz=>{ const bar=new T.Mesh(new T.BoxGeometry(0.28,6.4,0.22),
      new T.MeshLambertMaterial({color:0x6a5a3a,emissive:0x2a1a06,emissiveIntensity:0.35})); bar.position.set(0,2.9,0.22); bar.rotation.z=rz; lock.add(bar); });
    const pad=new T.Mesh(new T.BoxGeometry(0.95,0.85,0.32),new T.MeshLambertMaterial({color:0xffe14d,emissive:0x5a4a04,emissiveIntensity:0.45})); pad.position.set(0,2.9,0.4); lock.add(pad);
    const sh=new T.Mesh(new T.TorusGeometry(0.3,0.09,6,14,Math.PI),new T.MeshBasicMaterial({color:0xffe14d})); sh.position.set(0,3.35,0.4); lock.add(sh);
    g.add(lock); g.userData.lock=lock;
    g.position.set(dragonSpot.x,0,dragonSpot.z); g.rotation.y=Math.atan2(-dragonSpot.x,-dragonSpot.z);
    lobbyGroup.add(g); dragonGateMesh=g;
    refreshDragonGate();
  }

  const rankSpot={x:0,z:-7.5};
  function buildRankPodium(){
    const g=new T.Group();
    const base=new T.Mesh(new T.CylinderGeometry(1.0,1.2,0.5,8),new T.MeshLambertMaterial({color:0x12082e,emissive:0xffe14d,emissiveIntensity:0.15})); base.position.y=0.25; g.add(base);
    const stem=new T.Mesh(new T.CylinderGeometry(0.12,0.12,0.6,8),new T.MeshLambertMaterial({color:0xffe14d,emissive:0xffe14d,emissiveIntensity:0.4})); stem.position.y=0.8; g.add(stem);
    const cup=new T.Mesh(new T.CylinderGeometry(0.45,0.2,0.55,12),new T.MeshLambertMaterial({color:0xffe14d,emissive:0xffe14d,emissiveIntensity:0.5})); cup.position.y=1.3; g.add(cup);
    [-0.5,0.5].forEach(hx=>{ const h=new T.Mesh(new T.TorusGeometry(0.16,0.04,6,10),new T.MeshBasicMaterial({color:0xffe14d})); h.position.set(hx,1.25,0); h.rotation.y=Math.PI/2; g.add(h); });
    const sign=makeSign('🏆 LEADERBOARDS','PRESS E','#ffe14d',2.8); sign.position.set(0,3.1,0); g.add(sign);
    g.position.set(rankSpot.x,0,rankSpot.z); lobbyGroup.add(g);
  }

  function buildCabinets(){
    const R=13;
    GAMES.forEach((g,i)=>{
      const a=(i/GAMES.length)*Math.PI*2 - Math.PI/2;
      const x=Math.sin(a)*R, z=Math.cos(a)*R;
      const group=makeCabinet(g); group.position.set(x,0,z); group.rotation.y=Math.atan2(-x,-z);
      lobbyGroup.add(group);
      const cab={group,x,z,gameId:g.id,title:g.title,zone:g.zone,color:g.color,radius:1.7,sign:group.userData.sign};
      cabinets.push(cab); cabinetByGame[g.id]=cab; refreshSign(cab);
    });
  }

  function buildDoors(){
    DOORS.forEach(d=>{
      const room=rooms[d.roomId];
      const accent=room?room.accent:'#16f4d0';
      const name=room?room.name:'COMING SOON';
      const g=new T.Group();
      const hex=new T.Color(accent).getHex();
      const frameMat=new T.MeshLambertMaterial({color:0x0c0428});
      [-1.6,1.6].forEach(px=>{ const p=new T.Mesh(new T.BoxGeometry(0.6,5.6,0.8),frameMat); p.position.set(px,2.8,0); g.add(p); });
      const lintel=new T.Mesh(new T.BoxGeometry(3.8,0.7,0.8),frameMat); lintel.position.set(0,5.4,0); g.add(lintel);
      // glowing portal
      const portal=new T.Mesh(new T.PlaneGeometry(2.6,5.0),
        new T.MeshBasicMaterial({color:hex,transparent:true,opacity:0.45,side:T.DoubleSide}));
      portal.position.set(0,2.8,0.05); g.add(portal);
      g.userData.portal=portal;
      for(let i=0;i<3;i++){ const bar=new T.Mesh(new T.BoxGeometry(2.6,0.1,0.05),new T.MeshBasicMaterial({color:hex}));
        bar.position.set(0,1.4+i*1.4,0.1); g.add(bar); }
      const sign=makeSign('▼ '+name,'ENTER ▼',accent,3.0); sign.position.set(0,6.3,0); g.add(sign);
      g.position.set(d.x,0,d.z); g.rotation.y=d.rot;
      lobbyGroup.add(g);
      doors.push({mesh:g, side:d.side, roomId:d.roomId, x:d.x, z:d.z, accent, name, portal});
    });
  }

  function buildShops(){
    shops.length=0;
    const defs=[
      {which:'acc', title:'🛍 ACCESSORY SHOP', accent:'#ffe14d', x:-8, z:8, icon:'crown'},
      {which:'pet', title:'🐾 PET SHOP',       accent:'#39ff14', x:8,  z:8, icon:'antenna'},
    ];
    defs.forEach(s=>{
      const g=new T.Group(); const hex=new T.Color(s.accent).getHex();
      // counter
      const counter=new T.Mesh(new T.BoxGeometry(3.0,1.1,1.2),new T.MeshLambertMaterial({color:0x12082e}));
      counter.position.set(0,0.55,0.4); g.add(counter);
      const top=new T.Mesh(new T.BoxGeometry(3.2,0.12,1.4),new T.MeshBasicMaterial({color:hex}));
      top.position.set(0,1.16,0.4); g.add(top);
      // back wall sign
      const board=new T.Mesh(new T.BoxGeometry(3.2,1.4,0.2),new T.MeshLambertMaterial({color:0x0c0428}));
      board.position.set(0,2.4,-0.6); g.add(board);
      const sign=makeSign(s.title,'PRESS E',s.accent,3.0); sign.position.set(0,3.5,-0.4); g.add(sign);
      // floating display item on the counter (no NPC keeper)
      const disp=Avatar.buildPet ? (s.which==='pet'?Avatar.buildPet('cubcat'):null):null;
      if(disp){ disp.scale.set(0.8,0.8,0.8); disp.position.set(0,1.5,0.4); g.add(disp); g.userData.disp=disp; }
      g.position.set(s.x,0,s.z); g.lookAt(0,0,0);
      lobbyGroup.add(g);
      shops.push({mesh:g, which:s.which, x:s.x, z:s.z, radius:1.9});
    });
  }

  function buildNPCs(){
    npcs.length=0;
    const gm=Avatar.build({skin:'#ffd9b3',shirt:'#a14bff',pants:'#1b1140',hair:'#16f4d0',hairStyle:'spiky',accessory:'crown',name:'ARCADE-9'});
    addNPC(gm,0,3.2,'ARCADE-9 ✦ GAMEMASTER',[
      'Welcome to ARCADEVERSE, challenger!',
      'Six cabinets — and now FOUR big doors to new worlds. Walk up & press E.',
      'North: NEON STAGE. East: MONSTER ARENA. South: a DUNGEON. West: the PRIZE VAULT.',
      'See that GLOWING RED GATE? 🐉 The CRIMSON FLAME DRAGON waits inside — huge HP, breathes fire. Bring everything.',
      'Spend your DRAGO at the shops up front — grab gear & a pet!'
    ]);
    const ghost=makeGhost('#ff2d95');
    placeNear('chomp',ghost,'BLINKY ▸ GHOST',['Wokka wokka... out-munch the maze?','Power pellet flips the script, hero.'],true);
    const inv=makeInvader('#3a86ff');
    placeNear('invaders',inv,'Z^9 ▸ INVADER',['We descend from the stars...','Shoot fast. We get faster.'],true);
    const ape=makeApe();
    placeNear('kong',ape,'GIRDER KING ▸ APE',['OOH OOH! Climb if you dare!','Mind the barrels.'],false);
  }

  // ---- interactables ----
  function isGuest(){ return !!(window.ARCADE&&ARCADE.player&&ARCADE.player.guest); }
  function guestBlocked(){ if(isGuest()){ toast('🔒 Guests can only explore — tap 👻 CONNECT WALLET (top) to play!',2800); if(window.Sound&&Sound.hit)Sound.hit(); return true; } return false; }
  function buildLobbyInteractables(){
    interactables=[]; colliders=[];
    cabinets.forEach(c=>{
      addCollider(c.x,c.z,c.radius);
      interactables.push({x:c.x,z:c.z,radius:c.radius,kind:'cab',
        label:'PLAY '+c.title, onAction:()=>{ if(guestBlocked())return; hideDialog(); pause(); ARCADE.open(c.gameId); }});
    });
    npcs.forEach(n=>{
      interactables.push({x:n.x,z:n.z,radius:1.6,kind:'npc',ref:n,
        label:'TALK to '+n.name.split(' ')[0],
        onAction:()=>{ n.idx=(n.idx+1)%n.lines.length; showDialog(n.name,n.lines[n.idx]); }});
    });
    doors.forEach(d=>{
      interactables.push({x:d.x,z:d.z,radius:2.6,kind:'door',
        label:'ENTER '+d.name, onAction:()=>{ if(guestBlocked())return; enterRoom(d.roomId,d.side); }});
    });
    shops.forEach(s=>{
      addCollider(s.x,s.z,s.radius);
      interactables.push({x:s.x,z:s.z+1.4,radius:2.2,kind:'shop',
        label:'OPEN '+(s.which==='acc'?'ACCESSORY SHOP':'PET SHOP'),
        onAction:()=>{ if(guestBlocked())return; pause(); SHOP.open(s.which); }});
    });
    // leaderboards podium
    addCollider(rankSpot.x,rankSpot.z,1.1);
    interactables.push({x:rankSpot.x,z:rankSpot.z+1.4,radius:2.0,kind:'rank',
      label:'OPEN LEADERBOARDS', onAction:()=>{ if(window.RANK) RANK.open(); }});
    // fishing portal (5th world)
    interactables.push({x:portalSpot.x,z:portalSpot.z,radius:2.4,kind:'door',
      label:'WARP to FISHING COVE', onAction:()=>{ if(guestBlocked())return; enterRoom('fishing','portal'); }});
    // dragon gate (6th world — boss fight)
    addCollider(dragonSpot.x,dragonSpot.z,1.0);
    interactables.push({x:dragonSpot.x,z:dragonSpot.z+1.6,radius:2.4,kind:'door',
      label: dragonUnlocked()?'⚔ ENTER ARCDRAGON SLAYER':('🔒 LOCKED — play all '+GAMES.length+' arcades ('+gamesPlayedCount()+'/'+GAMES.length+')'),
      onAction:()=>{ if(guestBlocked())return; if(dragonUnlocked()){ enterRoom('dragon','dragon'); }
        else { refreshDragonGate(); toast('🔒 Clear ALL '+GAMES.length+' arcade machines to unlock the Dragon King! ('+gamesPlayedCount()+'/'+GAMES.length+')',2600); if(window.Sound&&Sound.hit)Sound.hit(); } }});
  }

  function addInteractable(it){ interactables.push(it); }
  function addCollider(x,z,r){ colliders.push({x,z,r}); }

  // =========================================================
  //   ROOM transitions
  // =========================================================
  // cleanly tear down the active room (exit() once + dispose); safe to call anytime
  function exitRoom(){
    if(!currentRoom) return;
    const room=currentRoom; currentRoom=null;      // null FIRST so exit() can't double-fire
    const ctx=makeCtx();
    try{ room.exit && room.exit(ctx); }catch(e){ console.error('room exit',e); }
    if(roomGroup){ scene.remove(roomGroup); disposeGroup(roomGroup); roomGroup=null; }
  }

  function enterRoom(id, side){
    if(isGuest()){ guestBlocked(); return; }       // guests can't play any world
    const room=rooms[id];
    if(!room){ toast('🚧 '+ (doors.find(d=>d.roomId===id)?.name||id) +' — coming soon'); return; }
    if(id==='dragon' && !dragonUnlocked()){ refreshDragonGate(); toast('🔒 Clear ALL '+GAMES.length+' arcade machines to unlock the Dragon King! ('+gamesPlayedCount()+'/'+GAMES.length+')',2600); if(window.Sound&&Sound.hit)Sound.hit(); return; }
    exitRoom();                                    // clean up any current room (room→room safety)
    lastDoorSide=side||'north';
    lobbyGroup.visible=false;
    interactables=[]; colliders=[];
    roomGroup=new T.Group(); scene.add(roomGroup);
    // accent ambience
    scene.fog.color=new T.Color(room.accent).multiplyScalar(0.22);
    const al=new T.PointLight(new T.Color(room.accent).getHex(),1.3,90); al.position.set(0,10,0); roomGroup.add(al);
    const al2=new T.PointLight(0xffffff,0.7,90); al2.position.set(0,12,8); roomGroup.add(al2);
    camCfg={y:9.5,back:12}; groundFn=null; vy=0; grounded=true; movementLocked=false; weaponActive=false; sprinting=false; jumpLocked=false;
    currentRoom=room;
    // auto EXIT portal near south edge
    addExitPortal(room.accent);
    // default spawn (room may override via ctx.setSpawn)
    setSpawn(0, BOUND-7, Math.PI);
    const ctx=makeCtx();
    try{ room.build(ctx); }catch(e){ console.error('room build',id,e); }
    try{ room.enter && room.enter(ctx); }catch(e){ console.error('room enter',id,e); }
    setRoomHUD(room.name);
    mmShow(false);
    document.getElementById('hud-zone').textContent=room.name;
  }

  function addExitPortal(accent){
    const hex=new T.Color(accent).getHex();
    const g=new T.Group();
    [-1.4,1.4].forEach(px=>{const p=new T.Mesh(new T.BoxGeometry(0.5,4.6,0.6),new T.MeshLambertMaterial({color:0x0c0428}));p.position.set(px,2.3,0);g.add(p);});
    const portal=new T.Mesh(new T.PlaneGeometry(2.2,4.0),new T.MeshBasicMaterial({color:0x16f4d0,transparent:true,opacity:0.4,side:T.DoubleSide}));
    portal.position.y=2.3; g.add(portal);
    const sign=makeSign('↩ EXIT','TO PLAZA','#16f4d0',2.6); sign.position.y=5.2; g.add(sign);
    g.position.set(0,0,BOUND-0.6); roomGroup.add(g);
    // keep the exit tight against the wall so room spawns never sit on it
    interactables.push({x:0,z:BOUND-0.9,radius:1.5,kind:'exit',label:'EXIT to PLAZA',onAction:goLobby});
  }

  function goLobby(){
    if(!currentRoom) return;
    exitRoom();
    scene.fog.color=new T.Color(0x07021a);
    camCfg={y:9.5,back:12}; groundFn=null; vy=0; grounded=true; movementLocked=false; weaponActive=false; sprinting=false; jumpLocked=false;
    lobbyGroup.visible=true;
    buildLobbyInteractables();
    clearRoomHUD();
    mmShow(true);
    // place player where they came from, facing the plaza center
    let nx, nz;
    if(lastDoorSide==='portal'){ nx=portalSpot.x; nz=portalSpot.z+2.6; }
    else if(lastDoorSide==='dragon'){ nx=dragonSpot.x; nz=dragonSpot.z+3.0; }
    else { const d=doors.find(x=>x.side===lastDoorSide)||doors[0];
      const inset=3.5, len=Math.hypot(d.x,d.z)||1; nx=d.x*(1-inset/len); nz=d.z*(1-inset/len); }
    player.position.set(nx, 0, nz);
    yaw=Math.atan2(-nx,-nz); player.rotation.y=yaw; camYaw=yaw;
    document.getElementById('hud-zone').textContent='GRAND ARCADE PLAZA';
  }

  function disposeGroup(g){
    g.traverse(o=>{ if(o.geometry)o.geometry.dispose();
      if(o.material){ const m=o.material; (Array.isArray(m)?m:[m]).forEach(x=>{ if(x.map)x.map.dispose(); x.dispose&&x.dispose(); }); } });
  }

  // ctx passed to rooms
  function makeCtx(){
    return {
      THREE:T, scene, group:roomGroup, player, keys, camera, Avatar, Wallet:window.Wallet,
      bound:BOUND, makeSign, playerName:(window.ARCADE&&ARCADE.player&&ARCADE.player.name)||'YOU',
      Leaderboard:window.Leaderboard,
      addInteractable, addCollider,
      setSpawn, setCam:(o)=>{camCfg=Object.assign(camCfg,o||{});},
      setGround:(fn)=>{ groundFn=fn||null; },
      lockMovement:(b)=>{ movementLocked=!!b; },
      setWeapon:(b)=>{ weaponActive=!!b; },
      lockJump:(b)=>{ jumpLocked=!!b; },
      goLobby, award:(coins,msg)=>{ if(window.Wallet&&coins)Wallet.add(coins); if(msg)toast(msg); if(window.Sound&&coins)Sound.coin(); if(coins)coinBurst(); },
      hud:{ set:setRoomBars, banner:roomBanner, toast:toast, show:()=>roomHudEl(true), hide:()=>roomHudEl(false) }
    };
  }
  function setSpawn(x,z,ry){ player.position.set(x,0,z); vy=0; grounded=true; if(ry!=null){yaw=ry; player.rotation.y=ry; camYaw=ry;} }

  // ---------------------------------------------------------
  function makeCabinet(g){
    const grp=new T.Group(); const colHex=new T.Color(g.color).getHex();
    const bodyMat=new T.MeshLambertMaterial({color:0x12082e});
    const base=new T.Mesh(new T.BoxGeometry(1.5,0.4,1.2),bodyMat); base.position.y=0.2; grp.add(base);
    const body=new T.Mesh(new T.BoxGeometry(1.3,2.4,1.0),bodyMat); body.position.y=1.6; grp.add(body);
    const marq=new T.Mesh(new T.BoxGeometry(1.32,0.42,1.02),new T.MeshBasicMaterial({color:colHex})); marq.position.set(0,2.95,0); grp.add(marq);
    [-0.66,0.66].forEach(sx=>{const strip=new T.Mesh(new T.BoxGeometry(0.08,2.6,0.06),new T.MeshBasicMaterial({color:colHex}));strip.position.set(sx,1.7,0.52);grp.add(strip);});
    const screen=new T.Mesh(new T.PlaneGeometry(1.0,0.8),new T.MeshBasicMaterial({map:makeScreenTexture(g.title,g.color)})); screen.position.set(0,2.0,0.52); grp.add(screen);
    const panel=new T.Mesh(new T.BoxGeometry(1.3,0.5,0.5),bodyMat); panel.position.set(0,1.15,0.5); panel.rotation.x=-0.5; grp.add(panel);
    const stick=new T.Mesh(new T.SphereGeometry(0.08,8,8),new T.MeshBasicMaterial({color:0xff2d95})); stick.position.set(-0.25,1.32,0.62); grp.add(stick);
    [0.15,0.35].forEach((bx,i)=>{const b=new T.Mesh(new T.CylinderGeometry(0.06,0.06,0.06,10),new T.MeshBasicMaterial({color:i?0x16f4d0:0xffe14d}));b.position.set(bx,1.34,0.6);grp.add(b);});
    const sign=makeSign(g.title,'BEST 0',g.color,2.0); sign.position.set(0,4.2,0); grp.add(sign); grp.userData.sign=sign;
    return grp;
  }
  function makeScreenTexture(title,color){
    const c=document.createElement('canvas'); c.width=128; c.height=104; const x=c.getContext('2d');
    x.fillStyle='#05010f'; x.fillRect(0,0,128,104); x.fillStyle=color;
    for(let i=0;i<26;i++){x.globalAlpha=0.4+Math.random()*0.6;x.fillRect((Math.random()*128)|0,(Math.random()*104)|0,2,2);}
    x.globalAlpha=1; x.fillStyle=color; x.font='bold 13px "Press Start 2P",monospace'; x.textAlign='center'; x.shadowColor=color; x.shadowBlur=8;
    wrapText(x,title,64,46,118,16); x.shadowBlur=0; x.fillStyle='#fff'; x.font='7px "Press Start 2P",monospace'; x.fillText('INSERT COIN',64,92);
    const tex=new T.CanvasTexture(c); tex.magFilter=T.NearestFilter; tex.minFilter=T.NearestFilter; return tex;
  }
  function wrapText(ctx,text,cx,cy,maxW,lh){
    const words=text.split(' '); let line=''; const lines=[];
    words.forEach(w=>{const t=line?line+' '+w:w; if(ctx.measureText(t).width>maxW&&line){lines.push(line);line=w;}else line=t;});
    if(line)lines.push(line); const sy=cy-(lines.length-1)*lh/2; lines.forEach((l,i)=>ctx.fillText(l,cx,sy+i*lh));
  }
  function makeSign(line1,line2,color,scale){
    const W=720, H=200, PAD=52;                    // wide canvas; font auto-shrinks so text never clips
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const spr=new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:true}));
    function fit(x,txt,startPx,bold){ let p=startPx; const f=()=>x.font=(bold?'bold ':'')+p+'px "Press Start 2P",monospace'; f();
      while(p>8 && x.measureText(txt).width>W-PAD){ p-=1; f(); } return p; }
    spr.userData.draw=function(l1,l2){
      const x=c.getContext('2d'); x.clearRect(0,0,W,H); x.textAlign='center'; x.textBaseline='middle';
      fit(x, l1||'', 42, true); x.fillStyle=color; x.shadowColor=color; x.shadowBlur=16; x.fillText(l1||'', W/2, l2?64:H/2);
      if(l2){ fit(x, l2, 26, false); x.shadowBlur=6; x.fillStyle='#ffe14d'; x.fillText(l2, W/2, 134); }
      if(spr.material.map)spr.material.map.dispose();
      const tex=new T.CanvasTexture(c); tex.magFilter=T.NearestFilter; spr.material.map=tex; spr.material.needsUpdate=true;
    };
    spr.userData.draw(line1,line2); spr.scale.set(scale, scale*(H/W), 1); return spr;
  }
  function refreshSign(cab){ cab.sign.userData.draw(cab.title,'BEST '+Leaderboard.best(cab.gameId)); }

  function placeNear(gameId,group,name,lines,floats){
    const idx=GAMES.findIndex(g=>g.id===gameId); const R=13,a=(idx/GAMES.length)*Math.PI*2-Math.PI/2;
    const x=Math.sin(a)*(R-2.6), z=Math.cos(a)*(R-2.6); group.userData.floats=floats; addNPC(group,x,z,name,lines);
  }
  function addNPC(group,x,z,name,lines){
    group.position.set(x,0,z); group.lookAt(0,group.position.y,0);
    const tag=Avatar.makeNameTag(name,'#39ff14'); tag.position.set(0,group.userData.tagY||2.3,0); group.add(tag);
    lobbyGroup.add(group); npcs.push({group,x,z,name,lines,idx:-1,t0:Math.random()*6});
  }
  function makeGhost(color){
    const g=new T.Group(); const hex=new T.Color(color).getHex();
    const body=new T.Mesh(new T.BoxGeometry(0.7,0.8,0.7),new T.MeshLambertMaterial({color,emissive:hex,emissiveIntensity:0.4})); body.position.y=1.3; g.add(body);
    const dome=new T.Mesh(new T.SphereGeometry(0.35,10,8,0,Math.PI*2,0,Math.PI/2),new T.MeshLambertMaterial({color,emissive:hex,emissiveIntensity:0.4})); dome.position.y=1.7; g.add(dome);
    [-0.16,0.16].forEach(ex=>{const e=new T.Mesh(new T.BoxGeometry(0.12,0.16,0.05),new T.MeshBasicMaterial({color:0xffffff}));e.position.set(ex,1.4,0.36);g.add(e);});
    g.userData.tagY=2.3; g.userData.floats=true; return g;
  }
  function makeInvader(color){
    const g=new T.Group(); const hex=new T.Color(color).getHex(); const m=new T.MeshLambertMaterial({color,emissive:hex,emissiveIntensity:0.5});
    const body=new T.Mesh(new T.BoxGeometry(0.8,0.5,0.3),m); body.position.y=1.5; g.add(body);
    [[-0.5,1.2],[0.5,1.2],[-0.3,1.0],[0.3,1.0]].forEach(([lx,ly])=>{const leg=new T.Mesh(new T.BoxGeometry(0.12,0.4,0.2),m);leg.position.set(lx,ly,0);g.add(leg);});
    [-0.2,0.2].forEach(ex=>{const e=new T.Mesh(new T.BoxGeometry(0.14,0.14,0.1),new T.MeshBasicMaterial({color:0xffffff}));e.position.set(ex,1.55,0.18);g.add(e);});
    g.userData.tagY=2.1; g.userData.floats=true; return g;
  }
  function makeApe(){
    const g=new T.Group(); const m=new T.MeshLambertMaterial({color:0x5a3a1e});
    const torso=new T.Mesh(new T.BoxGeometry(1.1,1.0,0.7),m); torso.position.y=1.5; g.add(torso);
    const head=new T.Mesh(new T.BoxGeometry(0.7,0.6,0.6),m); head.position.y=2.3; g.add(head);
    const face=new T.Mesh(new T.BoxGeometry(0.5,0.4,0.1),new T.MeshLambertMaterial({color:0xcc9999})); face.position.set(0,2.25,0.31); g.add(face);
    [-0.75,0.75].forEach(ax=>{const arm=new T.Mesh(new T.BoxGeometry(0.3,1.0,0.3),m);arm.position.set(ax,1.4,0);g.add(arm);});
    [-0.32,0.32].forEach(lx=>{const leg=new T.Mesh(new T.BoxGeometry(0.4,0.7,0.4),m);leg.position.set(lx,0.55,0);g.add(leg);});
    g.userData.tagY=3.0; return g;
  }

  // ---------------------------------------------------------
  function buildPlayer(){
    if(Wallet&&Wallet.equippedAcc()) playerCfg.accessory=Wallet.equippedAcc();
    player=Avatar.build(playerCfg); player.position.set(0,0,7); scene.add(player);
    yaw=Math.PI; player.rotation.y=yaw;
    refreshNameTag();
  }
  // floating "NAME  Lv.X" tag above the player's head (level grows with DRAGO earned)
  function playerLevel(){ const c=(window.Wallet?Wallet.coins():0); return 1+Math.floor(Math.max(0,c)/500); }
  function refreshNameTag(){
    if(!player||!Avatar.makeNameTag) return;
    const lv=playerLevel(); tagLevel=lv;
    if(nameTag){ player.remove(nameTag); if(nameTag.material){ if(nameTag.material.map)nameTag.material.map.dispose(); nameTag.material.dispose(); } nameTag=null; }
    const nm=(playerCfg&&playerCfg.name)||'PLAYER';
    nameTag=Avatar.makeNameTag(nm+'  Lv.'+lv, '#16f4d0');
    nameTag.position.set(0, 2.7, 0);
    player.add(nameTag);
  }
  function applyAccessory(id){
    playerCfg.accessory=id; const pos=player.position.clone();
    scene.remove(player); disposeGroup(player);
    player=Avatar.build(playerCfg); player.position.copy(pos); player.rotation.y=yaw; scene.add(player);
    nameTag=null; refreshNameTag();   // tag lived on the old avatar — recreate on the new one
    if(pet){ pet.position.set(pos.x-Math.sin(yaw)*1.4, pos.y, pos.z-Math.cos(yaw)*1.4); }  // keep pet glued to the rebuilt avatar
  }
  function applyPet(id){
    if(pet){ scene.remove(pet); disposeGroup(pet); pet=null; }
    if(id && Avatar.buildPet){ pet=Avatar.buildPet(id); pet.position.copy(player?player.position:new T.Vector3(0,0,9)); scene.add(pet); }
  }

  // ---------------------------------------------------------
  function onResize(){ renderer.setSize(window.innerWidth,window.innerHeight,false); camera.aspect=window.innerWidth/window.innerHeight; camera.updateProjectionMatrix(); }
  function blocked(){ return ARCADE.isOpen || (window.SHOP&&SHOP.isOpen) || (window.RANK&&RANK.isOpen) || (window.CHAT&&CHAT.typing); }
  function onKeyDown(e){
    if(blocked()) return;
    const k=e.key.toLowerCase();
    // double-tap ANY direction (hold the 2nd press) to RUN that way
    if(MOVEK.indexOf(k)>=0 && !e.repeat){
      const now=(window.performance&&performance.now)?performance.now():(+new Date());
      if(k===lastTapKey && now-lastWtap<300) sprinting=true;
      lastTapKey=k; lastWtap=now;
    }
    keys[k]=true;
    if(e.key===' '){ e.preventDefault(); jump(); }
    if(e.key==='e'||e.key==='E') doAction();
    if(e.key==='Escape' && currentRoom) goLobby();
  }
  function onKeyUp(e){ const k=e.key.toLowerCase(); keys[k]=false; if(MOVEK.indexOf(k)>=0) sprinting=false; }
  function doAction(){ if(actionTarget && actionTarget.onAction){ if(window.Sound)Sound.select(); actionTarget.onAction(); } }
  // ---- reward particle burst (coin pop) ----
  function coinBurst(){
    if(!scene||!player) return;
    const px=player.position.x, py=player.position.y+1.6, pz=player.position.z;
    for(let i=0;i<10;i++){
      const m=new T.Mesh(new T.BoxGeometry(0.14,0.14,0.05), new T.MeshBasicMaterial({color:0xffe14d,transparent:true}));
      m.position.set(px+(Math.random()-0.5)*0.5, py, pz+(Math.random()-0.5)*0.5);
      m.userData={vx:(Math.random()-0.5)*3, vy:3+Math.random()*2.5, vz:(Math.random()-0.5)*3, life:0.8};
      scene.add(m); particles.push(m);
    }
  }
  function updateParticles(dt){
    for(let i=particles.length-1;i>=0;i--){ const p=particles[i], u=p.userData;
      u.vy-=12*dt; p.position.x+=u.vx*dt; p.position.y+=u.vy*dt; p.position.z+=u.vz*dt;
      u.life-=dt; p.material.opacity=Math.max(0,u.life/0.8); p.rotation.y+=dt*9; p.rotation.x+=dt*6;
      if(u.life<=0){ scene.remove(p); if(p.geometry)p.geometry.dispose(); if(p.material)p.material.dispose(); particles.splice(i,1); }
    }
  }
  function jump(){ if(grounded && !movementLocked && !jumpLocked){ vy = 8.6; grounded=false; if(window.Sound)Sound.jump(); } }
  // mouse / trackpad steering: moving the cursor rotates the view; WASD is camera-relative
  function onMouseMove(e){
    if(blocked()) return;
    camYaw -= (e.movementX || 0) * SENS;
  }
  // click = PUNCH when unarmed (rooms with a weapon set weaponActive & handle their own click)
  function onMouseDown(e){
    if(blocked() || weaponActive || movementLocked) return;
    const tgt=e.target;
    if(tgt && tgt.id!=='world-canvas' && tgt.tagName!=='BODY') return; // ignore UI clicks
    if(punchT<=0){ punchT=0.30; if(window.Sound)Sound.punch(); }
  }

  // ---------------------------------------------------------
  function update(dt,t){
    // ---- camera-relative movement (mouse/trackpad steered) ----
    let ix=0, iz=0;
    if(!movementLocked && !blocked()){
      if(keys['w']||keys['arrowup'])iz+=1; if(keys['s']||keys['arrowdown'])iz-=1;
      if(keys['d']||keys['arrowright'])ix+=1; if(keys['a']||keys['arrowleft'])ix-=1;
    }
    const moving=!!(ix||iz);
    const fx=Math.sin(camYaw), fz=Math.cos(camYaw);     // forward (cam -> player)
    let mvx = iz*fx + ix*(-fz);                          // + right vector (-fz, fx)
    let mvz = iz*fz + ix*( fx);
    if(moving){
      const len=Math.hypot(mvx,mvz)||1; mvx/=len; mvz/=len;
      const SPD=sprinting?13.5:7.6; player.position.x+=mvx*SPD*dt; player.position.z+=mvz*SPD*dt;
      yaw=lerpAngle(yaw,Math.atan2(mvx,mvz),0.3); player.rotation.y=yaw;
    } else sprinting=false;
    player.position.x=Math.max(-BOUND,Math.min(BOUND,player.position.x));
    player.position.z=Math.max(-BOUND,Math.min(BOUND,player.position.z));
    for(const c of colliders){ const dx=player.position.x-c.x,dz=player.position.z-c.z; const d=Math.hypot(dx,dz),min=c.r+0.45;
      if(d<min&&d>0.0001){const k=(min-d)/d;player.position.x+=dx*k;player.position.z+=dz*k;} }

    // ---- vertical: jump + gravity + per-room ground height ----
    const gh = groundFn ? groundFn(player.position.x, player.position.z) : 0;
    vy -= 22*dt; player.position.y += vy*dt;
    if(player.position.y <= gh){ player.position.y=gh; vy=0; grounded=true; }
    else grounded=false;
    Avatar.walk(player,t,(moving&&grounded)||sprinting);
    // footstep SFX (clearer than the music)
    if(window.Sound){ if(moving&&grounded){ stepT-=dt; if(stepT<=0){ Sound.step(); stepT=sprinting?0.25:0.4; } } else if(stepT>0.06) stepT=0.06; }
    // punch swing (unarmed click)
    if(punchT>0){ punchT-=dt; const pp=player.userData.parts;
      if(pp&&pp.rArm){ const k=1-Math.max(0,punchT)/0.30; pp.rArm.rotation.x=-Math.sin(k*Math.PI)*1.5; } }

    // pet follow (rides the player's ground level)
    if(pet){
      const fwd=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const des={x:player.position.x-fwd.x*1.4, z:player.position.z-fwd.z*1.4};
      pet.position.x+=(des.x-pet.position.x)*Math.min(1,dt*4);
      pet.position.z+=(des.z-pet.position.z)*Math.min(1,dt*4);
      pet.userData.baseY=gh;
      const pdx=des.x-pet.position.x,pdz=des.z-pet.position.z;
      if(Math.hypot(pdx,pdz)>0.05) pet.rotation.y=Math.atan2(pdx,pdz);
      if(Avatar.petHop) Avatar.petHop(pet,t);
    }

    findActionTarget();
    if(playerLevel()!==tagLevel) refreshNameTag();   // level up → update the head tag

    // ---- orbit follow-camera (behind player along camYaw) ----
    const px=player.position.x, pz=player.position.z, py=player.position.y;
    const camTarget=tmp.set(px, py+1.3, pz);
    const desired={ x:px - fx*camCfg.back, y:py + camCfg.y, z:pz - fz*camCfg.back };
    camera.position.x+=(desired.x-camera.position.x)*Math.min(1,dt*6);
    camera.position.y+=(desired.y-camera.position.y)*Math.min(1,dt*6);
    camera.position.z+=(desired.z-camera.position.z)*Math.min(1,dt*6);
    camera.lookAt(camTarget);

    if(currentRoom){ try{ currentRoom.update && currentRoom.update(makeCtxLite(),dt,t); }catch(e){ console.error('room update',e); } }
    else {
      if(world_logo) world_logo.material.rotation+=dt*0.2;
      doors.forEach(d=>{ if(d.portal) d.portal.material.opacity=0.3+Math.sin(t*2+d.x)*0.15; });
      if(fishPortalMesh){ fishPortalMesh.rotation.y+=dt*0.6; if(fishPortalMesh.userData.portal) fishPortalMesh.userData.portal.material.opacity=0.3+Math.sin(t*3)*0.18; }
      if(dragonGateMesh){ const pr=dragonGateMesh.userData.portal; if(pr) pr.material.opacity=0.4+Math.sin(t*4)*0.2;
        (dragonGateMesh.userData.flames||[]).forEach((f,i)=>{ f.scale.y=0.7+Math.abs(Math.sin(t*9+i))*0.7; f.material.opacity=0.6+Math.sin(t*11+i)*0.3; }); }
      { const n=gamesPlayedCount(); if(n!==lastGateCount){ lastGateCount=n; refreshDragonGate(); buildLobbyInteractables(); } }   // unlock gate live after playing arcades
      ambient.forEach(m=>{ m.position.y+=m.userData.vy*dt; m.position.x+=Math.sin(t+m.userData.sway)*m.userData.sx*dt; m.rotation.y+=dt*2; if(m.position.y>9.5)m.position.y=0; });
      spinLights.forEach(c=>{ c.rotation.y=t*0.5+c.userData.off; c.rotation.x=0.32; });
      if(window.MMO) MMO.update(dt,t);
      drawMinimap();
    }
    updateParticles(dt);
  }
  // lite ctx reused each frame for room.update (avoid rebuilding closures heavy)
  let _ctxLite=null;
  function makeCtxLite(){ if(!_ctxLite)_ctxLite=makeCtx(); _ctxLite.group=roomGroup; return _ctxLite; }

  function findActionTarget(){
    let best=null,bestD=2.6; const px=player.position.x,pz=player.position.z;
    for(const it of interactables){ const d=Math.hypot(px-it.x,pz-it.z)-(it.radius||0); if(d<bestD){bestD=d;best=it;} }
    const prompt=document.getElementById('action-prompt');
    if(best!==actionTarget){
      actionTarget=best;
      if(best){ prompt.classList.add('on'); prompt.classList.toggle('door-prompt',best.kind==='door'||best.kind==='exit');
        const lbl=typeof best.label==='function'?best.label():best.label;
        prompt.innerHTML=`<span class="key">E</span> ${lbl}`; }
      else { prompt.classList.remove('on'); hideDialog(); }
    } else if(best){
      const lbl=typeof best.label==='function'?best.label():best.label;
      prompt.innerHTML=`<span class="key">E</span> ${lbl}`;
    }
  }

  // ---- HUD helpers ----
  function showDialog(who,msg){ const d=document.getElementById('dialog'); d.querySelector('.who').textContent=who; d.querySelector('.msg').textContent=msg; d.classList.add('on'); }
  function hideDialog(){ const d=document.getElementById('dialog'); if(d)d.classList.remove('on'); }
  function updateCoinHUD(){ const e=document.getElementById('hud-coins'); if(e)e.textContent=Wallet.coins(); }
  function roomHudEl(on){ const e=document.getElementById('room-hud'); if(e)e.classList.toggle('on',!!on); }
  function setRoomHUD(name){ roomHudEl(true); setRoomBars({label:name}); }
  function clearRoomHUD(){ roomHudEl(false); roomBanner(null); }
  function setRoomBars(o){
    o=o||{}; const top=document.getElementById('rh-top'); if(!top)return;
    let html='';
    if(o.label) html+=`<span>${o.label}</span>`;
    if(o.score!=null) html+=`<span>SCORE <span class="v">${o.score}</span></span>`;
    if(o.hp!=null) html+=`<span>HP</span><span class="bar-wrap"><span class="bar-fill" style="width:${Math.max(0,Math.min(1,o.hp))*100}%"></span></span>`;
    if(o.boss!=null) html+=`<span>BOSS</span><span class="bar-wrap boss"><span class="bar-fill" style="width:${Math.max(0,Math.min(1,o.boss))*100}%"></span></span>`;
    top.innerHTML=html; roomHudEl(true);
  }
  let bannerT=0;
  function roomBanner(text,sub,ms){
    const e=document.getElementById('room-banner'); if(!e)return;
    if(!text){ e.classList.remove('on'); return; }
    e.innerHTML=text+(sub?`<div class="sub">${sub}</div>`:''); e.classList.add('on');
    bannerT=ms||0; if(ms){ setTimeout(()=>e.classList.remove('on'),ms); }
  }
  let toastTimer=null;
  function toast(text,ms){ const e=document.getElementById('room-toast'); if(!e)return; e.textContent=text; e.classList.add('on');
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>e.classList.remove('on'),ms||1600); }

  function lerpAngle(a,b,t){ let d=((b-a+Math.PI)%(Math.PI*2))-Math.PI; if(d<-Math.PI)d+=Math.PI*2; return a+d*t; }

  // ---------------------------------------------------------
  function loop(){ if(!running)return; const dt=Math.min(0.05,clock.getDelta()); update(dt,clock.elapsedTime); renderer.render(scene,camera); raf=requestAnimationFrame(loop); }
  function start(){ if(running)return; running=true; clock.start(); loop(); }
  function pause(){ running=false; cancelAnimationFrame(raf); for(const k in keys)keys[k]=false; }
  function resume(){ if(running)return; running=true; clock.getDelta(); loop(); }

  window.World={ init,start,pause,resume, applyAccessory, applyPet, enterRoom, goLobby,
    steer:(dx)=>{ if(!blocked()) camYaw -= (dx||0)*SENS; },   // touch look-drag (mobile)
    me(){ return player ? { x:+player.position.x.toFixed(2), z:+player.position.z.toFixed(2), yaw:+player.rotation.y.toFixed(3), zone:currentRoom?currentRoom.id:'plaza' } : null; },  // for multiplayer presence
    get scene(){return scene;}, get currentRoom(){return currentRoom?currentRoom.id:null;}, GAMES,
    debug(){ return player? { x:+player.position.x.toFixed(2), z:+player.position.z.toFixed(2),
      y:+player.position.y.toFixed(2), grounded, locked:movementLocked, sprinting,
      camYaw:+camYaw.toFixed(2), room:currentRoom?currentRoom.id:null,
      nameTag:!!nameTag, level:tagLevel, tagName:(nameTag&&playerCfg)?playerCfg.name:null } : null; } };
})();

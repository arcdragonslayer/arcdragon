/* ============================================================
   Avatar — voxel ("boxel") character builder for THREE r128
   Feet at y=0, ~1.9 units tall, faces +Z.
   Usage: const g = Avatar.build(cfg);  scene.add(g);
          Avatar.walk(g, dt, moving);   // animates legs/arms
   ============================================================ */
(function(){
  const T = window.THREE;

  const OPTIONS = {
    skin:      ['#ffd9b3','#f2b48a','#c98a5e','#8a5a3b','#5e3a26','#7ad0ff','#b6f06b'],
    shirt:     ['#ff2d95','#16f4d0','#a14bff','#ffe14d','#39ff14','#ff6b35','#3a86ff','#ffffff'],
    pants:     ['#1b1140','#222','#3a0ca3','#0c4a6e','#5b2a86','#444'],
    hair:      ['#1a1a1a','#3b2412','#7a4a1e','#caa24a','#ff2d95','#16f4d0','#a14bff','#e6e6e6'],
    hairStyle: ['short','spiky','long','mohawk','bald'],
    accessory: ['none','visor','cap','crown','headphones','antenna'],
  };

  function mat(color, emissive){
    return new T.MeshLambertMaterial({
      color, emissive: emissive||0x000000,
      emissiveIntensity: emissive?0.6:0
    });
  }
  function box(w,h,d,color,emissive){
    const m = new T.Mesh(new T.BoxGeometry(w,h,d), mat(color,emissive));
    m.castShadow = true;
    return m;
  }

  function build(cfg){
    cfg = cfg || randomConfig();
    const g = new T.Group();
    const skin = cfg.skin, shirt = cfg.shirt, pants = cfg.pants, hair = cfg.hair;

    // legs
    const legGeoH = 0.62;
    const lLeg = new T.Group(), rLeg = new T.Group();
    const lMesh = box(0.22,legGeoH,0.24,pants); lMesh.position.y = -legGeoH/2;
    const rMesh = box(0.22,legGeoH,0.24,pants); rMesh.position.y = -legGeoH/2;
    lLeg.add(lMesh); rLeg.add(rMesh);
    lLeg.position.set(-0.13, legGeoH, 0);
    rLeg.position.set( 0.13, legGeoH, 0);
    // shoes
    const lShoe = box(0.24,0.16,0.30,'#181818'); lShoe.position.set(0,-legGeoH+0.08,0.03); lLeg.add(lShoe);
    const rShoe = box(0.24,0.16,0.30,'#181818'); rShoe.position.set(0,-legGeoH+0.08,0.03); rLeg.add(rShoe);
    g.add(lLeg, rLeg);

    // body / torso
    const bodyH = 0.66;
    const body = box(0.56,bodyH,0.34,shirt);
    body.position.y = legGeoH + bodyH/2;
    g.add(body);
    // belt
    const belt = box(0.58,0.10,0.36,'#11042b'); belt.position.y = legGeoH+0.05; g.add(belt);

    const shoulderY = legGeoH + bodyH - 0.06;

    // arms
    const armH = 0.56;
    const lArm = new T.Group(), rArm = new T.Group();
    const lA = box(0.17,armH,0.20,shirt); lA.position.y=-armH/2;
    const rA = box(0.17,armH,0.20,shirt); rA.position.y=-armH/2;
    // hands
    const lH = box(0.17,0.16,0.20,skin); lH.position.y=-armH-0.04; lA.add(lH);
    const rH = box(0.17,0.16,0.20,skin); rH.position.y=-armH-0.04; rA.add(rH);
    lArm.add(lA); rArm.add(rA);
    lArm.position.set(-0.37, shoulderY, 0);
    rArm.position.set( 0.37, shoulderY, 0);
    g.add(lArm, rArm);

    // head
    const headSize = 0.52;
    const head = new T.Group();
    const skull = box(headSize,headSize,headSize,skin);
    head.add(skull);
    // eyes (emissive so they glow in neon dark)
    const eL = box(0.09,0.12,0.04,'#0a0a0a'); eL.position.set(-0.12,0.03,headSize/2);
    const eR = box(0.09,0.12,0.04,'#0a0a0a'); eR.position.set( 0.12,0.03,headSize/2);
    const gL = box(0.04,0.05,0.05,'#ffffff','#88ccff'); gL.position.set(-0.11,0.05,headSize/2+0.01);
    const gR = box(0.04,0.05,0.05,'#ffffff','#88ccff'); gR.position.set( 0.11,0.05,headSize/2+0.01);
    head.add(eL,eR,gL,gR);
    head.position.y = legGeoH + bodyH + headSize/2;
    g.add(head);

    // hair
    addHair(head, cfg.hairStyle, hair, headSize);
    // accessory
    addAccessory(head, cfg.accessory, headSize);

    g.userData.parts = { lLeg, rLeg, lArm, rArm, head, body };
    g.userData.cfg = cfg;
    g.userData.phase = Math.abs((cfg.name||'x').length * 1.7) % 6.28; // deterministic-ish stagger
    return g;
  }

  function addHair(head, style, color, hs){
    const top = hs/2;
    if(style==='bald') return;
    if(style==='short'){
      const h = box(hs+0.04,0.14,hs+0.04,color); h.position.y=top+0.06; head.add(h);
    }else if(style==='spiky'){
      const base = box(hs+0.02,0.08,hs+0.02,color); base.position.y=top+0.03; head.add(base);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        if((i+j)%2!==0) continue;
        const s=box(0.10,0.18,0.10,color); s.position.set(i*0.16,top+0.16,j*0.16); head.add(s);
      }
    }else if(style==='long'){
      const h = box(hs+0.06,0.16,hs+0.06,color); h.position.y=top+0.06; head.add(h);
      const bL=box(0.10,0.40,hs+0.04,color); bL.position.set(-(hs/2+0.03),-0.06,0); head.add(bL);
      const bR=box(0.10,0.40,hs+0.04,color); bR.position.set( (hs/2+0.03),-0.06,0); head.add(bR);
    }else if(style==='mohawk'){
      const base = box(hs+0.02,0.06,hs+0.02,'#1a1a1a'); base.position.y=top+0.02; head.add(base);
      const m = box(0.10,0.22,hs+0.04,color); m.position.y=top+0.14; head.add(m);
    }
  }

  function addAccessory(head, acc, hs){
    const top = hs/2, front = hs/2;
    if(acc==='visor'){
      const v=box(hs+0.06,0.14,0.06,'#16f4d0',0x16f4d0); v.position.set(0,0.05,front+0.01); head.add(v);
    }else if(acc==='cap'){
      const c=box(hs+0.06,0.14,hs+0.06,'#ff2d95'); c.position.y=top+0.05; head.add(c);
      const brim=box(hs+0.02,0.05,0.24,'#ff2d95'); brim.position.set(0,top-0.02,front+0.08); head.add(brim);
    }else if(acc==='crown'){
      const band=box(hs+0.04,0.10,hs+0.04,'#ffe14d',0xffe14d); band.position.y=top+0.06; head.add(band);
      for(let i=-1;i<=1;i++){const sp=box(0.08,0.14,0.08,'#ffe14d',0xffe14d);sp.position.set(i*0.16,top+0.16,0);head.add(sp);}
    }else if(acc==='headphones'){
      const band=box(hs+0.10,0.08,0.10,'#222'); band.position.y=top+0.07; head.add(band);
      const eL=box(0.10,0.20,0.10,'#a14bff',0xa14bff); eL.position.set(-(hs/2+0.04),0.04,0); head.add(eL);
      const eR=box(0.10,0.20,0.10,'#a14bff',0xa14bff); eR.position.set( (hs/2+0.04),0.04,0); head.add(eR);
    }else if(acc==='antenna'){
      const stick=box(0.04,0.26,0.04,'#888'); stick.position.y=top+0.16; head.add(stick);
      const ball=box(0.12,0.12,0.12,'#39ff14',0x39ff14); ball.position.y=top+0.32; head.add(ball);
    }else if(acc==='shades'){
      const s=box(hs+0.06,0.12,0.05,'#0a0a0a'); s.position.set(0,0.04,front+0.01); head.add(s);
      const gl=box(hs+0.08,0.03,0.06,'#ff2d95',0xff2d95); gl.position.set(0,0.09,front+0.01); head.add(gl);
    }else if(acc==='halo'){
      const ring=new T.Mesh(new T.TorusGeometry(0.26,0.04,6,16),
        new T.MeshBasicMaterial({color:0xffe14d})); ring.rotation.x=Math.PI/2;
      ring.position.y=top+0.34; head.add(ring);
    }else if(acc==='horns'){
      [-1,1].forEach(s=>{ const h=box(0.1,0.22,0.1,'#ff4d2d',0x551100); h.position.set(s*0.18,top+0.14,0); h.rotation.z=-s*0.3; head.add(h); });
    }else if(acc==='tophat'){
      const brim=box(hs+0.12,0.05,hs+0.12,'#11042b'); brim.position.y=top+0.04; head.add(brim);
      const cyl=box(hs-0.04,0.34,hs-0.04,'#11042b'); cyl.position.y=top+0.22; head.add(cyl);
      const band=box(hs-0.02,0.07,hs-0.02,'#ff2d95',0xff2d95); band.position.y=top+0.10; head.add(band);
    }else if(acc==='wizard'){
      const cone=new T.Mesh(new T.ConeGeometry(0.32,0.55,4),
        new T.MeshLambertMaterial({color:0x5b2a86,emissive:0x2a0a55,emissiveIntensity:0.5}));
      cone.position.y=top+0.34; cone.rotation.y=Math.PI/4; head.add(cone);
      const star=box(0.1,0.1,0.04,'#ffe14d',0xffe14d); star.position.set(0,top+0.5,0.18); head.add(star);
    }
  }

  // ---- voxel pets (small companions ~0.7 tall) ----
  const PETS=[
    {id:'slime',  name:'NEON SLIME',price:200, color:'#39ff14'},
    {id:'duck',   name:'8-DUCK',    price:250, color:'#ffe14d'},
    {id:'cubcat', name:'CUBE CAT',  price:400, color:'#ffb84d'},
    {id:'pixpup', name:'PIXEL PUP', price:400, color:'#c98a5e'},
    {id:'bat',    name:'BYTE BAT',  price:900, color:'#a14bff'},
    {id:'bot',    name:'MINI BOT',  price:1500,color:'#16f4d0'},
    {id:'ghostpet',name:'WISP',     price:3000,color:'#eafffb'},
    {id:'drake',  name:'VOXEL DRAKE',price:6000,color:'#ff2d95'},
  ];
  function buildPet(id){
    const def=PETS.find(p=>p.id===id)||PETS[0];
    const c=def.color, hex=new T.Color(c).getHex();
    const g=new T.Group();
    const M=(w,h,d,col,em)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),
      new T.MeshLambertMaterial({color:col||c,emissive:em?hex:0x000000,emissiveIntensity:em?0.45:0})); return m;};
    if(id==='slime'||id==='ghostpet'){
      const body=M(0.5,0.42,0.5,c,true); body.position.y=0.3; g.add(body);
      [-0.12,0.12].forEach(x=>{const e=M(0.08,0.1,0.05,'#0a0a0a'); e.position.set(x,0.34,0.26); g.add(e);});
      if(id==='ghostpet'){ body.material.transparent=true; body.material.opacity=0.85; }
    }else if(id==='bat'){
      const body=M(0.3,0.3,0.3,c,true); body.position.y=0.45; g.add(body);
      [-1,1].forEach(s=>{const w=M(0.32,0.22,0.04,c); w.position.set(s*0.3,0.5,0); g.add(w); w.userData.wing=s;});
      [-0.07,0.07].forEach(x=>{const e=M(0.06,0.06,0.04,'#ff2d95',true); e.position.set(x,0.48,0.16); g.add(e);});
    }else if(id==='bot'){
      const body=M(0.34,0.36,0.3,'#cfd8e6'); body.position.y=0.4; g.add(body);
      const head=M(0.3,0.26,0.28,'#eef'); head.position.y=0.72; g.add(head);
      const eye=M(0.18,0.08,0.04,c,true); eye.position.set(0,0.74,0.16); g.add(eye);
      const ant=M(0.03,0.12,0.03,'#888'); ant.position.y=0.92; g.add(ant);
    }else if(id==='drake'){
      const body=M(0.5,0.34,0.34,c,true); body.position.y=0.4; g.add(body);
      const head=M(0.3,0.28,0.34,c,true); head.position.set(0.32,0.5,0); g.add(head);
      const tail=M(0.3,0.1,0.1,c); tail.position.set(-0.34,0.38,0); g.add(tail);
      [-1,1].forEach(s=>{const w=M(0.06,0.34,0.3,'#5b2a86'); w.position.set(-0.04,0.62,s*0.2); g.add(w);});
      [-0.1,0.1].forEach(x=>{const e=M(0.06,0.06,0.04,'#ffe14d',true); e.position.set(0.46,0.54,x); g.add(e);});
    }else{ // quadruped cat/pup/duck
      const body=M(0.46,0.28,0.28,c); body.position.y=0.34; g.add(body);
      const head=M(0.28,0.26,0.26,c); head.position.set(0.3,0.46,0); g.add(head);
      if(id==='duck'){ const beak=M(0.14,0.08,0.1,'#ff8c00'); beak.position.set(0.46,0.44,0); g.add(beak); }
      else { [-1,1].forEach(s=>{const ear=M(0.09,0.12,0.06,c); ear.position.set(0.3,0.64,s*0.08); g.add(ear);}); }
      [-0.1,0.1].forEach(x=>{const e=M(0.05,0.06,0.04,'#0a0a0a'); e.position.set(0.42,0.48,x); g.add(e);});
      [[0.18,0.1],[0.18,-0.1],[-0.05,0.1],[-0.05,-0.1]].forEach(([lx,lz])=>{const l=M(0.08,0.2,0.08,c); l.position.set(lx,0.1,lz); g.add(l);});
      const tail=M(0.18,0.08,0.08,c); tail.position.set(-0.28,0.4,0); g.add(tail);
    }
    g.userData.flies=(id==='bat'||id==='ghostpet'||id==='drake');
    g.userData.def=def;
    return g;
  }
  function petHop(g,t){
    if(!g)return;
    if(g.userData.flies){ g.position.y=(g.userData.baseY||0)+0.6+Math.sin(t*3)*0.12;
      g.children.forEach(c=>{ if(c.userData.wing!==undefined) c.rotation.z=Math.sin(t*12)*0.5*c.userData.wing; }); }
    else { g.position.y=(g.userData.baseY||0)+Math.abs(Math.sin(t*6))*0.12; }
  }

  // animate walking; call each frame. moving=bool, t=elapsed seconds
  function walk(g, t, moving){
    const p = g.userData.parts; if(!p) return;
    const ph = g.userData.phase || 0;
    if(moving){
      const s = Math.sin(t*10 + ph) * 0.6;
      p.lLeg.rotation.x = s;  p.rLeg.rotation.x = -s;
      p.lArm.rotation.x = -s; p.rArm.rotation.x = s;
    }else{
      // idle breathing
      const b = Math.sin(t*2 + ph)*0.05;
      p.lLeg.rotation.x *= 0.8; p.rLeg.rotation.x *= 0.8;
      p.lArm.rotation.x = 0.04+b; p.rArm.rotation.x = 0.04-b;
      if(p.head) p.head.position.y = (p.head.userData.baseY||(p.head.position.y)) ;
    }
  }

  function rand(a){ return a[Math.floor(Math.random()*a.length)]; }
  function randomConfig(){
    return {
      skin:rand(OPTIONS.skin), shirt:rand(OPTIONS.shirt), pants:rand(OPTIONS.pants),
      hair:rand(OPTIONS.hair), hairStyle:rand(OPTIONS.hairStyle), accessory:rand(OPTIONS.accessory),
      name:'PLAYER'
    };
  }

  // floating name tag sprite (above head). returns THREE.Sprite
  function makeNameTag(text, color){
    color = color || '#16f4d0';
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = 'bold 30px "Press Start 2P", monospace';
    ctx.font = font;
    const w = Math.max(64, ctx.measureText(text).width + 28);
    c.width = w; c.height = 56;
    ctx.font = font;
    ctx.fillStyle = 'rgba(5,1,15,0.78)';
    roundRect(ctx,2,6,w-4,40,8); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    roundRect(ctx,2,6,w-4,40,8); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.shadowColor = color; ctx.shadowBlur = 8;
    ctx.fillText(text, w/2, 28);
    const tex = new T.CanvasTexture(c); tex.magFilter=T.NearestFilter;
    const spr = new T.Sprite(new T.SpriteMaterial({map:tex, transparent:true, depthTest:false}));
    spr.scale.set(w/130, 0.43, 1);
    spr.renderOrder = 999;
    return spr;
  }
  function roundRect(ctx,x,y,w,h,r){
    ctx.beginPath();
    ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
  }

  window.Avatar = { build, walk, randomConfig, makeNameTag, OPTIONS, HEIGHT:1.9, buildPet, petHop, PETS };
})();

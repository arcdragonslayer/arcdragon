/* ============================================================
   HERO — ARCDRAGON SLAYER landing
   ============================================================ */
(function(){
  let el, onPlay, lm=null, lmTimer=null;

  // a row of game-style character heads (hair models match the game:
  // short / spiky / long / mohawk / bald) placed above "ARCDRAGON"
  const HEADS=[
    {style:'mohawk', skin:'#ffd2a6',skinD:'#e6b487', hair:'#ff2d95', sh:'#16f4d0', shades:true},
    {style:'spiky',  skin:'#f2b48a',skinD:'#d89a72', hair:'#16f4d0', sh:'#ffe14d', shades:false},
    {style:'short',  skin:'#c98a5e',skinD:'#a86f48', hair:'#39ff14', sh:'#ff2d95', shades:false},
    {style:'long',   skin:'#ffd9b3',skinD:'#e6bd93', hair:'#a14bff', sh:'#39ff14', shades:false},
    {style:'bald',   skin:'#b6f06b',skinD:'#8fd049', hair:'#000000', sh:'#ff2d95', shades:true},
    {style:'spiky',  skin:'#7ad0ff',skinD:'#4fb0e6', hair:'#ffe14d', sh:'#39ff14', shades:false},
    {style:'mohawk', skin:'#cfd8e6',skinD:'#a9b6cc', hair:'#ff6b35', sh:'#16f4d0', shades:false},
    {style:'long',   skin:'#5e3a26',skinD:'#472a1a', hair:'#16f4d0', sh:'#ffe14d', shades:true}
  ];
  function headSVG(v){
    const c=v.hair; let hair='';
    if(v.style==='short') hair='<rect x="15" y="16" width="34" height="11" rx="4" fill="'+c+'"/>';
    else if(v.style==='spiky') hair='<path d="M16 24 L19 8 L23 23 L27 6 L31 23 L35 7 L39 23 L43 9 L47 24 Z" fill="'+c+'"/>';
    else if(v.style==='long') hair='<rect x="14" y="16" width="36" height="11" rx="4" fill="'+c+'"/><rect x="14" y="22" width="5" height="26" rx="2" fill="'+c+'"/><rect x="45" y="22" width="5" height="26" rx="2" fill="'+c+'"/>';
    else if(v.style==='mohawk') hair='<path d="M27 24 L29 5 L31 18 L33 3 L35 18 L37 5 L39 24 Z" fill="'+c+'"/>';
    // bald: no hair
    const face = v.shades
      ? '<rect x="14" y="31" width="36" height="8.5" rx="2" fill="#0c1a1f"/><rect x="16.5" y="32.5" width="13" height="5.5" rx="1" fill="'+v.sh+'"/><rect x="34" y="32.5" width="13" height="5.5" rx="1" fill="'+v.sh+'"/>'
      : '<rect x="24.5" y="32" width="4.5" height="6" fill="#0a0a0a"/><rect x="35" y="32" width="4.5" height="6" fill="#0a0a0a"/>';
    return 'data:image/svg+xml,'+encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+
      '<rect x="18" y="22" width="28" height="28" rx="5" fill="'+v.skin+'"/>'+
      '<rect x="18" y="22" width="6" height="28" rx="5" fill="'+v.skinD+'"/>'+
      hair + face +
      '<rect x="27" y="44" width="10" height="3" rx="1.5" fill="#8a3b2a"/>'+
      '</svg>');
  }
  function starsURL(){
    const c=document.createElement('canvas'); c.width=320; c.height=320; const x=c.getContext('2d');
    for(let i=0;i<100;i++){ const a=0.3+Math.random()*0.7; x.fillStyle='rgba(255,255,255,'+a.toFixed(2)+')';
      const s=Math.random()<0.85?1:2; x.fillRect(Math.random()*320|0,Math.random()*320|0,s,s); }
    return c.toDataURL();
  }

  // HERO BATTLE: the DRAGON KING (right) breathing fire at the SLAYER character (left)
  function dragonKingSVG(){
    return '<svg viewBox="-95 0 440 300" width="100%" height="100%">'+
      '<defs>'+
        '<linearGradient id="kb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4317"/><stop offset="1" stop-color="#7a0a0a"/></linearGradient>'+
        '<linearGradient id="kw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b01414"/><stop offset="1" stop-color="#430606"/></linearGradient>'+
        '<radialGradient id="kf" cx="1" cy="0.5" r="1.1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".38" stop-color="#ffd24d"/><stop offset=".72" stop-color="#ff7a1a"/><stop offset="1" stop-color="#ff2a08" stop-opacity="0"/></radialGradient>'+
      '</defs>'+
      '<path d="M255 195 Q345 182 330 262 Q322 214 255 210 Z" fill="url(#kb)"/>'+                              // tail
      '<path d="M205 120 L312 26 L256 132 L330 92 L242 168 Z" fill="url(#kw)" opacity=".82"/>'+                // far wing
      '<ellipse cx="208" cy="178" rx="84" ry="58" fill="url(#kb)"/>'+                                          // body
      '<path d="M150 198 Q208 240 270 192" fill="none" stroke="#f0b24a" stroke-width="7" opacity=".55" stroke-linecap="round"/>'+ // belly
      '<g class="hk-wing"><path d="M196 150 L246 34 L262 152 Z" fill="url(#kw)" stroke="#ff2d95" stroke-width="2.4"/>'+
        '<path d="M262 152 L320 50 L322 152 Z" fill="url(#kw)" stroke="#ff2d95" stroke-width="2.4"/></g>'+      // near wing
      '<path d="M172 220 L164 258 L186 254 Z" fill="#5a0808"/><path d="M226 220 L221 260 L244 254 Z" fill="#5a0808"/>'+ // legs
      '<path d="M150 168 Q102 150 92 100 L120 96 Q128 146 168 152 Z" fill="url(#kb)"/>'+                        // neck
      '<path d="M58 104 L122 92 L112 134 L66 134 Z" fill="url(#kb)"/>'+                                         // head
      '<path d="M30 98 L82 96 L74 114 L34 113 Z" fill="url(#kb)"/>'+                                            // upper snout
      '<path d="M36 118 L84 120 L74 134 L44 131 Z" fill="#6a0808"/>'+                                           // open lower jaw
      '<path d="M38 114 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7 l5 7 l5 -7" fill="#fff"/>'+                            // teeth
      '<path d="M96 90 L124 54 L110 92 Z" fill="#241" opacity="0"/>'+
      '<path d="M98 90 L126 52 L112 92 Z" fill="#2a0a0a"/><path d="M84 92 L102 56 L100 93 Z" fill="#2a0a0a"/>'+ // horns
      '<g><path d="M66 78 L71 56 L82 73 L94 52 L104 71 L113 54 L116 80 Z" fill="#ffe14d" stroke="#b8860b" stroke-width="1.6"/>'+
        '<circle cx="71" cy="56" r="3" fill="#ff2d95"/><circle cx="94" cy="52" r="3.2" fill="#16f4d0"/><circle cx="113" cy="54" r="3" fill="#ff2d95"/></g>'+ // crown
      '<circle cx="96" cy="107" r="6" fill="#ffe14d"/><circle cx="93" cy="107" r="2.8" fill="#3a0000"/>'+      // eye
      '<g class="hk-fire"><path d="M34 114 Q-60 86 -92 114 Q-60 142 34 122 Z" fill="url(#kf)"/>'+
        '<path d="M34 114 Q-26 98 -52 114 Q-26 130 34 120 Z" fill="#ffd24d"/>'+
        '<path d="M34 115 Q-6 106 -22 114 Q-6 122 34 118 Z" fill="#fff3b0"/></g>'+                              // fire breath (left)
      '</svg>';
  }
  function slayerSVG(){
    return '<svg viewBox="0 0 90 116" width="100%" height="100%">'+
      '<rect x="30" y="88" width="10" height="22" rx="2" fill="#1b1140"/><rect x="46" y="88" width="10" height="22" rx="2" fill="#1b1140"/>'+ // legs
      '<rect x="24" y="54" width="36" height="38" rx="7" fill="#a14bff"/>'+                                     // body
      '<rect x="14" y="60" width="16" height="9" rx="3" fill="#ffd9b3" transform="rotate(18 22 64)"/>'+        // back arm
      '<rect x="52" y="62" width="22" height="9" rx="3" fill="#ffd9b3"/>'+                                      // front arm
      '<rect x="70" y="59" width="14" height="13" rx="2" fill="#222"/><rect x="83" y="62" width="6" height="6" rx="1" fill="#16f4d0"/>'+ // blaster + muzzle
      '<rect x="26" y="20" width="32" height="32" rx="7" fill="#ffd9b3"/>'+                                     // head
      '<path d="M24 22 L29 6 L35 20 L41 4 L47 20 L53 6 L58 22 Z" fill="#16f4d0"/>'+                            // spiky hair
      '<rect x="28" y="31" width="28" height="8" rx="2" fill="#0c1a1f"/>'+
      '<rect x="30.5" y="32.5" width="10" height="4.5" rx="1" fill="#ff2d95"/><rect x="44" y="32.5" width="10" height="4.5" rx="1" fill="#ff2d95"/>'+ // shades
      '</svg>';
  }
  function battleCSS(){
    if(document.getElementById('hero-dragon-css')) return;
    const s=document.createElement('style'); s.id='hero-dragon-css';
    s.textContent=
      '.hero-king-fallback,.hero-king-left-fallback{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s;}'+  /* hidden by default — only shown if the GLB fails (no ugly 1s SVG flash) */
      '.hero-king-left-fallback{transform:scaleX(-1);}'+   /* mirror the SVG fallback to face right */
      '.hero-king-canvas,.hero-king-left-canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .7s;}'+
      '.hero-king,.hero-king-left{position:absolute;top:50%;transform:translateY(-50%);width:clamp(260px,38vw,560px);height:clamp(250px,38vw,540px);z-index:30;pointer-events:none;'+   /* IN FRONT of the title */
      'filter:drop-shadow(0 0 26px rgba(255,42,8,.65));animation:hkFloat 4.8s ease-in-out infinite;}'+
      '.hero-king{right:-3%;} .hero-king-left{left:-3%;animation-delay:-2.2s;}'+
      '@keyframes hkFloat{0%,100%{transform:translateY(-52%)}50%{transform:translateY(-46%)}}'+
      '.hero-king .hk-wing,.hero-king-left .hk-wing{transform-box:fill-box;transform-origin:0% 90%;animation:hkFlap 1.5s ease-in-out infinite;}'+
      '@keyframes hkFlap{0%,100%{transform:rotate(0)}50%{transform:rotate(10deg)}}'+
      '.hero-king .hk-fire,.hero-king-left .hk-fire{transform-box:fill-box;transform-origin:100% 50%;animation:hkFire .42s steps(2) infinite;}'+
      '@keyframes hkFire{0%{opacity:.6;transform:scaleX(.82)}100%{opacity:1;transform:scaleX(1.12)}}'+
      '@media(max-width:760px){.hero-king{right:-9%;}.hero-king-left{left:-9%;}}';
    document.head.appendChild(s);
  }

  function build(){
    const B=window.BRAND;
    battleCSS();
    el=document.createElement('div'); el.className='overlay hero-crt'; el.id='hero';
    let heads='';
    HEADS.forEach((h,i)=>{ heads+=`<img class="hh" src="${headSVG(h)}" style="animation-delay:${(i*0.22).toFixed(2)}s" alt="">`; });
    el.innerHTML=`
      <div class="hero-bg">
        <div class="hero-stars" style="background-image:url('${starsURL()}')"></div>
        <div class="hero-mtn"></div>
        <div class="hero-grid"></div>
      </div>
      <div class="hero-main">
        <div class="hero-heads">${heads}</div>
        <div class="word-top">ARCDRAGON</div>
        <div class="word-blaster">SLAYER</div>
        <div class="logo-sub">${B.tagline2||'THE RETRO ARCADE TOURNAMENT'}</div>
        <div class="hero-chips">
          <span class="chip"><span class="cpunk-coin"></span> ${B.ticker} · ${B.network}</span>
          ${(B.ca && B.ca!=='COMING SOON')
            ? `<button class="chip" onclick="copyCA(event)" title="Click to copy CA" style="cursor:pointer;font-family:inherit;">CA: <b>${B.ca}</b> <span class="cc">📋</span></button>`
            : `<span class="chip">CA: <b>${B.ca}</b></span>`}
          <span class="chip">LAUNCH: <b>${B.launch}</b></span>
        </div>
        <div class="hero-cta">
          <button class="btn primary" id="hero-play" style="min-width:240px;">▶ PLAY &amp; CONNECT</button>
          <button class="btn ghost" id="hero-buy" style="min-width:180px;">🛒 BUY ${B.ticker}</button>
        </div>
        <div class="hero-links">
          <a id="nav-docs">📖 DOCS</a><span>·</span>
          <a href="${B.socials.x}" target="_blank" rel="noopener">X</a><span>·</span>
          <a href="${B.socials.tg}" target="_blank" rel="noopener">TELEGRAM</a><span>·</span>
          <a href="${B.socials.gh}" target="_blank" rel="noopener">GITHUB</a>
        </div>
      </div>
      <div class="hero-king-left"><div class="hero-king-left-fallback">${dragonKingSVG()}</div><canvas class="hero-king-left-canvas"></canvas></div>
      <div class="hero-king"><div class="hero-king-fallback">${dragonKingSVG()}</div><canvas class="hero-king-canvas"></canvas></div>`;
    document.body.appendChild(el);
    el.querySelector('#hero-play').onclick=()=>{ hide(); if(onPlay) onPlay(); };
    el.querySelector('#hero-buy').onclick=buyAction;
    el.querySelector('#nav-docs').onclick=()=>{ if(window.DOCS) DOCS.open(); };
  }

  function buyAction(){
    const B=window.BRAND;
    if(B.ca && B.ca!=='COMING SOON'){
      window.open((B.buyUrl&&B.buyUrl.indexOf('pump.fun')>-1)?('https://pump.fun/'+B.ca):B.buyUrl,'_blank','noopener');
    } else { showLaunch(); }
  }

  function buildLaunchModal(){
    const B=window.BRAND;
    lm=document.createElement('div'); lm.className='overlay'; lm.id='launch-modal';
    lm.innerHTML=`
      <div class="lm-card">
        <button class="btn ghost lm-x" id="lm-x" style="padding:5px 9px;font-size:11px;">✕</button>
        <div class="lm-emoji">😏</div>
        <div class="lm-title">NICE TRY!</div>
        <div class="lm-sub">$DRAGO isn't live yet — patience, slayer.</div>
        <div class="lm-tag">⏰ TOKEN LAUNCH</div>
        <div class="lm-date">${B.launch}</div>
        <div class="lm-count" id="lm-count">-- days to go</div>
        <div class="lm-secret">🐉 The exact launch TIME is a SECRET — defeat the KING DRAGON in-game to unlock the hour + bonus tokens!</div>
        <div class="lm-note">Follow us &amp; turn ON 🔔 notifications so you never miss the real CA + launch:</div>
        <div class="lm-cta">
          <a class="btn primary lm-xtw" href="${B.socials.x}" target="_blank" rel="noopener">🔔 FOLLOW + NOTIFY · X.com</a>
          <a class="btn ghost lm-tg" href="${B.socials.tg}" target="_blank" rel="noopener">💬 JOIN · TELEGRAM</a>
        </div>
      </div>`;
    document.body.appendChild(lm);
    lm.querySelector('#lm-x').onclick=hideLaunch;
    lm.addEventListener('click',e=>{ if(e.target===lm) hideLaunch(); });
  }
  function tick(){
    const B=window.BRAND; const c=document.getElementById('lm-count'); if(!c) return;
    let ms=(B.launchTs||0)-Date.now();
    if(ms<=0){ c.textContent='★ LIVE NOW ★'; return; }
    const d=Math.ceil(ms/86400000);   // DAYS only — the exact launch hour stays secret (slayer-only reveal)
    c.textContent=d+' day'+(d>1?'s':'')+' to go';
  }
  function showLaunch(){ if(!lm) buildLaunchModal(); lm.classList.add('on'); tick(); clearInterval(lmTimer); lmTimer=setInterval(tick,1000); }
  function hideLaunch(){ if(lm) lm.classList.remove('on'); clearInterval(lmTimer); lmTimer=null; }

  // ---- render TWO real rigged GLB dragons (right + mirrored left), each breathing fire from its mouth ----
  let h3dR=null, h3dL=null;
  // build a self-contained dragon scene on a canvas from an already-loaded model
  function makeDragonScene(cv, model, opt){
    const T=window.THREE;
    let rnd; try{ rnd=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true}); }catch(e){ return null; }
    rnd.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    const scn=new T.Scene();
    const cam=new T.PerspectiveCamera(38,1,0.1,100); cam.position.set(0,0.2,12); cam.lookAt(0,0,0);
    scn.add(new T.AmbientLight(0xffffff,1.15));
    const la=new T.PointLight(0xff6a2a,1.8,60); la.position.set(opt.fireDir*-5,3,7); scn.add(la);
    const lb=new T.PointLight(0xffd24d,1.1,60); lb.position.set(opt.fireDir*5,2,5); scn.add(lb);
    const mirror=new T.Group(); if(opt.mirror) mirror.scale.x=-1; scn.add(mirror);   // OUTERMOST mirror = perfect horizontal flip of the right dragon
    const rig=new T.Group(); mirror.add(rig);
    let skinned=null, wings=null, snout=null, fire=[], fireT=0, run=true, raf=0, t0=0;
    function size(){ const r=cv.getBoundingClientRect(); const w=Math.max(2,r.width|0),h=Math.max(2,r.height|0); rnd.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
    size(); window.addEventListener('resize',size);
    // fit + place the model
    const bb=new T.Box3().setFromObject(model); const sz=new T.Vector3(); bb.getSize(sz);
    model.scale.setScalar(4.0/(sz.y||1)); const b2=new T.Box3().setFromObject(model); const c=new T.Vector3(); b2.getCenter(c); model.position.sub(c); model.position.y+=0.45;
    model.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; if(opt.mirror&&o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ if(m)m.side=T.DoubleSide; }); } } if(o.isSkinnedMesh&&!skinned)skinned=o; });
    rig.add(model); cv.style.opacity='1';
    if(opt.fb) opt.fb.style.opacity='0';
    const wp=b=>b.getWorldPosition(new T.Vector3());
    function detectRig(){ wings=[]; snout=null; if(!skinned||!skinned.skeleton)return;
      rig.updateWorldMatrix(true,true); const bs=skinned.skeleton.bones, L=[], W=[]; let cx=0,cy=0,wmnY=1e9,wmxY=-1e9;
      bs.forEach(b=>{ const w=wp(b); W.push(w); const l=rig.worldToLocal(w.clone()); L.push(l); cx+=l.x; cy+=l.y; wmnY=Math.min(wmnY,w.y); wmxY=Math.max(wmxY,w.y); });
      cx/=bs.length||1; cy/=bs.length||1; let hw=0.01; L.forEach(l=>hw=Math.max(hw,Math.abs(l.x-cx))); const WH=Math.max(0.01,wmxY-wmnY);
      let best=opt.snoutMax?-1e9:1e9, bi=-1;
      bs.forEach((b,i)=>{ const dx=L[i].x-cx; if(Math.abs(dx)>hw*0.42 && L[i].y>cy-hw*0.15) wings.push({b,q:b.quaternion.clone(),s:dx<0?-1:1});
        if(W[i].y>wmnY+WH*0.42 && W[i].y<wmxY-WH*0.14){ if(opt.snoutMax ? W[i].x>best : W[i].x<best){ best=W[i].x; bi=i; } } });  // snout = head-end bone in the UPPER-MID band (skips the paws/legs)
      if(bi>=0) snout=bs[bi];
    }
    function spawnFire(o){ if(fire.length>48)return;
      const m=new T.Mesh(new T.PlaneGeometry(0.5,0.5),new T.MeshBasicMaterial({color:[0xfff3b0,0xffd24d,0xff7a1a,0xff3010][fire.length%4],transparent:true,opacity:.96,blending:T.AdditiveBlending,depthWrite:false}));
      m.position.set(o.x+(Math.random()-0.5)*0.18, o.y+(Math.random()-0.5)*0.18, (o.z||0)+0.15); scn.add(m);
      fire.push({m,vx:opt.fireDir*(3.4+Math.random()*1.8), vy:-0.15+(Math.random()-0.5)*0.7, vz:Math.random()*0.5, life:0.68,max:0.68}); }
    function loop(ts){ if(!run)return; if(!t0)t0=ts; const t=(ts-t0)/1000;
      rig.rotation.y=opt.baseY+Math.sin(t*0.6)*0.12; rig.position.y=Math.sin(t*1.3)*0.1;
      if(skinned){ if(wings===null) detectRig(); const a=Math.sin(t*5)*0.4;
        (wings||[]).forEach(w=>{ w.b.quaternion.copy(w.q); w.b.rotateZ(w.s*a); }); if(skinned.skeleton.update)skinned.skeleton.update(); }
      const mouth = snout? wp(snout) : new T.Vector3(opt.fireDir*1.9,0.1,1.3);
      fireT-=1/60; if(fireT<=0){ spawnFire(mouth); fireT=0.035; }
      for(let i=fire.length-1;i>=0;i--){ const f=fire[i]; f.life-=1/60; f.m.position.x+=f.vx/60; f.m.position.y+=f.vy/60; f.m.position.z+=f.vz/60;
        const k=Math.max(0,f.life/f.max); f.m.material.opacity=k; f.m.scale.setScalar(0.5+k*1.1); if(f.life<=0){ scn.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); fire.splice(i,1); } }
      rnd.render(scn,cam); raf=requestAnimationFrame(loop); }
    raf=requestAnimationFrame(loop);
    return { stop(){ run=false; cancelAnimationFrame(raf); window.removeEventListener('resize',size); }, resume(){ if(!run){ run=true; t0=0; raf=requestAnimationFrame(loop); } } };
  }
  function initHeroDragon(){
    if(h3dR){ h3dR.resume(); if(h3dL)h3dL.resume(); return; }
    const T=window.THREE; if(!T || !T.GLTFLoader) return;          // file:// / no loader → SVG fallbacks stay
    const cvR=el && el.querySelector('.hero-king-canvas'), cvL=el && el.querySelector('.hero-king-left-canvas');
    if(!cvR||!cvL) return;
    try{ new T.GLTFLoader().load('assets/models/dragon.glb', g=>{
      const base=g.scene;
      let mirror=base;
      try{ if(T.SkeletonUtils && T.SkeletonUtils.clone) mirror=T.SkeletonUtils.clone(base); }catch(e){ mirror=null; }
      // RIGHT dragon — faces left, fire to the left (toward centre)
      h3dR=makeDragonScene(cvR, base, {baseY:-0.5, snoutMax:false, fireDir:-1, fb:el.querySelector('.hero-king-fallback')});
      // LEFT dragon (clone) — MIRRORED so it faces forward, fire to the right (toward centre)
      if(mirror) h3dL=makeDragonScene(cvL, mirror, {baseY:-0.5, mirror:true, snoutMax:true, fireDir:1, fb:el.querySelector('.hero-king-left-fallback')});
    }, undefined, ()=>{ // GLB failed (e.g. opened via file://) → reveal the SVG fallbacks instead of nothing
      const a=el.querySelector('.hero-king-fallback'), b=el.querySelector('.hero-king-left-fallback');
      if(a)a.style.opacity='1'; if(b)b.style.opacity='1';
    }); }catch(e){
      const a=el.querySelector('.hero-king-fallback'), b=el.querySelector('.hero-king-left-fallback');
      if(a)a.style.opacity='1'; if(b)b.style.opacity='1';
    }
  }

  function show(cb){ if(!el) build(); onPlay=cb; el.classList.add('on'); setTimeout(initHeroDragon,60); }
  function hide(){ if(el) el.classList.remove('on'); hideLaunch(); if(h3dR) h3dR.stop(); if(h3dL) h3dL.stop(); }
  window.Hero={ show, hide };
})();

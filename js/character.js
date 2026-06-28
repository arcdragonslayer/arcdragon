/* ============================================================
   Character creation — voxel avatar builder + 3D preview
   ============================================================ */
(function(){
  const T = window.THREE;
  let prend, pscene, pcam, pavatar, cfg, dragging=false, lastX=0, rotY=0.5, onDone;
  let walletConnected=false, onBackCb=null;

  const FIELDS = [
    {key:'skin',     label:'SKIN',    type:'color'},
    {key:'shirt',    label:'OUTFIT',  type:'color'},
    {key:'pants',    label:'PANTS',   type:'color'},
    {key:'hair',     label:'HAIR COL',type:'color'},
    {key:'hairStyle',label:'HAIR',    type:'enum'},
    {key:'accessory',label:'GEAR',    type:'enum'},
  ];

  function open(done, onBack){
    onDone = done; onBackCb = onBack||null;
    cfg = Avatar.randomConfig();
    cfg.name = '';
    walletConnected=false;
    buildControls();
    initPreview();
    rebuildAvatar();
    document.getElementById('creation').classList.add('on');
    const bk=document.getElementById('create-back'); if(bk) bk.onclick=goBack;
  }
  function goBack(){ document.getElementById('creation').classList.remove('on'); stopPreview(); if(onBackCb) onBackCb(); }

  // ---- CONNECT modal (shown AFTER the slayer is built + ENTER is pressed) ----
  let cmBuilt=false;
  function buildConnectModal(){
    if(cmBuilt) return; cmBuilt=true;
    if(!document.getElementById('cm-style')){
      const s=document.createElement('style'); s.id='cm-style';
      s.textContent='#connect-modal{z-index:92;}'+
        '#connect-modal .cm-card{position:relative;z-index:2;width:min(430px,92vw);text-align:center;background:rgba(8,2,22,.97);border:3px solid var(--neon-cyan,#16f4d0);border-radius:18px;padding:28px 22px;box-shadow:0 0 42px rgba(22,244,208,.45);}'+
        '#connect-modal h2{font-size:20px;color:#fff;text-shadow:0 0 12px var(--neon-cyan,#16f4d0);letter-spacing:2px;margin-bottom:8px;}'+
        '#connect-modal .cm-sub{font-size:10px;color:#cdbff5;line-height:1.8;margin-bottom:16px;}'+
        '#connect-modal .cm-st{font-size:9px;color:var(--neon-cyan,#16f4d0);min-height:16px;margin:8px 0 4px;}'+
        '#connect-modal .btn{width:100%;margin:6px 0;}'+
        '#connect-modal .cm-x{position:absolute;top:10px;right:10px;width:auto;padding:5px 9px;font-size:11px;}';
      document.head.appendChild(s);
    }
    const m=document.createElement('div'); m.className='overlay'; m.id='connect-modal';
    m.innerHTML='<div class="synth-bg"><div class="sun"></div><div class="floor"></div></div>'+
      '<div class="cm-card">'+
      '<button class="btn ghost cm-x" id="cm-x">✕</button>'+
      '<h2>🐉 JACK IN</h2>'+
      '<div class="cm-sub">Connect your <b style="color:#fff">Phantom</b> wallet to play &amp; earn $DRAGO — or continue as <b>Guest</b> to just look around.</div>'+
      '<button class="btn primary" id="cm-phantom">👻 CONNECT PHANTOM</button>'+
      '<button class="btn ghost" id="cm-guest">👁 CONTINUE AS GUEST (view only)</button>'+
      '<div class="cm-st" id="cm-st"></div>'+
      '</div>';
    document.body.appendChild(m);
    m.querySelector('#cm-x').onclick=closeConnect;
    m.querySelector('#cm-phantom').onclick=doPhantom;
    m.querySelector('#cm-guest').onclick=doGuest;
  }
  function openConnect(){
    const ni=document.getElementById('name-input');
    const nm=(((ni&&ni.value)||cfg.name||'').toUpperCase().slice(0,12)).trim();
    if(!nm){                                                   // NAME IS REQUIRED
      const warn=document.getElementById('name-warn'); if(warn) warn.style.display='block';
      if(ni){ ni.classList.add('name-shake'); ni.focus(); setTimeout(()=>ni.classList.remove('name-shake'),520); }
      return;
    }
    cfg.name=nm;
    // MAIN-domain landing (arcdragon.xyz): hand the built slayer to the game subdomain.
    // Clicking ENTER changes the URL to play.arcdragon.xyz; connect/guest + the world happen THERE.
    if(window.SITE && SITE.role==='landing' && window.BRAND && BRAND.gameUrl){
      try{
        const payload=btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
        window.location.href=BRAND.gameUrl.replace(/\/+$/,'')+'/#new='+payload;
        return;
      }catch(e){}
    }
    buildConnectModal();
    const st=document.getElementById('cm-st'); if(st) st.textContent='';
    const pb=document.getElementById('cm-phantom'); if(pb){ pb.textContent='👻 CONNECT PHANTOM'; pb.classList.remove('disabled'); }
    document.getElementById('connect-modal').classList.add('on');
  }
  function closeConnect(){ const m=document.getElementById('connect-modal'); if(m) m.classList.remove('on'); }
  // 1 wallet = 1 slayer: returning wallet loads its saved slayer (name locked); new wallet keeps the typed name
  async function doPhantom(){
    const st=document.getElementById('cm-st');
    if(!(window.solana && window.solana.isPhantom)){
      if(st) st.innerHTML='👻 Phantom not found — <a href="https://phantom.app" target="_blank" rel="noopener" style="color:var(--neon-cyan)">install Phantom</a>'; return; }
    const btn=document.getElementById('cm-phantom'); if(btn){ btn.textContent='connecting…'; btn.classList.add('disabled'); }
    try{
      const res=await window.solana.connect(); const pk=res.publicKey.toString();
      if(st) st.textContent='loading your slayer…';
      let player=null; try{ if(window.Net) player=await Net.getProfile(pk); }catch(e){}
      if(player && player.profile && player.profile.cfg){
        const saved=player.profile; Object.assign(cfg, saved.cfg);
        cfg.name=player.name||(saved.cfg&&saved.cfg.name)||'PLAYER';      // returning → locked saved name
        cfg.referral=player.referral||null; cfg.airdrop=!!player.airdrop; cfg.returning=true;
        if(window.Wallet) Wallet.loadData(saved);
      } else { cfg.returning=false; if(window.Wallet) Wallet.reset(); }     // new slayer → keep the typed name
      cfg.wallet=pk; cfg.guest=false;
      finish();
    }catch(e){ if(st) st.textContent='connection rejected — approve it in Phantom to play';
      if(btn){ btn.textContent='👻 CONNECT PHANTOM'; btn.classList.remove('disabled'); } }
  }
  function doGuest(){
    cfg.guest=true; cfg.wallet='GUEST-'+Math.random().toString(36).slice(2,8).toUpperCase();
    if(window.Wallet) Wallet.reset();
    finish();
  }
  function finish(){
    if(!cfg.name || !cfg.name.trim()) cfg.name = cfg.guest ? 'GUEST' : 'PLAYER';
    cfg.name=cfg.name.toUpperCase().slice(0,12);
    closeConnect();
    document.getElementById('creation').classList.remove('on');
    stopPreview();
    onDone(cfg);
  }

  function buildControls(){
    const wrap = document.getElementById('controls');
    wrap.innerHTML='';
    // name (REQUIRED) — connect/guest is chosen AFTER pressing ENTER
    const nf=document.createElement('div'); nf.className='field';
    nf.innerHTML=`<label>NAME *</label><input id="name-input" maxlength="12" placeholder="YOUR NAME (required)">`+
      `<div id="name-warn" style="display:none;color:#ff4d6d;font-size:8px;margin-top:5px;text-shadow:0 0 6px #ff0033;grid-column:1/-1;">⚠ ENTER A NAME TO CONTINUE</div>`;
    wrap.appendChild(nf);
    nf.querySelector('#name-input').addEventListener('input',e=>{ cfg.name=e.target.value.toUpperCase(); const w=document.getElementById('name-warn'); if(w&&e.target.value.trim())w.style.display='none'; });
    if(!document.getElementById('name-shake-css')){ const s=document.createElement('style'); s.id='name-shake-css';
      s.textContent='@keyframes nameShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}'+
        '.name-shake{animation:nameShake .5s;border-color:#ff4d6d !important;box-shadow:0 0 12px rgba(255,77,109,.7) !important;}'; document.head.appendChild(s); }

    FIELDS.forEach(f=>{
      const arr=Avatar.OPTIONS[f.key];
      const row=document.createElement('div'); row.className='field';
      const lab=document.createElement('label'); lab.textContent=f.label; row.appendChild(lab);
      const opts=document.createElement('div'); opts.className='opts'; row.appendChild(opts);
      arr.forEach(val=>{
        const o=document.createElement('div'); o.className='opt '+(f.type==='color'?'swatch':'chip'); o.title=val;
        if(f.type==='color'){ o.style.background=val; } else { o.textContent=val; }
        if(cfg[f.key]===val) o.classList.add('sel');
        o.onclick=()=>{ cfg[f.key]=val; opts.querySelectorAll('.opt').forEach(x=>x.classList.remove('sel')); o.classList.add('sel'); rebuildAvatar(); };
        opts.appendChild(o);
      });
      wrap.appendChild(row);
    });

    // buttons
    const br=document.createElement('div'); br.className='btn-row';
    br.innerHTML=`<button class="btn ghost" id="rnd-btn">🎲 RANDOM</button>`;
    wrap.appendChild(br);
    br.querySelector('#rnd-btn').onclick=()=>{
      const n=cfg.name; cfg=Avatar.randomConfig(); cfg.name=n;
      buildControls(); rebuildAvatar();
      const ni=document.getElementById('name-input'); if(ni)ni.value=n;
    };
    const go=document.createElement('button');
    go.className='btn primary'; go.id='enter-btn'; go.textContent='▶ ENTER ARCDRAGON SLAYER';
    go.style.marginTop='6px';
    go.onclick=enter;
    wrap.appendChild(go);
  }

  function enter(){ openConnect(); }   // pick Phantom or Guest in the popup

  // ---- 3D preview ----
  function initPreview(){
    if(prend){ prend.userData_run=true; ploop(); return; }  // re-opening create: resume the preview loop
    const canvas=document.getElementById('preview-canvas');
    prend=new T.WebGLRenderer({canvas, antialias:false, alpha:true});
    prend.setPixelRatio(0.8);
    pscene=new T.Scene();
    pscene.add(new T.AmbientLight(0xffffff,1.0));
    const d=new T.DirectionalLight(0xffffff,0.7); d.position.set(2,4,3); pscene.add(d);
    const p1=new T.PointLight(0xff2d95,0.7,20); p1.position.set(-3,2,2); pscene.add(p1);
    const p2=new T.PointLight(0x16f4d0,0.7,20); p2.position.set(3,2,2); pscene.add(p2);
    pcam=new T.PerspectiveCamera(40, 1, 0.1, 100);
    pcam.position.set(0,1.3,4.2); pcam.lookAt(0,1.0,0);
    resizePreview();

    canvas.onmousedown=e=>{dragging=true;lastX=e.clientX;};
    window.addEventListener('mouseup',()=>dragging=false);
    window.addEventListener('mousemove',e=>{ if(dragging){ rotY+=(e.clientX-lastX)*0.01; lastX=e.clientX; }});
    canvas.ontouchstart=e=>{dragging=true;lastX=e.touches[0].clientX;};
    canvas.ontouchmove=e=>{ if(dragging){ rotY+=(e.touches[0].clientX-lastX)*0.01; lastX=e.touches[0].clientX; }};
    canvas.ontouchend=()=>dragging=false;

    window.addEventListener('resize',resizePreview);
    prend.userData_run=true;
    ploop();
  }
  function resizePreview(){
    if(!prend) return;
    const c=document.getElementById('preview-canvas');
    const w=c.clientWidth||300, h=c.clientHeight||360;
    prend.setSize(w,h,false); pcam.aspect=w/h; pcam.updateProjectionMatrix();
  }
  function rebuildAvatar(){
    if(pavatar) pscene.remove(pavatar);
    pavatar=Avatar.build(cfg);
    pscene.add(pavatar);
  }
  function ploop(){
    if(!prend||!prend.userData_run) return;
    if(pavatar) pavatar.rotation.y=rotY;
    prend.render(pscene,pcam);
    requestAnimationFrame(ploop);
  }
  function stopPreview(){ if(prend) prend.userData_run=false; }

  // Arriving on the game subdomain from the landing (#new=): slayer already built → go straight to connect/guest.
  function resume(savedCfg, done, back){
    onDone = done || onDone; onBackCb = back || onBackCb;
    cfg = Object.assign(Avatar.randomConfig(), savedCfg || {});
    if(!cfg.name){ open(done, back); return; }   // safety: no name → full create
    const cr=document.getElementById('creation'); if(cr) cr.classList.remove('on');
    openConnect();   // role=game here → builds + shows the connect/guest modal (no redirect)
  }

  window.Character={ open, resume };
})();

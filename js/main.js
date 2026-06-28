/* ============================================================
   main — boot + wiring + session persistence
   ============================================================ */
(function(){
  const SESS='arcdragon_session';
  let curCfg=null;
  function saveSession(cfg){ try{ localStorage.setItem(SESS, JSON.stringify(cfg)); }catch(e){} }
  function loadSession(){ try{ return JSON.parse(localStorage.getItem(SESS)||'null'); }catch(e){ return null; } }
  function toast(msg,ms){ const t=document.getElementById('room-toast'); if(!t)return; t.textContent=msg; t.classList.add('on'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('on'),ms||4500); }

  function boot(){
    const bootEl=document.getElementById('boot'); if(bootEl) bootEl.classList.add('hidden');  // no loading screen
    // arrived from the MAIN-domain landing with a freshly-built slayer → connect + play HERE (URL = play.arcdragon.xyz)
    const h=location.hash||'';
    if(h.indexOf('#new=')===0){
      try{
        const ncfg=JSON.parse(decodeURIComponent(escape(atob(h.slice(5)))));
        try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
        if(ncfg && ncfg.name && window.Character && Character.resume){ Character.resume(ncfg, enterWorld, showHome); return; }
      }catch(e){}
    }
    const s=loadSession();
    if(s && (s.wallet || s.guest)){ try{ enterWorld(s); return; }catch(e){} }   // refresh → resume, DON'T go home
    showHome();
  }
  function showHome(){
    if(window.Hero) Hero.show(()=>Character.open(enterWorld, showHome));
    else Character.open(enterWorld, showHome);
  }

  function profileObj(cfg){
    const w = window.Wallet ? Wallet.all() : {};
    return { cfg:cfg, coins:w.coins, acc:w.acc, pets:w.pets, equipAcc:w.equipAcc, pet:w.pet, played:w.played, kills:w.kills, dtries:w.dtries };
  }
  function autosave(cfg){
    if(cfg.guest || !cfg.wallet || !window.Net) return;
    Net.saveProfile(cfg.wallet, cfg.name, profileObj(cfg));
    const prev = Wallet.onChange; let t=null;
    Wallet.onChange = function(){ if(prev) prev(); clearTimeout(t); t=setTimeout(function(){ Net.saveProfile(cfg.wallet, cfg.name, profileObj(cfg)); }, 1500); };
  }

  function enterWorld(cfg){
    curCfg=cfg; saveSession(cfg);
    document.body.classList.add('in-game');
    ARCADE.setPlayer({name:cfg.name, wallet:cfg.wallet, guest:!!cfg.guest, referral:cfg.referral||null, airdrop:!!cfg.airdrop});
    const canvas=document.getElementById('world-canvas');
    World.init(canvas, cfg);
    World.start();
    document.getElementById('hud-name').textContent = cfg.name;
    document.getElementById('hud-online').textContent = (window.MMO? MMO.count():0) + 1;
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('crt-overlay').classList.remove('hidden');
    // global chat — guests can't chat
    if(window.CHAT){ CHAT.show(); if(CHAT.setLocked) CHAT.setLocked(!!cfg.guest); }
    // real multiplayer: broadcast presence + see other live players in the same zone
    if(window.MP) MP.start(cfg);
    // BLOCKY welcome (once per device) — guests get it too
    if(window.COACH) setTimeout(()=>COACH.start(false), 1100);
    // guest = view-only: show the CONNECT WALLET upgrade button + a hint
    const cb=document.getElementById('connect-btn');
    if(cb){ if(cfg.guest){ cb.style.display=''; cb.textContent='👻 CONNECT WALLET'; cb.onclick=connectInGame; } else cb.style.display='none'; }
    if(cfg.guest) setTimeout(()=>toast("👁 GUEST MODE — you can walk around. Tap 👻 CONNECT WALLET to play games, chat & earn $DRAGO.",6000), 1300);
    // HUD buttons
    const rb=document.getElementById('rank-btn'); if(rb) rb.onclick=()=>{ if(window.RANK) RANK.open(); };
    const gb=document.getElementById('guide-btn'); if(gb) gb.onclick=()=>{ if(window.GUIDE) GUIDE.open(); };
    const db=document.getElementById('docs-btn'); if(db) db.onclick=()=>{ if(window.DOCS) DOCS.open(); };
    const ab=document.getElementById('airdrop-btn'); if(ab) ab.onclick=()=>{ if(window.AIRDROP) AIRDROP.open(); };
    wireExit();
    autosave(cfg);
  }

  // EXIT to home — 2-step confirm so it isn't hit by accident; clears the session pointer
  function wireExit(){
    const xb=document.getElementById('exit-btn'); if(!xb) return;
    let armed=false, t=null;
    xb.textContent='⏏ EXIT'; xb.style.background='';
    xb.onclick=function(){
      if(!armed){ armed=true; xb.textContent='⏏ CONFIRM EXIT?'; xb.style.background='rgba(255,77,109,.2)';
        clearTimeout(t); t=setTimeout(()=>{ armed=false; xb.textContent='⏏ EXIT'; xb.style.background=''; }, 3000); return; }
      try{ if(window.MP) MP.stop(); }catch(e){}                       // leave the multiplayer plaza
      try{ localStorage.removeItem(SESS); }catch(e){}                 // forget the session → next boot goes home
      try{ if(window.solana && window.solana.disconnect) window.solana.disconnect(); }catch(e){}
      location.reload();   // clean reset → boot() finds no session → hero/home
    };
  }

  // guest → connect Phantom in-game to become a full player (play games, chat, earn)
  async function connectInGame(){
    const cb=document.getElementById('connect-btn');
    if(!(window.solana && window.solana.isPhantom)){ toast('👻 Phantom not found — install it at phantom.app to play.'); return; }
    if(cb){ cb.textContent='connecting…'; }
    try{
      const res=await window.solana.connect(); const pk=res.publicKey.toString();
      let player=null; try{ if(window.Net) player=await Net.getProfile(pk); }catch(e){}
      if(player && player.profile && player.profile.cfg){ if(window.Wallet) Wallet.loadData(player.profile); curCfg.referral=player.referral||null; curCfg.airdrop=!!player.airdrop; }
      curCfg.wallet=pk; curCfg.guest=false;
      ARCADE.setPlayer({name:curCfg.name, wallet:pk, guest:false, referral:curCfg.referral||null, airdrop:!!curCfg.airdrop});
      saveSession(curCfg);
      if(window.CHAT && CHAT.setLocked) CHAT.setLocked(false);
      if(cb) cb.style.display='none';
      autosave(curCfg);
      if(window.Sound&&Sound.coin) Sound.coin();
      toast("👻 Wallet connected — you're a PLAYER now! Play games, chat & earn $DRAGO. 🐲");
    }catch(e){ if(cb){ cb.textContent='👻 CONNECT WALLET'; } toast('connection rejected — approve it in Phantom.'); }
  }

  if(document.readyState==='loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

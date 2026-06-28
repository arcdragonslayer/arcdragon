/* ============================================================
   COACH — BLOCKY, a blocky cube character who slides in from the
   side to the centre and walks you through how to play + how to
   win (defeat the Dragon King, enter ARCDRAGON). Click NEXT.
   ============================================================ */
(function(){
  const KEY='arcdragon_coach_v4';
  let el=null, steps=[], idx=0, onClose=null;

  // BLOCKY — a cube-headed voxel guy (matches the game's blocky avatars)
  const BLOCKY =
   '<svg viewBox="0 0 90 112" width="100%" height="100%">'+
   '<rect x="30" y="86" width="11" height="24" rx="2" fill="#1b1140"/><rect x="49" y="86" width="11" height="24" rx="2" fill="#1b1140"/>'+   // legs
   '<rect x="22" y="52" width="46" height="38" rx="5" fill="#a14bff"/><rect x="22" y="52" width="11" height="38" rx="5" fill="#7a2fd0"/>'+   // body + shade
   '<rect x="13" y="56" width="9" height="22" rx="3" fill="#8fe1ff"/><rect x="68" y="56" width="9" height="22" rx="3" fill="#8fe1ff"/>'+     // arms
   '<rect x="20" y="8" width="50" height="46" rx="6" fill="#8fe1ff"/><rect x="20" y="8" width="11" height="46" rx="6" fill="#5bb8e6"/>'+     // head + shade
   '<rect class="b-eye" x="34" y="24" width="8" height="10" rx="1" fill="#0a0a14"/><rect class="b-eye" x="50" y="24" width="8" height="10" rx="1" fill="#0a0a14"/>'+ // eyes
   '<rect x="37" y="43" width="16" height="3" rx="1.5" fill="#ff2d95"/>'+                                                                    // mouth
   '<rect x="43" y="1" width="4" height="9" fill="#39ff14"/><circle cx="45" cy="1.5" r="3" fill="#39ff14"/>'+                                // antenna
   '</svg>';

  const DEFAULT=[
    "Hey slayer! I'm BLOCKY 🧊 — your guide. Let me show you how to play ARCDRAGON SLAYER!",
    'MOVE: hold W / A / S / D. Move your MOUSE to look & aim around.',
    'RUN: double-tap any direction. JUMP: press SPACE.',
    'ATTACK: CLICK to punch / shoot. Walk up to anything and press E to interact.',
    '🎯 YOUR MISSION: clear ALL 6 arcade machines to unlock the glowing RED GATE — then enter and SLAY THE DRAGON KING!',
    'Beat the Dragon King to win 50,000 $DRAGO, claim it to your wallet, and top the 🐉 DRAGON SLAYERS leaderboard. Go get it! ⚔️'
  ];

  function injectCSS(){
    if(document.getElementById('coach-css')) return;
    const s=document.createElement('style'); s.id='coach-css';
    s.textContent=
     '#coach{position:fixed;left:50%;top:50%;z-index:90;display:flex;align-items:center;gap:16px;'+
     'font-family:"Press Start 2P",monospace;max-width:min(720px,94vw);pointer-events:none;'+
     'transform:translate(calc(-50% - 130vw),-50%);transition:transform .6s cubic-bezier(.18,.9,.25,1);}'+   /* slides in from the SIDE to the CENTRE of the screen */
     '#coach.on{transform:translate(-50%,-50%);}'+
     '#coach .coach-portrait{width:104px;height:124px;flex:0 0 auto;filter:drop-shadow(0 0 13px #16f4d0);animation:coachBob 1.6s ease-in-out infinite;}'+
     '@keyframes coachBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}'+
     '#coach .b-eye{animation:coachBlink 3.4s infinite;}'+
     '@keyframes coachBlink{0%,93%,100%{opacity:1}96%{opacity:.12}}'+
     '#coach .coach-bubble{position:relative;background:rgba(6,2,18,.95);border:3px solid #16f4d0;border-radius:14px;padding:14px 16px;box-shadow:0 0 24px rgba(22,244,208,.5);pointer-events:auto;flex:1;min-width:0;}'+
     '#coach .coach-bubble:after{content:"";position:absolute;left:-13px;bottom:26px;border:9px solid transparent;border-right-color:#16f4d0;}'+
     '#coach .coach-name{color:#ff2d95;font-size:11px;margin-bottom:9px;text-shadow:0 0 6px #ff2d95;}'+
     '#coach .coach-text{color:#dff;font-size:12px;line-height:1.75;min-height:58px;}'+
     '#coach .coach-foot{display:flex;justify-content:space-between;align-items:center;margin-top:14px;gap:10px;}'+
     '#coach .coach-dots i{display:inline-block;width:9px;height:9px;border-radius:50%;background:#274;margin-right:5px;}'+
     '#coach .coach-dots i.on{background:#16f4d0;box-shadow:0 0 6px #16f4d0;}'+
     '#coach button{font-family:inherit;cursor:pointer;border-radius:7px;}'+
     '#coach .coach-next{background:#16f4d0;color:#04141a;border:none;font-size:11px;padding:9px 14px;box-shadow:0 0 10px rgba(22,244,208,.6);}'+
     '#coach .coach-skip{background:transparent;color:#88a;border:1px solid #445;font-size:8px;padding:8px 10px;margin-right:6px;}';
    document.head.appendChild(s);
  }

  function build(){
    injectCSS();
    el=document.createElement('div'); el.id='coach';
    el.innerHTML=
      '<div class="coach-portrait">'+BLOCKY+'</div>'+
      '<div class="coach-bubble">'+
        '<div class="coach-name">BLOCKY ✦ GUIDE</div>'+
        '<div class="coach-text" id="coach-text"></div>'+
        '<div class="coach-foot"><span class="coach-dots" id="coach-dots"></span>'+
        '<span><button class="coach-skip" id="coach-skip">Skip</button>'+
        '<button class="coach-next" id="coach-next">NEXT ▸</button></span></div>'+
      '</div>';
    document.body.appendChild(el);
    el.querySelector('#coach-next').onclick=next;
    el.querySelector('#coach-skip').onclick=finish;
  }
  function render(){
    const t=document.getElementById('coach-text'); if(t) t.textContent=steps[idx];
    let d=''; for(let i=0;i<steps.length;i++) d+='<i class="'+(i===idx?'on':'')+'"></i>';
    const dd=document.getElementById('coach-dots'); if(dd) dd.innerHTML=d;
    const nx=document.getElementById('coach-next'); if(nx) nx.textContent=(idx>=steps.length-1)?'PLAY! ✓':'NEXT ▸';
  }
  function next(){ idx++; if(idx>=steps.length){ finish(); return; } render(); }
  function finish(){ if(el) el.classList.remove('on'); try{localStorage.setItem(KEY,'1');}catch(e){} const f=onClose; onClose=null; if(f)f(); }
  function show(customSteps, cb){ if(!el) build(); steps=(customSteps&&customSteps.length)?customSteps:DEFAULT; idx=0; onClose=cb||null; render();
    const sk=document.getElementById('coach-skip'); if(sk) sk.style.display='';   // restore skip (celebrate hides it)
    requestAnimationFrame(()=>el.classList.add('on')); }
  function start(force, cb){ try{ if(!force && localStorage.getItem(KEY)){ if(cb)cb(); return; } }catch(e){} show(null, cb); }
  // BLOCKY pops in to CONGRATULATE with one message + a custom button (used on dragon win)
  function celebrate(text, btnLabel, cb){ if(!el) build(); steps=[text]; idx=0; onClose=cb||null; render();
    const nx=document.getElementById('coach-next'); if(nx) nx.textContent=btnLabel||'CLAIM →';
    const sk=document.getElementById('coach-skip'); if(sk) sk.style.display='none';   // no skip on a celebration
    requestAnimationFrame(()=>el.classList.add('on')); }

  window.COACH={ show, start, celebrate, DEFAULT };
})();

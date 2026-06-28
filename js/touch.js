/* ============================================================
   TOUCH — mobile / smartphone controls
   ------------------------------------------------------------
   Left thumb  = virtual joystick (move)         → synth W/A/S/D + arrow keys
   Drag screen = look / steer the camera         → World.steer()
   Right thumb = JUMP / ATTACK / E(interact)     → synth space / mouse / 'e'
   ⎋ = leave room or cabinet (Escape) · 💬 = toggle global chat
   Everything is driven through the SAME events the desktop game already
   listens to, so the world, arcade cabinets and the dragon battle all work.
   ============================================================ */
(function(){
  injectCSS();                                   // responsive layout (applies on any small screen)
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints||0) > 0;
  if(!isTouch) return;                           // desktop → no on-screen controls
  document.body.classList.add('touch');

  // ---- drive the engines via synthetic input ----
  function key(k, down){ try{ window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:k,bubbles:true})); }catch(e){} }
  const ARROW={w:'ArrowUp', s:'ArrowDown', a:'ArrowLeft', d:'ArrowRight'};
  const held={w:false,a:false,s:false,d:false};
  function setDir(d){ ['w','a','s','d'].forEach(k=>{
    const on=!!d[k];
    if(on && !held[k]){ held[k]=true;  key(k,true);  key(ARROW[k],true); }
    else if(!on && held[k]){ held[k]=false; key(k,false); key(ARROW[k],false); }
  }); }
  function clearDir(){ setDir({}); }
  function attack(down){ const c=document.getElementById('world-canvas');
    if(c){ try{ c.dispatchEvent(new MouseEvent(down?'mousedown':'mouseup',{button:0,bubbles:true,cancelable:true})); }catch(e){} } }

  // ---- build the on-screen controls ----
  const ui=document.createElement('div'); ui.id='tc-ui';
  ui.innerHTML=
    '<div id="tc-stick"><div id="tc-ring"></div><div id="tc-knob"></div></div>'+
    '<button id="tc-atk" class="tc-b atk" aria-label="attack">💥</button>'+
    '<button id="tc-jump" class="tc-b" aria-label="jump">⤴<i>JUMP</i></button>'+
    '<button id="tc-e" class="tc-b" aria-label="interact">✋<i>E</i></button>'+
    '<button id="tc-esc" class="tc-mini" aria-label="back">⎋</button>'+
    '<button id="tc-chat" class="tc-mini" aria-label="chat">💬</button>';
  document.body.appendChild(ui);

  // ---- joystick ----
  const stick=ui.querySelector('#tc-stick'), knob=ui.querySelector('#tc-knob');
  let sid=null, cx=0, cy=0; const R=52;
  function knobAt(x,y){ let dx=x-cx, dy=y-cy; const d=Math.hypot(dx,dy)||1; if(d>R){ dx=dx/d*R; dy=dy/d*R; }
    knob.style.transform='translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px))';
    const th=R*0.33; setDir({ w:dy<-th, s:dy>th, a:dx<-th, d:dx>th }); }
  stick.addEventListener('touchstart',e=>{ e.preventDefault(); const t=e.changedTouches[0]; sid=t.identifier;
    const r=stick.getBoundingClientRect(); cx=r.left+r.width/2; cy=r.top+r.height/2; knobAt(t.clientX,t.clientY); },{passive:false});
  stick.addEventListener('touchmove',e=>{ e.preventDefault(); for(const t of e.changedTouches) if(t.identifier===sid) knobAt(t.clientX,t.clientY); },{passive:false});
  const sEnd=e=>{ for(const t of e.changedTouches) if(t.identifier===sid){ sid=null; knob.style.transform='translate(-50%,-50%)'; clearDir(); } };
  stick.addEventListener('touchend',sEnd); stick.addEventListener('touchcancel',sEnd);

  // ---- action buttons (hold) ----
  function hold(el, dn, up){ if(!el)return;
    el.addEventListener('touchstart',e=>{ e.preventDefault(); el.classList.add('press'); dn&&dn(); },{passive:false});
    const u=e=>{ if(e)e.preventDefault(); el.classList.remove('press'); up&&up(); };
    el.addEventListener('touchend',u); el.addEventListener('touchcancel',u);
  }
  hold(ui.querySelector('#tc-jump'), ()=>key(' ',true),  ()=>key(' ',false));
  hold(ui.querySelector('#tc-atk'),  ()=>attack(true),   ()=>attack(false));
  hold(ui.querySelector('#tc-e'),    ()=>{ key('e',true); }, ()=>key('e',false));
  function tap(el, fn){ if(!el)return; el.addEventListener('touchstart',e=>{ e.preventDefault(); el.classList.add('press'); fn(); setTimeout(()=>el.classList.remove('press'),120); },{passive:false}); }
  tap(ui.querySelector('#tc-esc'), ()=>{ key('Escape',true); setTimeout(()=>key('Escape',false),40); });
  tap(ui.querySelector('#tc-chat'),()=>{ document.body.classList.toggle('chat-open'); });

  // ---- look / steer: drag anywhere on the 3D view ----
  const cv=document.getElementById('world-canvas');
  let lid=null, lx=0;
  if(cv){
    cv.addEventListener('touchstart',e=>{ if(lid!==null)return; const t=e.changedTouches[0]; lid=t.identifier; lx=t.clientX; },{passive:true});
    cv.addEventListener('touchmove',e=>{ for(const t of e.changedTouches){ if(t.identifier===lid){ const dx=t.clientX-lx; lx=t.clientX; if(window.World&&World.steer) World.steer(dx); } } },{passive:false});
    const lEnd=e=>{ for(const t of e.changedTouches) if(t.identifier===lid) lid=null; };
    cv.addEventListener('touchend',lEnd); cv.addEventListener('touchcancel',lEnd);
  }

  function injectCSS(){
    if(document.getElementById('touch-css')) return;
    const s=document.createElement('style'); s.id='touch-css';
    s.textContent=
    /* ---- on-screen controls (only while actually in the game) ---- */
    '#tc-ui{position:fixed;inset:0;z-index:30;pointer-events:none;display:none;}'+
    'body.touch.in-game #tc-ui{display:block;}'+
    'body.touch.arcade-on #tc-ui{z-index:120;}'+               /* lift above the cabinet overlay so you can play it */
    '#tc-ui>*{pointer-events:auto;}'+
    '#tc-stick{position:absolute;left:22px;bottom:26px;width:128px;height:128px;border-radius:50%;'+
      'background:radial-gradient(circle,rgba(22,244,208,.10),rgba(8,2,22,.42));border:2px solid rgba(22,244,208,.5);'+
      'box-shadow:0 0 16px rgba(22,244,208,.35),inset 0 0 18px rgba(0,0,0,.4);touch-action:none;}'+
    '#tc-knob{position:absolute;left:50%;top:50%;width:58px;height:58px;border-radius:50%;transform:translate(-50%,-50%);'+
      'background:radial-gradient(circle,#16f4d0,#0a8f7d);border:2px solid #bafcff;box-shadow:0 0 14px rgba(22,244,208,.8);}'+
    '.tc-b{position:absolute;border:none;border-radius:50%;font-family:inherit;color:#fff;'+
      'display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;'+
      'box-shadow:0 4px 14px rgba(0,0,0,.5);touch-action:none;font-size:26px;user-select:none;}'+
    '.tc-b i{font-style:normal;font-size:8px;font-family:"Press Start 2P",monospace;margin-top:3px;letter-spacing:1px;opacity:.92;}'+
    '.tc-b.press{filter:brightness(1.35);transform:scale(.94);}'+
    '#tc-atk{right:24px;bottom:34px;width:90px;height:90px;background:radial-gradient(circle,#ff5a3c,#b41b11);border:2px solid #ffd0c5;font-size:34px;}'+
    '#tc-jump{right:124px;bottom:52px;width:66px;height:66px;background:radial-gradient(circle,#9b6bff,#5a2fd0);border:2px solid #d9c9ff;}'+
    '#tc-e{right:54px;bottom:128px;width:64px;height:64px;background:radial-gradient(circle,#39ff14,#1f9e0a);border:2px solid #cfffc0;color:#06210a;}'+
    '.tc-mini{position:absolute;top:90px;border:2px solid rgba(255,255,255,.4);background:rgba(8,2,22,.6);color:#fff;'+
      'width:44px;height:44px;border-radius:12px;font-size:18px;font-family:inherit;box-shadow:0 2px 8px rgba(0,0,0,.5);touch-action:none;}'+
    '.tc-mini.press{filter:brightness(1.4);}'+
    '#tc-esc{left:12px;}#tc-chat{left:64px;}'+
    /* ---- mobile HUD tidy: hide keyboard hint + minimap, toggle chat ---- */
    'body.touch #hint{display:none !important;}'+
    'body.touch #minimap{display:none !important;}'+
    'body.touch #av-chat{display:none;}'+
    'body.touch.chat-open #av-chat{display:flex;left:8px;top:138px;bottom:auto;width:min(74vw,300px);height:42vh;max-height:280px;z-index:35;}'+
    /* ---- responsive layout (any narrow screen) ---- */
    '@media (max-width:760px){'+
      '#hud .topbar{font-size:7px;gap:6px;padding:6px 8px;}'+
      '.hud-btns{top:64px;right:8px;gap:6px;}'+
      '.hud-btn{font-size:8px;padding:8px 9px;}'+
      '.hero-chips{flex-wrap:wrap;gap:6px;justify-content:center;}'+
      '#creation .panel{padding:16px 12px;max-height:94vh;overflow-y:auto;}'+
      '#creation .body{flex-direction:column;align-items:center;gap:10px;}'+
      '#preview-wrap{width:210px;height:230px;}'+
      '#controls{width:100%;max-width:360px;}'+
      '.lm-card,.cm-card{width:92vw;}'+
      '#docs .dpanel{width:94vw;padding:18px 14px;}'+
    '}';
    document.head.appendChild(s);
  }
})();

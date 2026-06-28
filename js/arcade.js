/* ============================================================
   ARCADE — game registry + CRT overlay manager
   ------------------------------------------------------------
   GAME MODULE CONTRACT — each js/games/*.js calls:

     ARCADE.registerGame({
       id:    'serpent',                 // unique
       title: 'SERPENT',
       desc:  'Eat. Grow. Survive.',     // shown on start card
       color: '#39ff14',                 // cabinet neon color
       howto: 'Arrow keys / WASD to steer',
       start(host){
         // host = {
         //   canvas, ctx,            // 640 x 480 internal canvas
         //   width:640, height:480,
         //   setScore(n),            // live score -> scorebar
         //   gameOver(finalScore),   // call exactly once when the run ends
         //   playerName,             // current player's name (for name entry)
         // }
         // Run your own requestAnimationFrame loop + key listeners.
         // RETURN: { stop() }  -> host calls it to force-cleanup
         //         (remove listeners, cancel RAF) on ESC / exit / replay.
         return { stop(){...} };
       }
     });
   ============================================================ */
(function(){
  const W = 640, H = 480;
  const games = {};
  const order = [];
  // safe SFX wrapper handed to cabinet games (no-op if Sound not ready/muted)
  const SFX = ['coin','hit','shoot','clear','over','powerup','select','blip'].reduce(function(o,k){
    o[k]=function(){ if(window.Sound&&Sound[k])Sound[k](); }; return o; }, {});
  let overlay, marquee, canvas, ctx, scoreEl, bestEl, startCard, goPanel, frame;
  let activeId = null, instance = null, running = false;
  let lastScore = 0;

  function el(tag, cls, html){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(html!=null) e.innerHTML = html;
    return e;
  }

  function buildDOM(){
    overlay = el('div','overlay'); overlay.id='game-overlay';
    overlay.innerHTML = `
      <div class="synth-bg"><div class="sun"></div><div class="floor"></div></div>
      <div class="cab">
        <div class="marquee" id="g-marquee">ARCADE</div>
        <div class="screen-frame" id="g-frame">
          <button class="btn ghost exit-x" id="g-exit" style="padding:5px 9px;font-size:11px;">✕</button>
          <canvas id="game-canvas" width="${W}" height="${H}"></canvas>
          <div id="start-card">
            <div class="t" id="sc-title">GAME</div>
            <div class="d" id="sc-desc"></div>
            <div class="how" id="sc-how"></div>
            <div class="best" id="sc-best"></div>
            <button class="btn primary" id="sc-start" style="min-width:200px;">▶ INSERT COIN</button>
          </div>
          <div id="go-panel">
            <h2>GAME OVER</h2>
            <div class="final" id="go-final">SCORE 0</div>
            <div class="newhi hidden" id="go-newhi">★ NEW HIGH SCORE ★</div>
            <div id="go-namewrap" class="hidden" style="margin-bottom:14px;">
              <input id="go-name" maxlength="12" style="width:200px;background:rgba(0,0,0,.5);border:2px solid var(--neon-green);border-radius:6px;color:#fff;font-family:var(--font-pixel);font-size:11px;padding:8px;text-align:center;text-transform:uppercase;">
              <button class="btn primary" id="go-save" style="margin-top:8px;width:200px;padding:8px;">SAVE SCORE</button>
            </div>
            <div class="lb-table" id="go-lb"></div>
            <div class="btn-row" style="width:300px;max-width:80%;">
              <button class="btn ghost" id="go-again">↻ PLAY AGAIN</button>
              <button class="btn ghost" id="go-exit">⏏ EXIT</button>
            </div>
          </div>
        </div>
        <div class="scorebar">
          <div><span class="lbl">SCORE </span><span class="v" id="g-score">0</span></div>
          <div><span class="lbl">BEST </span><span class="v" id="g-best">0</span></div>
        </div>
        <div class="ctrlhint" id="g-hint">ESC to leave cabinet</div>
      </div>`;
    document.body.appendChild(overlay);

    marquee  = overlay.querySelector('#g-marquee');
    canvas   = overlay.querySelector('#game-canvas');
    ctx      = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    scoreEl  = overlay.querySelector('#g-score');
    bestEl   = overlay.querySelector('#g-best');
    startCard= overlay.querySelector('#start-card');
    goPanel  = overlay.querySelector('#go-panel');
    frame    = overlay.querySelector('#g-frame');

    overlay.querySelector('#g-exit').onclick   = close;
    overlay.querySelector('#go-exit').onclick  = close;
    overlay.querySelector('#sc-start').onclick = beginRun;
    overlay.querySelector('#go-again').onclick = ()=>{ goPanel.classList.remove('on'); showStartCard(); };
    overlay.querySelector('#go-save').onclick  = saveScore;
  }

  function registerGame(def){
    if(games[def.id]) return;
    games[def.id] = def;
    order.push(def.id);
  }

  function showStartCard(){
    const def = games[activeId];
    overlay.querySelector('#sc-title').textContent = def.title;
    overlay.querySelector('#sc-desc').textContent  = def.desc||'';
    overlay.querySelector('#sc-how').innerHTML      = (def.howto||'') + '<br>ESC = exit';
    overlay.querySelector('#sc-best').textContent   = 'BEST: ' + Leaderboard.best(def.id);
    clearCanvas();
    startCard.classList.add('on');
  }

  function open(id){
    if(ARCADE.isOpen) return;             // guard against double-open
    if(ARCADE.player && ARCADE.player.guest) return;   // guests can't play games
    if(!games[id]){ console.warn('no game', id); return; }
    activeId = id;
    const def = games[id];
    frame.style.setProperty('--cab-color', def.color||'#16f4d0');
    overlay.style.setProperty('--cab-color', def.color||'#16f4d0');
    marquee.textContent = def.title;
    marquee.style.color = '#fff';
    scoreEl.textContent = '0';
    bestEl.textContent  = Leaderboard.best(id);
    goPanel.classList.remove('on');
    overlay.classList.add('on');
    ARCADE.isOpen = true;
    document.body.classList.add('arcade-on');   // mobile: lift touch controls above the cabinet
    showStartCard();
  }

  function beginRun(){
    const def = games[activeId];
    if(window.Wallet&&Wallet.markPlayed) Wallet.markPlayed(activeId);   // arcade progress → unlocks the dragon's lair
    startCard.classList.remove('on');
    goPanel.classList.remove('on');
    lastScore = 0;
    scoreEl.textContent = '0';
    clearCanvas();
    running = true;
    SFX.coin();   // ▶ insert coin!
    const host = {
      canvas, ctx, width:W, height:H, sfx: SFX,
      playerName: (ARCADE.player && ARCADE.player.name) || 'YOU',
      setScore(n){ lastScore = n|0; scoreEl.textContent = lastScore; },
      gameOver(finalScore){ endRun(finalScore); },
    };
    try{ instance = def.start(host); }
    catch(e){ console.error('game start error', e); endRun(0); }
  }

  function endRun(finalScore){
    if(!running) return;
    running = false;
    if(typeof finalScore==='number') lastScore = finalScore|0;
    if(instance && instance.stop){ try{ instance.stop(); }catch(e){} }
    instance = null;
    SFX.over();
    // coin reward
    let coins = 0;
    if(window.Wallet){ coins = Math.max(20, Math.min(2000, Math.floor(lastScore/2)+20)); Wallet.add(coins); }
    if(coins>0) setTimeout(SFX.coin, 220);
    // show game-over
    overlay.querySelector('#go-final').innerHTML = 'SCORE ' + lastScore +
      (coins?` &nbsp;<span style="color:var(--neon-yellow)">+${coins} DRAGO</span>`:'');
    const qualifies = Leaderboard.qualifies(activeId, lastScore);
    const nameWrap = overlay.querySelector('#go-namewrap');
    const newhi    = overlay.querySelector('#go-newhi');
    if(qualifies){
      setTimeout(SFX.clear, 420);   // ★ new high score fanfare
      newhi.classList.remove('hidden');
      nameWrap.classList.remove('hidden');
      const inp = overlay.querySelector('#go-name');
      inp.value = host_playerName();
      renderLB(null);
      setTimeout(()=>inp.focus(),60);
    }else{
      newhi.classList.add('hidden');
      nameWrap.classList.add('hidden');
      renderLB(null);
    }
    goPanel.classList.add('on');
  }

  function host_playerName(){ return (ARCADE.player && ARCADE.player.name) || 'YOU'; }

  function saveScore(){
    const inp = overlay.querySelector('#go-name');
    const name = (inp.value||host_playerName());
    const rank = Leaderboard.add(activeId, name, lastScore);
    overlay.querySelector('#go-namewrap').classList.add('hidden');
    overlay.querySelector('#go-newhi').classList.add('hidden');
    bestEl.textContent = Leaderboard.best(activeId);
    renderLB(rank);
    if(ARCADE.onScoreboardChange) ARCADE.onScoreboardChange(activeId);
  }

  function renderLB(myRank){
    const lb = Leaderboard.list(activeId);
    const rows = lb.map((e,i)=>{
      const me = (myRank && i+1===myRank) ? ' me' : (e.justme?' me':'');
      return `<div class="row${me}"><span class="rank">${i+1}.</span><span class="nm">${esc(e.name)}</span><span class="sc">${e.score}</span></div>`;
    }).join('');
    overlay.querySelector('#go-lb').innerHTML = rows || '<div class="row"><span class="nm">no scores yet</span></div>';
  }
  function esc(s){ return (s+'').replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])); }

  function close(){
    if(instance && instance.stop){ try{ instance.stop(); }catch(e){} }
    instance = null; running = false;
    overlay.classList.remove('on');
    startCard.classList.remove('on');
    goPanel.classList.remove('on');
    ARCADE.isOpen = false;
    document.body.classList.remove('arcade-on');
    if(ARCADE.onClose) ARCADE.onClose();
  }

  function clearCanvas(){ ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H); }

  // global key handling while overlay open
  window.addEventListener('keydown', function(e){
    if(!ARCADE.isOpen) return;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
    if(e.key==='Escape'){ close(); return; }
    // start card: any key (or Enter/Space) begins
    if(startCard.classList.contains('on') && !goPanel.classList.contains('on')){
      if(e.key==='Enter'||e.key===' '){ e.preventDefault(); beginRun(); }
    }
  }, true);

  window.ARCADE = {
    isOpen:false, player:null,
    registerGame, open, close,
    list(){ return order.map(id=>games[id]); },
    get(id){ return games[id]; },
    setPlayer(p){ this.player = p; },
    onClose:null, onScoreboardChange:null,
    _init: buildDOM,
  };
  // build DOM when script loads (body exists because scripts at end)
  if(document.body) buildDOM();
  else window.addEventListener('DOMContentLoaded', buildDOM);
})();

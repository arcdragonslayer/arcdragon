/* ============================================================
   GUIDE — How To Play overlay
   ============================================================ */
(function(){
  let el;
  function build(){
    el=document.createElement('div'); el.className='overlay'; el.id='guide';
    el.innerHTML=`
      <div class="synth-bg"><div class="sun"></div><div class="floor"></div></div>
      <div class="gpanel">
        <h2>❓ HOW TO PLAY — ARCDRAGON SLAYER</h2>
        <div class="gsec">▸ MOVE AROUND</div>
        <div class="grow"><div class="gk">WASD / Arrows</div><div>walk your slayer around the worlds</div></div>
        <div class="grow"><div class="gk">Mouse / Trackpad</div><div>steer the camera — point where you want to face (movement is angled, not stiff)</div></div>
        <div class="grow"><div class="gk">Double-tap W</div><div>RUN / sprint forward</div></div>
        <div class="grow"><div class="gk">SPACE</div><div>JUMP</div></div>
        <div class="grow"><div class="gk">CLICK</div><div>PUNCH (unarmed) · SHOOT / SWING / CAST (when a world hands you a tool)</div></div>
        <div class="grow"><div class="gk">E</div><div>interact — play a cabinet, enter a door, open a shop, cast a line, perform</div></div>
        <div class="grow"><div class="gk">ESC</div><div>leave a cabinet / world back to the plaza</div></div>
        <div class="gsec">▸ EARN &amp; SPEND <span class="cpunk-coin"></span> DRAGO</div>
        <div class="grow"><div class="gk">Win games</div><div>every cabinet, arena kill, performance, dungeon loot &amp; fish earns <b>DRAGO</b></div></div>
        <div class="grow"><div class="gk">🛍 / 🐾 Shops</div><div>spend DRAGO on accessories &amp; pets (your pet follows you everywhere)</div></div>
        <div class="grow"><div class="gk">🏆 Ranks</div><div>every game &amp; world has a named high-score leaderboard</div></div>
        <div class="gsec">▸ THE WORLDS (doors + portal off the plaza)</div>
        <div class="grow"><div class="gk">6 Cabinets</div><div>SERPENT · PADDLE WAR · BLOCKFALL · STAR INVADERS · CHOMP · KONG CLIMB</div></div>
        <div class="grow"><div class="gk">🎤 NEON STAGE</div><div>walk up &amp; PERFORM — hit the arrow keys to the beat</div></div>
        <div class="grow"><div class="gk">🔫 MONSTER ARENA</div><div>click to blast monster waves &amp; the Monster King boss</div></div>
        <div class="grow"><div class="gk">🗝️ CO-OP DUNGEON</div><div>click to swing, loot chests, dive deeper</div></div>
        <div class="grow"><div class="gk">🎁 PRIZE VAULT</div><div>claw machine — spend DRAGO to win rare pets / gear</div></div>
        <div class="grow"><div class="gk">🎣 FISHING COVE</div><div>you hold a rod — press <b>SPACE</b> to cast, <b>SPACE</b> again on a bite to reel. Finish fishing missions for DRAGO</div></div>
        <button class="btn primary gclose" id="guide-close" style="min-width:200px;">GOT IT ▶</button>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#guide-close').onclick=close;
    window.addEventListener('keydown',e=>{ if(G.isOpen&&e.key==='Escape'){e.preventDefault();close();} },true);
  }
  function open(){ if(!el)build(); el.classList.add('on'); G.isOpen=true; if(window.World)World.pause&&World.pause(); }
  function close(){ if(el)el.classList.remove('on'); G.isOpen=false; if(window.World)World.resume&&World.resume(); }
  const G={ isOpen:false, open, close };
  window.GUIDE=G;
})();

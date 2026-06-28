/* ============================================================
   DOCS — ARCDRAGON SLAYER documentation / litepaper overlay
   ============================================================ */
(function(){
  let el;
  function css(){
    if(document.getElementById('docs-style')) return;
    const s=document.createElement('style'); s.id='docs-style';
    s.textContent=`
    #docs{z-index:85;}
    #docs .dpanel{position:relative;z-index:2;width:min(760px,94vw);max-height:90vh;overflow-y:auto;
      background:rgba(8,2,22,.95);border:3px solid var(--neon-purple);border-radius:16px;padding:26px 28px;
      box-shadow:0 0 40px rgba(161,75,255,.45);}
    #docs .dx{position:sticky;top:-26px;float:right;margin:-10px -8px 0 0;}
    #docs h1{font-size:24px;color:#fff;text-shadow:0 0 12px var(--neon-cyan),0 0 26px var(--neon-pink);letter-spacing:2px;}
    #docs h1 span{color:var(--neon-pink);}
    #docs .lead{font-size:10px;color:var(--neon-cyan);margin:6px 0 18px;line-height:1.8;}
    #docs h2{font-size:12px;color:var(--neon-yellow);margin:20px 0 8px;border-bottom:1px dotted rgba(161,75,255,.45);padding-bottom:6px;}
    #docs p,#docs li{font-size:10px;color:#e6ddff;line-height:1.95;}
    #docs ul{margin:4px 0 4px 16px;}
    #docs .tok{display:grid;grid-template-columns:1fr auto;gap:6px 14px;font-size:10px;margin:6px 0;}
    #docs .tok .k{color:var(--neon-cyan);} #docs .tok .v{color:#fff;text-align:right;}
    #docs .bars{margin:8px 0;}
    #docs .bar{display:flex;align-items:center;gap:8px;font-size:9px;margin:4px 0;color:#e6ddff;}
    #docs .bar .fill{height:12px;border-radius:6px;background:linear-gradient(90deg,var(--neon-pink),var(--neon-purple));}
    #docs .road{font-size:10px;color:#e6ddff;line-height:1.9;}
    #docs .road b{color:var(--neon-green);}
    #docs .dlinks{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;}
    #docs .dlinks a{color:var(--neon-cyan);font-size:9px;border:2px solid var(--neon-cyan);border-radius:8px;padding:7px 12px;text-decoration:none;}
    #docs .disc{font-size:8px;color:#9a8fc4;line-height:1.8;margin-top:18px;border-top:1px dotted rgba(161,75,255,.4);padding-top:12px;}
    #docs .warn{border:2px solid #ff2a08;background:rgba(60,8,2,.42);border-radius:12px;padding:15px 17px;margin:16px 0 6px;box-shadow:0 0 20px rgba(255,42,8,.4);animation:warnPulse 2.2s ease-in-out infinite;}
    @keyframes warnPulse{0%,100%{box-shadow:0 0 16px rgba(255,42,8,.32);}50%{box-shadow:0 0 26px rgba(255,42,8,.6);}}
    #docs .warn h2{color:#ff7a1a;border:none;margin:0 0 9px;font-size:13px;text-shadow:0 0 8px #ff2a08;}
    #docs .warn p,#docs .warn li{color:#ffd9cf;}
    #docs .warn b{color:#fff;}
    #docs .warn .ok{color:#39ff14;font-weight:bold;text-shadow:0 0 6px #39ff14;}
    #docs .warn .secret{color:#ffe14d;font-weight:bold;text-shadow:0 0 7px #ffe14d;}`;
    document.head.appendChild(s);
  }
  function build(){
    css();
    const B=window.BRAND;
    el=document.createElement('div'); el.className='overlay'; el.id='docs';
    el.innerHTML=`
      <div class="synth-bg"><div class="sun"></div><div class="floor"></div></div>
      <div class="dpanel">
        <button class="btn ghost dx" id="docs-x" style="padding:5px 9px;font-size:11px;">✕</button>
        <h1>ARC<span>DRAGON</span> SLAYER <span style="font-size:12px;color:var(--neon-cyan)">— LITEPAPER</span></h1>
        <div class="lead">${B.tagline} · ${B.ticker} on ${B.network}.</div>

        <div class="warn">
          <h2>🚨 SECURITY WARNING — READ THIS (DON'T GET SCAMMED)</h2>
          <p>The <b>REAL $DRAGO contract address (CA)</b> will be announced ONLY on our official <b>X.com</b>, <b>Telegram</b>, and <b>this website</b>. A CA from ANY other source is a <b>SCAM / FAKE</b> — do not buy it.</p>
          <ul>
            <li><span class="ok">✅ NO snipers</span> — no insider sniping at launch.</li>
            <li><span class="ok">✅ NO bundlers</span> — no bundled / insider wallets.</li>
            <li><span class="ok">✅ NO rug</span> — we are here to build, not to rug. Liquidity stays.</li>
          </ul>
          <p>👉 <b>Watch our X.com constantly</b> for official updates so you are never tricked by impostors. If it's not posted on our official X / Telegram / website — it's FAKE.</p>
          <p>🐉 <span class="secret">SECRET REWARD:</span> the exact <b>LAUNCH TIME</b> of $DRAGO <b>+ a bonus token reward</b> are revealed ONLY to players who <b>DEFEAT the KING DRAGON</b>. Beat the boss to unlock them — that's the only place you'll get the official launch hour.</p>
        </div>

        <h2>▸ OVERVIEW</h2>
        <p>ARCDRAGON SLAYER is a walkable neon-slayer arcade OASIS — a single 3D voxel world that bundles a hub plaza, 6 classic arcade cabinets, and 5 explorable mini-worlds. Connect a Phantom wallet, build your slayer, and play to earn <b style="color:#ffe14d">${B.coin}</b>. It runs fully in the browser (Three.js), no install.</p>

        <h2>▸ THE WORLDS</h2>
        <ul>
          <li><b style="color:#fff">6 cabinets:</b> SERPENT, PADDLE WAR, BLOCKFALL, STAR INVADERS, CHOMP, KONG CLIMB — each with a named high-score board.</li>
          <li>🎤 <b style="color:#fff">NEON STAGE</b> — perform a rhythm show for applause.</li>
          <li>🔫 <b style="color:#fff">MONSTER ARENA</b> — survive waves &amp; the Monster King.</li>
          <li>🗝️ <b style="color:#fff">CO-OP DUNGEON</b> — fight, loot chests, descend.</li>
          <li>🎁 <b style="color:#fff">PRIZE VAULT</b> — claw machine for rare pets/gear.</li>
          <li>🎣 <b style="color:#fff">FISHING COVE</b> — cast &amp; reel fish for DRAGO missions.</li>
        </ul>

        <h2>▸ $DRAGO TOKEN</h2>
        <div class="tok">
          <span class="k">Ticker</span><span class="v">${B.ticker}</span>
          <span class="k">Network</span><span class="v">${B.network}</span>
          <span class="k">Contract</span>${(B.ca && B.ca!=='COMING SOON') ? `<span class="v" onclick="copyCA(event)" title="Click to copy CA" style="cursor:pointer;">${B.ca} <span class="cc">📋</span></span>` : `<span class="v">${B.ca}</span>`}
          <span class="k">Launch</span><span class="v">${B.launch}</span>
          <span class="k">Supply</span><span class="v">1,000,000,000</span>
          <span class="k">Utility</span><span class="v">earn by playing · spend on pets &amp; gear</span>
        </div>

        <h2>▸ TOKENOMICS <span style="color:#9a8fc4;font-size:8px">(indicative · TBA)</span></h2>
        <div class="bars">
          <div class="bar"><div class="fill" style="width:80%"></div>80% Fair launch &amp; liquidity</div>
          <div class="bar"><div class="fill" style="width:12%"></div>12% Play-to-earn &amp; airdrop pool</div>
          <div class="bar"><div class="fill" style="width:8%"></div>8% Team &amp; development</div>
        </div>

        <h2>▸ HOW TO EARN DRAGO</h2>
        <ul>
          <li>Beat cabinet high scores — bigger score, more DRAGO.</li>
          <li>Clear MONSTER ARENA waves &amp; the boss.</li>
          <li>Nail NEON STAGE performances (applause → DRAGO).</li>
          <li>Loot the CO-OP DUNGEON &amp; win the PRIZE VAULT claw.</li>
          <li>Finish FISHING COVE missions (catch fish for DRAGO).</li>
        </ul>

        <h2>▸ ROADMAP</h2>
        <div class="road">
          <b>Phase 1 — LIVE:</b> playable arcade, 6 cabinets + 5 worlds, shops, pets, leaderboards, in-game DRAGO.<br>
          <b>Phase 2:</b> $DRAGO token launch on pump.fun + hero countdown.<br>
          <b>Phase 3:</b> on-chain DRAGO claim/airdrop + real multiplayer (shared plaza &amp; chat).<br>
          <b>Phase 4:</b> mobile/touch controls + new worlds &amp; seasonal events.
        </div>

        <h2>▸ LINKS</h2>
        <div class="dlinks">
          <a href="${B.socials.x}" target="_blank" rel="noopener">X / TWITTER</a>
          <a href="${B.socials.tg}" target="_blank" rel="noopener">TELEGRAM</a>
          <a href="${B.socials.gh}" target="_blank" rel="noopener">GITHUB</a>
          <a href="https://pump.fun" target="_blank" rel="noopener">BUY ${B.ticker}</a>
        </div>

        <div class="disc">DISCLAIMER: ${B.coin} is a community memecoin for entertainment. Nothing here is financial advice. In-game DRAGO is an off-chain score until the on-chain token launches; tokenomics are indicative and subject to change.</div>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#docs-x').onclick=close;
    window.addEventListener('keydown',e=>{ if(D.isOpen&&e.key==='Escape'){e.preventDefault();close();} },true);
  }
  function open(){ if(!el)build(); el.classList.add('on'); D.isOpen=true; if(window.World&&World.scene&&World.pause)try{World.pause();}catch(e){} }
  function close(){ if(el)el.classList.remove('on'); D.isOpen=false; if(window.World&&World.scene&&World.resume)try{World.resume();}catch(e){} }
  const D={ isOpen:false, open, close };
  window.DOCS=D;
})();

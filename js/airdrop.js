/* ============================================================
   AIRDROP — $DRAGO airdrop registration + 1 referral code per wallet
   ============================================================ */
(function(){
  let el;
  function css(){
    if(document.getElementById('ad-style')) return;
    const s=document.createElement('style'); s.id='ad-style';
    s.textContent=`
    #airdrop{z-index:86;}
    #airdrop .ad-card{position:relative;z-index:2;width:min(460px,94vw);text-align:center;
      background:rgba(8,2,22,.96);border:3px solid var(--neon-green);border-radius:18px;padding:26px 24px;
      box-shadow:0 0 40px rgba(57,255,20,.45);}
    #airdrop .ad-x{position:absolute;top:10px;right:10px;padding:5px 9px;font-size:11px;}
    #airdrop h2{font-size:20px;color:#fff;text-shadow:0 0 12px var(--neon-green);letter-spacing:2px;margin-bottom:6px;}
    #airdrop .ad-sub{font-size:10px;color:#cdbff5;line-height:1.8;margin-bottom:16px;}
    #airdrop .ad-w{font-size:9px;color:var(--neon-cyan);margin-bottom:14px;word-break:break-all;}
    #airdrop input{width:100%;background:rgba(0,0,0,.5);border:2px solid var(--neon-purple);border-radius:8px;
      color:#fff;font-family:var(--font-pixel);font-size:10px;padding:9px;margin:6px 0;outline:none;}
    #airdrop .ad-code{font-family:var(--font-pixel);font-size:16px;color:var(--neon-yellow);
      text-shadow:0 0 10px var(--neon-yellow);background:rgba(255,225,77,.08);border:2px dashed var(--neon-yellow);
      border-radius:8px;padding:12px;margin:10px 0;letter-spacing:2px;}
    #airdrop .ad-note{font-size:8px;color:#9a8fc4;line-height:1.7;margin-top:12px;}
    #airdrop .ad-ok{color:var(--neon-green);font-size:11px;margin-bottom:8px;}`;
    document.head.appendChild(s);
  }
  function build(){ css(); el=document.createElement('div'); el.className='overlay'; el.id='airdrop';
    document.body.appendChild(el);
    window.addEventListener('keydown',e=>{ if(A.isOpen&&e.key==='Escape'){e.preventDefault();close();} },true);
  }
  function render(){
    const B=window.BRAND||{}; const p=(window.ARCADE&&ARCADE.player)||{};
    const bal=((window.Wallet?Wallet.coins():0)|0).toLocaleString();
    const kills=(window.Wallet&&Wallet.kills)?Wallet.kills():0;
    const slayer=kills?`<div class="ad-ok">🐉 DRAGON SLAYER ×${kills}</div>`:'';
    let inner='';
    if(!p.wallet || p.guest){
      inner=`<button class="btn ghost ad-x" id="ad-x">✕</button>
        <h2>🪂 $DRAGO AIRDROP</h2>
        <div class="ad-sub">The $DRAGO airdrop is for <b style="color:#fff">Phantom-connected</b> slayers only.<br>
        Go back to <b>HOME → CREATE</b> and <b>👻 CONNECT PHANTOM</b> to join.</div>
        <div class="ad-note">Airdrop opens <b style="color:#ffe14d">6 HOURS after launch</b> (${B.launch||'TBA'}).</div>`;
    } else if(p.airdrop && p.referral){
      inner=`<button class="btn ghost ad-x" id="ad-x">✕</button>
        <h2>🪂 CLAIM QUEUED!</h2>
        ${slayer}
        <div class="ad-ok">✅ ${bal} $DRAGO queued to your wallet</div>
        <div class="ad-w">👻 ${p.wallet.slice(0,6)}…${p.wallet.slice(-6)}</div>
        <div class="ad-sub">Your referral code (share it — invite slayers):</div>
        <div class="ad-code" id="ad-code">${p.referral}</div>
        <button class="btn ghost" id="ad-copy" style="min-width:200px;">📋 COPY CODE</button>
        <div class="ad-note">1 referral code per wallet. Your total $DRAGO (dragon + arcade) lands in your Phantom <b style="color:#ffe14d">6 HOURS after launch</b> (${B.launch||'TBA'}). Keep slaying to climb the leaderboard!</div>`;
    } else {
      inner=`<button class="btn ghost ad-x" id="ad-x">✕</button>
        <h2>🪂 CLAIM $DRAGO</h2>
        ${slayer}
        <div class="ad-sub">Claim your total $DRAGO (50,000 per dragon kill + everything earned in the arcades) into your Phantom wallet.</div>
        <div class="ad-code">${bal} $DRAGO</div>
        <div class="ad-w">👻 ${p.wallet.slice(0,6)}…${p.wallet.slice(-6)}</div>
        <input id="ad-email" placeholder="EMAIL (optional)" maxlength="120">
        <input id="ad-refby" placeholder="REFERRED BY CODE (optional)" maxlength="20">
        <button class="btn primary" id="ad-join" style="min-width:240px;margin-top:8px;">🪂 CLAIM TO WALLET</button>
        <div class="ad-note">Generates your referral code now; tokens land in your wallet <b style="color:#ffe14d">6 HOURS after launch</b> (${B.launch||'TBA'}).</div>`;
    }
    el.innerHTML=`<div class="synth-bg"><div class="sun"></div><div class="floor"></div></div><div class="ad-card">${inner}</div>`;
    el.querySelector('#ad-x').onclick=close;
    const join=el.querySelector('#ad-join'); if(join) join.onclick=doJoin;
    const copy=el.querySelector('#ad-copy'); if(copy) copy.onclick=()=>doCopy(p.referral);
  }
  async function doJoin(){
    const p=(window.ARCADE&&ARCADE.player)||{}; if(!p.wallet) return;
    const email=(el.querySelector('#ad-email')||{}).value||'';
    const refBy=(el.querySelector('#ad-refby')||{}).value||'';
    const btn=el.querySelector('#ad-join'); if(btn){ btn.textContent='registering…'; btn.classList.add('disabled'); }
    let res=null; try{ if(window.Net) res=await Net.registerAirdrop(p.wallet, email, refBy); }catch(e){}
    if(res && res.referral){ ARCADE.player.referral=res.referral; ARCADE.player.airdrop=true; if(window.Sound)Sound.blip(); render(); }
    else if(btn){ btn.textContent='try again'; btn.classList.remove('disabled'); }
  }
  function doCopy(code){ try{ navigator.clipboard.writeText(code); }catch(e){}
    const c=el.querySelector('#ad-copy'); if(c){ const o=c.textContent; c.textContent='✓ COPIED!'; setTimeout(()=>c.textContent=o,1200); } }
  function open(){ if(!el)build(); render(); el.classList.add('on'); A.isOpen=true; if(window.World&&World.scene&&World.pause)try{World.pause();}catch(e){} }
  function close(){ if(el)el.classList.remove('on'); A.isOpen=false; if(window.World&&World.scene&&World.resume)try{World.resume();}catch(e){} }
  const A={ isOpen:false, open, close };
  window.AIRDROP=A;
})();

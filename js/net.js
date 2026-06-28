/* ============================================================
   Net — talks to api/api.php when deployed (Hostinger PHP/MySQL),
   else falls back to localStorage so the game still works offline.
   1 wallet = 1 slayer.  Airdrop + referral.
   ============================================================ */
(function(){
  const BASE='api/api.php';
  const PK='arcpunk_prof_';            // localStorage fallback key prefix
  const N={ serverOk:false, launchAfterHours:6 };

  function lsGet(w){ try{ return JSON.parse(localStorage.getItem(PK+w))||null; }catch(e){ return null; } }
  function lsSet(w,o){ try{ localStorage.setItem(PK+w, JSON.stringify(o)); }catch(e){} }
  function hash(s){ let h=5381; for(let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(16).toUpperCase(); }
  function refCode(w){ const h=hash(w); return 'DRAGO-'+h.slice(0,4).padEnd(4,'0')+'-'+h.slice(4,8).padEnd(4,'0'); }

  async function init(){
    try{
      const r=await fetch(BASE+'?action=get&wallet=__probe__',{cache:'no-store'});
      const j=await r.json();
      // only trust the server if the probe truly succeeded (DB up) — else use localStorage
      N.serverOk = !!(j && j.ok===true);
    }catch(e){ N.serverOk=false; }
    return N.serverOk;
  }

  async function getProfile(wallet){
    if(!wallet) return null;
    if(N.serverOk){
      try{ const r=await fetch(BASE+'?action=get&wallet='+encodeURIComponent(wallet),{cache:'no-store'});
        const j=await r.json(); return j&&j.ok? j.player : null; }catch(e){}
    }
    return lsGet(wallet);
  }

  async function saveProfile(wallet, name, profile){
    if(!wallet) return false;
    if(N.serverOk){
      try{ await fetch(BASE+'?action=save',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({wallet,name,profile})}); return true; }catch(e){}
    }
    // fallback: keep existing name (locked) + referral/airdrop
    const cur=lsGet(wallet)||{};
    lsSet(wallet, {name: cur.name||name, profile, referral:cur.referral||null, airdrop:!!cur.airdrop, email:cur.email||'', refBy:cur.refBy||''});
    return true;
  }

  async function registerAirdrop(wallet, email, refBy){
    if(!wallet) return null;
    if(N.serverOk){
      try{ const r=await fetch(BASE+'?action=airdrop',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({wallet,email:email||'',refBy:refBy||''})});
        const j=await r.json(); if(j&&j.ok) return {referral:j.referral, airdrop:true}; }catch(e){}
    }
    // fallback: deterministic code per wallet, stored locally
    const cur=lsGet(wallet)||{}; const referral=cur.referral||refCode(wallet);
    lsSet(wallet, Object.assign({}, cur, {referral, airdrop:true, email:email||cur.email||'', refBy:refBy||cur.refBy||''}));
    return {referral, airdrop:true};
  }

  // ARCPLAYER AI reply (Claude via api.php). Returns the reply string, or null
  // (no backend / no key / error) so chat falls back to built-in keyword answers.
  async function ai(prompt){
    if(!prompt) return null;
    try{
      const r=await fetch(BASE+'?action=ai',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prompt:String(prompt).slice(0,200)})});
      const j=await r.json(); return (j && j.ok && j.reply) ? j.reply : null;
    }catch(e){ return null; }
  }

  N.init=init; N.getProfile=getProfile; N.saveProfile=saveProfile; N.registerAirdrop=registerAirdrop; N.ai=ai;
  window.Net=N;
  init();
})();

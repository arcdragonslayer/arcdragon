/* ============================================================
   BRAND — ARCDRAGON SLAYER / $DRAGO (Solana)
   ============================================================ */
window.BRAND = {
  name:'ARCDRAGON SLAYER',
  tagline2:'CLEAR THE ARCADES · SLAY THE DRAGON KING',
  ticker:'$DRAGO',
  coin:'DRAGO',
  network:'Solana',
  ca:'COMING SOON',                       // when live: paste the real Solana CA here
  launch:'JULY 1, 2026',                   // PUBLIC: date only (no time)
  launchFull:'JULY 1, 2026 · 6 PM UTC',    // SECRET: full date+time — revealed ONLY after beating the King Dragon
  launchTs: Date.UTC(2026,6,1,18,0,0),     // July 1 2026, 18:00 UTC (month is 0-indexed; used by countdown only)
  buyUrl:'https://pump.fun',               // when live, becomes pump.fun/<CA>
  tagline:'A neon arcade world on Solana. Clear the cabinets, slay the Dragon King, earn $DRAGO.',
  socials:{ x:'https://x.com', tg:'https://t.me', gh:'https://github.com' },
};

// Apply the launch-time overrides from js/launch.js (the only file you edit to go live).
(function(L){
  if(!L) return; var B=window.BRAND;
  if(L.ca) B.ca=L.ca;
  if(L.buyUrl) B.buyUrl=L.buyUrl;
  if(L.socials) B.socials=Object.assign({}, B.socials, L.socials);
  if(L.site) B.site=L.site;
  if(L.gameUrl) B.gameUrl=L.gameUrl;
})(window.LAUNCH);

// Click-to-copy the CA (used by the hero chip + docs). No-op until a real CA is set.
window.copyCA=function(ev){
  try{ if(ev&&ev.preventDefault)ev.preventDefault(); }catch(e){}
  var t=(window.BRAND&&BRAND.ca)||''; if(!t||t==='COMING SOON') return;
  try{ navigator.clipboard.writeText(t); }catch(e){}
  var el=ev&&ev.currentTarget; if(!el) return;
  var s=el.querySelector('.cc'); var old=s?s.textContent:'';
  if(s){ s.textContent='✓'; } el.classList.add('copied');
  setTimeout(function(){ if(s)s.textContent=old||'📋'; el.classList.remove('copied'); }, 1400);
};

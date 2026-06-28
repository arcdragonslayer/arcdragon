/* ============================================================
   Leaderboard — per-game high scores with names (localStorage)
   ============================================================ */
(function(){
  const KEY = 'arcadeverse_scores_v2';   // v2 = NO seed data; leaderboards start EMPTY so every entry is a REAL player
  const MAX = 10;

  function loadAll(){
    try{ return JSON.parse(localStorage.getItem(KEY)) || {}; }
    catch(e){ return {}; }
  }
  function saveAll(d){
    try{ localStorage.setItem(KEY, JSON.stringify(d)); }catch(e){}
  }

  function list(gameId){
    const all = loadAll();
    const arr = all[gameId] || [];                 // no seeding — empty until a real player scores
    return arr.slice().sort((a,b)=>b.score-a.score).slice(0,MAX);
  }

  function best(gameId){
    const l = list(gameId);
    return l.length ? l[0].score : 0;
  }

  function qualifies(gameId, score){
    if(score<=0) return false;
    const l = list(gameId);
    if(l.length < MAX) return true;
    return score > l[l.length-1].score;
  }

  // returns 1-based rank if it made the board, else null
  function add(gameId, name, score){
    name = (name||'YOU').toString().toUpperCase().slice(0,12) || 'YOU';
    const all = loadAll();
    all[gameId] = (all[gameId]||[]).filter(e=>!e.justme);
    all[gameId].push({name, score, justme:true});
    all[gameId].sort((a,b)=>b.score-a.score);
    all[gameId] = all[gameId].slice(0,MAX);
    saveAll(all);
    const idx = all[gameId].findIndex(e=>e.justme);
    return idx === -1 ? null : idx+1;
  }

  window.Leaderboard = { list, best, qualifies, add, MAX };
})();

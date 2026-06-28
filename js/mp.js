/* ============================================================
   MP — REAL multiplayer client (PHP polling → api/mp.php)
   ------------------------------------------------------------
   Every ~1.3s it POSTs the local player's position + name + look
   (and any queued chat line) and gets back the OTHER live players
   in the same zone + the shared global chat + the live online count.
   Other players render as smoothly-lerped voxel avatars with nametags.
   If there's no backend it fails quietly after a few tries (solo mode).
   ============================================================ */
(function(){
  const T = window.THREE;
  const URL = 'api/mp.php';
  const STEP = 1300;                    // poll interval (ms)
  const cid = 'C' + Math.random().toString(36).slice(2,10).toUpperCase() + Date.now().toString(36).slice(-3).toUpperCase();
  let running=false, timer=null, raf=0, since=0, fails=0;
  let look=null, myName='SLAYER', lastZone=null;
  let mpGroup=null; const others=new Map(); const sayQ=[];

  function lookOf(cfg){ return cfg ? {skin:cfg.skin, shirt:cfg.shirt, pants:cfg.pants, hair:cfg.hair, hairStyle:cfg.hairStyle, accessory:cfg.accessory} : {}; }

  function start(cfg){
    if(running) return;
    look = lookOf(cfg);
    myName = (cfg && cfg.name) || (window.ARCADE && ARCADE.player && ARCADE.player.name) || 'SLAYER';
    running=true; fails=0; since=0; lastZone=null;
    ensureGroup();
    tick();
    timer=setInterval(tick, STEP);
    raf=requestAnimationFrame(animate);
  }
  function stop(){
    running=false; if(timer){clearInterval(timer);timer=null;} if(raf){cancelAnimationFrame(raf);raf=0;}
    clearOthers();
    if(mpGroup && mpGroup.parent) mpGroup.parent.remove(mpGroup); mpGroup=null;
    try{ if(navigator.sendBeacon) navigator.sendBeacon(URL, new Blob([JSON.stringify({cid,leave:1})],{type:'application/json'})); }catch(e){}
  }
  function say(t){ if(t) sayQ.push(String(t).slice(0,200)); }

  function ensureGroup(){ const sc=window.World && World.scene; if(sc){ if(!mpGroup){ mpGroup=new T.Group(); sc.add(mpGroup); } else if(mpGroup.parent!==sc){ sc.add(mpGroup); } } }
  // remove an avatar AND free its GPU memory (geometry/material/nametag texture) — no leak on churn/zone-change
  function killAvatar(o){ if(!o || !o.g) return; const g=o.g; if(g.parent) g.parent.remove(g);
    g.traverse(function(n){ if(n.geometry && n.geometry.dispose) n.geometry.dispose();
      if(n.material){ const a=Array.isArray(n.material)?n.material:[n.material]; a.forEach(function(x){ if(x.map && x.map.dispose) x.map.dispose(); if(x.dispose) x.dispose(); }); } }); }
  function clearOthers(){ for(const [,o] of others) killAvatar(o); others.clear(); }

  async function tick(){
    if(!running) return;
    const me = (window.World && World.me) ? World.me() : null;
    if(!me){ return; }                          // not in the world yet
    ensureGroup();
    if(lastZone!==null && me.zone!==lastZone) clearOthers();   // changed zone → drop avatars from the old zone instantly
    lastZone = me.zone;
    const payload = { cid, name:myName, zone:me.zone, x:me.x, z:me.z, yaw:me.yaw, look:JSON.stringify(look||{}), since, color:'#16f4d0' };
    if(sayQ.length) payload.say = sayQ.shift();
    let j=null;
    try{ const r=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store'}); j=await r.json(); }
    catch(e){ j=null; }
    if(!j || !j.ok){ fails++; if(fails>=4){ try{console.info('[MP] no multiplayer backend — solo mode');}catch(e){} stop(); } return; }
    fails=0;
    // live online count
    const ho=document.getElementById('hud-online'); if(ho) ho.textContent = j.online || 1;
    // other players (same zone)
    const seen=new Set();
    (j.players||[]).forEach(p=>{ if(p && p.cid){ seen.add(p.cid); upsert(p); } });
    for(const [k,o] of others){ if(!seen.has(k)){ killAvatar(o); others.delete(k); } }
    // shared chat (skip my own echo)
    (j.chat||[]).forEach(c=>{ if(c.id>since) since=c.id; if(c.cid!==cid && window.CHAT && CHAT.addLine && c.text){ CHAT.addLine(c.name||'SLAYER', c.text, c.color||'#7ad0ff'); } });
  }

  function upsert(p){
    let o=others.get(p.cid);
    if(!o){
      let cfg=null; try{ cfg=JSON.parse(p.look); }catch(e){} if(!cfg||typeof cfg!=='object') cfg=Avatar.randomConfig();
      cfg.name=p.name||'SLAYER';
      const g=Avatar.build(cfg);
      const tag=Avatar.makeNameTag(p.name||'SLAYER', '#9be7ff'); tag.position.set(0,2.3,0); g.add(tag);
      g.position.set(p.x,0,p.z); g.rotation.y=p.yaw||0;
      if(mpGroup) mpGroup.add(g);
      o={ g, tx:p.x, tz:p.z, tyaw:p.yaw||0 }; others.set(p.cid,o);
    } else { o.tx=p.x; o.tz=p.z; o.tyaw=(p.yaw||0); }
  }

  let _t=0;
  function animate(){
    if(!running) return;
    _t+=0.016;
    try{
      for(const [,o] of others){ const g=o.g; if(!g) continue;
        const dx=o.tx-g.position.x, dz=o.tz-g.position.z; const d=Math.hypot(dx,dz);
        g.position.x += dx*0.2; g.position.z += dz*0.2;               // smooth toward target
        let da=((o.tyaw-g.rotation.y+Math.PI)%(Math.PI*2))-Math.PI; if(da<-Math.PI)da+=Math.PI*2; g.rotation.y += da*0.2;
        if(Avatar.walk) Avatar.walk(g, _t, d>0.04);
      }
    }catch(e){ /* never let one bad frame kill the loop */ }
    raf=requestAnimationFrame(animate);
  }

  window.MP={ start, stop, say, get count(){ return others.size; } };
})();

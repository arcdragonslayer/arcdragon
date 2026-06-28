/* ============================================================
   MMO (simulated) — wandering "other players" with nametags.
   Gives the lobby an alive, multiplayer feel offline.
   Architected so a real netcode layer can replace update() later.
   ============================================================ */
(function(){
  const T = window.THREE;
  let scene, bound, bots=[];

  // ONE bot "player" — ARCPLAYER — that wanders & plays the world like a real slayer
  function init(s, b){
    scene=s; bound=b-2;
    const cfg=Avatar.randomConfig(); cfg.name='ARCPLAYER';
    cfg.hairStyle='spiky'; cfg.accessory='headphones';
    const g=Avatar.build(cfg);
    const tag=Avatar.makeNameTag('ARCPLAYER', '#39ff14');   // green = our bot
    tag.position.set(0,2.3,0); g.add(tag);
    const start=randPoint();
    g.position.set(start.x,0,start.z);
    scene.add(g);
    bots.push({g, target:randPoint(), speed:2.6+Math.random()*1.8, wait:0, phase:Math.random()*6});
  }

  function randPoint(){
    // avoid the very center plaza & stay in bounds; loosely ring the cabinets
    for(let tries=0;tries<8;tries++){
      const x=(Math.random()*2-1)*bound, z=(Math.random()*2-1)*bound;
      if(Math.hypot(x,z)>3.5) return {x,z};
    }
    return {x:6,z:6};
  }

  function update(dt,t){
    for(const b of bots){
      if(b.wait>0){ b.wait-=dt; Avatar.walk(b.g,t+b.phase,false); continue; }
      const dx=b.target.x-b.g.position.x, dz=b.target.z-b.g.position.z;
      const d=Math.hypot(dx,dz);
      if(d<0.3){ b.target=randPoint(); b.wait=0.6+Math.random()*2.4; continue; }
      const nx=dx/d, nz=dz/d;
      b.g.position.x+=nx*b.speed*dt;
      b.g.position.z+=nz*b.speed*dt;
      const yaw=Math.atan2(nx,nz);
      b.g.rotation.y=yaw;
      Avatar.walk(b.g,t+b.phase,true);
    }
  }

  function count(){ return bots.length; }
  window.MMO={ init, update, count };
})();

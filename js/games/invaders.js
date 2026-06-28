ARCADE.registerGame({
  id:'invaders', title:'STAR INVADERS',
  desc:'A glowing armada descends. Strafe, blast the pixel swarm, dodge their bombs. Each cleared wave returns faster and meaner.',
  color:'#3a86ff', howto:'LEFT/RIGHT or A/D to move, SPACE to fire',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {};
    const beep = (n)=>{ try{ if(sfx&&typeof sfx[n]==='function') sfx[n](); }catch(e){} };
    const COLS=8, ROWS=5, IW=30, IH=20, GAPX=22, GAPY=16, MARGIN=60;
    let invaders,bullets,bombs,ship,score,lives,wave,dir,stepAcc,stepT,frame,fireCD;
    let keys,alive,raf,lastT,dieFrames,flashWave;
    let particles,flashHit,shake,ended,coinAcc;
    function makeWave(){
      invaders=[];
      const startX=(W-(COLS*(IW+GAPX)-GAPX))/2;
      for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
        invaders.push({x:startX+c*(IW+GAPX), y:MARGIN+r*(IH+GAPY), row:r, alive:true});
      }
      dir=1; stepAcc=0;
      stepT=Math.max(0.12, 0.6-wave*0.06); // faster each wave
    }
    function reset(){
      score=0; lives=3; wave=1; frame=0; fireCD=0;
      ship={x:W/2-16, w:32, h:14, speed:280};
      bullets=[]; bombs=[]; keys={};
      alive=true; lastT=0; dieFrames=0; flashWave=0;
      particles=[]; flashHit=0; shake=0; ended=false; coinAcc=0;
      makeWave(); host.setScore(0);
    }
    function liveCount(){ let n=0; for(const v of invaders) if(v.alive) n++; return n; }
    function onKeyDown(e){ keys[e.key]=true; }
    function onKeyUp(e){ keys[e.key]=false; }
    // ---- juice: cheap particle burst ----
    function burst(x,y,color,n){
      for(let i=0;i<n;i++){
        const a=Math.random()*Math.PI*2, sp=40+Math.random()*150;
        particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,
          life:0.35+Math.random()*0.3, t:0, color, sz:1+Math.random()*2});
      }
      if(particles.length>140) particles.splice(0, particles.length-140);
    }
    function updateParticles(dt){
      for(const p of particles){ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=120*dt; p.vx*=0.96; }
      particles=particles.filter(p=>p.t<p.life);
    }
    function fire(){
      if(fireCD>0) return;
      bullets.push({x:ship.x+ship.w/2-2, y:H-46, w:4, h:12});
      fireCD=0.32;
      beep('shoot');
    }
    function loseLife(){
      lives--; host.setScore(score);
      flashHit=1; shake=8;
      burst(ship.x+ship.w/2, H-40, '#ff5a7a', 26);
      beep('hit');
      if(lives<=0){ alive=false; return; }
      // brief reset of incoming bombs, recenter ship
      bombs=[]; ship.x=W/2-16;
    }
    function update(dt){
      frame++;
      if(flashHit>0) flashHit-=dt*4;
      if(shake>0) shake-=dt*40;
      // ship movement
      if(keys['ArrowLeft']||keys['a']||keys['A']) ship.x-=ship.speed*dt;
      if(keys['ArrowRight']||keys['d']||keys['D']) ship.x+=ship.speed*dt;
      ship.x=Math.max(0,Math.min(W-ship.w,ship.x));
      if(keys[' ']||keys['Spacebar']) fire();
      if(fireCD>0) fireCD-=dt;
      // bullets
      for(const b of bullets) b.y-=520*dt;
      bullets=bullets.filter(b=>b.y+b.h>0);
      // invader march: speed up as fewer remain
      const live=liveCount();
      const curStep=Math.max(0.05, stepT*(0.3+0.7*live/(COLS*ROWS)));
      stepAcc+=dt;
      if(stepAcc>=curStep){
        stepAcc-=curStep;
        let minX=W,maxX=0;
        for(const v of invaders) if(v.alive){ if(v.x<minX)minX=v.x; if(v.x+IW>maxX)maxX=v.x+IW; }
        let drop=false;
        if(dir>0 && maxX+6>=W) drop=true;
        else if(dir<0 && minX-6<=0) drop=true;
        if(drop){ dir*=-1; for(const v of invaders) v.y+=14; }
        else { for(const v of invaders) v.x+=dir*8; }
        // chance to drop bombs from random live invaders
        const shooters=invaders.filter(v=>v.alive);
        if(shooters.length && Math.random()<0.35+wave*0.03){
          const s=shooters[(Math.random()*shooters.length)|0];
          bombs.push({x:s.x+IW/2-2, y:s.y+IH, w:4, h:12});
        }
        // reached bottom?
        for(const v of invaders) if(v.alive && v.y+IH>=H-44){ loseLife(); if(!alive)return; makeWave(); flashWave=8; break; }
      }
      // bombs fall
      for(const b of bombs) b.y+=(150+wave*14)*dt;
      bombs=bombs.filter(b=>b.y<H);
      // bullet vs invader
      let killed=false;
      for(const bl of bullets){
        if(bl.y<-50) continue;
        for(const v of invaders){
          if(v.alive && bl.x<v.x+IW && bl.x+bl.w>v.x && bl.y<v.y+IH && bl.y+bl.h>v.y){
            v.alive=false; bl.y=-99;
            score+=(ROWS-v.row)*10+10; host.setScore(score);
            const col=v.row<1?'#8ecbff':v.row<3?'#3a86ff':'#5af2ff';
            burst(v.x+IW/2, v.y+IH/2, col, 14);
            killed=true;
            coinAcc++;
            break; // one bullet = one kill, no piercing
          }
        }
      }
      if(killed){
        beep('hit');
        // coin on points, debounced so a burst of kills doesn't spam
        if(coinAcc>=1){ beep('coin'); coinAcc=0; }
      }
      bullets=bullets.filter(b=>b.y>-50);
      // bomb vs ship
      const sy=H-46;
      for(const b of bombs){
        if(b.x<ship.x+ship.w && b.x+b.w>ship.x && b.y+b.h>sy && b.y<sy+ship.h){
          b.y=H+99; loseLife(); if(!alive)return;
        }
      }
      bombs=bombs.filter(b=>b.y<H);
      // wave cleared
      if(liveCount()===0){
        wave++; makeWave(); flashWave=8; flashHit=1;
        burst(W/2, H/2, '#5af2ff', 40);
        beep('clear'); beep('powerup');
      }
      updateParticles(dt);
    }
    function drawParticles(){
      for(const p of particles){
        const a=Math.max(0, 1-p.t/p.life);
        ctx.globalAlpha=a;
        ctx.shadowColor=p.color; ctx.shadowBlur=6; ctx.fillStyle=p.color;
        ctx.fillRect(p.x-p.sz/2, p.y-p.sz/2, p.sz, p.sz);
      }
      ctx.globalAlpha=1; ctx.shadowBlur=0;
    }
    function drawInvader(v){
      const f=((frame>>4)&1); // animate between 2 frames
      const px=Math.floor(v.x), py=Math.floor(v.y), u=IW/8;
      const a=v.row<1?'#8ecbff':v.row<3?'#3a86ff':'#5af2ff';
      ctx.shadowColor=a; ctx.shadowBlur=8; ctx.fillStyle=a;
      // pixel body
      const body=[[0,1,0,1,0,1,0,1],[1,0,1,1,1,1,0,1],[1,1,1,1,1,1,1,1],[1,1,0,1,1,0,1,1]];
      for(let ry=0;ry<body.length;ry++)for(let rx=0;rx<8;rx++) if(body[ry][rx])
        ctx.fillRect(px+rx*u, py+ry*(IH/4), u, IH/4);
      // legs alternate by frame
      ctx.fillRect(px+(f?1:0)*u, py+IH-4, u, 4);
      ctx.fillRect(px+IW-(f?2:1)*u, py+IH-4, u, 4);
      ctx.shadowBlur=0;
    }
    function draw(){
      ctx.save();
      if(shake>0){ const s=Math.min(shake,8); ctx.translate((Math.random()-0.5)*s,(Math.random()-0.5)*s); }
      ctx.fillStyle='#02040a'; ctx.fillRect(-12,-12,W+24,H+24);
      // starfield
      ctx.fillStyle='rgba(90,140,255,0.5)';
      for(let i=0;i<40;i++){ const sx=(i*97+ (frame*0.4|0))%W, sy=(i*53)%H; ctx.fillRect(sx, sy, 2, 2); }
      // ground line
      ctx.strokeStyle='#1a3a6a'; ctx.beginPath(); ctx.moveTo(0,H-30); ctx.lineTo(W,H-30); ctx.stroke();
      // invaders
      for(const v of invaders) if(v.alive) drawInvader(v);
      // explosion / juice particles
      drawParticles();
      // player bullets (glowing)
      ctx.shadowColor='#5af2ff'; ctx.shadowBlur=10; ctx.fillStyle='#bff7ff';
      for(const b of bullets) ctx.fillRect(b.x,b.y,b.w,b.h);
      ctx.shadowBlur=0;
      // bombs
      ctx.fillStyle='#ff5a7a';
      for(const b of bombs){ ctx.shadowColor='#ff5a7a'; ctx.shadowBlur=8; ctx.fillRect(b.x,b.y,b.w,b.h); }
      ctx.shadowBlur=0;
      // ship
      const sy=H-46;
      ctx.shadowColor='#3a86ff'; ctx.shadowBlur=12; ctx.fillStyle='#8ecbff';
      ctx.fillRect(ship.x, sy+6, ship.w, ship.h-6);
      ctx.fillRect(ship.x+ship.w/2-4, sy, 8, 8);
      ctx.shadowBlur=0;
      // HUD
      ctx.fillStyle='#bff7ff'; ctx.font='12px monospace'; ctx.textAlign='left';
      ctx.fillText('SCORE '+score, 10, 18);
      ctx.fillText('WAVE '+wave, W/2-26, 18);
      ctx.textAlign='right';
      let lh=''; for(let i=0;i<lives;i++) lh+='▲ ';
      ctx.fillText('LIVES '+lh, W-10, 18);
      ctx.textAlign='left';
      if(flashWave>0){ flashWave--; ctx.fillStyle='rgba(58,134,255,0.12)'; ctx.fillRect(0,0,W,H);
        ctx.fillStyle='#5af2ff'; ctx.textAlign='center'; ctx.font='20px monospace';
        ctx.fillText('WAVE '+wave, W/2, H/2); ctx.textAlign='left'; }
      // positive-event flash (kill burst / wave clear / hit)
      if(flashHit>0){ ctx.fillStyle='rgba(90,242,255,'+(0.18*Math.min(flashHit,1))+')'; ctx.fillRect(0,0,W,H); }
      ctx.restore();
    }
    function loop(t){
      if(!lastT)lastT=t; let dt=(t-lastT)/1000; lastT=t;
      if(dt>0.05)dt=0.05;
      if(alive){ update(dt); draw(); if(alive)raf=requestAnimationFrame(loop); else flashDie(); }
      else flashDie();
    }
    function flashDie(){
      dieFrames++;
      draw();
      ctx.fillStyle=dieFrames%2?'rgba(255,90,122,0.25)':'rgba(0,0,0,0)';
      ctx.fillRect(0,0,W,H);
      if(dieFrames<12)raf=requestAnimationFrame(flashDie);
      else if(!ended){ ended=true; host.gameOver(score); }
    }
    window.addEventListener('keydown',onKeyDown);
    window.addEventListener('keyup',onKeyUp);
    reset(); raf=requestAnimationFrame(loop);
    return { stop(){ cancelAnimationFrame(raf);
      window.removeEventListener('keydown',onKeyDown);
      window.removeEventListener('keyup',onKeyUp); } };
  }
});

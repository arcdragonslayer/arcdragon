/* ============================================================
   SERPENT  (Snake)  — reference game module
   ============================================================ */
ARCADE.registerGame({
  id:'serpent',
  title:'SERPENT',
  desc:'A glowing snake hungers. Eat pellets, grow long, and never bite your own tail or kiss the wall.',
  color:'#39ff14',
  howto:'ARROW KEYS or WASD to steer • get long for points',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {};
    const CELL = 20, COLS = W/CELL, ROWS = H/CELL;
    let snake, dir, nextDir, food, score, speed, acc, alive, raf, lastT;
    let particles, flash, overSent, dieFrames;

    function reset(){
      snake = [{x:8,y:12},{x:7,y:12},{x:6,y:12}];
      dir = {x:1,y:0}; nextDir = {x:1,y:0};
      score = 0; speed = 8; acc = 0; alive = true; lastT = 0;
      particles = []; flash = 0; overSent = false; dieFrames = 0;
      placeFood();
      host.setScore(0);
    }
    function placeFood(){
      do{ food = {x:(Math.random()*COLS)|0, y:(Math.random()*ROWS)|0}; }
      while(snake.some(s=>s.x===food.x&&s.y===food.y));
    }
    function spawnPop(cx, cy){
      // small green particle pop at the pellet on eat
      for(let i=0;i<10;i++){
        const a = Math.random()*Math.PI*2, sp = 0.6+Math.random()*1.8;
        particles.push({
          x:cx, y:cy,
          vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
          life:1, sz:1.5+Math.random()*2.5
        });
      }
    }
    function onKey(e){
      const k = e.key;
      if(k==='ArrowUp'||k==='w'||k==='W'){ if(dir.y!==1) nextDir={x:0,y:-1}; }
      else if(k==='ArrowDown'||k==='s'||k==='S'){ if(dir.y!==-1) nextDir={x:0,y:1}; }
      else if(k==='ArrowLeft'||k==='a'||k==='A'){ if(dir.x!==1) nextDir={x:-1,y:0}; }
      else if(k==='ArrowRight'||k==='d'||k==='D'){ if(dir.x!==-1) nextDir={x:1,y:0}; }
    }
    function step(){
      dir = nextDir;
      const head = {x:snake[0].x+dir.x, y:snake[0].y+dir.y};
      if(head.x<0||head.y<0||head.x>=COLS||head.y>=ROWS||snake.some(s=>s.x===head.x&&s.y===head.y)){
        alive=false;
        if(sfx.hit) sfx.hit();
        return;
      }
      snake.unshift(head);
      if(head.x===food.x&&head.y===food.y){
        score+=10; host.setScore(score);
        speed = Math.min(20, 8 + score/60);
        if(sfx.coin) sfx.coin();
        spawnPop(food.x*CELL+CELL/2, food.y*CELL+CELL/2);
        flash = Math.min(0.5, flash + 0.35);
        placeFood();
      }else{
        snake.pop();
      }
    }
    function updateParticles(){
      for(let i=particles.length-1;i>=0;i--){
        const p=particles[i];
        p.x+=p.vx; p.y+=p.vy; p.vx*=0.9; p.vy*=0.9;
        p.life-=0.06;
        if(p.life<=0) particles.splice(i,1);
      }
      if(flash>0) flash=Math.max(0, flash-0.05);
    }
    function draw(){
      // bg grid
      ctx.fillStyle='#02060a'; ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='rgba(57,255,20,0.08)'; ctx.lineWidth=1;
      for(let x=0;x<=COLS;x++){ctx.beginPath();ctx.moveTo(x*CELL,0);ctx.lineTo(x*CELL,H);ctx.stroke();}
      for(let y=0;y<=ROWS;y++){ctx.beginPath();ctx.moveTo(0,y*CELL);ctx.lineTo(W,y*CELL);ctx.stroke();}
      // food
      ctx.save();
      ctx.shadowColor='#ff2d95'; ctx.shadowBlur=14;
      ctx.fillStyle='#ff2d95';
      ctx.fillRect(food.x*CELL+3, food.y*CELL+3, CELL-6, CELL-6);
      ctx.restore();
      // snake
      for(let i=snake.length-1;i>=0;i--){
        const s=snake[i];
        const t = i/Math.max(1,snake.length);
        ctx.fillStyle = i===0 ? '#eaffea' : `rgb(${40+t*40|0},255,${20+t*60|0})`;
        ctx.shadowColor='#39ff14'; ctx.shadowBlur = i===0?16:6;
        ctx.fillRect(s.x*CELL+1, s.y*CELL+1, CELL-2, CELL-2);
      }
      ctx.shadowBlur=0;
      // particles (green pop)
      if(particles.length){
        ctx.save();
        ctx.shadowColor='#39ff14'; ctx.shadowBlur=8;
        for(const p of particles){
          ctx.globalAlpha=Math.max(0,p.life);
          ctx.fillStyle='#aaffaa';
          ctx.fillRect(p.x-p.sz/2, p.y-p.sz/2, p.sz, p.sz);
        }
        ctx.restore();
        ctx.globalAlpha=1;
      }
      // brief positive-event screen flash
      if(flash>0){
        ctx.fillStyle=`rgba(57,255,20,${flash*0.18})`;
        ctx.fillRect(0,0,W,H);
      }
    }
    function loop(t){
      if(!alive){ draw(); flashDie(); return; }
      if(!lastT) lastT=t;
      acc += Math.min(t-lastT, 100)/1000; lastT=t;
      const stepTime = 1/speed;
      while(acc>=stepTime){ acc-=stepTime; step(); if(!alive)break; }
      updateParticles();
      draw();
      if(alive) raf=requestAnimationFrame(loop);
      else flashDie();
    }
    function flashDie(){
      dieFrames++;
      // punchy death: full white kick, then alternating red strobe
      if(dieFrames===1){
        ctx.fillStyle='rgba(255,255,255,0.6)';
      }else{
        ctx.fillStyle = dieFrames%2? 'rgba(255,45,149,0.28)':'rgba(0,0,0,0)';
      }
      ctx.fillRect(0,0,W,H);
      if(dieFrames<10){ raf=requestAnimationFrame(flashDie); }
      else if(!overSent){ overSent=true; host.gameOver(score); }
    }

    window.addEventListener('keydown', onKey);
    reset();
    raf = requestAnimationFrame(loop);

    return { stop(){ cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); } };
  }
});

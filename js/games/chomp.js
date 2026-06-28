ARCADE.registerGame({
  id:'chomp', title:'CHOMP',
  desc:'A neon muncher in a glowing maze. Gobble every dot, snatch power pellets, and devour the ghosts before they devour you.',
  color:'#ffe14d', howto:'ARROW KEYS or WASD to move',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {};
    const noop = ()=>{};
    const S = { coin:sfx.coin||noop, hit:sfx.hit||noop, shoot:sfx.shoot||noop,
      clear:sfx.clear||noop, powerup:sfx.powerup||noop, over:sfx.over||noop,
      select:sfx.select||noop, blip:sfx.blip||noop };
    // 19 cols x 21 rows maze. # wall, . dot, o power pellet, space empty, - ghost door
    const MAP=[
      "###################",
      "#........#........#",
      "#o##.###.#.###.##o#",
      "#.................#",
      "#.##.#.#####.#.##.#",
      "#....#...#...#....#",
      "####.### # ###.####",
      "   #.#   -   #.#   ",
      "####.# ##-## #.####",
      "    .  #   #  .    ",
      "####.# ##### #.####",
      "   #.#       #.#   ",
      "####.# ##### #.####",
      "#........#........#",
      "#.##.###.#.###.##.#",
      "#o..#...#...#...o.#",
      "##.#.#.#####.#.#.##",
      "#....#...#...#....#",
      "#.######.#.######.#",
      "#.................#",
      "###################"
    ];
    const COLS=19, ROWS=21, CELL=22;
    const OX=(W-COLS*CELL)/2, OY=(H-ROWS*CELL)/2;
    let grid,dotsLeft,pac,ghosts,score,lives,level,fright,frightT,raf,lastT,acc,speedScale,started,deathFlash,ghostEat;
    const startG=[{x:9,y:9,c:'#ff3b6b'},{x:8,y:9,c:'#3bffd6'},{x:10,y:9,c:'#ff9e3b'}];
    // JUICE: cheap particle + sparkle pools, flash timer, debounce for coin sfx
    let parts=[], flash=0, coinTick=0;
    function burst(px,py,col,n,spd){ for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, s=spd*(0.4+Math.random()*0.8);
      parts.push({x:px,y:py,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,col}); } }
    function sparkle(px,py,col){ parts.push({x:px,y:py,vx:0,vy:-0.5,life:1,col,star:true}); }
    function stepParts(){ for(let i=parts.length-1;i>=0;i--){ const p=parts[i];
      p.x+=p.vx; p.y+=p.vy; p.vx*=0.9; p.vy*=0.9; p.life-=p.star?0.05:0.04;
      if(p.life<=0)parts.splice(i,1); } }

    function buildGrid(){ grid=[]; dotsLeft=0;
      for(let y=0;y<ROWS;y++){ grid[y]=[];
        for(let x=0;x<COLS;x++){ const ch=MAP[y][x];
          grid[y][x]=ch; if(ch==='.'||ch==='o')dotsLeft++; } } }
    function isWall(x,y,ghost){ if(y<0||y>=ROWS)return true;
      if(x<0||x>=COLS)return false; const c=grid[y][x];
      if(c==='-')return !ghost; // door blocks pac, ghosts pass
      return c==='#'; }
    function reset(full){
      buildGrid();
      pac={x:9,y:15,dir:{x:0,y:0},next:{x:0,y:0},mouth:0,px:9*CELL,py:15*CELL};
      ghosts=startG.map(g=>({x:g.x,y:g.y,c:g.c,px:g.x*CELL,py:g.y*CELL,dir:{x:0,y:-1},dead:false}));
      fright=false; frightT=0; ghostEat=0;
      if(full){ score=0; lives=3; level=1; speedScale=1; }
      acc=0; lastT=0; deathFlash=0;
      parts=[]; flash=0; coinTick=0;
      host.setScore(score);
    }
    function onKey(e){ const k=e.key;
      let used=true;
      if(k==='ArrowUp'||k==='w'||k==='W')pac.next={x:0,y:-1};
      else if(k==='ArrowDown'||k==='s'||k==='S')pac.next={x:0,y:1};
      else if(k==='ArrowLeft'||k==='a'||k==='A')pac.next={x:-1,y:0};
      else if(k==='ArrowRight'||k==='d'||k==='D')pac.next={x:1,y:0};
      else used=false;
      if(used){ e.preventDefault(); // arrow keys would otherwise scroll the cabinet page
        if(!started){ started=true; S.select(); } } }

    function tunnelWrap(e){ if(e.x<0){e.x=COLS-1;e.px=e.x*CELL;} else if(e.x>=COLS){e.x=0;e.px=e.x*CELL;} }
    function aligned(e){ return e.px===e.x*CELL && e.py===e.y*CELL; }
    function moveEntity(e,sp){
      const tx=e.x*CELL, ty=e.y*CELL;
      if(e.px<tx)e.px=Math.min(tx,e.px+sp); else if(e.px>tx)e.px=Math.max(tx,e.px-sp);
      if(e.py<ty)e.py=Math.min(ty,e.py+sp); else if(e.py>ty)e.py=Math.max(ty,e.py-sp);
    }

    function stepPac(){
      if(aligned(pac)){
        if(pac.next.x||pac.next.y){
          if(!isWall(pac.x+pac.next.x,pac.y+pac.next.y))pac.dir=pac.next;
        }
        if(pac.dir.x||pac.dir.y){
          if(!isWall(pac.x+pac.dir.x,pac.y+pac.dir.y)){ pac.x+=pac.dir.x; pac.y+=pac.dir.y; }
        }
        tunnelWrap(pac);
        const c=grid[pac.y]&&grid[pac.y][pac.x];
        // particle origin = the dot's tile center (pac.x/y already advanced this step;
        // pac.px/py still hold the PREVIOUS tile until moveEntity runs below, so use the logical tile)
        const fxX=OX+pac.x*CELL+CELL/2, fxY=OY+pac.y*CELL+CELL/2;
        if(c==='.'){grid[pac.y][pac.x]=' ';dotsLeft--;score+=10;host.setScore(score);
          // debounce: coin every 2nd dot so munching doesn't spam audio
          if(++coinTick%2===0)S.coin();
          sparkle(fxX,fxY,'#ffe14d'); }
        else if(c==='o'){grid[pac.y][pac.x]=' ';dotsLeft--;score+=50;host.setScore(score);
          fright=true;frightT=1;ghostEat=0;
          S.powerup(); flash=Math.max(flash,0.5);
          burst(fxX,fxY,'#fff7b0',14,3); }
        if(dotsLeft<=0){ level++; speedScale=Math.min(2.2,speedScale+0.18); buildGrid();
          fright=false;frightT=0;
          S.clear(); flash=Math.max(flash,0.7);
          burst(W/2,H/2,'#ffe14d',24,4);
          for(let i=0;i<ghosts.length;i++){ const g=ghosts[i],s=startG[i];
            g.x=s.x;g.y=s.y;g.px=g.x*CELL;g.py=g.y*CELL;g.dir={x:0,y:-1};g.dead=false; }
          pac.x=9;pac.y=15;pac.px=9*CELL;pac.py=15*CELL;pac.dir={x:0,y:0};pac.next={x:0,y:0}; }
      }
      moveEntity(pac,2.2*speedScale);
      pac.mouth=(pac.mouth+0.18)%1;
    }

    // BFS: returns the first step {x,y} from (sx,sy) toward (tx,ty). Ghost-passable walls. Tunnel-aware.
    function bfsStep(sx,sy,tx,ty){
      const start=sy*COLS+sx, goal=ty*COLS+tx;
      if(start===goal) return {x:0,y:0};
      const prev=new Int32Array(ROWS*COLS).fill(-2); prev[start]=-1;
      const q=[start]; let head=0;
      while(head<q.length){
        const cur=q[head++], cx=cur%COLS, cy=(cur/COLS)|0;
        if(cur===goal) break;
        for(const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
          let nx=cx+d.x, ny=cy+d.y;
          if(nx<0)nx=COLS-1; else if(nx>=COLS)nx=0; // tunnel
          if(ny<0||ny>=ROWS)continue;
          if(isWall(nx,ny,true))continue;
          const ni=ny*COLS+nx;
          if(prev[ni]!==-2)continue; prev[ni]=cur; q.push(ni);
        }
      }
      if(prev[goal]===-2) return null;          // unreachable
      let c=goal; while(prev[c]!==start) c=prev[c]; // first cell after start
      let dx=(c%COLS)-sx, dy=((c/COLS)|0)-sy;
      if(dx>1)dx=-1; else if(dx<-1)dx=1;        // normalize tunnel wrap to ±1
      return {x:dx, y:dy};
    }
    function stepGhost(g){
      if(aligned(g)){
        // house interior = spawn cells + the door column; door-mouth cells (row7 sides) chase normally
        const inHouse = (g.y>=8 && g.y<=9 && g.x>=8 && g.x<=10) || (g.x===9 && g.y===7);
        let tx,ty;
        if(inHouse){ tx=g.x<9?8:10; ty=6; }   // route out through an open door mouth
        else if(fright){ // flee: aim for the maze corner farthest from pac
          tx = pac.x<COLS/2 ? COLS-2 : 1;
          ty = pac.y<ROWS/2 ? ROWS-2 : 1;
        } else { tx=pac.x; ty=pac.y; }
        let best=bfsStep(g.x,g.y,tx,ty);
        if(!best || (best.x===0&&best.y===0)){
          // fallback: any non-wall non-reverse neighbour, else reverse
          const opts=[];
          for(const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
            if(d.x===-g.dir.x&&d.y===-g.dir.y)continue;
            if(!isWall(g.x+d.x,g.y+d.y,true))opts.push(d);
          }
          if(opts.length)best=opts[(Math.random()*opts.length)|0];
          else { const r={x:-g.dir.x,y:-g.dir.y}; best=(!isWall(g.x+r.x,g.y+r.y,true))?r:{x:0,y:0}; }
        }
        if(!inHouse&&fright&&Math.random()<0.18){ // occasional jitter while fleeing
          const opts=[];
          for(const d of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}])
            if(!(d.x===-g.dir.x&&d.y===-g.dir.y)&&!isWall(g.x+d.x,g.y+d.y,true))opts.push(d);
          if(opts.length)best=opts[(Math.random()*opts.length)|0];
        }
        g.dir=best; g.x+=best.x; g.y+=best.y; tunnelWrap(g);
      }
      const gs=(fright?1.1:1.5)*speedScale;
      moveEntity(g,gs);
    }

    function checkCollide(){
      for(const g of ghosts){
        const dx=Math.abs(g.px-pac.px), dy=Math.abs(g.py-pac.py);
        if(dx<CELL*0.6&&dy<CELL*0.6){
          if(fright){ ghostEat++; score+=200*ghostEat; host.setScore(score);
            S.hit(); flash=Math.max(flash,0.4);
            burst(OX+g.px+CELL/2,OY+g.py+CELL/2,g.c,16,3.5);
            const s=startG[ghosts.indexOf(g)]||startG[0];
            g.x=s.x;g.y=s.y;g.px=g.x*CELL;g.py=g.y*CELL;g.dir={x:0,y:-1}; }
          else { lives--; host.setScore(score);
            burst(OX+pac.px+CELL/2,OY+pac.py+CELL/2,'#ff5050',22,4);
            if(lives<=0){ deathFlash=1; }
            else { S.blip(); flash=Math.max(flash,0.5);
              pac.x=9;pac.y=15;pac.px=9*CELL;pac.py=15*CELL;pac.dir={x:0,y:0};pac.next={x:0,y:0};
              for(let i=0;i<ghosts.length;i++){ const gg=ghosts[i],s=startG[i];
                gg.x=s.x;gg.y=s.y;gg.px=gg.x*CELL;gg.py=gg.y*CELL;gg.dir={x:0,y:-1};}
              fright=false;frightT=0; break; }
          }
        }
      }
    }

    function update(){
      stepPac();
      for(const g of ghosts)stepGhost(g);
      if(fright){ frightT-=0.0045*speedScale; if(frightT<=0){fright=false;frightT=0;} }
      checkCollide();
      stepParts();
      if(flash>0)flash=Math.max(0,flash-0.04);
    }

    function draw(){
      ctx.fillStyle='#02040a'; ctx.fillRect(0,0,W,H);
      // maze
      for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
        const ch=grid[y][x], cx=OX+x*CELL, cy=OY+y*CELL;
        if(ch==='#'){ ctx.fillStyle='#0b1f6b'; ctx.fillRect(cx+2,cy+2,CELL-4,CELL-4);
          ctx.fillStyle='#3358ff'; ctx.fillRect(cx+5,cy+5,CELL-10,CELL-10); }
        else if(ch==='-'){ ctx.fillStyle='#ff7bd0'; ctx.fillRect(cx+2,cy+CELL/2-2,CELL-4,4); }
        else if(ch==='.'){ ctx.fillStyle='#ffe14d'; ctx.fillRect(cx+CELL/2-2,cy+CELL/2-2,4,4); }
        else if(ch==='o'){ const r=4+Math.sin(Date.now()/120)*2;
          ctx.fillStyle='#fff7b0'; ctx.beginPath(); ctx.arc(cx+CELL/2,cy+CELL/2,r,0,7); ctx.fill(); }
      }
      // ghosts
      for(const g of ghosts){
        const gx=OX+g.px+CELL/2, gy=OY+g.py+CELL/2, r=CELL*0.42;
        ctx.fillStyle= fright? (frightT<0.25&&(Date.now()/150|0)%2? '#ffffff':'#2a5bff') : g.c;
        ctx.beginPath(); ctx.arc(gx,gy-2,r,Math.PI,0); ctx.lineTo(gx+r,gy+r-2);
        for(let i=0;i<3;i++){ctx.lineTo(gx+r-(i*2+1)*r/3,gy+r-6-2);ctx.lineTo(gx+r-(i*2+2)*r/3,gy+r-2);}
        ctx.closePath(); ctx.fill();
        ctx.fillStyle='#fff'; ctx.fillRect(gx-r*0.45,gy-r*0.4,4,5); ctx.fillRect(gx+r*0.1,gy-r*0.4,4,5);
        ctx.fillStyle='#0a0a2a'; ctx.fillRect(gx-r*0.4+g.dir.x,gy-r*0.3+g.dir.y,2,3); ctx.fillRect(gx+r*0.15+g.dir.x,gy-r*0.3+g.dir.y,2,3);
      }
      // pac
      const pcx=OX+pac.px+CELL/2, pcy=OY+pac.py+CELL/2, pr=CELL*0.45;
      const open=Math.abs(Math.sin(pac.mouth*Math.PI))*0.32;
      let ang=0; if(pac.dir.x>0)ang=0; else if(pac.dir.x<0)ang=Math.PI; else if(pac.dir.y<0)ang=-Math.PI/2; else if(pac.dir.y>0)ang=Math.PI/2;
      ctx.fillStyle='#ffe14d'; ctx.shadowColor='#ffe14d'; ctx.shadowBlur=12;
      ctx.beginPath(); ctx.moveTo(pcx,pcy);
      ctx.arc(pcx,pcy,pr,ang+open*Math.PI,ang+(2-open)*Math.PI); ctx.closePath(); ctx.fill();
      ctx.shadowBlur=0;
      // particles (cheap; pooled)
      for(const p of parts){ ctx.globalAlpha=Math.max(0,p.life);
        ctx.fillStyle=p.col;
        if(p.star){ const s=2+p.life*3; ctx.fillRect(p.x-s/2,p.y-0.5,s,1); ctx.fillRect(p.x-0.5,p.y-s/2,1,s); }
        else { const s=1.5+p.life*2.5; ctx.fillRect(p.x-s/2,p.y-s/2,s,s); } }
      ctx.globalAlpha=1;
      // screen flash on positive events
      if(flash>0){ ctx.fillStyle='rgba(255,225,77,'+(flash*0.3)+')'; ctx.fillRect(0,0,W,H); }
      // HUD
      ctx.fillStyle='#ffe14d'; ctx.font='14px monospace'; ctx.textAlign='left';
      ctx.fillText('SCORE '+score,OX,OY-6);
      ctx.textAlign='right'; ctx.fillText('LV '+level,OX+COLS*CELL,OY-6);
      ctx.textAlign='center';
      for(let i=0;i<lives;i++){ ctx.fillStyle='#ffe14d'; ctx.beginPath();
        ctx.arc(OX+12+i*20,OY+ROWS*CELL+12,7,0.25*Math.PI,1.75*Math.PI); ctx.lineTo(OX+12+i*20,OY+ROWS*CELL+12); ctx.fill(); }
      if(!started){ ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(0,0,W,H);
        ctx.fillStyle='#ffe14d'; ctx.font='20px monospace'; ctx.textAlign='center';
        ctx.fillText('PRESS A KEY TO MUNCH',W/2,H/2); }
    }

    function loop(t){
      if(deathFlash>0){ stepParts(); draw();
        deathFlash++; ctx.fillStyle=deathFlash%2?'rgba(255,225,77,0.25)':'rgba(0,0,0,0)'; ctx.fillRect(0,0,W,H);
        if(deathFlash<12)raf=requestAnimationFrame(loop); else host.gameOver(score);
        return; }
      if(!lastT)lastT=t; acc+=Math.min(t-lastT,100)/1000; lastT=t;
      const stepDt=1/60;
      while(acc>=stepDt){ acc-=stepDt; if(started)update(); if(deathFlash>0)break; }
      draw();
      raf=requestAnimationFrame(loop);
    }

    started=false;
    window.addEventListener('keydown',onKey);
    reset(true); raf=requestAnimationFrame(loop);
    return { stop(){ cancelAnimationFrame(raf); window.removeEventListener('keydown',onKey); } };
  }
});

ARCADE.registerGame({
  id:'blockfall', title:'BLOCKFALL',
  desc:'Stack the falling neon tetrominoes. Clear lines, climb the levels, never let the well overflow.',
  color:'#a14bff', howto:'A/D or ARROWS move · W/UP/SPACE rotate · S/DOWN soft drop',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {};
    const beep = (n)=>{ try{ if(typeof sfx[n]==='function') sfx[n](); }catch(e){} };
    const COLS=10, ROWS=20, CELL=22;
    const BX=Math.floor((W-COLS*CELL)/2)-50, BY=Math.floor((H-ROWS*CELL)/2);
    // each tetromino: list of rotation states (arrays of [x,y] cells) + neon color
    const PIECES={
      I:{color:'#19e6ff', rot:[[[0,1],[1,1],[2,1],[3,1]],[[2,0],[2,1],[2,2],[2,3]],[[0,2],[1,2],[2,2],[3,2]],[[1,0],[1,1],[1,2],[1,3]]]},
      O:{color:'#ffe11a', rot:[[[1,0],[2,0],[1,1],[2,1]]]},
      T:{color:'#c14bff', rot:[[[1,0],[0,1],[1,1],[2,1]],[[1,0],[1,1],[2,1],[1,2]],[[0,1],[1,1],[2,1],[1,2]],[[1,0],[0,1],[1,1],[1,2]]]},
      S:{color:'#39ff7a', rot:[[[1,0],[2,0],[0,1],[1,1]],[[1,0],[1,1],[2,1],[2,2]],[[1,1],[2,1],[0,2],[1,2]],[[0,0],[0,1],[1,1],[1,2]]]},
      Z:{color:'#ff3b5c', rot:[[[0,0],[1,0],[1,1],[2,1]],[[2,0],[1,1],[2,1],[1,2]],[[0,1],[1,1],[1,2],[2,2]],[[1,0],[0,1],[1,1],[0,2]]]},
      J:{color:'#3b6dff', rot:[[[0,0],[0,1],[1,1],[2,1]],[[1,0],[2,0],[1,1],[1,2]],[[0,1],[1,1],[2,1],[2,2]],[[1,0],[1,1],[0,2],[1,2]]]},
      L:{color:'#ff9b1a', rot:[[[2,0],[0,1],[1,1],[2,1]],[[1,0],[1,1],[1,2],[2,2]],[[0,1],[1,1],[2,1],[0,2]],[[0,0],[1,0],[1,1],[1,2]]]}
    };
    const KEYS=Object.keys(PIECES);
    const KICKS=[0,-1,1,-2,2]; // wall-kick offsets tried in order
    let grid,cur,nextK,score,lines,level,acc,alive,raf,lastT,bag;
    // juice state
    let parts=[];                 // particle burst array
    let flash=0;                  // global screen flash 0..1
    let shake=0;                  // screen-shake magnitude
    let rowFx=[];                 // {y, t} flashing cleared rows
    let lockFx=0;                 // brief glow pulse when a piece locks
    function refillBag(){ bag=KEYS.slice(); for(let i=bag.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[bag[i],bag[j]]=[bag[j],bag[i]];} }
    function drawKey(){ if(!bag||!bag.length)refillBag(); return bag.pop(); }
    function newGrid(){ const g=[]; for(let y=0;y<ROWS;y++){g.push(new Array(COLS).fill(null));} return g; }
    function cells(key,r,px,py){ const states=PIECES[key].rot; const st=states[r%states.length]; return st.map(c=>[c[0]+px,c[1]+py]); }
    function collide(key,r,px,py){ return cells(key,r,px,py).some(([x,y])=> x<0||x>=COLS||y>=ROWS || (y>=0&&grid[y][x])); }
    function spawn(){ const key=nextK; nextK=drawKey();
      cur={key:key, r:0, x:3, y:-1};
      if(collide(cur.key,cur.r,cur.x,cur.y)){ alive=false; } }
    function reset(){ grid=newGrid(); score=0; lines=0; level=1; acc=0; alive=true; lastT=0; refillBag(); nextK=drawKey(); parts=[]; flash=0; shake=0; rowFx=[]; lockFx=0; spawn(); host.setScore(0); }
    function fallInterval(){ return Math.max(0.06, 0.8 - (level-1)*0.07); }
    function burst(cx,cy,color,n){ for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, sp=1+Math.random()*3.4;
      parts.push({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1,life:1,col:color,r:1+Math.random()*2.2}); } if(parts.length>180)parts.splice(0,parts.length-180); }
    function move(dx){ if(!collide(cur.key,cur.r,cur.x+dx,cur.y)){ cur.x+=dx; beep('blip'); } }
    function rotate(){ const nr=(cur.r+1)%PIECES[cur.key].rot.length;
      for(const k of KICKS){ if(!collide(cur.key,nr,cur.x+k,cur.y)){ cur.r=nr; cur.x+=k; beep('blip'); return; } } }
    function lockPiece(){
      let topOut=false;
      for(const [x,y] of cells(cur.key,cur.r,cur.x,cur.y)){ if(y>=0&&y<ROWS)grid[y][x]=PIECES[cur.key].color; if(y<0){alive=false; topOut=true;} }
      lockFx=1; shake=Math.max(shake,2.5);
      if(!topOut) beep('hit');
      // clear full rows
      let cleared=0;
      for(let y=ROWS-1;y>=0;y--){ if(grid[y].every(c=>c)){
          rowFx.push({y:y, t:1});                     // flash the cleared row
          burst(BX+COLS*CELL/2, BY+y*CELL+CELL/2, '#ffffff', 14);
          grid.splice(y,1); grid.unshift(new Array(COLS).fill(null)); cleared++; y++; } }
      if(cleared){ const tbl={1:100,2:300,3:500,4:800}; score+=(tbl[cleared]||0)*level; lines+=cleared;
        const nl=Math.floor(lines/10)+1; const levelUp=nl>level; if(levelUp)level=nl; host.setScore(score);
        // juice + sound on clears
        flash=Math.min(1, 0.35+cleared*0.18); shake=Math.max(shake, 3+cleared*1.6);
        if(cleared>=4){ beep('powerup'); }       // TETRIS! big fanfare
        else { beep('clear'); }
        if(levelUp) beep('clear');                 // little extra ping on level up
      }
      if(alive)spawn();
    }
    function softDrop(){ if(!collide(cur.key,cur.r,cur.x,cur.y+1)){ cur.y++; } else { lockPiece(); } }
    function hardDrop(){ let dropped=0; while(!collide(cur.key,cur.r,cur.x,cur.y+1)){ cur.y++; score+=2; dropped++; }
      if(dropped){ shake=Math.max(shake,3.2); }
      host.setScore(score); lockPiece(); }
    function ghostY(){ let gy=cur.y; while(!collide(cur.key,cur.r,cur.x,gy+1))gy++; return gy; }
    function onKey(e){ if(!alive)return; const k=e.key;
      const handled = (k==='ArrowLeft'||k==='ArrowRight'||k==='ArrowUp'||k==='ArrowDown'||k===' '||k==='Enter');
      if(handled) e.preventDefault();
      if(k==='ArrowLeft'||k==='a'||k==='A')move(-1);
      else if(k==='ArrowRight'||k==='d'||k==='D')move(1);
      else if(k==='ArrowDown'||k==='s'||k==='S'){ softDrop(); score+=1; host.setScore(score); acc=0; }
      else if(k==='ArrowUp'||k==='w'||k==='W'||k===' ')rotate();
      else if(k==='Enter')hardDrop();
    }
    function cellRect(cx,cy){ return [BX+cx*CELL, BY+cy*CELL, CELL-2, CELL-2]; }
    function drawCell(cx,cy,color,alpha){ const [x,y,w,h]=cellRect(cx,cy);
      ctx.globalAlpha=alpha==null?1:alpha; ctx.fillStyle=color; ctx.fillRect(x,y,w,h);
      ctx.fillStyle='rgba(255,255,255,0.18)'; ctx.fillRect(x,y,w,3); ctx.globalAlpha=1; }
    function stepFx(){
      // particles
      for(let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.x+=p.vx; p.y+=p.vy; p.vy+=0.18; p.vx*=0.97; p.life-=0.045;
        if(p.life<=0)parts.splice(i,1); }
      if(flash>0)flash=Math.max(0,flash-0.06);
      if(shake>0)shake=Math.max(0,shake-0.45);
      if(lockFx>0)lockFx=Math.max(0,lockFx-0.12);
      for(let i=rowFx.length-1;i>=0;i--){ rowFx[i].t-=0.12; if(rowFx[i].t<=0)rowFx.splice(i,1); }
    }
    function draw(){
      const sx=shake>0?(Math.random()-0.5)*shake*2:0, sy=shake>0?(Math.random()-0.5)*shake*2:0;
      ctx.save(); ctx.translate(sx,sy);
      ctx.fillStyle='#02040a'; ctx.fillRect(-8,-8,W+16,H+16);
      // well background
      ctx.fillStyle='#070a18'; ctx.fillRect(BX-2,BY-2,COLS*CELL+4,ROWS*CELL+4);
      // grid lines
      ctx.strokeStyle='rgba(161,75,255,0.10)'; ctx.lineWidth=1;
      for(let x=0;x<=COLS;x++){ ctx.beginPath(); ctx.moveTo(BX+x*CELL,BY); ctx.lineTo(BX+x*CELL,BY+ROWS*CELL); ctx.stroke(); }
      for(let y=0;y<=ROWS;y++){ ctx.beginPath(); ctx.moveTo(BX,BY+y*CELL); ctx.lineTo(BX+COLS*CELL,BY+y*CELL); ctx.stroke(); }
      // settled blocks
      for(let y=0;y<ROWS;y++){ for(let x=0;x<COLS;x++){ if(grid[y][x])drawCell(x,y,grid[y][x]); } }
      // cleared-row flash overlay
      for(const f of rowFx){ ctx.globalAlpha=Math.max(0,f.t)*0.85; ctx.fillStyle='#ffffff';
        ctx.fillRect(BX,BY+f.y*CELL,COLS*CELL,CELL-1); ctx.globalAlpha=1; }
      if(cur){
        // ghost
        const gy=ghostY(); const gc=PIECES[cur.key].color;
        for(const [x,y] of cells(cur.key,cur.r,cur.x,gy)){ if(y>=0){ const [rx,ry,rw,rh]=cellRect(x,y); ctx.strokeStyle=gc; ctx.globalAlpha=0.45; ctx.strokeRect(rx+1,ry+1,rw-2,rh-2); ctx.globalAlpha=1; } }
        // active piece (with brief glow pulse after lock)
        if(lockFx>0){ ctx.save(); ctx.shadowColor=gc; ctx.shadowBlur=18*lockFx; }
        for(const [x,y] of cells(cur.key,cur.r,cur.x,cur.y)){ if(y>=0)drawCell(x,y,gc); }
        if(lockFx>0)ctx.restore();
      }
      // particles
      for(const p of parts){ ctx.globalAlpha=Math.max(0,p.life); ctx.fillStyle=p.col;
        ctx.fillRect(p.x-p.r,p.y-p.r,p.r*2,p.r*2); }
      ctx.globalAlpha=1;
      // border glow
      ctx.strokeStyle='#a14bff'; ctx.lineWidth=2; ctx.strokeRect(BX-2,BY-2,COLS*CELL+4,ROWS*CELL+4);
      // side panel
      const PX=BX+COLS*CELL+24;
      ctx.fillStyle='#a14bff'; ctx.font='bold 16px monospace'; ctx.textAlign='left';
      ctx.fillText('BLOCKFALL',PX,BY+14);
      ctx.fillStyle='#cfd6ff'; ctx.font='12px monospace';
      ctx.fillText('SCORE',PX,BY+50); ctx.fillStyle='#fff'; ctx.font='bold 18px monospace'; ctx.fillText(String(score),PX,BY+70);
      ctx.fillStyle='#cfd6ff'; ctx.font='12px monospace';
      ctx.fillText('LEVEL',PX,BY+100); ctx.fillStyle='#19e6ff'; ctx.font='bold 18px monospace'; ctx.fillText(String(level),PX,BY+120);
      ctx.fillStyle='#cfd6ff'; ctx.font='12px monospace';
      ctx.fillText('LINES',PX,BY+150); ctx.fillStyle='#39ff7a'; ctx.font='bold 18px monospace'; ctx.fillText(String(lines),PX,BY+170);
      // next piece preview
      ctx.fillStyle='#cfd6ff'; ctx.font='12px monospace'; ctx.fillText('NEXT',PX,BY+205);
      if(nextK){ const nc=PIECES[nextK].color; const st=PIECES[nextK].rot[0];
        for(const [cx,cy] of st){ const x=PX+cx*16, y=BY+215+cy*16; ctx.fillStyle=nc; ctx.fillRect(x,y,14,14); ctx.fillStyle='rgba(255,255,255,0.18)'; ctx.fillRect(x,y,14,3); } }
      ctx.fillStyle='rgba(207,214,255,0.6)'; ctx.font='10px monospace';
      ctx.fillText('ENTER = HARD DROP',PX,BY+ROWS*CELL-6);
      ctx.restore();
      // screen flash (drawn untranslated so it covers the whole canvas)
      if(flash>0){ ctx.fillStyle='rgba(255,255,255,'+(flash*0.5).toFixed(3)+')'; ctx.fillRect(0,0,W,H); }
    }
    function loop(t){
      if(!alive){ stepFx(); draw(); flashDie(); return; }
      if(!lastT)lastT=t; acc+=Math.min(t-lastT,100)/1000; lastT=t;
      const iv=fallInterval();
      while(acc>=iv && alive){ acc-=iv; softDrop(); }
      stepFx();
      draw();
      if(alive)raf=requestAnimationFrame(loop); else { flash=Math.max(flash,0.6); shake=Math.max(shake,5); flashDie(); }
    }
    let dieFrames=0;
    function flashDie(){ dieFrames++;
      stepFx();
      draw();
      ctx.fillStyle=dieFrames%2?'rgba(161,75,255,0.22)':'rgba(255,40,80,0.14)'; ctx.fillRect(0,0,W,H);
      if(dieFrames===1){ ctx.fillStyle='#fff'; ctx.font='bold 28px monospace'; ctx.textAlign='center'; ctx.fillText('TOP OUT',W/2,H/2); ctx.textAlign='left'; }
      if(dieFrames<14)raf=requestAnimationFrame(flashDie); else host.gameOver(score);
    }
    window.addEventListener('keydown',onKey);
    reset(); raf=requestAnimationFrame(loop);
    return { stop(){ cancelAnimationFrame(raf); window.removeEventListener('keydown',onKey); } };
  }
});

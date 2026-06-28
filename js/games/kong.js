ARCADE.registerGame({
  id:'kong', title:'KONG CLIMB',
  desc:'A girder tower, a barrel-hurling ape up top. Climb the ladders, hop the barrels, reach the beast.',
  color:'#ff6b35', howto:'LEFT/RIGHT walk · UP/DOWN climb · SPACE jump',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {}; // safe no-op fallbacks below
    const S = (n)=>{ try{ if(typeof sfx[n]==='function') sfx[n](); }catch(e){} };
    const GRAV=0.55, MOVE=2.2, JUMP=-8.6, CLIMB=2.0;
    // platform rows (y from bottom up), slight slope handled per-row
    const ROWS=5, ROWH=80, FLOOR=H-30;
    let player,barrels,ladders,platforms,score,level,alive,raf,lastT,spawnT,spawnGap,dieFrames,win,winFrames,blink;
    let parts,flash,jumpLock;

    function platformY(row,x){ // row 0=bottom, slight zigzag slope
      const baseY=FLOOR-row*ROWH;
      const slope=(row%2===0)?1:-1; // alternate tilt direction
      return baseY + slope*(x-W/2)*0.045;
    }
    function buildLevel(){
      platforms=[]; ladders=[];
      for(let r=0;r<ROWS;r++){
        platforms.push({row:r});
      }
      // ladders connect row r to r+1, alternate sides so player zigzags
      for(let r=0;r<ROWS-1;r++){
        const lx=(r%2===0)? W-110 : 110;
        ladders.push({x:lx, row:r, top:platformY(r+1,lx), bot:platformY(r,lx)});
      }
    }
    // ---- juice: cheap particle burst ----
    function burst(x,y,color,n,spd){
      for(let i=0;i<n;i++){
        const a=Math.random()*Math.PI*2, s=(0.4+Math.random())*(spd||2.2);
        parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1,life:1,col:color});
      }
    }
    function reset(){
      score=0; level=1; alive=true; win=false; lastT=0; dieFrames=0; winFrames=0; blink=0;
      parts=[]; flash=0; jumpLock=false;
      buildLevel();
      player={x:60,y:0,vy:0,onGround:false,onLadder:false,row:0,facing:1,scored:false};
      player.y=platformY(0,player.x)-16;
      barrels=[]; spawnT=0; spawnGap=140;
      host.setScore(0);
    }
    function startLevel(){
      buildLevel();
      player.x=60; player.row=0; player.vy=0; player.onLadder=false;
      player.y=platformY(0,player.x)-16;
      barrels=[]; spawnT=0; jumpLock=false;
      spawnGap=Math.max(55,140-level*12);
    }

    const keys={};
    function onDown(e){ keys[e.key.toLowerCase()]=true; keys[e.key]=true; }
    function onUp(e){ keys[e.key.toLowerCase()]=false; keys[e.key]=false; }
    function K(...n){ return n.some(k=>keys[k]); }

    function nearLadder(){
      for(const L of ladders){
        if(Math.abs(player.x+8-L.x)<16){
          const pTop=Math.min(L.top,L.bot)-20, pBot=Math.max(L.top,L.bot)+8;
          if(player.y+16>=pTop && player.y<=pBot) return L;
        }
      }
      return null;
    }

    function spawnBarrel(){
      barrels.push({x:W-90, y:platformY(ROWS-1,W-90)-12, vx:-1.6-level*0.18, row:ROWS-1, onLadder:false, lt:0, vy:0, scored:false});
    }

    function step(){
      // ---- input / movement ----
      const lad=nearLadder();
      const jumpKey=(K(' ','spacebar','space')||keys['Spacebar']);
      if(!jumpKey) jumpLock=false; // allow next jump only after key release (debounce blip)
      if(player.onLadder){
        player.vy=0;
        if(K('arrowup','w')) player.y-=CLIMB;
        if(K('arrowdown','s')) player.y+=CLIMB;
        if(lad){
          const top=Math.min(lad.top,lad.bot)-16, bot=Math.max(lad.top,lad.bot)-16;
          if(player.y<=top){ player.y=top; player.onLadder=false; player.row=lad.row+1; player.x=lad.x; }
          else if(player.y>=bot){ player.y=bot; player.onLadder=false; player.row=lad.row; player.x=lad.x; }
        }
        if(K('arrowleft','a')||K('arrowright','d')){
          // side-exit: fix player.row before leaving the ladder so gravity/platform calc uses the right platform
          if(lad){
            const mid=(lad.top+lad.bot)/2;
            player.row=(player.y<mid)?lad.row+1:lad.row;
          }
          player.row=Math.max(0,Math.min(ROWS-1,player.row));
          if(K('arrowleft','a')){player.x-=MOVE;player.facing=-1;}
          if(K('arrowright','d')){player.x+=MOVE;player.facing=1;}
          player.onLadder=false;
        }
      } else {
        if(K('arrowleft','a')){player.x-=MOVE;player.facing=-1;}
        if(K('arrowright','d')){player.x+=MOVE;player.facing=1;}
        // grab ladder
        if(lad && (K('arrowup','w')||K('arrowdown','s'))){
          player.onLadder=true; player.x=lad.x-8; player.vy=0;
        }
        // jump
        if(jumpKey && player.onGround && !jumpLock){
          player.vy=JUMP; player.onGround=false; jumpLock=true;
          S('blip');
          burst(player.x+8,player.y+16,'#ffd23f',5,1.6);
        }
      }
      player.x=Math.max(8,Math.min(W-24,player.x));

      // ---- gravity + platform collide (when not on ladder) ----
      if(!player.onLadder){
        player.vy+=GRAV; player.y+=player.vy;
        const gy=platformY(player.row,player.x+8)-16;
        if(player.y>=gy && player.vy>=0){
          player.y=gy; player.vy=0; player.onGround=true;
        } else player.onGround=false;
        // fall off the world
        if(player.y>H+40){ alive=false; S('hit'); burst(player.x+8,player.y+8,'#ff3b6b',16,3.2); flash=Math.max(flash,0.9); return; }
      }

      // ---- barrels ----
      spawnT++;
      if(spawnT>=spawnGap){ spawnT=0; spawnBarrel(); }
      for(const b of barrels){
        if(b.onLadder){
          // descend the ladder we committed to (ladderRow connects ladderRow -> ladderRow+1)
          b.y+=2.4;
          const L=ladders[b.ladderRow];
          const bot=L?Math.max(L.top,L.bot):H+999;
          if(b.y>=bot-12){
            b.y=bot-12; b.onLadder=false; b.row=L?L.row:Math.max(0,b.row-1);
            b.vx=(b.row%2===0)?-1.6-level*0.18:1.6+level*0.18;
          }
        } else {
          b.x+=b.vx;
          b.y=platformY(b.row,b.x)-12;
          // edge of girder -> drop to row below; on the floor row, roll off-screen
          if(b.x<70||b.x>W-70){
            if(b.row>0){ b.row--; b.vx=-b.vx; b.x+=b.vx*4; }
            // floor barrels keep their direction and leave the screen (then get filtered)
          }
          // chance to take a ladder down (ladder index b.row-1 connects row b.row-1 -> b.row)
          const li=b.row-1;
          if(li>=0){
            const L=ladders[li];
            if(L && Math.abs(b.x-L.x)<8 && Math.random()<0.04){
              b.onLadder=true; b.ladderRow=li; b.x=L.x; b.y=Math.min(L.top,L.bot);
            }
          }
        }
      }
      barrels=barrels.filter(b=>b.y<H+60 && b.x>-40 && b.x<W+40);

      // ---- jump-over scoring & hit detection ----
      for(const b of barrels){
        const dx=Math.abs((b.x)-(player.x+8)), dy=Math.abs((b.y)-(player.y+8));
        if(dx<18 && dy<18){ alive=false; S('hit'); burst(player.x+8,player.y+8,'#ff3b6b',16,3.2); flash=Math.max(flash,0.9); return; }
        // award points for hopping a barrel that passes under a jumping player
        if(!b.scored && dx<26 && player.y+16 < b.y-4 && !player.onGround){
          b.scored=true; score+=100; host.setScore(score);
          S('coin');
          // spark when clearing a barrel
          burst(b.x,b.y-6,'#39d0ff',9,2.6);
          flash=Math.max(flash,0.22);
        }
      }

      // ---- reach top (where the ape is) ----
      if(player.row>=ROWS-1 && player.y < platformY(ROWS-1,player.x)-12){
        win=true;
      }
    }

    function updateParts(){
      for(const p of parts){
        p.x+=p.vx; p.y+=p.vy; p.vy+=0.18; p.vx*=0.96; p.life-=0.035;
      }
      if(parts.length) parts=parts.filter(p=>p.life>0);
    }
    function drawParts(){
      for(const p of parts){
        ctx.globalAlpha=Math.max(0,p.life);
        ctx.fillStyle=p.col;
        const s=1+p.life*2.5;
        ctx.fillRect(p.x-s/2,p.y-s/2,s,s);
      }
      ctx.globalAlpha=1;
    }

    function drawApe(){
      const ax=W-86, ay=platformY(ROWS-1,W-86)-78;
      ctx.fillStyle='#5a3210'; ctx.fillRect(ax,ay,64,52);
      ctx.fillStyle='#7a4418'; ctx.fillRect(ax+10,ay+8,44,30);
      ctx.fillStyle='#f0d8b0'; ctx.fillRect(ax+16,ay+18,12,12); ctx.fillRect(ax+36,ay+18,12,12);
      ctx.fillStyle='#1a0a00'; ctx.fillRect(ax+19,ay+21,5,6); ctx.fillRect(ax+39,ay+21,5,6);
      ctx.fillStyle='#5a3210'; ctx.fillRect(ax-8,ay+14,10,26); ctx.fillRect(ax+62,ay+14,10,26);
      // little eyebrow scowl
      ctx.fillStyle='#3a1f08'; ctx.fillRect(ax+14,ay+14,18,4); ctx.fillRect(ax+34,ay+14,18,4);
    }

    function draw(){
      ctx.fillStyle='#02040a'; ctx.fillRect(0,0,W,H);
      // backdrop glow stripes
      ctx.fillStyle='rgba(255,107,53,0.05)';
      for(let i=0;i<6;i++) ctx.fillRect(0,i*84+10,W,2);

      // girders
      for(let r=0;r<ROWS;r++){
        const y0=platformY(r,40), y1=platformY(r,W-40);
        ctx.strokeStyle='#ff6b35'; ctx.lineWidth=8;
        ctx.beginPath(); ctx.moveTo(40,y0); ctx.lineTo(W-40,y1); ctx.stroke();
        ctx.strokeStyle='rgba(255,160,90,0.5)'; ctx.lineWidth=2;
        for(let x=44;x<W-44;x+=28){
          const yy=platformY(r,x);
          ctx.beginPath(); ctx.moveTo(x,yy-4); ctx.lineTo(x+10,yy+4); ctx.stroke();
        }
      }
      // ladders
      ctx.strokeStyle='#39d0ff'; ctx.lineWidth=3;
      for(const L of ladders){
        const yt=Math.min(L.top,L.bot)-16, yb=Math.max(L.top,L.bot);
        ctx.beginPath(); ctx.moveTo(L.x-8,yt); ctx.lineTo(L.x-8,yb);
        ctx.moveTo(L.x+8,yt); ctx.lineTo(L.x+8,yb); ctx.stroke();
        for(let y=yt;y<yb;y+=14){ ctx.beginPath(); ctx.moveTo(L.x-8,y); ctx.lineTo(L.x+8,y); ctx.stroke(); }
      }

      drawApe();

      // barrels (subtle neon rim glow)
      for(const b of barrels){
        ctx.fillStyle='#a0521c'; ctx.fillRect(b.x-11,b.y-9,22,18);
        ctx.fillStyle='#5a2c0a'; ctx.fillRect(b.x-11,b.y-3,22,3); ctx.fillRect(b.x-11,b.y+3,22,3);
        ctx.fillStyle='#c87838'; ctx.fillRect(b.x-3,b.y-9,4,18);
      }

      // player (glow when airborne for juice)
      const px=player.x, py=player.y;
      if(!player.onGround && !player.onLadder){
        ctx.save(); ctx.shadowColor='#ffd23f'; ctx.shadowBlur=10;
        ctx.fillStyle='#ffd23f'; ctx.fillRect(px,py,16,16); ctx.restore();
      } else {
        ctx.fillStyle='#ffd23f'; ctx.fillRect(px,py,16,16);
      }
      ctx.fillStyle='#ff3b6b'; ctx.fillRect(px,py+8,16,8);
      ctx.fillStyle='#02040a'; ctx.fillRect(px+(player.facing>0?9:3),py+3,4,4);
      if(player.onLadder){ ctx.fillStyle='#ffd23f'; ctx.fillRect(px+2,py-2,3,4); ctx.fillRect(px+11,py-2,3,4); }

      drawParts();

      // positive-event screen flash
      if(flash>0){
        ctx.fillStyle='rgba(255,210,63,'+(flash*0.4).toFixed(3)+')';
        ctx.fillRect(0,0,W,H);
        flash-=0.06; if(flash<0) flash=0;
      }

      // HUD
      ctx.fillStyle='#ff6b35'; ctx.font='bold 16px monospace';
      ctx.fillText('SCORE '+score,12,22);
      ctx.fillText('LEVEL '+level,W-110,22);
      ctx.fillStyle='#39d0ff'; ctx.font='11px monospace';
      ctx.fillText(host.playerName||'PLAYER',12,H-10);
    }

    function loop(t){
      if(win){ winSeq(); return; }
      if(!alive){ draw(); flashDie(); return; }
      if(!lastT)lastT=t;
      lastT=t;
      step();
      updateParts();
      if(win){
        winFrames=0; blink=0;
        S('powerup'); S('clear'); // reach the top: big event + fanfare
        burst(player.x+8,player.y+8,'#ffd23f',24,3.4);
        flash=1;
        raf=requestAnimationFrame(loop); return;
      }
      if(!alive){ draw(); flashDie(); return; }
      draw();
      raf=requestAnimationFrame(loop);
    }

    function winSeq(){
      updateParts();
      draw();
      winFrames++; blink++;
      if(blink%2){ ctx.fillStyle='rgba(255,107,53,0.18)'; ctx.fillRect(0,0,W,H); }
      ctx.fillStyle='#ffd23f'; ctx.font='bold 30px monospace'; ctx.textAlign='center';
      ctx.fillText('TOP REACHED!',W/2,H/2-10);
      ctx.font='bold 18px monospace'; ctx.fillStyle='#39d0ff';
      ctx.fillText('+'+(500*level)+' BONUS',W/2,H/2+24);
      ctx.textAlign='left';
      if(winFrames===1){ score+=500*level; host.setScore(score); }
      if(winFrames<46){ raf=requestAnimationFrame(winSeq); }
      else { win=false; level++; lastT=0; startLevel(); raf=requestAnimationFrame(loop); }
    }

    function flashDie(){
      updateParts();
      dieFrames++;
      ctx.fillStyle=dieFrames%2?'rgba(255,59,107,0.3)':'rgba(0,0,0,0)';
      ctx.fillRect(0,0,W,H);
      drawParts();
      ctx.fillStyle='#ff3b6b'; ctx.font='bold 28px monospace'; ctx.textAlign='center';
      ctx.fillText('SMASHED',W/2,H/2); ctx.textAlign='left';
      if(dieFrames<14) raf=requestAnimationFrame(flashDie);
      else host.gameOver(score);
    }

    window.addEventListener('keydown',onDown);
    window.addEventListener('keyup',onUp);
    reset();
    raf=requestAnimationFrame(loop);
    return { stop(){ cancelAnimationFrame(raf); window.removeEventListener('keydown',onDown); window.removeEventListener('keyup',onUp); } };
  }
});

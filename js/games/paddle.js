ARCADE.registerGame({
  id:'paddle', title:'PADDLE WAR',
  desc:'Classic PONG, endless rally. Return the ball off your left paddle as long as you can. Every return scores. Miss once and it is over.',
  color:'#16f4d0', howto:'UP/DOWN or W/S to move your paddle',
  start(host){
    const {ctx, width:W, height:H} = host;
    const sfx = host.sfx || {}; // safe no-ops if absent
    const NEON='#16f4d0', PAD_W=12, PAD_H=78, PAD_SPD=7, AI_X=W-24-PAD_W, P_X=24;
    let pY,aiY,ball,score,alive,raf,lastT,trail,aiJit,shake,flashHit,flashScore,parts;
    const keys={up:false,down:false};
    function reset(){
      pY=(H-PAD_H)/2; aiY=(H-PAD_H)/2; score=0; alive=true; lastT=0; trail=[]; shake=0; flashHit=0;
      flashScore=0; parts=[]; aiJit=0; resetBall(Math.random()<0.5?-1:1); host.setScore(0);
    }
    function resetBall(dir){
      const ang=(Math.random()*0.7-0.35); // shallow launch angle
      const sp=5.2;
      ball={x:W/2,y:H/2,px:W/2,vx:Math.cos(ang)*sp*dir,vy:Math.sin(ang)*sp,sp:sp,r:7};
      trail=[]; // clear so a fresh serve doesn't streak across the whole court
    }
    function onKeyDown(e){ const k=e.key;
      if(k==='ArrowUp'||k==='w'||k==='W')keys.up=true;
      else if(k==='ArrowDown'||k==='s'||k==='S')keys.down=true; }
    function onKeyUp(e){ const k=e.key;
      if(k==='ArrowUp'||k==='w'||k==='W')keys.up=false;
      else if(k==='ArrowDown'||k==='s'||k==='S')keys.down=false; }
    // cheap spark burst at a point
    function spark(x,y,col,n){
      for(let i=0;i<n;i++){
        const a=Math.random()*Math.PI*2, s=1.5+Math.random()*3.5;
        parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,col:col});
      }
      if(parts.length>90)parts.splice(0,parts.length-90);
    }
    function bounceOff(padCY,dirSign){
      // angle depends on where it hit the paddle (-1..1 from center)
      const rel=Math.max(-1,Math.min(1,(ball.y-padCY)/(PAD_H/2)));
      const maxAng=Math.PI*0.38;
      const ang=rel*maxAng;
      ball.sp=Math.min(14, ball.sp+0.45); // speed up each rally
      ball.vx=Math.cos(ang)*ball.sp*dirSign;
      ball.vy=Math.sin(ang)*ball.sp;
      shake=6; flashHit=6;
    }
    function update(){
      // player movement
      if(keys.up)pY-=PAD_SPD;
      if(keys.down)pY+=PAD_SPD;
      pY=Math.max(0,Math.min(H-PAD_H,pY));
      // AI: tracks ball but imperfect — slow reaction + jitter, worse as ball speeds up
      aiJit*=0.9; if(Math.random()<0.08)aiJit=(Math.random()*2-1)*46;
      const aiCY=aiY+PAD_H/2;
      const target=ball.y+aiJit;
      // AI only fully engages when ball heads its way; deliberately a touch too slow at high speed
      const aiMax=Math.max(3.4, 6.4-ball.sp*0.18);
      const lerp=(ball.vx>0)?0.115:0.06;
      let want=(target-aiCY)*lerp;
      want=Math.max(-aiMax,Math.min(aiMax,want));
      aiY+=want; aiY=Math.max(0,Math.min(H-PAD_H,aiY));
      // move ball (remember previous x for swept collision -> no tunneling at high speed)
      let bounced=false;
      ball.px=ball.x;
      ball.x+=ball.vx; ball.y+=ball.vy;
      // trail
      trail.push({x:ball.x,y:ball.y}); if(trail.length>14)trail.shift();
      // top/bottom walls
      if(ball.y-ball.r<0){ball.y=ball.r;ball.vy=-ball.vy; sfx.hit&&sfx.hit(); spark(ball.x,ball.r,NEON,5);}
      else if(ball.y+ball.r>H){ball.y=H-ball.r;ball.vy=-ball.vy; sfx.hit&&sfx.hit(); spark(ball.x,H-ball.r,NEON,5);}
      // player paddle (left) collision — swept: did the ball cross the paddle's right face this frame?
      const pFace=P_X+PAD_W;
      if(ball.vx<0 && ball.px-ball.r>=pFace && ball.x-ball.r<=pFace){
        if(ball.y>=pY-ball.r && ball.y<=pY+PAD_H+ball.r){
          ball.x=pFace+ball.r;
          bounceOff(pY+PAD_H/2,1);
          score++; host.setScore(score);
          flashScore=8;
          sfx.coin&&sfx.coin();           // rally point scored (single clean cue)
          if(score%10===0){ sfx.clear&&sfx.clear(); flashScore=14; } // milestone fanfare
          spark(ball.x,ball.y,NEON,12);
          bounced=true;
        }
      }
      // AI paddle (right) collision — swept across the paddle's left face
      const aFace=AI_X;
      if(!bounced && ball.vx>0 && ball.px+ball.r<=aFace && ball.x+ball.r>=aFace){
        if(ball.y>=aiY-ball.r && ball.y<=aiY+PAD_H+ball.r){
          ball.x=aFace-ball.r;
          bounceOff(aiY+PAD_H/2,-1);
          sfx.hit&&sfx.hit();             // rival paddle bounce
          spark(ball.x,ball.y,'#ff4ddb',8);
        }
      }
      // ball past right edge -> AI missed, give player a fresh serve (keeps rally alive)
      if(ball.x-ball.r>W){ resetBall(-1); }
      // ball past LEFT edge -> player missed -> game over
      if(ball.x+ball.r<0){ alive=false; }
      // advance particles
      for(let i=parts.length-1;i>=0;i--){
        const p=parts[i]; p.x+=p.vx; p.y+=p.vy; p.vx*=0.92; p.vy*=0.92; p.life-=0.05;
        if(p.life<=0)parts.splice(i,1);
      }
      if(shake>0)shake--; if(flashHit>0)flashHit--; if(flashScore>0)flashScore--;
    }
    function drawParts(){
      for(let i=0;i<parts.length;i++){
        const p=parts[i], a=Math.max(0,p.life);
        ctx.fillStyle=(p.col===NEON?'rgba(22,244,208,':'rgba(255,77,219,')+(a*0.9).toFixed(3)+')';
        const s=1.5+a*2.5;
        ctx.fillRect(p.x-s/2,p.y-s/2,s,s);
      }
    }
    function draw(){
      const sx=shake>0?(Math.random()*2-1)*shake:0, sy=shake>0?(Math.random()*2-1)*shake:0;
      ctx.save(); ctx.translate(sx,sy);
      ctx.fillStyle='#02040a'; ctx.fillRect(-8,-8,W+16,H+16);
      // dashed center line
      ctx.fillStyle='rgba(22,244,208,0.35)';
      for(let y=8;y<H;y+=28) ctx.fillRect(W/2-2,y,4,16);
      // brief court flash on a scored return
      if(flashScore>0){ ctx.fillStyle='rgba(22,244,208,'+(flashScore/8*0.12).toFixed(3)+')'; ctx.fillRect(-8,-8,W+16,H+16); }
      // score (your returns) live, big and glowing
      ctx.save(); ctx.shadowColor=NEON; ctx.shadowBlur=18;
      ctx.fillStyle=NEON; ctx.font='bold 46px monospace'; ctx.textAlign='center';
      ctx.fillText(String(score), W/2, 56);
      ctx.shadowBlur=0; ctx.font='10px monospace'; ctx.fillStyle='rgba(22,244,208,0.6)';
      ctx.fillText('RETURNS', W/2, 70);
      ctx.restore();
      ctx.textAlign='left';
      // labels
      ctx.fillStyle='rgba(22,244,208,0.5)'; ctx.font='9px monospace';
      ctx.fillText((host.playerName||'YOU').slice(0,10).toUpperCase(), 8, H-8);
      ctx.textAlign='right'; ctx.fillText('CPU', W-8, H-8); ctx.textAlign='left';
      // glowing ball trail
      for(let i=0;i<trail.length;i++){
        const t=trail[i], a=(i+1)/trail.length;
        ctx.fillStyle='rgba(22,244,208,'+(a*0.5).toFixed(3)+')';
        const rr=ball.r*a;
        ctx.fillRect(t.x-rr,t.y-rr,rr*2,rr*2);
      }
      // spark particles
      drawParts();
      // ball
      ctx.save(); ctx.shadowColor=NEON; ctx.shadowBlur=22; ctx.fillStyle='#eafffb';
      ctx.fillRect(ball.x-ball.r,ball.y-ball.r,ball.r*2,ball.r*2);
      ctx.restore();
      // player paddle (glow brighter on hit)
      ctx.save(); ctx.shadowColor=NEON; ctx.shadowBlur=flashHit>0?28:14;
      ctx.fillStyle=NEON; ctx.fillRect(P_X,pY,PAD_W,PAD_H);
      // AI paddle (magenta-ish rival tint)
      ctx.shadowColor='#ff4ddb'; ctx.fillStyle='#ff4ddb'; ctx.fillRect(AI_X,aiY,PAD_W,PAD_H);
      ctx.restore();
      // speed meter (top right) so player feels escalation
      const spd=Math.min(1,(ball.sp-5.2)/(14-5.2));
      ctx.fillStyle='rgba(255,255,255,0.12)'; ctx.fillRect(W-92,12,80,6);
      ctx.fillStyle=spd>0.7?'#ff4ddb':NEON; ctx.fillRect(W-92,12,80*spd,6);
      ctx.fillStyle='rgba(255,255,255,0.4)'; ctx.font='8px monospace'; ctx.fillText('SPEED',W-92,28);
      ctx.restore();
    }
    function loop(t){
      if(!alive){ draw(); flashDie(); return; }
      if(!lastT)lastT=t; lastT=t;
      update();
      if(!alive){ onDeath(); flashDie(); return; }
      draw();
      raf=requestAnimationFrame(loop);
    }
    let dieFrames=0, deathDone=false;
    function onDeath(){
      if(deathDone)return; deathDone=true;
      shake=12; // punchy death kick
      spark(ball.x<0?6:ball.x, ball.y, '#ff4ddb', 24);
    }
    function flashDie(){
      dieFrames++;
      // let the death shake/particles settle for the first few frames
      if(shake>0)shake--;
      for(let i=parts.length-1;i>=0;i--){
        const p=parts[i]; p.x+=p.vx; p.y+=p.vy; p.vx*=0.92; p.vy*=0.92; p.life-=0.05;
        if(p.life<=0)parts.splice(i,1);
      }
      draw();
      ctx.fillStyle=dieFrames%2?'rgba(255,45,149,0.28)':'rgba(0,0,0,0)';
      ctx.fillRect(0,0,W,H);
      ctx.fillStyle=NEON; ctx.font='bold 30px monospace'; ctx.textAlign='center';
      ctx.fillText('BALL LOST', W/2, H/2-6);
      ctx.font='14px monospace'; ctx.fillStyle='#fff';
      ctx.fillText(score+' RETURNS', W/2, H/2+22);
      ctx.textAlign='left';
      if(dieFrames<22)raf=requestAnimationFrame(flashDie); else host.gameOver(score);
    }
    window.addEventListener('keydown',onKeyDown);
    window.addEventListener('keyup',onKeyUp);
    reset(); raf=requestAnimationFrame(loop);
    return { stop(){ cancelAnimationFrame(raf);
      window.removeEventListener('keydown',onKeyDown);
      window.removeEventListener('keyup',onKeyUp); } };
  }
});

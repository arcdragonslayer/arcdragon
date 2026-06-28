/* ============================================================
   Sound — background music (assets/audio/bgm.mp3) + synth SFX
   (footstep/jump/punch/explode) + a volume settings panel.
   ============================================================ */
(function(){
  const KEY='arcpunk_sound';
  let cfg={music:0.45, sfx:0.85, muted:false};
  try{ cfg=Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))||{}); }catch(e){}
  let audio, actx, sfxGain, _nb, btn, panel, started=false, fileOk=true;

  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(cfg)); }catch(e){} }

  function init(){
    audio=new Audio('assets/audio/bgm.mp3'); audio.loop=true; audio.preload='auto';
    audio.volume=cfg.muted?0:cfg.music;
    audio.addEventListener('error',()=>{ fileOk=false; });
    buildUI();
    const kick=()=>{ resumeCtx(); if(!started && !cfg.muted && fileOk){ started=true; audio.play().catch(()=>{}); } };
    window.addEventListener('pointerdown',kick);
    window.addEventListener('keydown',kick);
    // subtle UI click blip on the main buttons/tabs/links
    document.addEventListener('click', function(e){
      const t=e.target&&e.target.closest&&e.target.closest('.btn,.hud-btn,.shop-tab,.opt,.hero-links a,.picker button');
      if(t) select();
    });
  }

  // ---- Web Audio (SFX) ----
  function resumeCtx(){
    if(!actx){ try{ const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return; actx=new AC();
      sfxGain=actx.createGain(); sfxGain.gain.value=cfg.muted?0:cfg.sfx; sfxGain.connect(actx.destination); }catch(e){} }
    if(actx && actx.state==='suspended') actx.resume();
  }
  function noiseBuf(){ if(_nb)return _nb; const n=(actx.sampleRate*0.4)|0; const b=actx.createBuffer(1,n,actx.sampleRate);
    const d=b.getChannelData(0); for(let i=0;i<n;i++)d[i]=Math.random()*2-1; _nb=b; return b; }
  function env(node,t,dur,peak){ const g=actx.createGain();
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.005); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    node.connect(g); g.connect(sfxGain); return g; }
  function canSfx(){ return actx && actx.state==='running' && !cfg.muted; }

  function step(){ if(!canSfx())return; const t=actx.currentTime; const s=actx.createBufferSource(); s.buffer=noiseBuf();
    const lp=actx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=600+Math.random()*500; s.connect(lp); env(lp,t,0.09,0.6); s.start(t); s.stop(t+0.1); }
  function jump(){ if(!canSfx())return; const t=actx.currentTime; const o=actx.createOscillator(); o.type='square';
    o.frequency.setValueAtTime(300,t); o.frequency.exponentialRampToValueAtTime(680,t+0.12); env(o,t,0.16,0.3); o.start(t); o.stop(t+0.18); }
  function punch(){ if(!canSfx())return; const t=actx.currentTime; const o=actx.createOscillator(); o.type='sine';
    o.frequency.setValueAtTime(170,t); o.frequency.exponentialRampToValueAtTime(60,t+0.12); env(o,t,0.16,0.5); o.start(t); o.stop(t+0.18);
    const s=actx.createBufferSource(); s.buffer=noiseBuf(); const lp=actx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=500; s.connect(lp); env(lp,t,0.1,0.4); s.start(t); s.stop(t+0.12); }
  function explode(){ if(!canSfx())return; const t=actx.currentTime; const s=actx.createBufferSource(); s.buffer=noiseBuf();
    const lp=actx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(2200,t); lp.frequency.exponentialRampToValueAtTime(200,t+0.3); s.connect(lp); env(lp,t,0.3,0.8); s.start(t); s.stop(t+0.34);
    const o=actx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(220,t); o.frequency.exponentialRampToValueAtTime(50,t+0.25); env(o,t,0.28,0.3); o.start(t); o.stop(t+0.3); }
  function blip(){ if(!canSfx())return; const t=actx.currentTime; const o=actx.createOscillator(); o.type='square'; o.frequency.setValueAtTime(880,t); env(o,t,0.06,0.25); o.start(t); o.stop(t+0.07); }
  // ---- arcade-cabinet SFX ----
  function tone(type,f0,f1,t,dur,peak){ const o=actx.createOscillator(); o.type=type;
    o.frequency.setValueAtTime(f0,t); if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+dur);
    env(o,t,dur,peak); o.start(t); o.stop(t+dur+0.02); }
  function coin(){ if(!canSfx())return; const t=actx.currentTime; tone('square',660,660,t,0.06,0.3); tone('square',988,988,t+0.06,0.13,0.32); }
  function hit(){ if(!canSfx())return; const t=actx.currentTime; const s=actx.createBufferSource(); s.buffer=noiseBuf();
    const lp=actx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=900; s.connect(lp); env(lp,t,0.08,0.5); s.start(t); s.stop(t+0.1); tone('sine',180,90,t,0.1,0.35); }
  function shoot(){ if(!canSfx())return; tone('square',820,180,actx.currentTime,0.12,0.26); }
  function clear(){ if(!canSfx())return; const t=actx.currentTime; [523,659,784,1047].forEach((f,i)=>tone('square',f,f,t+i*0.06,0.1,0.26)); }
  function over(){ if(!canSfx())return; const t=actx.currentTime; tone('sawtooth',440,110,t,0.5,0.34); tone('square',220,70,t+0.05,0.45,0.2); }
  function powerup(){ if(!canSfx())return; tone('square',300,1000,actx.currentTime,0.26,0.3); }
  function select(){ if(!canSfx())return; tone('square',680,680,actx.currentTime,0.05,0.22); }

  // ---- one-click MUTE / UNMUTE toggle (bottom-right; works in the hero + in-game) ----
  function buildUI(){
    btn=document.createElement('button'); btn.id='sound-toggle';
    btn.textContent=cfg.muted?'🔇':'🔊';
    btn.title=cfg.muted?'Sound OFF — click to turn on':'Sound ON — click to mute';
    document.body.appendChild(btn);
    btn.addEventListener('click',e=>{ e.stopPropagation(); toggleMute(); });
  }
  function toggleMute(){
    cfg.muted=!cfg.muted; save();
    if(btn){ btn.textContent=cfg.muted?'🔇':'🔊'; btn.title=cfg.muted?'Sound OFF — click to turn on':'Sound ON — click to mute'; }
    if(cfg.muted){ if(audio)audio.pause(); if(sfxGain)sfxGain.gain.value=0; }
    else { if(audio)audio.volume=cfg.music; if(sfxGain)sfxGain.gain.value=cfg.sfx; resumeCtx(); started=true; if(fileOk&&audio)audio.play().catch(()=>{}); }
  }

  window.Sound={ init, step, jump, punch, explode, blip, coin, hit, shoot, clear, over, powerup, select, toggleMute, get muted(){return cfg.muted;} };
  if(document.body) init(); else window.addEventListener('DOMContentLoaded', init);
})();

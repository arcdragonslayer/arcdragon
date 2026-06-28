/* ARCADEVERSE — Global CHAT panel (simulated live feed)
 * Self-contained vanilla-JS IIFE. Creates only window.CHAT.
 * Reads window.ARCADE.player.name for the local player's name.
 * window.CHAT.typing is read by the game engine to halt WASD while typing. */
(function () {
  'use strict';

  var MAX_MSGS = 30;

  // ---- Neon styling --------------------------------------------------------
  var css = '' +
    '#av-chat{position:fixed;left:14px;bottom:84px;width:300px;z-index:25;' +
    'display:none;flex-direction:column;pointer-events:auto;' +
    "font-family:var(--font-pixel,'Press Start 2P',monospace);" +
    'background:rgba(5,1,15,0.82);border:2px solid var(--neon-purple,#a14bff);' +
    'border-radius:8px;box-shadow:0 0 14px rgba(161,75,255,0.55),inset 0 0 10px rgba(22,244,208,0.10);' +
    'overflow:hidden;backdrop-filter:blur(2px);}' +
    '#av-chat.on{display:flex;}' +
    '#av-chat-head{font-size:8px;letter-spacing:1px;color:var(--neon-pink,#ff2d95);' +
    'padding:7px 9px 5px;border-bottom:1px solid rgba(161,75,255,0.4);' +
    'text-shadow:0 0 6px rgba(255,45,149,0.8);text-transform:uppercase;}' +
    '#av-chat-list{list-style:none;margin:0;padding:7px 9px;height:150px;overflow-y:auto;' +
    'font-size:8px;line-height:1.65;}' +
    '#av-chat-list li{margin:0 0 3px;word-wrap:break-word;overflow-wrap:break-word;}' +
    '#av-chat-list li .nm{font-weight:bold;}' +
    '#av-chat-list li .tx{color:#d7d2ec;}' +
    '#av-chat-list::-webkit-scrollbar{width:6px;}' +
    '#av-chat-list::-webkit-scrollbar-thumb{background:var(--neon-purple,#a14bff);border-radius:3px;}' +
    '#av-chat-list::-webkit-scrollbar-track{background:rgba(255,255,255,0.05);}' +
    '#av-chat-form{display:flex;border-top:1px solid rgba(161,75,255,0.4);}' +
    '#av-chat-input{flex:1;min-width:0;background:rgba(0,0,0,0.45);border:none;outline:none;' +
    'color:var(--neon-cyan,#16f4d0);font-family:inherit;font-size:8px;padding:8px 9px;}' +
    '#av-chat-input::placeholder{color:rgba(214,210,236,0.4);}' +
    '#av-chat-send{background:var(--neon-pink,#ff2d95);color:var(--bg-deep,#05010f);' +
    'border:none;font-family:inherit;font-size:8px;padding:0 10px;cursor:pointer;' +
    'text-transform:uppercase;transition:background .12s;}' +
    '#av-chat-send:hover{background:var(--neon-yellow,#ffe14d);}' +
    '#av-chat-send:active{background:var(--neon-green,#39ff14);}';

  var styleEl = document.createElement('style');
  styleEl.id = 'av-chat-style';
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ---- DOM -----------------------------------------------------------------
  var panel = document.createElement('div');
  panel.id = 'av-chat';

  var head = document.createElement('div');
  head.id = 'av-chat-head';
  head.textContent = '◆ GLOBAL CHAT';
  panel.appendChild(head);

  var list = document.createElement('ul');
  list.id = 'av-chat-list';
  panel.appendChild(list);

  var form = document.createElement('form');
  form.id = 'av-chat-form';

  var input = document.createElement('input');
  input.id = 'av-chat-input';
  input.type = 'text';
  input.maxLength = 120;
  input.autocomplete = 'off';
  input.placeholder = 'say something...';
  form.appendChild(input);

  var sendBtn = document.createElement('button');
  sendBtn.id = 'av-chat-send';
  sendBtn.type = 'submit';
  sendBtn.textContent = 'SEND';
  form.appendChild(sendBtn);

  panel.appendChild(form);
  document.body.appendChild(panel);

  // ---- ARCPLAYER bot (our helper that answers questions in global chat) -----
  var ARC = 'ARCPLAYER', ARC_COLOR = '#39ff14';
  var ARC_JOKES = [
    'lol 😄 pro tip: the dragon hits harder than my wifi.',
    'haha nice. also: have you tried NOT getting roasted by the ARCDRAGON? 🔥',
    'respect 🫡 i once soloed the Dragon King in my sleep (allegedly).',
    'gg. now go clear an arcade for me, slayer.',
    'big mood. anyway — connect Phantom and let\'s get that $DRAGO 💰'
  ];
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  // ARCPLAYER only chimes in when a real user ASKS something (a "?" or a help keyword)
  function isQuestion(t) {
    t = (t || '').toLowerCase();
    // only treat it as a question: a "?", a question word, or an explicit ask
    return /\?/.test(t)
        || /\b(how|what|whats|where|when|why|which|who|hows|can i|do i|does|is there|help|tutorial|cara|gimana|gmn|gimna|bagaimana)\b/.test(t);
  }
  // ARCPLAYER answer: use the Claude AI helper if the backend has a key, else keyword replies
  function arcReply(text) {
    if (window.Net && Net.ai) {
      Net.ai(text).then(function (reply) {
        addLine(ARC, reply || keywordReply(text), ARC_COLOR);
      }).catch(function () { addLine(ARC, keywordReply(text), ARC_COLOR); });
    } else {
      addLine(ARC, keywordReply(text), ARC_COLOR);
    }
  }
  // keyword-matched fallback answers (used when AI is off / unavailable)
  function keywordReply(text) {
    var q = (text || '').toLowerCase(), r;
    if (/airdrop|claim|\$?drago\b|token|reward|prize/.test(q))   // \b so "arcdragon" doesn't match here
      r = 'To get $DRAGO: beat the ARCDRAGON boss (50,000 $DRAGO!), then open 🪂 AIRDROP → CLAIM TO WALLET. Connect Phantom first — guests can\'t claim. 👻';
    else if (/referral|invite|refer|\bcode\b/.test(q))
      r = 'Every wallet gets 1 referral code in the 🪂 AIRDROP panel — share it to invite more slayers!';
    else if (/arcdragon|dragon|boss|gate|final|raja|\bking\b|how.*(enter|join)|masuk/.test(q))
      r = 'The ARCDRAGON gate is LOCKED until you clear ALL 6 arcade machines. Play all 6 → the glowing RED GATE opens → step in & slay the Dragon King! 🐉⚔️';
    else if (/how.*play|control|move|jump|\brun\b|attack|wasd|keys?|main/.test(q))
      r = 'WASD to move, mouse to look, double-tap a direction to RUN, SPACE to jump, CLICK to attack, E to interact. 🎮';
    else if (/level|\bxp\b|rank|leaderboard/.test(q))
      r = 'Earn $DRAGO to LEVEL UP — your level floats above your head. Slay the dragon to top the 🐉 DRAGON SLAYERS board!';
    else if (/shop|\bpet\b|gear|buy|store/.test(q))
      r = 'Spend $DRAGO at the plaza shops — grab gear & a pet that follows you around. 🐾';
    else if (/guest/.test(q))
      r = 'Guest mode is view-only — you can look around, but connect Phantom to actually earn & claim $DRAGO. 👻';
    else if (/^\s*(hi|hello|hey|gm|yo|sup|halo|hai)\b/.test(q))
      r = 'gm! 👋 ask me anything — how to AIRDROP, how to enter the ARCDRAGON, or the CONTROLS.';
    else if (/thank|thx|\bty\b/.test(q))
      r = 'anytime, slayer! now go melt that dragon. 🐉🔥';
    else
      r = 'good question! I can help with 🪂 AIRDROP, 🐉 how to enter the ARCDRAGON, the CONTROLS, levels & shops — just ask!';
    return r;
  }

  function localName() {
    try {
      if (window.ARCADE && window.ARCADE.player && window.ARCADE.player.name) {
        return String(window.ARCADE.player.name);
      }
    } catch (e) { /* ignore */ }
    return 'YOU';
  }

  // ---- Core: addLine -------------------------------------------------------
  function addLine(name, text, color) {
    var li = document.createElement('li');

    var nmSpan = document.createElement('span');
    nmSpan.className = 'nm';
    nmSpan.style.color = color || '#16f4d0';
    nmSpan.style.textShadow = '0 0 5px ' + (color || '#16f4d0');
    nmSpan.textContent = String(name) + ': ';

    var txSpan = document.createElement('span');
    txSpan.className = 'tx';
    txSpan.textContent = String(text); // textContent => safe (escapes < > &)

    li.appendChild(nmSpan);
    li.appendChild(txSpan);
    list.appendChild(li);

    // Trim to last MAX_MSGS
    while (list.childNodes.length > MAX_MSGS) {
      list.removeChild(list.firstChild);
    }

    list.scrollTop = list.scrollHeight;
  }

  function addSystem(text) {
    var li = document.createElement('li');
    var span = document.createElement('span');
    span.className = 'tx';
    span.style.color = '#ffe14d';
    span.style.textShadow = '0 0 6px rgba(255,225,77,0.8)';
    span.textContent = String(text);
    li.appendChild(span);
    list.appendChild(li);
    while (list.childNodes.length > MAX_MSGS) {
      list.removeChild(list.firstChild);
    }
    list.scrollTop = list.scrollHeight;
  }

  // ---- Player send ---------------------------------------------------------
  var locked = false;   // guests can't chat
  function sendPlayer() {
    if (locked) { addSystem('👻 Connect your wallet to chat'); input.value=''; return; }
    var text = (input.value || '').trim();
    if (!text) { return; }
    addLine(localName(), text, '#16f4d0');
    input.value = '';
    if (window.MP && MP.say) MP.say(text);   // broadcast to other live players
    if (isQuestion(text)) setTimeout(function(){ arcReply(text); }, 650 + Math.floor(Math.random() * 900));  // only answers questions
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    sendPlayer();
  });

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      input.blur();
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault();
      sendPlayer();
    }
  });

  // CRITICAL: the game engine polls window.CHAT.typing to halt WASD while typing.
  input.addEventListener('focus', function () {
    CHAT.typing = true;
  });
  input.addEventListener('blur', function () {
    CHAT.typing = false;
  });

  // ---- Public API ----------------------------------------------------------
  var CHAT = {
    typing: false,
    isOpen: false,
    show: function () {
      panel.classList.add('on');
      CHAT.isOpen = true;
    },
    hide: function () {
      panel.classList.remove('on');
      CHAT.isOpen = false;
      if (document.activeElement === input) { input.blur(); }
    },
    setLocked: function (b) {   // guest → can't chat
      locked = !!b;
      input.disabled = !!b;
      input.placeholder = b ? '👻 connect wallet to chat…' : 'say something...';
      sendBtn.disabled = !!b; sendBtn.style.opacity = b ? '0.45' : '';
      if (b && document.activeElement === input) { input.blur(); }
    },
    addLine: addLine
  };

  window.CHAT = CHAT;

  // ---- Seed: NO fake NPC feed — only ARCPLAYER greets; real users fill it ---
  addSystem('★ Welcome to ARCDRAGON SLAYER global chat');
  addLine('ARCPLAYER', 'gm slayers! 👋 ask me anything — how to AIRDROP, how to enter the ARCDRAGON, or the CONTROLS.', '#39ff14');

})();

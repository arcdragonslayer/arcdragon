/* ARCADEVERSE — RANK / LEADERBOARDS overlay module
 * Vanilla JS, no modules. Exposes window.RANK = { open(), close(), isOpen }.
 * Self-contained IIFE; injects its own CSS + DOM. */
(function () {
  'use strict';

  // category id -> label
  var CATS = [
    ['serpent', 'SERPENT'],
    ['paddle', 'PADDLE WAR'],
    ['blockfall', 'BLOCKFALL'],
    ['invaders', 'STAR INVADERS'],
    ['chomp', 'CHOMP'],
    ['kong', 'KONG CLIMB'],
    ['stage', 'NEON STAGE'],
    ['arena', 'MONSTER ARENA'],
    ['dungeon', 'CO-OP DUNGEON'],
    ['prizevault', 'PRIZE VAULT'],
    ['fishing', 'FISHING COVE'],
    ['dragon', '🐉 DRAGON SLAYERS']
  ];

  var RANK_COLORS = ['#ffe14d', '#16f4d0', '#a14bff']; // gold-ish / silver-ish / bronze-ish (neon)

  var overlay = null;     // div.overlay#rank-overlay
  var tabsEl = null;      // tab row container
  var panelEl = null;     // board panel container
  var current = null;     // current category id
  var built = false;

  function injectCSS() {
    var css = '' +
      '#rank-overlay{flex-direction:column;align-items:center;justify-content:center;' +
        'background:radial-gradient(circle at 50% 18%,rgba(161,75,255,.18),rgba(5,1,15,.94) 60%),var(--bg-deep,#05010f);' +
        'z-index:9000;font-family:var(--font-pixel,\'Press Start 2P\',monospace);color:#fff;' +
        'padding:18px;box-sizing:border-box;}' +
      '#rank-overlay *{box-sizing:border-box;}' +
      '#rank-overlay .rk-box{width:min(760px,96vw);max-height:92vh;display:flex;flex-direction:column;' +
        'background:rgba(8,2,22,.92);border:3px solid var(--neon-pink,#ff2d95);border-radius:10px;' +
        'box-shadow:0 0 24px rgba(255,45,149,.55),0 0 60px rgba(161,75,255,.35),inset 0 0 18px rgba(22,244,208,.08);' +
        'padding:16px;overflow:hidden;}' +
      '#rank-overlay .rk-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;}' +
      '#rank-overlay .rk-title{font-size:15px;color:var(--neon-cyan,#16f4d0);' +
        'text-shadow:0 0 8px var(--neon-cyan,#16f4d0),0 0 16px rgba(22,244,208,.5);letter-spacing:1px;}' +
      '#rank-overlay .rk-x{cursor:pointer;font-size:14px;color:var(--neon-pink,#ff2d95);background:transparent;' +
        'border:2px solid var(--neon-pink,#ff2d95);border-radius:6px;padding:6px 9px;line-height:1;' +
        'text-shadow:0 0 6px var(--neon-pink,#ff2d95);transition:transform .12s,box-shadow .12s;}' +
      '#rank-overlay .rk-x:hover{transform:scale(1.08);box-shadow:0 0 12px var(--neon-pink,#ff2d95);}' +
      '#rank-overlay .rk-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;}' +
      '#rank-overlay .rk-tab{cursor:pointer;font-family:inherit;font-size:8px;letter-spacing:.5px;' +
        'padding:7px 8px;border-radius:5px;border:2px solid var(--neon-purple,#a14bff);' +
        'background:rgba(161,75,255,.08);color:#cdb8ff;transition:all .12s;}' +
      '#rank-overlay .rk-tab:hover{color:#fff;box-shadow:0 0 8px var(--neon-purple,#a14bff);}' +
      '#rank-overlay .rk-tab.sel{background:var(--neon-purple,#a14bff);color:#fff;border-color:var(--neon-cyan,#16f4d0);' +
        'box-shadow:0 0 12px var(--neon-purple,#a14bff),0 0 4px var(--neon-cyan,#16f4d0);}' +
      '#rank-overlay .rk-panel{flex:1;overflow-y:auto;border:2px solid var(--neon-cyan,#16f4d0);border-radius:8px;' +
        'background:rgba(2,0,8,.6);padding:10px;box-shadow:inset 0 0 14px rgba(22,244,208,.12);}' +
      '#rank-overlay .rk-board-title{font-size:11px;color:var(--neon-yellow,#ffe14d);margin-bottom:10px;' +
        'text-shadow:0 0 6px var(--neon-yellow,#ffe14d);}' +
      '#rank-overlay .rk-row{display:flex;align-items:center;gap:8px;font-size:9px;padding:7px 8px;' +
        'border-bottom:1px dashed rgba(255,255,255,.08);}' +
      '#rank-overlay .rk-row:last-child{border-bottom:none;}' +
      '#rank-overlay .rk-pos{width:34px;flex:0 0 34px;color:#9aa;}' +
      '#rank-overlay .rk-name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e8e8ff;}' +
      '#rank-overlay .rk-dots{flex:0 0 14px;color:rgba(255,255,255,.18);overflow:hidden;text-align:center;}' +
      '#rank-overlay .rk-score{flex:0 0 auto;color:var(--neon-cyan,#16f4d0);text-shadow:0 0 5px rgba(22,244,208,.6);}' +
      '#rank-overlay .rk-row.me .rk-name,#rank-overlay .rk-row.me .rk-score{color:var(--neon-green,#39ff14);' +
        'text-shadow:0 0 7px var(--neon-green,#39ff14);}' +
      '#rank-overlay .rk-row.me{background:rgba(57,255,20,.06);border-radius:4px;}' +
      '#rank-overlay .rk-empty{font-size:10px;color:var(--neon-pink,#ff2d95);text-align:center;padding:28px 10px;' +
        'text-shadow:0 0 7px rgba(255,45,149,.5);line-height:1.6;}';
    var s = document.createElement('style');
    s.id = 'rank-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function myName() {
    return (window.ARCADE && window.ARCADE.player && window.ARCADE.player.name) || null;
  }

  function fmtScore(n) {
    var v = Number(n);
    if (!isFinite(v)) { return String(n == null ? 0 : n); }
    return v.toLocaleString('en-US');
  }

  function esc(t) {
    var d = document.createElement('div');
    d.textContent = (t == null ? '' : String(t));
    return d.innerHTML;
  }

  function renderBoard(id) {
    current = id;
    // update tab selection
    if (tabsEl) {
      var tabs = tabsEl.querySelectorAll('.rk-tab');
      for (var t = 0; t < tabs.length; t++) {
        tabs[t].classList.toggle('sel', tabs[t].getAttribute('data-id') === id);
      }
    }
    var label = id;
    for (var c = 0; c < CATS.length; c++) { if (CATS[c][0] === id) { label = CATS[c][1]; } }

    var list = [];
    try {
      if (window.Leaderboard && typeof window.Leaderboard.list === 'function') {
        list = window.Leaderboard.list(id) || [];
      }
    } catch (e) { list = []; }

    var mine = myName();
    var html = '<div class="rk-board-title">' + esc(label) + ' — TOP 10</div>';

    if (!list.length) {
      html += '<div class="rk-empty">no scores yet — go play!</div>';
    } else {
      for (var i = 0; i < list.length && i < 10; i++) {
        var e = list[i] || {};
        var isMe = !!e.justme || (mine != null && e.name === mine);
        var posColor = (i < 3) ? RANK_COLORS[i] : '#9aa';
        html += '<div class="rk-row' + (isMe ? ' me' : '') + '">' +
          '<span class="rk-pos" style="color:' + posColor + ';text-shadow:0 0 6px ' + posColor + '">#' + (i + 1) + '</span>' +
          '<span class="rk-name">' + esc(e.name || 'PLAYER') + '</span>' +
          '<span class="rk-dots">·</span>' +
          '<span class="rk-score">' + esc(fmtScore(e.score)) + '</span>' +
          '</div>';
      }
    }
    if (panelEl) { panelEl.innerHTML = html; panelEl.scrollTop = 0; }
  }

  function build() {
    if (built) { return; }
    built = true;
    injectCSS();

    overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.id = 'rank-overlay';

    var box = document.createElement('div');
    box.className = 'rk-box';

    var head = document.createElement('div');
    head.className = 'rk-head';
    var title = document.createElement('div');
    title.className = 'rk-title';
    title.textContent = '🏆 LEADERBOARDS';
    var xbtn = document.createElement('button');
    xbtn.className = 'rk-x';
    xbtn.type = 'button';
    xbtn.textContent = '✕';
    xbtn.addEventListener('click', function () { api.close(); });
    head.appendChild(title);
    head.appendChild(xbtn);

    tabsEl = document.createElement('div');
    tabsEl.className = 'rk-tabs';
    for (var c = 0; c < CATS.length; c++) {
      (function (cat) {
        var tab = document.createElement('button');
        tab.className = 'rk-tab';
        tab.type = 'button';
        tab.setAttribute('data-id', cat[0]);
        tab.textContent = cat[1];
        tab.addEventListener('click', function () { renderBoard(cat[0]); });
        tabsEl.appendChild(tab);
      })(CATS[c]);
    }

    panelEl = document.createElement('div');
    panelEl.className = 'rk-panel';

    box.appendChild(head);
    box.appendChild(tabsEl);
    box.appendChild(panelEl);
    overlay.appendChild(box);

    // clicking the dark backdrop (outside the box) closes
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) { api.close(); }
    });

    document.body.appendChild(overlay);
  }

  function onKey(ev) {
    if (api.isOpen && (ev.key === 'Escape' || ev.key === 'Esc')) {
      ev.preventDefault();
      api.close();
    }
  }

  var api = {
    isOpen: false,
    open: function () {
      build();
      if (window.World && typeof window.World.pause === 'function') {
        try { window.World.pause(); } catch (e) {}
      }
      renderBoard(CATS[0][0]); // default to first tab on open (per spec) + refresh data
      overlay.classList.add('on');
      api.isOpen = true;
    },
    close: function () {
      if (overlay) { overlay.classList.remove('on'); }
      api.isOpen = false;
      if (window.World && typeof window.World.resume === 'function') {
        try { window.World.resume(); } catch (e) {}
      }
    }
  };

  document.addEventListener('keydown', onKey);

  window.RANK = api;
})();

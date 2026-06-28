/* ============================================================
   Shop — accessory + pet store overlay (spends Wallet coins)
   ============================================================ */
(function(){
  const ACC=[
    {id:'none',name:'BARE HEAD',price:0,color:'#888'},
    {id:'visor',name:'CYBER VISOR',price:0,color:'#16f4d0'},
    {id:'cap',name:'ARCADE CAP',price:0,color:'#ff2d95'},
    {id:'antenna',name:'BOT ANTENNA',price:150,color:'#39ff14'},
    {id:'crown',name:'GOLD CROWN',price:300,color:'#ffe14d'},
    {id:'headphones',name:'BASS CANS',price:350,color:'#a14bff'},
    {id:'shades',name:'NEON SHADES',price:500,color:'#ff2d95'},
    {id:'horns',name:'DEMON HORNS',price:800,color:'#ff4d2d'},
    {id:'halo',name:'PIXEL HALO',price:1200,color:'#ffe14d'},
    {id:'tophat',name:'TOP HAT',price:1800,color:'#11042b'},
    {id:'wizard',name:'WIZARD HAT',price:3000,color:'#5b2a86'},
  ];
  let overlay, grid, tab='acc', titleEl, coinEl;

  function build(){
    overlay=document.createElement('div'); overlay.className='overlay'; overlay.id='shop-overlay';
    overlay.innerHTML=`
      <div class="synth-bg"><div class="sun"></div><div class="floor"></div></div>
      <div class="shop-panel">
        <button class="btn ghost shop-x" id="shop-x">✕</button>
        <div class="shop-head">
          <div class="shop-title" id="shop-title">SHOP</div>
          <div class="shop-coins"><span class="cpunk-coin"></span> <span id="shop-coins">0</span> DRAGO</div>
        </div>
        <div class="shop-tabs">
          <button class="shop-tab" data-t="acc">🛍️ ACCESSORIES</button>
          <button class="shop-tab" data-t="pet">🐾 PETS</button>
        </div>
        <div class="shop-grid" id="shop-grid"></div>
        <div class="shop-foot">earn DRAGO by playing the cabinets • ESC to leave</div>
      </div>`;
    document.body.appendChild(overlay);
    grid=overlay.querySelector('#shop-grid');
    titleEl=overlay.querySelector('#shop-title');
    coinEl=overlay.querySelector('#shop-coins');
    overlay.querySelector('#shop-x').onclick=close;
    overlay.querySelectorAll('.shop-tab').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render();});
    window.addEventListener('keydown',e=>{ if(SHOP.isOpen&&e.key==='Escape'){e.preventDefault();close();} },true);
  }

  function open(which){
    if(!overlay)build();
    tab=which||'acc';
    overlay.classList.add('on');
    SHOP.isOpen=true;
    render();
  }
  function close(){ overlay.classList.remove('on'); SHOP.isOpen=false; if(SHOP.onClose)SHOP.onClose(); }

  function render(){
    coinEl.textContent=Wallet.coins();
    overlay.querySelectorAll('.shop-tab').forEach(b=>b.classList.toggle('active',b.dataset.t===tab));
    titleEl.textContent = tab==='acc' ? '🛍️  ACCESSORY SHOP' : '🐾  PET SHOP';
    grid.innerHTML='';
    if(tab==='acc'){
      ACC.forEach(a=>grid.appendChild(card({
        id:a.id,name:a.name,price:a.price,color:a.color,
        owned:Wallet.ownsAcc(a.id),
        equipped:Wallet.equippedAcc()===a.id,
        glyph:'◆',
        buy:()=>Wallet.buyAcc(a.id,a.price),
        equip:()=>{Wallet.equipAcc(a.id); if(window.World&&World.applyAccessory)World.applyAccessory(a.id);},
      })));
    }else{
      // pet: include an "unequip" card
      grid.appendChild(card({
        id:'__none',name:'NO PET',price:0,color:'#444',owned:true,
        equipped:!Wallet.activePet(),glyph:'∅',
        buy:()=>true, equip:()=>{Wallet.setPet(null); if(window.World&&World.applyPet)World.applyPet(null);},
      }));
      Avatar.PETS.forEach(p=>grid.appendChild(card({
        id:p.id,name:p.name,price:p.price,color:p.color,
        owned:Wallet.ownsPet(p.id),
        equipped:Wallet.activePet()===p.id,
        glyph:'🐾',
        buy:()=>Wallet.buyPet(p.id,p.price),
        equip:()=>{Wallet.setPet(p.id); if(window.World&&World.applyPet)World.applyPet(p.id);},
      })));
    }
  }

  function card(it){
    const el=document.createElement('div'); el.className='shop-card';
    const canAfford=Wallet.coins()>=it.price;
    let btn;
    if(it.equipped) btn=`<div class="shop-btn equipped">✓ EQUIPPED</div>`;
    else if(it.owned) btn=`<button class="shop-btn equip">EQUIP</button>`;
    else btn=`<button class="shop-btn buy ${canAfford?'':'broke'}">DRAGO ${it.price}</button>`;
    el.innerHTML=`
      <div class="shop-thumb" style="--c:${it.color}"><span>${it.glyph}</span></div>
      <div class="shop-name">${it.name}</div>
      ${btn}`;
    const b=el.querySelector('button');
    if(b){
      b.onclick=()=>{
        if(b.classList.contains('equip')){ it.equip(); if(window.Sound)Sound.blip(); }
        else { if(!canAfford){ flash(el); if(window.Sound)Sound.hit(); return; } if(it.buy()){ if(window.Sound)Sound.coin(); } else { flash(el); return; } }
        render();
      };
    }
    if(it.equipped) el.classList.add('is-equipped');
    return el;
  }
  function flash(el){ el.style.animation='none'; void el.offsetWidth; el.style.animation='shake .3s'; }

  window.SHOP={ isOpen:false, open, close, onClose:null };
})();

/* ============================================================
   Wallet — coins + owned accessories/pets (localStorage)
   ============================================================ */
(function(){
  const KEY='arcadeverse_wallet_v1';
  const DEF={coins:200, acc:['none','visor','cap'], pets:[], equipAcc:null, pet:null, played:[], kills:0, dtries:0};

  function load(){ try{ return Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY))||{}); }catch(e){ return Object.assign({},DEF); } }
  let d=load();
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(d)); }catch(e){} if(W.onChange)W.onChange(); }

  const W={
    onChange:null,
    coins(){ return d.coins|0; },
    add(n){ n=Math.max(0,n|0); if(!n)return; d.coins+=n; save(); return n; },
    spend(n){ n=n|0; if(d.coins<n)return false; d.coins-=n; save(); return true; },

    ownsAcc(id){ return d.acc.includes(id); },
    buyAcc(id,price){ if(this.ownsAcc(id))return true; if(!this.spend(price))return false; d.acc.push(id); save(); return true; },
    equipAcc(id){ if(!this.ownsAcc(id))return false; d.equipAcc=id; save(); return true; },
    equippedAcc(){ return d.equipAcc; },

    ownsPet(id){ return d.pets.includes(id); },
    buyPet(id,price){ if(this.ownsPet(id))return true; if(!this.spend(price))return false; d.pets.push(id); save(); return true; },
    setPet(id){ if(id&&!this.ownsPet(id))return false; d.pet=id; save(); return true; },
    activePet(){ return d.pet; },

    grantAcc(id){ if(!d.acc.includes(id)){ d.acc.push(id); save(); } },  // free unlocks (prize vault)
    grantPet(id){ if(!d.pets.includes(id)){ d.pets.push(id); save(); } },

    // arcade progression (unlocks the dragon's lair) + dragon-slayer kills
    markPlayed(id){ if(!d.played)d.played=[]; if(id&&!d.played.includes(id)){ d.played.push(id); save(); } },
    played(){ return (d.played||[]).slice(); },
    addKill(){ d.kills=(d.kills|0)+1; save(); return d.kills; },
    kills(){ return d.kills|0; },
    dragonTry(){ d.dtries=(d.dtries|0)+1; save(); return d.dtries; },   // ARCDRAGON attempts (beatable on the 11th)
    dragonTries(){ return d.dtries|0; },

    // per-wallet profile sync (1 wallet = 1 slayer)
    loadData(p){ if(!p)return; if(typeof p.coins==='number')d.coins=p.coins;
      if(Array.isArray(p.acc))d.acc=p.acc.slice(); if(Array.isArray(p.pets))d.pets=p.pets.slice();
      if('equipAcc' in p)d.equipAcc=p.equipAcc; if('pet' in p)d.pet=p.pet;
      if(Array.isArray(p.played))d.played=p.played.slice(); if(typeof p.kills==='number')d.kills=p.kills;
      if(typeof p.dtries==='number')d.dtries=p.dtries; save(); },
    reset(){ d={coins:DEF.coins, acc:DEF.acc.slice(), pets:[], equipAcc:null, pet:null, played:[], kills:0, dtries:0}; save(); },
    all(){ return d; }
  };
  window.Wallet=W;
})();

  // =========================== CHEATS (this file is only part of the game with "cheats": true in brand.json; see tools/game-parts.ts) ===========================
  // Type a code anywhere in the game, like the old GTA cheats (no box to open): letters typed within 1.5 s of each other count.
  // Keys in a code still do their normal job as you type (e.g. P = photo mode); a matched code undoes any photo-mode toggle.
  const CHEATS={
    paldo:()=>{ earn(1000); floatMoney("+$1,000","#2f8a52"); toast("Cheat activated · PALDO! +$1,000"); saveGame(); },
    omsim:()=>{ fuel=1; hunger=1; health=1; if(flat) fixFlat(); toast("Cheat activated · OMSIM! Full tank, full belly, bike like new"); saveGame(); },   // dents clear once health is full
  };
  const CHEAT_MAX=Math.max(...Object.keys(CHEATS).map(k=>k.length));
  let cheatKeys=[], cheatAt=0;   // recent letters, each with the photo-mode state from just before it was pressed
  if(BRAND.cheats) addEventListener("keydown",e=>{ if(e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||"")) return;
    const m=/^Key([A-Z])$/.exec(e.code); if(!m) return;
    const now=performance.now(); if(now-cheatAt>1500) cheatKeys=[]; cheatAt=now;
    const c=m[1].toLowerCase(); cheatKeys.push({c,photo:c==="p"?!photo.on:photo.on});                 // P's own handler has already toggled photo mode
    if(cheatKeys.length>CHEAT_MAX) cheatKeys.shift();
    const typed=cheatKeys.map(k=>k.c).join("");
    for(const code in CHEATS){ if(!typed.endsWith(code)) continue;
      const was=cheatKeys[cheatKeys.length-code.length].photo; if(photo.on!==was) (photo.on?endPhoto:startPhoto)();
      cheatKeys=[]; CHEATS[code](); return; } });

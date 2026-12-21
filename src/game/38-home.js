  // =========================== HOME ===========================
  let homeHint="", homeHere=null, homeInside=false; const buySign=keySign("Buy home"), restSign=keySign("Rest");
  function updateHome(dt){ homeHint=""; homeHere=null; homeInside=false; let near=null, nd=26;
    for(const [,rec] of chunks){ const h=rec.home; if(!h) continue; const c=Math.cos(h.yaw), sn=Math.sin(h.yaw), dx=pos.x-h.cx, dz=pos.z-h.cz, lx=dx*c-dz*sn, lz=dx*sn+dz*c;
      const inside=Math.abs(lx-5.2)<2.7 && lz>-2.7 && lz<4.4, front=Math.abs(lx-5.2)<3.1 && lz>-2.7 && lz<10.8; h.roof.visible=!inside;
      if(front){ homeHere=h; homeInside=inside; } const d=Math.hypot(dx,dz); if(d<nd){ nd=d; near=h; } }
    const mine=homeHere && ownedHome===homeHere.key, stopped=Math.abs(speed)<1.2;
    if(homeHere && !mine){ homeHint = ownedHome ? "You already own a home" : ""; }   // the floating "G · Buy home" sign says the rest
    else if(mine){ homeHint = homeInside ? "" : "Ride into your garage to rest"; }
    const [hx,hz]=near?worldFromLocal(near.cx,near.cz,near.yaw,5.2,0.5):[0,0];
    if(near && ownedHome!==near.key && !ownedHome) showSign(buySign,hx,4.6,hz,!!homeHere); else buySign.visible=false;
    if(near && ownedHome===near.key) showSign(restSign,hx,4.6,hz,homeInside); else restSign.visible=false; }
  function homeAction(){ if(!homeHere || Math.abs(speed)>1.2) return false; const h=homeHere;
    if(ownedHome!==h.key){ if(ownedHome){ toast("You already own a home"); return true; }
      if(money<h.price){ toast("This home costs $"+h.price.toLocaleString()+" — you have $"+Math.max(0,Math.round(money)).toLocaleString()); return true; }
      pay(h.price); ownedHome=h.key; h.sale.visible=false; h.mail.visible=true; floatMoney("−$"+h.price.toLocaleString(),"#d63a30"); toast("Welcome home! Ride into the garage and press G to rest"); saveGame(); return true; }
    if(!homeInside) return true;
    fade.classList.add("on"); setTimeout(()=>{ const night=gameHour>=19||gameHour<6; health=1; fixFlat(); hunger=1; if(night) gameHour=7;
      toast(night?"Slept until 07:00 · bike fixed · ate breakfast":"Rested at home · bike fixed · had a meal"); saveGame(); fade.classList.remove("on"); },650); return true; }
  // AI-CONTEXT(simplified): homes are scenery now (no money to buy one), so G does nothing here and updateHome is not called


  // =========================== POINTS ===========================
  // AI-CONTEXT(simplified): there is no money any more. Each delivery scores points; the total is stats.earned, saved with the game.
  // pay() and PRICE stay as harmless stubs, so the old fuel / food / repair / home / police code (no longer called) still loads.
  const PRICE={fuel:0,food:0,repair:0,tow:0};
  const cashEl=document.getElementById("cash"); let cashShown=null;
  const DEBT_MAX=-100;
  function pay(amt){}
  function earn(amt){ stats.earned+=amt; cashEl.classList.add("pop"); setTimeout(()=>cashEl.classList.remove("pop"),180); }
  const fmtPts=n=>Math.round(n).toLocaleString()+" pts";
  function updateCash(){ const v=Math.round(stats.earned); if(v!==cashShown){ cashShown=v; cashEl.textContent=fmtPts(v); } }

  // ---- floating text over the bike ("+120 pts" when you deliver): rises and fades ----
  const floats=[];
  function floatMoney(text,color){ const c=document.createElement("canvas"); c.width=256; c.height=96; const x=c.getContext("2d");
    x.font="800 62px Fredoka, Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=color; x.fillText(text,128,50);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,fog:false})); sp.renderOrder=30; sp.scale.set(3.0,1.13,1);
    sp.position.set(pos.x,pos.y+3.2,pos.z); scene.add(sp); floats.push({sp,t:0}); }
  function updateFloats(dt){ for(let i=floats.length-1;i>=0;i--){ const f=floats[i]; f.t+=dt; const u=f.t/2.2;
      f.sp.position.set(pos.x,pos.y+3.2+u*2.2,pos.z); f.sp.material.opacity=u<0.25?1:Math.max(0,1-(u-0.25)/0.75);
      if(u>=1){ scene.remove(f.sp); f.sp.material.map.dispose(); f.sp.material.dispose(); floats.splice(i,1); } } }

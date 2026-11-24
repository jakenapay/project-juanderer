  // ---- engine smoke: dark grey puffs from the bonnet when health < 20% (thicker once broken down) ----
  const SMOKE_N=60, smoke=[]; let smokeIdx=0, smokeAcc=0;
  { const tex=(()=>{ const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d"), gr=x.createRadialGradient(32,32,2,32,32,30);
      gr.addColorStop(0,"rgba(255,255,255,1)"); gr.addColorStop(0.6,"rgba(255,255,255,.55)"); gr.addColorStop(1,"rgba(255,255,255,0)"); x.fillStyle=gr; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
    for(let i=0;i<SMOKE_N;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:0x3b3c40,transparent:true,opacity:0,depthWrite:false})); sp.renderOrder=5; sp.visible=false; scene.add(sp); smoke.push({sp,life:0,vx:0,vz:0,vy:0}); } }
  function updateSmoke(dt,fx,fz){
    const rate = health<=0 ? 22 : (health<0.2 ? 9+(0.2-health)*60 : 0);
    smokeAcc += rate*dt;
    while(smokeAcc>=1){ smokeAcc-=1; const p=smoke[smokeIdx]; smokeIdx=(smokeIdx+1)%SMOKE_N;
      p.life=1; p.sp.visible=true; p.sp.position.set(pos.x+fx*CAR_HL*0.62+(Math.random()-0.5)*0.6, pos.y+1.25, pos.z+fz*CAR_HL*0.62+(Math.random()-0.5)*0.6);
      p.vx=(Math.random()-0.5)*0.5-fx*speed*0.25; p.vz=(Math.random()-0.5)*0.5-fz*speed*0.25; p.vy=0.9+Math.random()*0.6;
      p.sp.material.color.setHex(health<=0?0x2c2d30:0x47484c); }
    for(const p of smoke){ if(p.life<=0) continue; p.life-=dt*0.5; if(p.life<=0){ p.sp.visible=false; continue; }
      p.sp.position.x+=p.vx*dt+0.25*dt; p.sp.position.y+=p.vy*dt; p.sp.position.z+=p.vz*dt; p.vx*=0.97; p.vz*=0.97;
      const age=1-p.life, sc=1.0+age*3.2; p.sp.scale.set(sc,sc,1); p.sp.material.opacity=Math.min(1,age*5)*p.life*0.9; }
  }
  // ---- floating "G · <action>" signs over the nearest restaurant/store, gas pump and mechanic garage ----
  function keySign(word){ const c=document.createElement("canvas"); c.width=320; c.height=128; const x=c.getContext("2d");
    x.font="800 44px Nunito Sans, sans-serif"; const W=Math.min(310, 112+x.measureText(word).width+34);
    const rr=(X,Y,W,H,R)=>{ x.beginPath(); x.moveTo(X+R,Y); x.arcTo(X+W,Y,X+W,Y+H,R); x.arcTo(X+W,Y+H,X,Y+H,R); x.arcTo(X,Y+H,X,Y,R); x.arcTo(X,Y,X+W,Y,R); x.closePath(); };
    x.fillStyle="rgba(255,255,255,0.22)"; rr(6,14,W-6,100,50); x.fill(); x.strokeStyle="rgba(255,255,255,0.75)"; x.lineWidth=3; x.stroke();   // see-through glass pill
    x.fillStyle=BRAND.colors.accent; rr(24,30,68,68,16); x.fill();
    x.fillStyle=BRAND.colors.onAccent; x.font="600 46px Fredoka, Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("G",58,66);
    x.font="800 44px Nunito Sans, sans-serif"; x.textAlign="left"; x.lineJoin="round"; x.lineWidth=7; x.strokeStyle="rgba(30,34,52,0.55)"; x.strokeText(word,112,66); x.fillStyle="#ffffff"; x.fillText(word,112,66);
    const t=new THREE.CanvasTexture(c); const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,fog:false}));
    sp.renderOrder=20; sp.visible=false; scene.add(sp); return sp; }
  const eatSign=keySign("Eat"), fuelSign=keySign("Refuel"), fixSign=keySign("Repair");
  function showSign(sp,x,y,z,here){ sp.visible=true; sp.position.set(x,y+Math.sin(performance.now()*0.004)*0.18,z); const k=here?1.15:1; sp.scale.set(4.25*k,1.7*k,1); sp.material.opacity=here?1:0.8; }
  // ---- fuel gauge HUD ----
  const fuelFill=document.getElementById("fuelFill"), fuelPct=document.getElementById("fuelPct"),
        fuelHint=document.getElementById("fuelHint"), fuelIcon=document.querySelector("#fuel svg");
  const spdVal=document.getElementById("spdVal"), spdUnit=document.getElementById("spdUnit"); let mph=false, spdShown=0;
  try{ mph=localStorage.getItem(BK("speed_unit"))==="mph"; }catch(e){}
  function setUnit(){ spdUnit.textContent=mph?"mph":"km/h"; }
  document.getElementById("speedo").addEventListener("click",()=>{ mph=!mph; setUnit(); try{ localStorage.setItem(BK("speed_unit"),mph?"mph":"kmh"); }catch(e){} });
  setUnit();
  function updateSpeedo(dt){ const v=Math.abs(speed)*(mph?2.23694:3.6); spdShown+=(v-spdShown)*Math.min(1,dt*8); const n=Math.round(spdShown); if(spdVal.textContent!==String(n)) spdVal.textContent=n; }
  const hpFill=document.getElementById("hpFill"), hpPct=document.getElementById("hpPct"), hpPanel=document.getElementById("health"), hpIcon=document.querySelector("#health svg");
  function damage(amt){ if(towing||amt<=0) return; health=Math.max(0,health-amt);
    hpPanel.classList.remove("hit"); void hpPanel.offsetWidth; hpPanel.classList.add("hit");
    if(health<=0){ speed=0; vLat=0; if(ap.active) stopAutoPark("Bike broken down"); toast("Bike broken down — press T to tow to a mechanic"); } }
  const hgFill=document.getElementById("hgFill"), hgPct=document.getElementById("hgPct"), hgIcon=document.querySelector("#hunger svg");
  function updateFuelHUD(nearPump){
    { const p=Math.round(hunger*100); hgFill.style.width=p+"%"; const c=hunger<0.2?"#d94f45":(hunger<0.4?"#e0a030":null);
      hgFill.style.background=c||BRAND.colors.gauge; hgIcon.style.color=c||""; if(hgPct.textContent!==p+"%") hgPct.textContent=p+"%"; }
    { const p=Math.round(health*100); hpFill.style.width=p+"%"; const c=health<0.2?"#d94f45":(health<0.4?"#e0a030":null);
      hpFill.style.background=c||BRAND.colors.gauge; hpIcon.style.color=c||""; if(hpPct.textContent!==p+"%") hpPct.textContent=p+"%"; }
    const p=Math.round(fuel*100);
    fuelFill.style.width=p+"%";
    const col = fuel<0.2?"#d94f45":(fuel<0.4?"#e0a030":null);   // red <20%, amber <40%, else default (near-black)
    fuelFill.style.background = col||BRAND.colors.gauge;
    fuelIcon.style.color = col||"";
    fuelPct.textContent=p+"%";
    if(health<=0){ fuelHint.hidden=false; fuelHint.textContent="Bike broken down — press T to tow to a mechanic"; }
    else if(repairing){ fuelHint.hidden=false; fuelHint.textContent="Repairing… "+Math.round(health*100)+"%"; }
    else if(eating){ fuelHint.hidden=false; fuelHint.textContent="Eating… "+Math.round(hunger*100)+"%"; }
    else if(refueling){ fuelHint.hidden=false; fuelHint.textContent="Refuelling… "+p+"%"; }
    else if(fuel<=0){ fuelHint.hidden=false; fuelHint.textContent="Out of fuel — press T for a tow"; }
    else if(homeHint){ fuelHint.hidden=false; fuelHint.textContent=homeHint; }
    else if(flat){ fuelHint.hidden=false; fuelHint.textContent="Flat tyre — fix it at a mechanic (or at home)"; }
    else if(hunger<0.2 && !foodHere){ fuelHint.hidden=false; fuelHint.textContent=hunger<=0?"Starving — eat at a convenience store or restaurant":"Hungry — stop at a convenience store or restaurant"; }
    else fuelHint.hidden=true;   // "press G to refuel / repair / eat / buy / rest" is shown by the floating sign over the place itself
  }
  // ---- roadside tow: fade out, drop the bike at the nearest station, fade back in ----
  const fade=document.getElementById("fade");
  function startTow(){
    if(towing) return; towing=true;
    // broken down → nearest mechanic garage (car is placed inside, repaired); out of fuel → nearest gas station
    const toShop=health<=0;
    const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK); let best=null, bd=1e9;
    for(let dx=-18;dx<=18;dx++) for(let dz=-18;dz<=18;dz++){ const gx=pcx+dx, gz=pcz+dz; if(toShop?!hasShop(gx,gz):!hasGas(gx,gz)) continue;
      const tp=toShop?shopSpawn(gx,gz):gasTowPoint(gx,gz), d=Math.hypot(pos.x-tp.x,pos.z-tp.z); if(d<bd){ bd=d; best=tp; } }
    fade.classList.add("on");
    setTimeout(()=>{
      if(best){ pos.x=best.x; pos.z=best.z; heading=best.yaw; }   // tow to the nearest station forecourt
      speed=0; vLat=0; if(toShop){ const bill=PRICE.tow+(1-health)*PRICE.repair+Math.max(0,0.3-fuel)*PRICE.fuel; health=1; fuel=Math.max(fuel,0.3); pay(bill); toast("Towed & repaired · −$"+Math.round(bill)+" · ride out when ready"); }
      else { const bill=PRICE.tow*0.7+Math.max(0,0.6-fuel)*PRICE.fuel; fuel=Math.max(fuel,0.6); pay(bill); toast("Towed & refuelled · −$"+Math.round(bill)); }
      if(best) updateChunks(pos.x,pos.z,true);
      rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2);
      fade.classList.remove("on");
      setTimeout(()=>{ towing=false; },550);
    },550);
  }

  // =========================== AUTO-PARK ===========================

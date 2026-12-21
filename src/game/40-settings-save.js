  // =========================== SETTINGS ===========================
  // AI-CONTEXT(fixed-graphics): graphics and world density are fixed, not settings: near view, low shadows, resolution capped for low-end devices that drops
  // automatically while the game lags, anti-aliasing always on (00-core.js), no frame-rate cap, light pedestrians and traffic.
  // An old save's values for these are dropped by cleanSave (01-world-chunks.js).
  const GFX=Object.freeze({view:"near",shadows:"low",sharp:"normal",autoRes:true,aa:true,fps:0,peds:"many",traffic:"normal"});
  const settings=Object.assign({showFps:false,fines:false,volume:80,music:true,controls:"buttons",cam:null},(SAVED&&SAVED.settings)||{});

  // ---- performance: FPS counter and automatic resolution (no frame-rate cap) ----
  const perf={last:0, n:0, cpu:0, t0:0, fps:0, scale:1, good:0, pr:0, tier:0, bad:0, calm:0, hold:0};
  const fpsEl=document.getElementById("fpsVal");
  // AI-CONTEXT(low-end): tuned so low-end phones and laptops don't lag. Pixels are the main cost: phones and weak machines
  // (≤4 CPU cores or ≤4 GB memory, where the browser says) draw at 1x, others at most 1.25x; auto-resolution can drop to half.
  const LOW_END=TOUCH || (navigator.hardwareConcurrency||8)<=4 || (navigator.deviceMemory||8)<=4;
  function basePR(){ const d=window.devicePixelRatio||1; return Math.min(d,LOW_END?1:1.25); }   // normal resolution
  function applyPR(){ const pr=Math.max(0.5,basePR()*perf.scale); if(Math.abs(pr-perf.pr)<0.01) return; perf.pr=pr; renderer.setPixelRatio(pr); renderer.setSize(innerWidth,innerHeight); }
  function perfGate(now){ perf.last=now; return true; }   // every animation frame is drawn: no frame-rate limit
  function perfDone(t0){   // after each drawn frame: count it, and once a second update the counter / resolution
    const now=performance.now(); perf.n++; perf.cpu+=now-t0; if(!perf.t0) perf.t0=now;
    const span=now-perf.t0; if(span<1000) return;
    perf.fps=perf.n*1000/span; const cpu=perf.cpu/perf.n; perf.n=0; perf.cpu=0; perf.t0=now;
    if(settings.showFps) fpsEl.textContent=Math.round(perf.fps)+" fps";
    if(document.hidden) return;
    const target=60, budget=1000/target;
    // too slow and the time isn't going on our own code (the graphics card is the bottleneck) → draw fewer pixels
    if(perf.fps<target*0.82 && cpu<budget*0.7 && perf.scale>0.5){ perf.scale=Math.max(0.5,perf.scale-0.15); perf.good=0; applyPR(); }
    else if(perf.fps>=target*0.95 && perf.scale<1){ if(++perf.good>=4){ perf.scale=Math.min(1,perf.scale+0.05); perf.good=0; applyPR(); } }
    else perf.good=0;
    autoQuality();
  }
  // AI-CONTEXT(auto-quality): when lowering the resolution isn't enough, the game steps its graphics down by itself, and back up once
  // it runs smoothly again. Tier 0 = full (sharp shadows), 1 = lighter shadows, 2 = no shadows and a quieter street.
  // A step needs several seconds in a row of lag (or of smooth play) and then waits, so it doesn't flip back and forth.
  // Anti-aliasing can't change without restarting the renderer, so it stays on.
  const BASE_CROWD={ped:LOW_END?10:14,dog:LOW_END?2:3,npc:LOW_END?6:8};
  function setTier(t){ perf.tier=t; perf.bad=perf.calm=0; perf.hold=t>0?8:5;
    const size=t===0?1024:512; sun.castShadow=t<2;
    if(sun.shadow.mapSize.x!==size){ sun.shadow.mapSize.set(size,size); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
    const k=t===2?0.6:1; PED_MAX=Math.round(BASE_CROWD.ped*k); DOG_MAX=Math.round(BASE_CROWD.dog*k); NPC_MAX=Math.round(BASE_CROWD.npc*k); }
  function autoQuality(){   // once a second, after the resolution step above
    if(perf.hold>0){ perf.hold--; return; }
    const lagging=perf.fps<40, minRes=perf.scale<=0.5 || perf.pr<=0.5+0.01;   // resolution goes first; then the heavier steps
    if(lagging && (minRes || perf.fps<28)){ if(++perf.bad>=3 && perf.tier<2) setTier(perf.tier+1); perf.calm=0; return; }
    perf.bad=0;
    if(perf.fps>=57 && perf.scale>=1 && perf.tier>0){ if(++perf.calm>=12) setTier(perf.tier-1); } else perf.calm=0; }

  function applySettings(first){
    if(first){   // the fixed graphics and world density (GFX above) are set once, at boot
      CHUNK_R=2; UNLOAD_R=CHUNK_R+1; fogMul=0.74;   // near view distance
      renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; sun.castShadow=true;   // shadows: lightly smoothed edges, a sharper map over a smaller area round the bike
      if(sun.shadow.mapSize.x!==1024){ sun.shadow.mapSize.set(1024,1024); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
      setTier(0); perf.hold=0; }   // pedestrians, dogs and traffic: fewer on weak devices
    applyPR();
    fpsEl.hidden=!settings.showFps; if(settings.showFps && perf.fps) fpsEl.textContent=Math.round(perf.fps)+" fps";
    document.body.classList.toggle("joy",TOUCH && settings.controls==="joystick");   // phones: joystick instead of the steering buttons + pedals
    if(first && settings.cam){ camDist=settings.cam.d||CAM_DIST0; camTilt=TOUCH?settings.cam.t||1:1; camYawOff=TOUCH?settings.cam.o||0:0; camDistEff=camDist; camCustom=true; }   // your saved camera view
    if(typeof snd!=="undefined" && snd.master) snd.master.gain.setTargetAtTime(snd.on?settings.volume/100:0,snd.ctx.currentTime,0.05);
  }
  function renderSettings(){ const box=document.getElementById("settingsMenu"); const back=box.querySelector(".menu-back"); box.innerHTML=""; box.appendChild(back);
    const head=t=>{ const h=document.createElement("div"); h.className="set-head"; h.textContent=t; box.appendChild(h); };
    const seg=(label,key,opts,note,onPick)=>{ const r=document.createElement("div"); r.className="set-row"; r.innerHTML='<span class="lbl">'+label+'</span>'; const g=document.createElement("div"); g.className="seg";
      const cur=settings[key];
      for(const [v,t] of opts){ const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-pressed",cur===v?"true":"false");
        b.addEventListener("click",()=>{ if(onPick) onPick(v); else settings[key]=v; applySettings(); saveGame(); renderSettings(); }); g.appendChild(b); }
      r.appendChild(g); if(note){ const n=document.createElement("span"); n.className="set-note"; n.textContent=note; r.appendChild(n); } box.appendChild(r); };
    head("Graphics");
    seg("Show FPS","showFps",[[true,"On"],[false,"Off"]]);
    head("Controls");
    if(TOUCH) seg("Riding","controls",[["buttons","Buttons"],["joystick","Joystick"]],settings.controls==="joystick"?"Push up to go, down to brake or reverse, sideways to steer":"‹ › to steer, Gas and Brake pedals");
    {       const cr=document.createElement("div"); cr.className="set-row"; cr.innerHTML='<span class="lbl">Camera</span>'; const cb=document.createElement("button"); cb.type="button"; cb.className="set-reload"; cb.textContent="Reset camera view";
      cb.addEventListener("click",()=>{ camResetView(); toast("Camera view reset"); }); cr.appendChild(cb);
      const cn=document.createElement("span"); cn.className="set-note"; cn.textContent=TOUCH?"Swipe to turn and tilt the view, pinch to zoom":"Drag to turn and tilt the view, scroll to zoom"; cr.appendChild(cn); box.appendChild(cr); }
    head("Sound");
    seg("Music","music",[[true,"On"],[false,"Off"]],"",v=>{ settings.music=v; if(typeof musicApply==="function") musicApply(); });
    const vr=document.createElement("div"); vr.className="set-row"; vr.innerHTML='<span class="lbl">Volume · <span id="volV">'+settings.volume+'%</span></span><input id="volRange" type="range" min="0" max="100" step="5" value="'+settings.volume+'">'; box.appendChild(vr);
    vr.querySelector("input").addEventListener("input",e=>{ settings.volume=+e.target.value; document.getElementById("volV").textContent=settings.volume+"%"; if(!snd.on && settings.volume>0) setSound(true); applySettings(); });
    vr.querySelector("input").addEventListener("change",()=>saveGame());
    const ng=document.createElement("button"); ng.className="danger"; ng.type="button"; ng.textContent="Start a new game"; let armed=false;
    ng.addEventListener("click",()=>{ if(!armed){ armed=true; ng.textContent="Tap again to erase your save"; setTimeout(()=>{ armed=false; ng.textContent="Start a new game"; },3500); return; }
      try{ localStorage.removeItem(SAVE_KEY); }catch(e){} noSave=true; location.reload(); });
    dispatchEvent(new CustomEvent("settings-render",{detail:box}));   // src/skins.ts adds its "Skin" row here
    box.appendChild(ng); }

  // =========================== SAVE / LOAD ===========================
  let noSave=false;
  function saveGame(){ if(noSave) return; try{ localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,seed:SEED,money:Math.round(money*100)/100,fuel,health,hunger,car:currentCar,
      hour:gameHour,weather,x:pos.x,z:pos.z,h:heading,settings,stats,home:ownedHome})); }catch(e){} }
  setInterval(saveGame,5000); addEventListener("pagehide",saveGame); document.addEventListener("visibilitychange",()=>{ if(document.hidden) saveGame(); });


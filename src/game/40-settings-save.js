  // =========================== SETTINGS ===========================
  // graphics: shadows false | "low" | true (high) · sharp = render resolution · autoRes lowers the resolution while the game struggles
  const GFX_PRESETS={low:{view:"near",shadows:false,sharp:"low",aa:false}, medium:{view:"near",shadows:"low",sharp:"auto",aa:true}, high:{view:"far",shadows:true,sharp:"auto",aa:true}};
  // a first game starts on Medium graphics, phones too; a saved game keeps the player's own choice
  const settings=Object.assign({...GFX_PRESETS.medium,autoRes:true,fps:60,showFps:false,peds:"many",traffic:"normal",fines:true,volume:80,controls:"buttons",cam:null},
    (SAVED&&SAVED.settings)||{});
  const gfxPreset=()=>{ for(const k in GFX_PRESETS){ const p=GFX_PRESETS[k]; if(Object.keys(p).every(f=>settings[f]===p[f])) return k; } return "custom"; };

  // ---- performance: frame-rate limit, FPS counter, and automatic resolution ----
  const perf={last:0, n:0, cpu:0, t0:0, fps:0, scale:1, good:0, pr:0};
  const fpsEl=document.getElementById("fpsVal");
  function basePR(){ const d=window.devicePixelRatio||1; return settings.sharp==="low"?Math.min(d,1)*0.75:(settings.sharp==="high"?Math.min(d,2):Math.min(d,1.5)); }
  function applyPR(){ const pr=Math.max(0.5,basePR()*(settings.autoRes?perf.scale:1)); if(Math.abs(pr-perf.pr)<0.01) return; perf.pr=pr; renderer.setPixelRatio(pr); renderer.setSize(innerWidth,innerHeight); }
  function perfGate(now){   // false → skip this animation frame (frame-rate limit)
    const cap=settings.fps; if(!cap){ perf.last=now; return true; }
    const iv=1000/cap; if(now-perf.last<iv-2) return false;
    perf.last = now-perf.last>iv*3 ? now : perf.last+iv; return true; }
  function perfDone(t0){   // after each drawn frame: count it, and once a second update the counter / resolution
    const now=performance.now(); perf.n++; perf.cpu+=now-t0; if(!perf.t0) perf.t0=now;
    const span=now-perf.t0; if(span<1000) return;
    perf.fps=perf.n*1000/span; const cpu=perf.cpu/perf.n; perf.n=0; perf.cpu=0; perf.t0=now;
    if(settings.showFps) fpsEl.textContent=Math.round(perf.fps)+" fps";
    if(!settings.autoRes || document.hidden) return;
    const target=Math.min(settings.fps||60,60), budget=1000/target;
    // too slow and the time isn't going on our own code (the graphics card is the bottleneck) → draw fewer pixels
    if(perf.fps<target*0.82 && cpu<budget*0.7 && perf.scale>0.55){ perf.scale=Math.max(0.55,perf.scale-0.1); perf.good=0; applyPR(); }
    else if(perf.fps>=target*0.95 && perf.scale<1){ if(++perf.good>=4){ perf.scale=Math.min(1,perf.scale+0.05); perf.good=0; applyPR(); } }
    else perf.good=0;
  }

  function applySettings(first){
    CHUNK_R = settings.view==="far"?3:2; UNLOAD_R=CHUNK_R+1; fogMul = settings.view==="far"?1:0.74;
    const shOn=settings.shadows!==false, shLow=settings.shadows==="low", shType=shLow?THREE.PCFShadowMap:THREE.PCFSoftShadowMap, shSize=shLow?1024:1536;
    if(renderer.shadowMap.enabled!==shOn || renderer.shadowMap.type!==shType || sun.shadow.mapSize.x!==shSize){
      renderer.shadowMap.enabled=shOn; renderer.shadowMap.type=shType; sun.castShadow=shOn;
      if(sun.shadow.mapSize.x!==shSize){ sun.shadow.mapSize.set(shSize,shSize); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
      if(!first) scene.traverse(o=>{ if(o.material){ (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true); } }); }
    if(!settings.autoRes) perf.scale=1; applyPR();
    fpsEl.hidden=!settings.showFps; if(settings.showFps && perf.fps) fpsEl.textContent=Math.round(perf.fps)+" fps";
    PED_MAX={off:0,few:10,many:22}[settings.peds]; NPC_MAX={light:6,normal:12,busy:32}[settings.traffic];
    while(peds.length>PED_MAX){ const q=peds.pop(); scene.remove(q.g); q.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); }
    DOG_MAX={off:0,few:3,many:7}[settings.peds]; while(dogs.length>DOG_MAX) dogRemove(dogs.pop());   // dogs follow the pedestrian setting
    while(npcs.length>NPC_MAX){ const n=npcs.pop(); npcReleaseBay(n); scene.remove(n.mesh); npcFree(n); }
    document.body.classList.toggle("joy",TOUCH && settings.controls==="joystick");   // phones: joystick instead of the steering buttons + pedals
    if(first && settings.cam){ camDist=settings.cam.d||CAM_DIST0; camTilt=TOUCH?settings.cam.t||1:1; camYawOff=TOUCH?settings.cam.o||0:0; camDistEff=camDist; camCustom=true; }   // your saved camera view
    if(typeof snd!=="undefined" && snd.master) snd.master.gain.setTargetAtTime(snd.on?settings.volume/100:0,snd.ctx.currentTime,0.05);
  }
  function renderSettings(){ const box=document.getElementById("settingsMenu"); const back=box.querySelector(".menu-back"); box.innerHTML=""; box.appendChild(back);
    const head=t=>{ const h=document.createElement("div"); h.className="set-head"; h.textContent=t; box.appendChild(h); };
    const seg=(label,key,opts,note,onPick)=>{ const r=document.createElement("div"); r.className="set-row"; r.innerHTML='<span class="lbl">'+label+'</span>'; const g=document.createElement("div"); g.className="seg";
      const cur=key==="preset"?gfxPreset():settings[key];
      for(const [v,t] of opts){ const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-pressed",cur===v?"true":"false");
        b.addEventListener("click",()=>{ if(onPick) onPick(v); else settings[key]=v; applySettings(); saveGame(); renderSettings(); }); g.appendChild(b); }
      r.appendChild(g); if(note){ const n=document.createElement("span"); n.className="set-note"; n.textContent=note; r.appendChild(n); } box.appendChild(r); };
    head("Graphics");
    seg("Quality","preset",[["low","Low"],["medium","Medium"],["high","High"]],gfxPreset()==="custom"?"Custom — set below":"Low runs best on older laptops and phones",v=>Object.assign(settings,GFX_PRESETS[v]));
    seg("View distance","view",[["near","Near"],["far","Far"]]);
    seg("Shadows","shadows",[[false,"Off"],["low","Low"],[true,"High"]]);
    seg("Resolution","sharp",[["low","Low"],["auto","Normal"],["high","High"]]);
    seg("Auto-adjust resolution","autoRes",[[true,"On"],[false,"Off"]],"Lowers the resolution for a moment when the game starts to lag");
    seg("Anti-aliasing","aa",[[true,"On"],[false,"Off"]],"Smooths jagged edges. Off is faster.");
    if(settings.aa!==AA_BOOT){ const rl=document.createElement("button"); rl.type="button"; rl.className="set-reload"; rl.textContent="Restart to apply anti-aliasing";
      rl.addEventListener("click",()=>{ saveGame(); location.reload(); }); box.appendChild(rl); }
    seg("Frame rate limit","fps",[[30,"30"],[60,"60"],[0,"Max"]],"30 saves battery and keeps laptops cooler");
    seg("Show FPS","showFps",[[true,"On"],[false,"Off"]]);
    head("World");
    seg("Pedestrians","peds",[["off","Off"],["few","Few"],["many","Many"]]);
    seg("Traffic","traffic",[["light","Light"],["normal","Normal"],["busy","Busy"]],"Fewer people and cars also helps on slower devices");
    seg("Traffic fines & police","fines",[[true,"On"],[false,"Off"]]);
    head("Controls");
    if(TOUCH) seg("Riding","controls",[["buttons","Buttons"],["joystick","Joystick"]],settings.controls==="joystick"?"Push up to go, down to brake or reverse, sideways to steer":"‹ › to steer, Gas and Brake pedals");
    {       const cr=document.createElement("div"); cr.className="set-row"; cr.innerHTML='<span class="lbl">Camera</span>'; const cb=document.createElement("button"); cb.type="button"; cb.className="set-reload"; cb.textContent="Reset camera view";
      cb.addEventListener("click",()=>{ camResetView(); toast("Camera view reset"); }); cr.appendChild(cb);
      const cn=document.createElement("span"); cn.className="set-note"; cn.textContent=TOUCH?"Swipe to turn and tilt the view, pinch to zoom":"Drag to turn and tilt the view, scroll to zoom"; cr.appendChild(cn); box.appendChild(cr); }
    head("Sound");
    const vr=document.createElement("div"); vr.className="set-row"; vr.innerHTML='<span class="lbl">Volume · <span id="volV">'+settings.volume+'%</span></span><input id="volRange" type="range" min="0" max="100" step="5" value="'+settings.volume+'">'; box.appendChild(vr);
    vr.querySelector("input").addEventListener("input",e=>{ settings.volume=+e.target.value; document.getElementById("volV").textContent=settings.volume+"%"; if(!snd.on && settings.volume>0) setSound(true); applySettings(); });
    vr.querySelector("input").addEventListener("change",()=>saveGame());
    const ng=document.createElement("button"); ng.className="danger"; ng.type="button"; ng.textContent="Start a new game"; let armed=false;
    ng.addEventListener("click",()=>{ if(!armed){ armed=true; ng.textContent="Tap again to erase your save"; setTimeout(()=>{ armed=false; ng.textContent="Start a new game"; },3500); return; }
      try{ localStorage.removeItem(SAVE_KEY); }catch(e){} noSave=true; location.reload(); });
    box.appendChild(ng); }

  // =========================== SAVE / LOAD ===========================
  let noSave=false;
  function saveGame(){ if(noSave) return; try{ localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,seed:SEED,money:Math.round(money*100)/100,fuel,health,hunger,car:currentCar,
      hour:gameHour,weather,x:pos.x,z:pos.z,h:heading,settings,stats,home:ownedHome})); }catch(e){} }
  setInterval(saveGame,5000); addEventListener("pagehide",saveGame); document.addEventListener("visibilitychange",()=>{ if(document.hidden) saveGame(); });


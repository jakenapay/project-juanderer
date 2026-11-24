  // ---- working NPCs: pull over (kerb lane on an avenue), hazards on, someone gets in/out or a box is carried, then off again ----
  const stopPeds=[];
  function npcJobTick(n,dt){ const J=n.jobber; if(!J || n.state!=="drive" || (n.mode&&n.mode!=="normal")){ if(n.js && n.state!=="drive") n.js=null; return Infinity; }
    if(!n.js){ n.jobT-=dt; if(n.jobT>0) return Infinity; const d2j=n.dir*(n.nextInt-n.mov);
      if(d2j<22 || d2j>36 || Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z)>110) return Infinity;
      if(n.axis==="z" && isRailRow(Math.floor((n.mov+n.dir*8)/CHUNK))) return Infinity;
      if(isAve(n.axis,n.line)){ if(n.lp<1 || closeAhead(n.axis,n.line,n.dir,n.mov)<25){ n.wantKerb=closeAhead(n.axis,n.line,n.dir,n.mov)>=25; return Infinity; } }
      n.js={at:n.mov+n.dir*8, t:0, phase:"go", dur:J==="bus"?7:J==="taxi"?4.5:J==="jeep"?3.5+Math.random()*3:6}; n.wantKerb=false; }
    const S=n.js, rem=n.dir*(S.at-n.mov);
    if(S.phase==="go"){ S.t+=dt; if((rem<0.6 || (rem<4 && S.t>2)) && n.vel<0.25){ S.phase="stop"; S.t=0; stopPedsStart(n); }
      else if(S.t>14 || rem<-1){ n.js=null; n.jobT=10+Math.random()*20; return Infinity; } return Math.max(0,rem); }
    S.t+=dt; if(S.t>=S.dur){ n.js=null; n.jobT=J==="jeep"?8+Math.random()*16:25+Math.random()*45; return Infinity; } return 0; }
  function stopPedsStart(n){ const J=n.jobber, h=n.yaw, rX=-Math.cos(h), rZ=Math.sin(h), fX=Math.sin(h), fZ=Math.cos(h), cx=n.lx, cz=n.lz;
    const out=Math.random()<0.5, k=J==="bus"?3+((Math.random()*3)|0):J==="jeep"?1+((Math.random()*3)|0):1, len=J==="bus"?-1.2:J==="truck"||J==="delivery"?-1.6:0.2;
    for(let i=0;i<k;i++){ const m=pedModel(); if(J==="bus") m.g.scale.setScalar(0.68);
      if(J==="truck"||J==="delivery") box(m.g,0.55,0.42,0.42,0,1.1,0.32,0xa8794a);                                      // carrying a box
      const along=len+(J==="bus"?i*0.5:0), door=J==="jeep"?[cx-fX*3.7+rX*0.2*(i-1),cz-fZ*3.7+rZ*0.2*(i-1)]:[cx+rX*1.3+fX*(J==="bus"?3.2:along),cz+rZ*1.3+fZ*(J==="bus"?3.2:along)], kerb=[cx+rX*3.0+fX*(along+(i-1)*0.7),cz+rZ*3.0+fZ*(along+(i-1)*0.7)];
      const from=(J==="truck"||J==="delivery")?door:(out?door:kerb), to=(J==="truck"||J==="delivery")?kerb:(out?kerb:door);
      m.g.position.set(from[0],0,from[1]); stopPeds.push({m,from,to,t:-i*0.45,dur:1.5+Math.random()*0.4,ph:0}); } }
  function updateStopPeds(dt){ for(let i=stopPeds.length-1;i>=0;i--){ const q=stopPeds[i]; q.t+=dt; const u=Math.max(0,Math.min(1,q.t/q.dur));
      const x=q.from[0]+(q.to[0]-q.from[0])*u, z=q.from[1]+(q.to[1]-q.from[1])*u; q.m.g.position.set(x,terrainH(x,z),z); q.m.g.rotation.y=Math.atan2(q.to[0]-q.from[0],q.to[1]-q.from[1]);
      if(q.t>0 && u<1){ q.ph+=dt*7; const sw=Math.sin(q.ph)*0.55; pedPose(q.m,sw); }
      if(q.t>q.dur+0.25){ scene.remove(q.m.g); q.m.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); stopPeds.splice(i,1); } } }
  const GUARD_K=["state","mov","latP","lat","latYaw","tpar","ang","ringTrav","rph","rt","lp","lpv","ln","lx","lz","yaw","ox","oz","oyaw","wpi"];
  function guardSnap(n){ if(n.isPlayer || Math.abs(n.lx-pos.x)+Math.abs(n.lz-pos.z)>16) return null; const o={hit:npcPlayerHit(n,0.08),d:Math.hypot(n.lx-pos.x,n.lz-pos.z)}; for(const k of GUARD_K) o[k]=n[k]; return o; }
  function guardCheck(n,S0,dt){ // a car's body never moves into the player's car (it stops and the usual stuck logic takes over)
    if(!S0 || n.state!==S0.state) return;
    if(npcPlayerHit(n,0.08) && (!S0.hit || Math.hypot(n.lx-pos.x,n.lz-pos.z)<S0.d-1e-4)){
      for(const k of GUARD_K) n[k]=S0[k]; n.vel=0; n.guardT=(n.guardT||0)+dt;
      if(n.guardT>1.2){ n.stuckT=(n.stuckT||0)+dt*4; n.blocker="player"; } }
    else n.guardT=Math.max(0,(n.guardT||0)-dt); }
  function npcFree(n){ n.mesh.traverse(o=>{ if(o.geometry) o.geometry.dispose(); const M=o.material; if(M&&M.map&&M.map.ownedByNpc){ M.map.dispose(); M.dispose(); } }); }   // a jeep's route sign is its own texture; everything else is shared
  function updateNPCs(dt){
    updateStopPeds(dt);
    npcPlanCool=Math.max(0,npcPlanCool-dt);
    for(let i=npcs.length-1;i>=0;i--){ const n=npcs[i]; if(n.state!=="chase" && Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z)>NPC_DESPAWN_R){ npcReleaseBay(n); stopSiren(n); scene.remove(n.mesh); npcFree(n); if(n.wMats) wreckDispose(n); npcs.splice(i,1); } }
    for(let k=0;npcs.length<NPC_MAX && k<8;k++) spawnNPC();         // a few tries per frame; a crowded spot just waits
    for(let i=npcs.length-1;i>=0;i--){ const n=npcs[i]; if(n.state==="wreck" && wreckGone(n)){ scene.remove(n.mesh); npcFree(n); wreckDispose(n); npcs.splice(i,1); } }   // faded-out wrecks
    for(const n of npcs){
      n.crashCool=Math.max(0,(n.crashCool||0)-dt);
      if(n.state==="wreck"){ wreckStep(n,dt); renderNPC(n,dt); wreckPose(n); continue; }   // knocked out of traffic: its own physics until it fades
      if(n.head) n.head.visible=lightsOut;
      n.prioT=Math.max(0,(n.prioT||0)-dt); n.ghostT=Math.max(0,(n.ghostT||0)-dt);
      if(n.state==="free"){ const S0=guardSnap(n); freeNPC(n,dt); guardCheck(n,S0,dt); renderNPC(n,dt); continue; }
      if(n.state==="park"||n.state==="unpark"){ followNPC(n,dt); renderNPC(n,dt); continue; }
      if(n.state==="parked"){ parkedNPC(n,dt); renderNPC(n,dt); continue; }
      if(n.state==="chase"||n.state==="talk"||n.state==="return"){ chaseNPC(n,dt); renderNPC(n,dt); n.mesh.position.y=terrainH(n.mesh.position.x,n.mesh.position.z); continue; }   // police: chasing, talking, or finding the road again
      if(n.wantPark && n.state==="drive" && n.mode==="normal" && !(n.latP>0)){ n.parkLook-=dt;
        if(n.parkLook<=0 && npcPlanCool<=0 && n.vel>2 && n.dir*(n.nextInt-n.mov)>12){ n.parkLook=1.5+Math.random()*2; npcPlanCool=0.5;
          if(npcs.filter(o=>o.parkSlot).length<NPC_PARK_MAX && npcTryPark(n)){ renderNPC(n,dt); continue; } } }
      if(n.mode==="reverse"){                                    // backing up slowly, if there's room behind
        n.revT-=dt; n.rv=(n.rv||0)+((n.revT>0.45?3:0)-(n.rv||0))*Math.min(1,dt*3);
        const d=Math.min(n.rv*dt, Math.max(0,rearGap(n)-STOPGAP)); backNPC(n,d);
        if(n.revD!==undefined){ n.revD-=d; if(n.revD<=0 && n.revT>0.45) n.revT=0.45; if(d<1e-4 && n.revT>0.45 && n.rv>1) n.revT=0.45; }   // backed up far enough (or nothing more behind)
        for(const b of n.brake) b.visible=n.revT<0.45;
        for(const r of n.rev) r.visible=n.revT>0.1 || n.rv>0.1;      // white reverse lights while backing up
        renderNPC(n,dt);
        if(n.revT<=0 && n.after==="pass" && n.state==="drive" && !isAve(n.axis,n.line) && !laneClear(n) && (n.passWait=(n.passWait||0)+dt)<7){ n.revT=0.02; n.rv=0; renderNPC(n,dt); continue; }
        if(n.revT<=0 && n.after==="pass" && n.passWait>=7 && n.state==="drive"){ n.mode="normal"; n.rv=0; n.passWait=0; if(startDetour(n,n.passBlk)){ renderNPC(n,dt); continue; } }   // oncoming never clears → round on the shoulder   // backed off: wait here for a gap in oncoming traffic
        if(n.revT<=0){ n.mode="normal"; n.rv=0; n.passWait=0;
          if(n.after==="detour"){ startDetour(n,n.passBlk); renderNPC(n,dt); continue; }
          if((n.after==="lane"||n.after==="pass") && n.state==="drive" && isAve(n.axis,n.line) && n.lp===n.ln){ const t=1-(n.ln||0), g=aheadGap(n); if(laneFree(n,t)){ n.ln=t; n.lcS=clamp((g-1.6)/0.72,4.5,10); } }
          else if(n.after==="pass" && n.state==="drive" && !isAve(n.axis,n.line) && laneClear(n)){ const g=aheadGap(n); n.mode="pass"; n.latT=1; n.passT=0; n.latS=clamp((g-1.6)/0.82,4.2,9); } }   // steer out sharply enough to clear it
        continue;
      }
      const jsg=npcJobTick(n,dt); let gap=n.state==="turn"?turnGap(n):aheadGap(n); const lgap=npcLightGap(n); if(jsg<Infinity) gap=Math.min(gap,jsg+STOPGAP);
      let target=n.spd*((n.state==="drive"&&n.axis==="z"&&isHighwayCol(n.line/CHUNK))?1.75:1);
      if(gap<Infinity) target = gap<2 ? 0 : Math.min(n.spd, n.spd*(gap-2)/6);
      if(lgap<Infinity) target=Math.min(target, lgap<0.25?0:Math.sqrt(2*3.5*lgap));   // brake smoothly to the stop line
      if(jsg<Infinity) target=Math.min(target, jsg<0.3?0:Math.sqrt(2*2.8*jsg));      // pulling over for a fare / a delivery
      if(n.hg<Infinity && n.state==="drive") target=Math.min(target, n.hg<STOPGAP+0.2?0:Math.sqrt(2*3*(n.hg-STOPGAP)));   // giving way: brake smoothly to the hold line
      { const mg=mergeGap(n); if(mg<Infinity) target=Math.min(target, mg<0.3?0:Math.sqrt(2*3*mg)); }   // can't merge yet: slow toward the lane end
      if(n.mode==="pass" && n.latP<0.6) target=Math.min(target,4);       // ease out around the obstacle
      if((n.mode==="pass"||n.lp!==n.ln) && n.blocker && n.blocker!=="ped" && gap<2 && gap>0.6) target=Math.max(target,Math.min(n.spd,1.0));   // nosing out round it: creep, don't stall
      if(n.state==="turn") target=Math.min(target,5.5);                    // slow through corners
      else if(n.state==="ring") target=Math.min(target,6.5);
      else { const dj=n.dir*(n.nextInt-n.mov); if(dj<32) target=Math.min(target,5.6+Math.max(0,dj-7)*0.33); }   // ease off gradually approaching a junction
      const braking = target < n.vel-0.05 || n.vel<0.5;
      // realistic pedals: firm but smooth braking (hard only when something is right there), gentle pull-away
      if(target<n.vel){ const dmax=(gap<2.5||lgap<0.8)?30:(n.hg<Infinity||lgap<Infinity||jsg<Infinity)?7.5:5; n.vel=Math.max(target,n.vel-dmax*dt); }
      else n.vel=Math.min(target,n.vel+Math.min(3.2,(target-n.vel)*2.2)*dt);
      if(n.vel<0.05) n.vel=0;
      for(const b of n.brake) b.visible=braking;
      for(const r of n.rev) r.visible=false;
      // pulling around a blockage: ease into the other lane, pass, ease back
      if(n.mode==="pass"){ n.passT+=dt;
        const B=n.passBlk, bp=B==="player"?pos:(B&&B.mesh?B.mesh.position:null);
        const behind = !bp || ((bp.x-n.mesh.position.x)*Math.sin(n.yaw)+(bp.z-n.mesh.position.z)*Math.cos(n.yaw) < -4.5);
        if(behind || n.passT>7 || n.state!=="drive" || n.dir*(n.nextInt-n.mov)<10) n.latT=0;
        if(n.latT===0 && n.latP<=0){ n.mode="normal"; n.lat=0; n.latYaw=0; n.passBlk=null; }
      }
      if(n.state==="drive" && n.mode!=="pass") n.latT=0;
      // stuck? (ignore normal queuing: waiting at a junction, or behind a car that's waiting)
      const B=n.blocker;
      n.holdT = (n.holding && n.vel<0.3) ? (n.holdT||0)+dt : 0;
      n.waitOk = (n.holding && n.holdT<6) || n.atLight || B==="ped" || !!n.js || (B && B!=="player" && B!=="ped" && (B.waitOk || B.js) && B.blocker!==n);
      if(n.vel<0.3 && (gap<3 || n.holdT>6) && !n.waitOk) n.stuckT=(n.stuckT||0)+dt; else { n.stuckT=Math.max(0,(n.stuckT||0)-dt*2); if(n.vel>n.spd*0.6){ n.tries=0; n.honked=false; } }
      const mutual = B && B!=="player" && B.blocker===n;
      if(n.stuckT > (mutual?2.0:3.0)) recover(n);
      { const S0=guardSnap(n);
        if(n.state==="drive") driveNPC(n,dt,gap); else if(n.state==="turn") turnNPC(n,dt,gap); else if(n.state==="ring") ringNPC(n,dt,gap);
        guardCheck(n,S0,dt); }
      renderNPC(n,dt);
    }
  }


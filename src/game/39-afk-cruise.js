  // =========================== AFK CRUISE ===========================
  // The bike joins the traffic as a calm, legal rider: keeps its lane at ~45 km/h (80 on the highway), signals early,
  // waits its turn at junctions, stops for red lights, trains and people, keeps a long gap, and only overtakes a blockage
  // when the other lane is clear.
  const cruise={on:false,n:null}; const cruiseChip=document.getElementById("cruiseChip");
  function cruiseStart(){
    if(ap.active){ toast("Finish auto-parking first"); return; } if(photo.on||towing) return;
    if(health<=0||fuel<=0){ toast("The bike can't ride right now"); return; }    const h=heading, vz=Math.abs(Math.cos(h))>=Math.abs(Math.sin(h)), axis=vz?"z":"x", dir=vz?(Math.cos(h)>=0?1:-1):(Math.sin(h)>=0?1:-1);
    const line=Math.round((vz?pos.x:pos.z)/CHUNK)*CHUNK, me=vz?pos.x:pos.z, l0=laneCoord(axis,line,dir,0), l1=laneCoord(axis,line,dir,1), ln0=isAve(axis,line)&&Math.abs(me-l1)<Math.abs(me-l0)?1:0, lp=ln0?l1:l0, off=Math.abs(me-lp), mov=vz?pos.z:pos.x;
    const nj=nextIntAhead(mov,dir), Xc=axis==="z"?line:nj, Zc=axis==="z"?nj:line;
    if(off>3.3 || pos.y>0.4 || isRoundabout(Xc,Zc)&&Math.abs(nj-mov)<14){ toast("Ride onto a street, in your lane, then press K"); return; }
    const n={id:-1,isPlayer:true,mesh:{position:pos},state:"drive",axis,line,dir,mov,nextInt:nj,decided:false,spd:12.5,vel:Math.max(0,Math.min(12.5,speed)),yaw:h,
      ox:0,oz:0,oyaw:0,latP:0,lat:0,latYaw:0,latT:0,mode:"normal",brake:[],rev:[],wheels:[],steer:[],holdT:0,stuckT:0,brk:false};
    n.ln=n.lp=n.lpv=ln0; n.hl=Math.max(2.1,CAR_HL); n.lx=pos.x; n.lz=pos.z; n.decided = dir*(nj-mov) < LEAD+1; setDrivePos(n);
    cruise.n=n; cruise.on=true; cruiseChip.hidden=false; sigLeft=sigRight=hazard=false;
    cruise.radioByCruise=!radio.on; if(!radio.on) radioSet(true,radio.st);              // music on while you relax
    toast("AFK cruise on — sit back · 📻 "+STATIONS[radio.st].name+" · it works jobs and stops for gas & food when low"); }
  function cruiseStop(msg){ if(!cruise.on) return; cruise.on=false; cruise.n=null; cruiseChip.hidden=true; sigLeft=sigRight=hazard=false;
    cruise.errand=null; if(gps&&gps.kind==="job"&&!job) setGps(null); if(ap.active) stopAutoPark();
    if(cruise.radioByCruise && radio.on){ radio.on=false; if(radio.out) radio.out.gain.setTargetAtTime(0,snd.ctx.currentTime,0.3); refreshMenu(); } cruise.radioByCruise=false;   // it was off before cruising
    if(msg) toast(msg); }
  // ---- errands: when fuel / food / the bike runs low, drive to the nearest place that fixes it, park, pay, carry on ----
  // where the AFK driver is heading: an errand (gas/food/mechanic) first, otherwise the current job's pickup / drop-off
  function cruiseGoal(){ if(!cruise.on) return null; const E=cruise.errand; if(E) return (E.phase==="route"||E.phase==="curb")?E.road:null;
    if(job){ const T=jobTarget(); return {axis:T.axis,line:T.line,along:T.along}; } return null; }
  function errandRoadPt(){ const R=cruiseGoal(); return R.axis==="z"?{x:R.line,z:R.along}:{x:R.along,z:R.line}; }
  function errandPlan(n){ const R=cruiseGoal(), Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line; if(isRoundabout(Xc,Zc)) return "straight";
    const T=errandRoadPt(); let best="straight", bs=1e9;
    for(const side of ["straight","right","left"]){ let ax=n.axis, d=n.dir;
      if(side!=="straight"){ if(n.axis==="z"){ ax="x"; d=n.dir>0?(side==="right"?1:-1):(side==="right"?-1:1); } else { ax="z"; d=n.dir>0?(side==="right"?-1:1):(side==="right"?1:-1); } }
      const px=Xc+(ax==="x"?d*20:0), pz=Zc+(ax==="z"?d*20:0); let sc=Math.abs(px-T.x)+Math.abs(pz-T.z);
      if(ax===R.axis && (ax==="z"?Xc:Zc)===R.line){ if(d*(R.along-(ax==="z"?Zc:Xc))>0) sc-=15; else if(side==="straight") sc+=40; }   // onto the target's street heading toward it; never sail straight on away from it
      if(sc<bs-0.1){ bs=sc; best=side; } }
    return best; }
  function roadOf(px,pz,fx,fz,ax,az){ const r=roadPtFor(px,pz,fx,fz); return Math.abs(fx)>0.5 ? {axis:"z",line:r.x,along:az} : {axis:"x",line:r.z,along:ax}; }
  function errandTarget(kind){ const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK); let best=null, bd=1e9;
    const consider=t=>{ const d=Math.hypot(t.slot.x-pos.x,t.slot.z-pos.z); if(d<bd && d>12){ bd=d; best=t; } };
    if(kind==="food"){ for(const [,rec] of chunks) for(const fz of rec.food){ const [lx,lz]=worldFromLocal(fz.cx,fz.cz,fz.yaw,0,(fz.z0+fz.z1)/2);
        const bays=rec.slots.filter(sl=>!sl.occ&&!sl.npc&&sl.kind!=="parallel"&&Math.hypot(sl.x-lx,sl.z-lz)<fz.hw+1.5); if(!bays.length) continue;
        bays.sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z)); const sl=bays[0];
        consider({slot:sl,road:roadOf(fz.cx,fz.cz,Math.sin(fz.yaw),Math.cos(fz.yaw),sl.x,sl.z),name:fz.kind==="restaurant"?"a restaurant":"a convenience store"}); } return best; }
    for(let dx=-10;dx<=10;dx++) for(let dz=-10;dz<=10;dz++){ const gx=pcx+dx, gz=pcz+dz;
      if(kind==="gas" && hasGas(gx,gz)){ const bx=gx*CHUNK+20, bz=gz*CHUNK+20, e=gasEdge(gx,gz), back=15; let px,pz,yaw;
        if(e===0){px=bx;pz=bz-20+back;yaw=Math.PI;} else if(e===1){px=bx;pz=bz+20-back;yaw=0;} else if(e===2){px=bx+20-back;pz=bz;yaw=Math.PI/2;} else {px=bx-20+back;pz=bz;yaw=-Math.PI/2;}
        const [sx,sz]=worldFromLocal(px,pz,yaw,0,6.2); consider({slot:{x:sx,z:sz,h:yaw+Math.PI,kind:"head",len:5,wid:2.6},road:roadOf(px,pz,Math.sin(yaw),Math.cos(yaw),sx,sz),name:"a gas station"}); }
      if(kind==="shop" && hasShop(gx,gz)){ const [px,pz,yaw]=shopFrame(gx*CHUNK+20,gz*CHUNK+20,gasEdge(gx,gz)), [sx,sz]=worldFromLocal(px,pz,yaw,0,-0.4);
        consider({slot:{x:sx,z:sz,h:yaw+Math.PI,kind:"head",len:5,wid:3},road:roadOf(px,pz,Math.sin(yaw),Math.cos(yaw),sx,sz),name:"the mechanic"}); } }
    return best; }
  function errandCheck(dt){ cruise.errCool=(cruise.errCool||0)-dt; const n=cruise.n; if(cruise.errand||cruise.errCool>0||n.state!=="drive"||n.mode!=="normal") return;
    const kind = (health<0.3||flat) ? "shop" : (fuel<0.25 ? "gas" : (hunger<0.25 ? "food" : null)); if(!kind) return;
    if(money<=0){ cruise.errCool=20; if(!cruise.brokeMsg){ cruise.brokeMsg=true; toast("AFK: low on cash — working a job first"); } return; } cruise.brokeMsg=false;
    const t=errandTarget(kind); if(!t){ cruise.errCool=15; return; }
    cruise.errand=Object.assign(t,{kind,phase:"route",tries:0,lastTry:-1e9,t:0});
    gpsTo({x:t.slot.x,z:t.slot.z,rx:errandRoadPt().x,rz:errandRoadPt().z},kind==="gas"?"AFK: gas":kind==="food"?"AFK: food":"AFK: mechanic");
    toast("AFK: "+(kind==="gas"?"fuel's low":kind==="food"?"getting hungry":"the bike needs a fix")+" — heading to "+t.name); }
  function errandArrive(n){ const E=cruise.errand, R=E.road; if(E.phase!=="route" || n.state!=="drive" || n.mode!=="normal") return false;
    if(n.axis!==R.axis || n.line!==R.line) return false; const ahead=n.dir*(R.along-n.mov); if(!(ahead>5 && ahead<32) || (Math.abs(n.mov-E.lastTry)<35 && (cruise.clock||0)-(E.lastTryT||-99)<15)) return false;   // came round the block again → try again
    if(E.tries>=2){ E.phase="curb"; E.curb=true; toast("AFK: pulling over at "+E.name+" — they'll serve you at the kerb"); return false; }   // too long for the bays, or the way in is blocked
    E.lastTry=n.mov; E.lastTryT=cruise.clock||0; const P=withPlayerR(()=>npcPlanIn({x:n.lx,z:n.lz,h:n.yaw},E.slot));
    if(!P){ if(++E.tries>6){ toast("AFK: couldn't get in there — trying somewhere else"); cruise.errand=null; cruise.errCool=8; if(gps&&gps.kind==="job"&&!job) setGps(null); } return false; }
    n.parkSlot=E.slot; n.state="park"; E.phase="park"; beginPark(E.slot,P,"AFK: parking at "+E.name+"…"); ap.endMsg=null;
    const lx=Math.cos(n.yaw), lz=-Math.sin(n.yaw); E.sig=(E.slot.x-n.lx)*lx+(E.slot.z-n.lz)*lz>0?"L":"R"; return true; }
  function cruisePathDone(n){ const E=cruise.errand; n.lx=pos.x; n.lz=pos.z; n.yaw=heading; n.ox=n.oz=n.oyaw=0; n.vel=0;
    if(n.state==="park"){ n.state="service"; E.phase="service"; E.t=0; return; }
    finishFree(n); n.parkSlot=null; cruise.errand=null; cruise.errCool=6; if(gps&&gps.kind==="job"&&!job) setGps(null);
    if(job){ const T=jobTarget(); gpsTo(T,job.stage==="pickup"?"AFK: pickup":"AFK: drop-off"); toast("AFK: back on the job"); } else toast("AFK: back to cruising"); }
  const curbSvc=k=>cruise.on && cruise.errand && cruise.errand.curb && cruise.errand.phase==="service" && cruise.errand.kind===k;
  function errandService(n,dt){ const E=cruise.errand; E.t+=dt; n.vel=0;
    if(E.kind==="gas"){ refueling=true; } else if(E.kind==="food"){ eatOn=true; } else { if(flat){ fixFlat(); pay(25); } repairOn=true; }
    const done = E.kind==="gas" ? fuel>=0.995 : E.kind==="food" ? hunger>=0.995 : (health>=0.995&&!flat);
    if(!E.freeMsg){ E.freeMsg=true; toast("AFK: "+(E.kind==="gas"?"filling up":E.kind==="food"?"grabbing a bite":"getting fixed")+" — paid from your wallet"); }
    if(E.curb && ((done && E.t>1.2) || E.t>16)){ n.state="drive"; refueling=eatOn=repairOn=false; cruise.errand=null; cruise.errCool=6; if(gps&&gps.kind==="job"&&!job) setGps(null);
      if(job){ const T=jobTarget(); gpsTo(T,"AFK: back on the job"); } toast("AFK: all set — back on the road"); return; }
    if((done && E.t>1.2) || E.t>14){ if(E.t<14) E.leaveT=(E.leaveT||0);
      let out=withPlayerR(()=>npcPlanOut(n));
      if(!out && E.t>16){ const hw=CAR_HW, hl=CAR_HL; CAR_HW=Math.min(hw,0.95); CAR_HL=Math.min(hl,2.3); try{ out=withPlayerR(()=>npcPlanOut(n)); } finally{ CAR_HW=hw; CAR_HL=hl; } }   // a long vehicle squeezes out carefully
      if(out){ n.goal=out.goal; n.state="unpark"; E.phase="leave"; const g=out.goal, L=lanePose(g.axis,g.line,g.dir,g.mov);
        beginPark({x:L.x,z:L.z,h:L.h,len:4.6,wid:2.6},out.P,"AFK: pulling out…"); ap.endMsg=null; ap.noReplan=true;
        const d=wrapA(L.h-n.yaw); E.sig=Math.abs(d)>0.3?(d>0?"L":"R"):null; }
      else if(E.t>24){ cruiseStop("AFK: boxed in — you take it from here"); } } }
  // ---- AFK jobs: with nothing to fix, the bike takes the best-paying offer (only the brand's job types are ever offered), drives to the pickup, waits, then the drop-off ----
  function cruiseJob(dt){ const n=cruise.n; cruise.stopAt=null; cruise.holdT=Math.max(0,(cruise.holdT||0)-dt);
    const jk=job?job.stage+(job.si||0):null; if(cruise.jobStage && (!job || cruise.jobStage!==jk)) cruise.holdT=1.5; cruise.jobStage=jk;   // just picked up / dropped off
    if(!job){ cruise.jobCool=(cruise.jobCool||3)-dt; if(cruise.jobCool>0 || cruise.errand || n.state!=="drive") return; cruise.jobCool=6;
      makeOffers(); if(!offers.length) return;
      const est=o=>(Math.abs(o.P.x-pos.x)+Math.abs(o.P.z-pos.z)+o.dist)/7+12;                           // whole trip at a realistic AFK pace
      const o=offers.slice().sort((a,b)=>b.pay/est(b)-a.pay/est(a))[0];                                  // best $ per minute, pickup included
      const lim=Math.max(o.time,Math.round(o.dist/6.2+40)); startJob(Object.assign({},o,{time:lim}));    /* AFK pace sets the clock it agrees to */ gpsTo(o.P,"AFK: pickup"); toast("AFK: took a job — "+o.label+" · $"+o.pay); cruise.jobStage=job.stage+(job.si||0); return; }
    cruise.pickT = job.stage==="pickup" && !cruise.errand ? (cruise.legK===jk?(cruise.pickT||0)+dt:0) : 0; cruise.legK=jk;
    if(cruise.pickT>110){ cruise.pickT=0; endJob(); cruise.jobStage=null; cruise.jobCool=2; toast("AFK: couldn't find a way to that pickup — taking another job"); return; }   // never circle forever
    if(cruise.errand || n.state!=="drive" || n.mode!=="normal") return;
    const T=jobTarget(); if(n.axis!==T.axis || n.line!==T.line) return;
    const ahead=n.dir*(T.along-n.mov); if(ahead>-1 && ahead<40) cruise.stopAt=Math.max(0,ahead); }
  function cruiseStep(dt){ const n=cruise.n; cruise.clock=(cruise.clock||0)+dt; n.prioT=Math.max(0,(n.prioT||0)-dt); n.ghostT=0;
    errandCheck(dt);
    if(n.state==="park"||n.state==="unpark"){ if(!ap.active) cruisePathDone(n); return; }   // auto-park is driving
    if(n.state==="service"){ errandService(n,dt); return; }
    if(cruise.errand && errandArrive(n)) return;
    cruiseJob(dt);
    { const E=cruise.errand; if(E && E.phase==="curb"){ const R=E.road;                                   // kerb service: pull up at the road point in front of the place
        if(n.state==="drive" && n.axis===R.axis && n.line===R.line){ const ahead=n.dir*(R.along-n.mov);
          if(ahead>-2 && ahead<45){ cruise.stopAt=Math.max(0,ahead); if(ahead<1.2 && n.vel<0.2){ E.phase="service"; n.state="service"; E.t=0; } }
          else if(ahead<-2){ E.phase="route"; E.lastTry=n.mov; } }
        else if(n.state==="drive" && (n.axis!==R.axis || n.line!==R.line)) E.phase="route"; } }      // turned off that street → route back
    const gap=n.state==="turn"?turnGap(n):aheadGap(n), lg=npcLightGap(n), B=n.blocker;
    const onJob=!!job && !cruise.errand;                                                  // on the clock: brisk but still legal
    let target=(onJob?15.8:n.spd)*((n.state==="drive"&&n.axis==="z"&&isHighwayCol(n.line/CHUNK))?(onJob?1.55:1.75):1);   // 57 km/h · 88 on the highway
    if(gap<Infinity) target = gap<3 ? 0 : Math.min(target, target*(gap-3)/(onJob?6:9));                 // a long, patient following gap
    if(lg<Infinity) target=Math.min(target, lg<0.25?0:Math.sqrt(2*2.4*lg));                              // brake gently for lights / trains
    { const mg=mergeGap(n); if(mg<Infinity) target=Math.min(target, mg<0.3?0:Math.sqrt(2*2.4*mg)); }       // waiting to merge where the kerb lane ends
    if(n.hg<Infinity && n.state==="drive") target=Math.min(target, n.hg<STOPGAP+0.2?0:Math.sqrt(2*2.4*(n.hg-STOPGAP)));   // giving way / box rule: ease to a stop
    if(n.mode==="pass" && n.latP<0.6) target=Math.min(target,3.5);
    if(cruise.holdT>0) target=0;                                                                          // passenger getting in / parcel loading
    else if(cruise.stopAt!=null) target=Math.min(target, cruise.stopAt<0.4?0:Math.sqrt(2*2.2*cruise.stopAt));   // pull up at the curb
    if(n.state==="turn") target=Math.min(target,4.8); else if(n.state==="ring") target=Math.min(target,6);
    else if(n.dir*(n.nextInt-n.mov)<40){ let ease=8;                                                     // ease off before every junction (gradually)
      if(onJob){ const Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line, straight=!isRoundabout(Xc,Zc) && errandPlan(n)==="straight";
        ease = straight ? (hasLights(Xc,Zc)?99:11) : 7.5; }                                               // on a green, a straight run needs no slowing
      if(!onJob){ const Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line; if(npcPlanAt(n)!=="straight"||isRoundabout(Xc,Zc)) ease=5.2; }   // turning: slow right down
      target=Math.min(target,ease+Math.max(0,n.dir*(n.nextInt-n.mov)-9)*0.32); }
    if(target<n.vel){ const dmax=(gap<2.5||lg<0.8)?30:(n.hg<Infinity||lg<Infinity)?6.5:4; n.vel=Math.max(target,n.vel-dmax*dt); }   // smooth, comfortable braking…
    else n.vel=Math.min(target,n.vel+Math.min(onJob?2.8:2.2,(target-n.vel)*(onJob?1.5:0.9))*dt);                                      // …and an easy pull-away (no launching)
    if(n.vel<0.05) n.vel=0;
    // patient overtaking: only for things that won't move (a breakdown, cones, a fallen tree), only when the other lane is clear
    if(n.mode==="normal" && n.state==="drive" && n.vel<0.3 && gap<4 && B && B.pts){ n.stuckT+=dt;
      if(n.stuckT>2 && isAve(n.axis,n.line) && n.lp===n.ln){ const t=1-(n.ln||0); if(laneFree(n,t) && !(t===1 && closeAhead(n.axis,n.line,n.dir,n.mov)<14)){ n.ln=t; n.stuckT=0; } }   // avenue: change lanes round it
      if(n.stuckT>3 && !isAve(n.axis,n.line) && laneClear(n)){ n.mode="pass"; n.latT=1; n.passT=0; n.passBlk=B; n.stuckT=0; } } else if(n.mode==="normal") n.stuckT=0;
    if(n.mode==="pass"){ n.passT+=dt; const bp=n.passBlk&&n.passBlk.mesh?n.passBlk.mesh.position:null;
      const behind=!bp || ((bp.x-n.lx)*Math.sin(n.yaw)+(bp.z-n.lz)*Math.cos(n.yaw) < -5); if(behind || n.passT>9 || n.state!=="drive" || n.dir*(n.nextInt-n.mov)<10) n.latT=0;
      if(n.latT===0 && n.latP<=0){ n.mode="normal"; n.lat=0; n.latYaw=0; n.passBlk=null; } }
    if(n.state==="drive" && n.mode!=="pass") n.latT=0;
    if(n.state==="drive") driveNPC(n,dt,gap); else if(n.state==="turn") turnNPC(n,dt,gap); else if(n.state==="ring") ringNPC(n,dt,gap); }
  function cruiseApply(dt){ if(fuel<=0||health<=0){ cruiseStop("AFK cruise stopped"); return; }
    cruiseStep(dt); if(!cruise.on) return;
    if(ap.active && (cruise.n.state==="park"||cruise.n.state==="unpark")){ const sg=cruise.errand&&ap.s<6?cruise.errand.sig:null; sigLeft=sg==="L"; sigRight=sg==="R"; hazard=false; return; }
    const n=cruise.n, k=Math.exp(-dt*5); n.ox*=k; n.oz*=k; n.oyaw*=k;
    const revNow=(n.state==="park"||n.state==="unpark") && n.path && n.path[Math.min(n.fi+1,n.path.length-1)].dir<0;
    n.brk=n.vel<(n._pv||0)-0.004; n._pv=n.vel;
    const prevH=heading; pos.x=n.lx+n.ox; pos.z=n.lz+n.oz; heading=n.yaw+n.oyaw+(n.latYaw||0)+(n.lcYaw||0); speed=revNow?-n.vel:n.vel; vLat=0; gas=0;
    rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2);
    const yr=wrapA(heading-prevH)/Math.max(dt,1e-3); delta+=(clamp(Math.atan(yr*TURN_L/Math.max(speed,0.6)),-MAX_STEER,MAX_STEER)-delta)*Math.min(1,dt*6);   // wheels turn with the car
    const sg=npcIndicator(n); sigLeft=sg==="L"; sigRight=sg==="R"; hazard=sg==="H"; }
  addEventListener("keydown",e=>{ if(e.repeat||photo.on) return; if(e.code==="KeyK") (cruise.on?()=>cruiseStop("AFK cruise off · you have control"):cruiseStart)(); });


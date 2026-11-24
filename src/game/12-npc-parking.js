  // ---- NPCs that stop: pick a free bay nearby, plan a real manoeuvre into it (same planner as auto-park),
  //      stay a while, then back/pull out and rejoin the traffic in the correct lane ----
  const NPC_PARK_MAX=4; let npcPlanCool=0;
  function bayTaken(s,n){ if(s.occ||s.npc) return true; if((ap.active&&ap.slot===s)||(chooser&&chooser.slot===s)) return true;
    if(Math.hypot(s.x-pos.x,s.z-pos.z)<4.5) return true;
    for(const o of npcs) if(o!==n && Math.hypot(o.mesh.position.x-s.x,o.mesh.position.z-s.z)<4) return true; return false; }
  function npcPlanIn(start,slot){
    const mode=slot.kind==="parallel"?"parallel":"nose";
    const obs=gatherObs(Math.min(start.x,slot.x)-12,Math.min(start.z,slot.z)-12,Math.max(start.x,slot.x)+12,Math.max(start.z,slot.z)+12);
    const fins=buildFins(slot,mode).filter(f=>{ const pts=[]; for(const pt of f.parts) partPts(pt,pts); return pathClear(pts,obs,0); });
    const combos=[]; for(const f of fins) for(const c of dubins(start,f.S,AP_R).slice(0,3)) combos.push({f,c,len:c.len+f.len}); combos.sort((a,b)=>a.len-b.len);
    for(const k of combos.slice(0,24)){ if(k.len>55) break; const pts=sampleSegs(start,k.c.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0.6)) continue;
      for(const pt of k.f.parts) partPts(pt,pts); if(sensible(pts,start,slot)) return pts; }
    return null;
  }
  function npcTryPark(n){
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw);
    const c=slotsNear(n.lx,n.lz,26).filter(s=>{ const dx=s.x-n.lx, dz=s.z-n.lz, d=Math.hypot(dx,dz); return d>7 && d<24 && dx*fx+dz*fz>4 && !bayTaken(s,n); })
      .sort((a,b)=>Math.hypot(a.x-n.lx,a.z-n.lz)-Math.hypot(b.x-n.lx,b.z-n.lz));
    for(const s of c.slice(0,3)){ const P=npcPlanIn({x:n.lx,z:n.lz,h:n.yaw},s); if(!P) continue;
      s.npc=n; n.parkSlot=s; n.wantPark=false; startFollow(n,P,"park"); return true; }
    return false;
  }
  function startFollow(n,P,state){ const cum=[0]; for(let i=1;i<P.length;i++) cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
    Object.assign(n,{state,path:P,cum,fs:0,fi:0,pauseT:0,blockT:0,mode:"normal",latT:0,latP:0,lat:0,latYaw:0}); }
  function followNPC(n,dt){ n.holding=false;
    const P=n.path, cum=n.cum, i=n.fi, dirNow=P[Math.min(i+1,P.length-1)].dir;
    // distance left before the next direction change (or the end): ease to a stop there
    let j=i+1; while(j<P.length-1 && P[j].dir===dirNow) j++; const toSwitch=cum[j]-n.fs;
    // someone in the way (player or another car) in the direction we're moving → wait
    const hh=dirNow>0?n.yaw:n.yaw+Math.PI, fx=Math.sin(hh), fz=Math.cos(hh); let blocked=false;
    const chk=(x,z)=>{ const rx=x-n.lx, rz=z-n.lz, f=rx*fx+rz*fz, sd=Math.abs(rx*fz-rz*fx); if(f>0 && f<5.2 && sd<2.1) blocked=true; };
    chk(pos.x,pos.z); for(const q of peds) chk(q.x,q.z); for(const o of npcs) if(o!==n) chk(o.mesh.position.x,o.mesh.position.z);
    n.blockT = blocked ? n.blockT+dt : 0; if(n.blockT>9) blocked=false;          // don't wait forever
    let tgt = n.pauseT>0 ? 0 : (dirNow>0?4.2:2.2); tgt=Math.min(tgt, Math.sqrt(Math.max(0,toSwitch))*2.2+0.3); if(blocked) tgt=0;
    n.pauseT=Math.max(0,n.pauseT-dt);
    n.vel += (tgt-n.vel)*Math.min(1,dt*(tgt<n.vel?6:2)); if(n.vel<0.02) n.vel=0;
    n.fs=Math.min(cum[cum.length-1], n.fs+n.vel*dt);
    while(n.fi<P.length-2 && cum[n.fi+1]<=n.fs) n.fi++;
    if(P[n.fi+1].dir!==dirNow && n.fs>=cum[n.fi]-0.02 && n.pauseT<=0 && n.vel<0.3){ n.pauseT=0.6; }   // a beat at each gear change
    const a=P[n.fi], b=P[n.fi+1], seg=Math.max(1e-6,cum[n.fi+1]-cum[n.fi]), u=Math.min(1,Math.max(0,(n.fs-cum[n.fi])/seg));
    setPose(n, a.x+(b.x-a.x)*u, a.z+(b.z-a.z)*u, a.h+wrapA(b.h-a.h)*u);
    const rev=dirNow<0 && n.vel>0.05;
    for(const r of n.rev) r.visible=rev; for(const br of n.brake) br.visible = n.vel<0.5 || tgt<n.vel-0.05;
    if(n.fs>=cum[cum.length-1]-0.03){
      if(n.isPlayer){ cruisePathDone(n); return; }
      if(n.state==="park"){ const s=n.parkSlot; setPose(n,s.x,s.z,P[P.length-1].h); n.vel=0; n.state="parked"; n.parkT=25+Math.random()*45; n.exitTry=0;
        const k=Math.floor(s.x/CHUNK)+","+Math.floor(s.z/CHUNK), rec=chunks.get(k); n.parkOb={x:s.x,z:s.z,c:Math.cos(n.yaw),s:Math.sin(n.yaw),hx:1.05,hz:2.05};
        if(rec){ rec.obbs.push(n.parkOb); n.parkRec=rec; } }
      else { npcReleaseBay(n); finishFree(n); }
    }
  }
  function npcReleaseBay(n){ if(n.parkRec&&n.parkOb){ const i=n.parkRec.obbs.indexOf(n.parkOb); if(i>=0) n.parkRec.obbs.splice(i,1); }
    if(n.parkSlot && n.parkSlot.npc===n) n.parkSlot.npc=null; n.parkSlot=null; n.parkOb=null; n.parkRec=null; }
  function parkedNPC(n,dt){ n.holding=false; n.vel=0; for(const r of n.rev) r.visible=false; for(const b of n.brake) b.visible=false; if(n.head) n.head.visible=false;
    n.parkT-=dt; if(n.parkT>0 || npcPlanCool>0) return; npcPlanCool=0.5;
    const out=npcPlanOut(n); if(out){ n.goal=out.goal; startFollow(n,out.P,"unpark"); return; }
    n.parkT=3+(++n.exitTry)*2; }                                                    // boxed in — try again shortly
  function npcPlanOut(n){
    const s=n.parkSlot, st={x:n.lx,z:n.lz,h:n.yaw}, bx=Math.floor(s.x/CHUNK), bz=Math.floor(s.z/CHUNK), goals=[];
    for(const [axis,line] of [["z",bx*CHUNK],["z",(bx+1)*CHUNK],["x",bz*CHUNK],["x",(bz+1)*CHUNK]]) for(const dir of [1,-1]) for(const off of (n.isPlayer&&CAR_HL>3?[5,9,13,17]:[5,9,13])){
      const along=(axis==="z"?s.z:s.x)+dir*off, m=((along%CHUNK)+CHUNK)%CHUNK; if(m<9||m>31) continue;
      const p=lanePose(axis,line,dir,along); goals.push({p,goal:{axis,line,dir,mov:along},d:Math.hypot(p.x-s.x,p.z-s.z)}); }
    goals.sort((a,b)=>a.d-b.d);
    // our own bay box must not block our own exit
    if(n.parkRec&&n.parkOb){ const i=n.parkRec.obbs.indexOf(n.parkOb); if(i>=0) n.parkRec.obbs.splice(i,1); }
    const obs=gatherObs(s.x-26,s.z-26,s.x+26,s.z+26); if(n.parkRec&&n.parkOb) n.parkRec.obbs.push(n.parkOb);
    const outs = s.kind==="parallel" ? [null,[[0,0.9]]] : [[[0,4.5]],[[0,1.5],[1,3.5]],[[0,1.5],[-1,3.5]],[[0,1.5],[1,5]],[[0,1.5],[-1,5]],[[0,6]],[[0,8.5]],[[0,7.5],[1,3.5]],[[0,7.5],[-1,3.5]],[[0,10]],[[0,9.5],[1,4.5]],[[0,9.5],[-1,4.5]],[[0,12.5]]];   // the long ones back out of a garage
    let best=null, bl=1e9;
    for(const o of outs){ const p0 = o ? sampleSegs(st,o,AP_R,-1,AP_DS) : [{x:st.x,z:st.z,h:st.h,dir:1,k:0}];
      if(o && !pathClear(p0,obs,0)) continue; const e=p0[p0.length-1], ep={x:e.x,z:e.z,h:e.h};
      for(const g of goals.slice(0,6)) for(const c of dubins(ep,g.p,AP_R).slice(0,2)){ if(c.len+ (o?6:0) >= bl || c.len>45) continue;
        const pts=sampleSegs(ep,c.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0.4)) continue;
        const full=p0.concat(pts.slice(1)); if(!sensible(full,g.p,s)) continue; best={P:full,goal:g.goal}; bl=c.len+(o?6:0); } }
    return best;
  }

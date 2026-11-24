  // =========================== TRAFFIC FINES + POLICE ===========================
  const SPEED_LIMIT=60/3.6; let overT=0, speedCool=0, prevJD=null, fineCool=0;
  // police: patrol cars drive around with the traffic (they're on the minimap). One only reacts if it's within
  // SEE_R of you when you break a rule. Get more than SEE_R away and stay out of sight for 6 s and it gives up.
  const SEE_R=60, CHASE_MAX=21.5, LOSE_T=6;   // metres (~1½ blocks) · m/s (~77 km/h, a bit slower than you) · seconds
  // during a chase, any other patrol car you drive past (within JOIN_R) joins in; ramming a patrol car at CRASH_MIN+ wrecks it
  // (that car's chase is over); if YOUR car is doing POL_FLIP+ when it hits, the patrol car goes over onto its roof
  const JOIN_R=32, POL_FLIP=80/3.6;   // metres · m/s of your own speed (80 km/h)
  const chasers=()=>npcs.filter(n=>n.police&&n.state==="chase");
  function fine(amt,why){
    if(!settings.fines) return;
    const chs=chasers();
    if(chs.length){ if(chs.some(ch=>Math.hypot(ch.lx-pos.x,ch.lz-pos.z)<SEE_R)){ for(const ch of chs){ ch.ticket+=amt; ch.why.push(why); } toast("Police saw that too · ticket now $"+chs[0].ticket); } return; }
    let best=null, bd=SEE_R; for(const n of npcs) if(n.police && n.state!=="talk" && n.state!=="wreck"){ const d=Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z); if(d<bd){ bd=d; best=n; } }
    if(!best) return;                                              // nobody saw it
    startChase(best,amt,why); }
  function startChase(n,amt,why,join){ npcReleaseBay(n); Object.assign(n,{state:"chase",ticket:amt,why:join?[...join]:[why],lostT:0,stopT:0,talkT:0,routeT:0,route:null,mode:"normal",latT:0,latP:0,lat:0,latYaw:0,revT:0,planT:0,plan:null,boxT:0,seeYou:false});
    if(n.head) n.head.visible=true; toast(join?"Another patrol car joined the chase!":"Police saw you — "+why.toLowerCase()+". Pull over, or get away!");
    if(snd.ctx && !n.siren){ const C=snd.ctx, o=C.createOscillator(), g=C.createGain(); o.type="triangle"; o.frequency.value=700; g.gain.value=0; o.connect(g); g.connect(snd.master); o.start(); n.siren={o,g}; } }
  // ---- chase driving: look before you steer ----
  // A few times a second a chasing patrol car casts feelers along a fan of headings toward where it wants to go and scores them:
  // clear space ahead + pointing the right way. Traffic (either direction), people / dogs on the road, cones, walls, fences, bridge
  // railings, the river and steep slopes stop a feeler; kerbs, lawns and the oncoming lane don't. So it swings out round queues,
  // counterflows, cuts across grass when it can see you, and when it's boxed in it backs up while turning toward you.
  // Every single move is checked: it never ends up inside another car, you, a wall, a fence or the water.
  const COP_FAN=[0,0.18,-0.18,0.38,-0.38,0.6,-0.6,0.85,-0.85,1.15,-1.15,1.5,-1.5], COP_LOOK=20;
  function copNear(n){ // what's around (gathered once per plan, so the feelers stay cheap)
    const x=n.lx, z=n.lz, R=34, keys=new Set(), recs=[];
    for(const dx of [-R,0,R]) for(const dz of [-R,0,R]) keys.add(Math.floor((x+dx)/CHUNK)+","+Math.floor((z+dz)/CHUNK));
    const missing=new Set(); for(const k of keys){ const rec=chunks.get(k); if(rec) recs.push(rec); else missing.add(k); }   // not built yet (it streams in as you drive)
    const cars=npcs.filter(o=>o!==n && !(o.state==="wreck" && o.wy>0.9) && Math.abs(o.mesh.position.x-x)+Math.abs(o.mesh.position.z-z)<R*1.5);
    const bits=[]; for(const q of peds) if((q.state==="cross"||q.state==="down") && Math.abs(q.x-x)+Math.abs(q.z-z)<R*1.5) bits.push({x:q.x,z:q.z,r:0.5});
    for(const d of dogs) if((d.state==="dart"||d.state==="down") && Math.abs(d.x-x)+Math.abs(d.z-z)<R*1.5) bits.push({x:d.x,z:d.z,r:0.4});
    for(const ev of roadEvents) for(const p of ev.pts) if(Math.abs(p.x-x)+Math.abs(p.z-z)<R*1.5) bits.push({x:p.x,z:p.z,r:0.55});
    return {recs,cars,bits,missing}; }
  function copWorldPt(N,x,z,r){ // a wall, fence, railing, pole, tree or the river at (x,z)? (ground that hasn't loaded yet counts as blocked:
    // a tree could appear right there a moment later)
    if(N.missing.size && N.missing.has(Math.floor(x/CHUNK)+","+Math.floor(z/CHUNK))) return true;
    for(const rec of N.recs){
      for(const o of rec.circles){ const dx=x-o.x, dz=z-o.z, Rr=o.r+r; if(dx*dx+dz*dz<Rr*Rr) return true; }
      for(const b of rec.boxes) if(x>b.minX-r && x<b.maxX+r && z>b.minZ-r && z<b.maxZ+r) return true;
      for(const o of rec.obbs){ const ex=x-o.x, ez=z-o.z, lx=ex*o.c-ez*o.s, lz=ex*o.s+ez*o.c; if(Math.abs(lx)<o.hx+r && Math.abs(lz)<o.hz+r) return true; } }
    return false; }
  function copThingPt(N,x,z,r){ // a car (any direction), a person / dog in the road, a cone at (x,z)?
    for(const o of N.cars){ const p=o.mesh.position, ex=x-p.x, ez=z-p.z; if(Math.abs(ex)+Math.abs(ez)>9) continue;
      const y=o.vyaw===undefined?o.yaw:o.vyaw, c=Math.cos(y), s_=Math.sin(y);
      if(Math.abs(ex*s_+ez*c)<(o.hl||2.1)+r && Math.abs(ex*c-ez*s_)<npcHW(o)+r) return true; }
    for(const b of N.bits) if(Math.abs(b.x-x)<b.r+r && Math.abs(b.z-z)<b.r+r) return true;
    return false; }
  function copFeel(n,N,h,look){ // metres clear ahead of the bumper along heading h
    const fx=Math.sin(h), fz=Math.cos(h), sx=Math.cos(h), sz=-Math.sin(h), hl=n.hl||2.1, hw=npcHW(n)*0.85; let hPrev=terrainH(n.lx,n.lz);
    for(let d=0; d<=look; d+=1.25){ const cx=n.lx+fx*(hl+d), cz=n.lz+fz*(hl+d), hN=terrainH(cx,cz);
      if(Math.abs(hN-hPrev)>1.0) return Math.max(0,d-0.6); hPrev=hN;                                 // too steep (a mountain side)
      for(const k of [0,-1,1]){ const x=cx+sx*hw*k, z=cz+sz*hw*k; if(copWorldPt(N,x,z,0.3) || copThingPt(N,x,z,0.3)) return Math.max(0,d-0.6); } }
    return look; }
  function copSees(n,N){ // a clear, flat line straight to you (for cutting across a lawn)?
    const dx=pos.x-n.lx, dz=pos.z-n.lz, L=Math.hypot(dx,dz); if(L>55) return false; let hPrev=terrainH(n.lx,n.lz);
    for(let d=3; d<L-3; d+=2){ const x=n.lx+dx/L*d, z=n.lz+dz/L*d, hN=terrainH(x,z); if(Math.abs(hN-hPrev)>1.4 || copWorldPt(N,x,z,1.1)) return false; hPrev=hN; }
    return true; }
  function copBodyWorld(n,N){ return copWorldPen(n,N)>0; }   // is the car's body inside a wall / fence / pole / the river?
  function copWorldPen(n,N){ // how deep the body (three circles along it) is in the world's walls, fences, poles and water (0 = clear)
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), r=npcHW(n)-0.1, off=Math.max(0,(n.hl||2.1)-npcHW(n)); let p=0;
    for(const k of [-1,0,1]){ const x=n.lx+fx*off*k, z=n.lz+fz*off*k;
      for(const rec of N.recs){
        for(const o of rec.circles){ const d=Math.hypot(x-o.x,z-o.z), R=o.r+r; if(d<R) p+=R-d; }
        for(const b of rec.boxes){ const qx=clamp(x,b.minX,b.maxX), qz=clamp(z,b.minZ,b.maxZ), d=Math.hypot(x-qx,z-qz);
          if(d<r) p+= d>1e-4 ? r-d : r+Math.min(x-b.minX,b.maxX-x,z-b.minZ,b.maxZ-z); }
        for(const o of rec.obbs){ const ex=x-o.x, ez=z-o.z, lx=ex*o.c-ez*o.s, lz=ex*o.s+ez*o.c, qx=clamp(lx,-o.hx,o.hx), qz=clamp(lz,-o.hz,o.hz), d=Math.hypot(lx-qx,lz-qz);
          if(d<r) p+= d>1e-4 ? r-d : r+Math.min(o.hx-Math.abs(lx),o.hz-Math.abs(lz)); } } }
    return p; }
  function copUnbuilt(n,N){ if(!N.missing.size) return 0; const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), hl=n.hl||2.1; let p=0;
    for(const k of [-1,0,1]) if(N.missing.has(Math.floor((n.lx+fx*hl*k)/CHUNK)+","+Math.floor((n.lz+fz*hl*k)/CHUNK))) p+=1; return p; }
  function copPlan(n,goal){ // pick the heading to drive along for the next moment
    const N=n.near=copNear(n), gd=Math.atan2(goal.x-n.lx,goal.z-n.lz), prev=n.plan; let best=null;
    for(const a of COP_FAN){ const h=gd+a, free=copFeel(n,N,h,COP_LOOK), turn=Math.abs(wrapA(h-n.yaw));
      const bad=n.badT>0 && Math.abs(wrapA(h-n.badH))<0.3;                                   // a move along here just failed (a corner clipped something)
      const sc=Math.cos(a)*1.1 + free/COP_LOOK*1.5 - turn*0.3 + (prev?Math.cos(wrapA(h-prev.h))*0.25:0) - (free<2.5?1.2:0) - (bad?2.5:0);
      if(!best || sc>best.sc) best={h,free,sc}; }
    best.back=copFeel(n,N,n.yaw+Math.PI,4); n.plan=best; return best; }
  function copMove(n,hT){ // one step toward heading hT (forward or backing up), undone if it would hit anything
    const dt=n.mdt, step=n.vel*dt, maxT=Math.abs(step)/4.5, x0=n.lx, z0=n.lz, y0=n.yaw, h0=terrainH(x0,z0);
    const N=n.near||copNear(n), pen0=copWorldPen(n,N)+copUnbuilt(n,N), pHit=npcPlayerHit(n,0);
    const tryH=h=>{ setPose(n,x0+Math.sin(h)*step,z0+Math.cos(h)*step,h);
      if(npcBodyHit(n,x0,z0,y0) || (!pHit && npcPlayerHit(n,0)) || copWorldPen(n,N)+copUnbuilt(n,N)>pen0+1e-3 || Math.abs(terrainH(n.lx,n.lz)-h0)>0.85*Math.abs(step)+0.08){ n.lx=x0; n.lz=z0; n.yaw=y0; return false; }
      return true; };
    const h=y0+clamp(wrapA(hT-y0),-maxT,maxT);
    if(tryH(h) || (Math.abs(h-y0)>1e-4 && tryH(y0))){ n.failN=0; return true; }   // turning clips something beside it → try straight on
    n.vel=0; n.planT=0; n.badH=hT; n.badT=1; n.failN=(n.failN||0)+1; return false; }
  function copDrive(n,dt,goal,want){ // drive toward goal at up to `want` m/s using the feelers; reverse out when boxed in
    n.mdt=dt; n.badT=(n.badT||0)-dt; n.planT=(n.planT||0)-dt; if(n.planT<=0 || !n.plan){ n.planT=0.12; copPlan(n,goal); }
    const P=n.plan, gd=Math.atan2(goal.x-n.lx,goal.z-n.lz);
    n.revT=Math.max(0,(n.revT||0)-dt);
    if(n.revT>0){ // backing up, nose swinging toward where it wants to go
      if(P.back<0.6){ n.revT=0; n.vel=0; }
      else { n.vel+=(-3.2-n.vel)*Math.min(1,dt*4); copMove(n,gd); return; } }
    const boxed=(P.free<1.4 || n.failN>2) && n.vel<0.8; n.boxT=boxed?(n.boxT||0)+dt:0;
    if(n.boxT>0.5 && P.back>=1.0){ n.revT=1.4; n.boxT=0; n.failN=0; n.vel=0; return; }
    let w=Math.min(want, P.free<1.0?0:Math.sqrt(2*8*(P.free-1.0)));
    const turn=Math.abs(wrapA(P.h-n.yaw)); if(turn>0.5) w=Math.min(w,Math.max(4,12-turn*7));   // ease off for a sharp swerve / corner
    if(w<n.vel) n.vel=Math.max(w,n.vel-dt*(P.free<4?26:9)); else n.vel=Math.min(w,n.vel+dt*(n.vel<6?7:4.5));
    if(n.vel>0.01) copMove(n,P.h); }
  function copOnRoad(n){ const A=snapRoad(n.lx,n.lz), d=A.v?Math.abs(n.lx-A.x):Math.abs(n.lz-A.z); return d<(A.v?hwCol(A.x):hwRow(A.z))-0.9; }
  function copGiveUp(n){ // lights + siren off; back to patrol — driving back onto the road first if it chased you off it
    stopSiren(n); if(n.red){ n.red.visible=false; n.blue.visible=false; }
    if(copOnRoad(n)) backToPatrol(n); else Object.assign(n,{state:"return",retT:0,planT:0,plan:null,revT:0}); }
  function npcBodyHit(n,x0,z0,y0){ // did this move push n's body into another car, or deeper into one it was already touching?
    const pen=(x,z,y,o)=>{ // how far the two bodies overlap (≤ 0: apart), by the separating-axis test
      const c=Math.cos(y), s_=Math.sin(y), oy=o.vyaw===undefined?o.yaw:o.vyaw, oc=Math.cos(oy), os=Math.sin(oy), p=o.mesh.position, dx=p.x-x, dz=p.z-z;
      const ahw=npcHW(n)-0.05, ahl=(n.hl||2.1)-0.1, bhw=npcHW(o)-0.05, bhl=(o.hl||2.1)-0.1; let m=1e9;
      for(const [ax,az] of [[c,-s_],[s_,c],[oc,-os],[os,oc]]){ const pa=ahw*Math.abs(ax*c-az*s_)+ahl*Math.abs(ax*s_+az*c), pb=bhw*Math.abs(ax*oc-az*os)+bhl*Math.abs(ax*os+az*oc);
        m=Math.min(m,pa+pb-Math.abs(dx*ax+dz*az)); } return m; };
    for(const o of npcs){ if(o===n || o.state==="wreck" && o.wy>0.9) continue; const p=o.mesh.position; if(Math.abs(p.x-n.lx)+Math.abs(p.z-n.lz)>14) continue;
      const now=pen(n.lx,n.lz,n.yaw,o); if(now>0 && now>pen(x0,z0,y0,o)+1e-3) return true; }   // sliding along a car it touches is fine; pushing into it isn't
    return false; }
  function policeWatch(dt){ // a chase is on: any other patrol car you pass joins it
    if(!settings.fines || (policeWatch.t=(policeWatch.t||0)-dt)>0) return; policeWatch.t=0.3;
    const chs=chasers(); if(!chs.length) return;
    for(const n of npcs){ if(!n.police || n.state==="chase" || n.state==="talk" || n.state==="wreck") continue;
      if(Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z)<JOIN_R) startChase(n,chs[0].ticket,null,chs[0].why); } }
  function policeWrecked(n,was){ // a patrol car got knocked out: lights + siren off; if it was chasing you, that chase is over
    stopSiren(n); if(n.red){ n.red.visible=false; n.blue.visible=false; }
    if(was!=="chase") return; const left=chasers().length;
    toast(left?"Patrol car down! "+left+" still chasing you":n.wFlip?"You flipped the police car — chase over!":"You knocked the police car aside — chase over!"); }
  function stopSiren(n){ if(n.siren){ try{ n.siren.o.stop(); }catch(e){} n.siren=null; } }
  function snapRoad(x,z){ const X=Math.round(x/CHUNK)*CHUNK, Z=Math.round(z/CHUNK)*CHUNK; return Math.abs(x-X)<=Math.abs(z-Z) ? {x:X,z,v:true} : {x,z:Z,v:false}; }
  function policeRoute(n){ // along the street grid from the patrol car to you
    const A=snapRoad(n.lx,n.lz), B=snapRoad(pos.x,pos.z), P=[{x:n.lx,z:n.lz},A];
    if(A.v){ if(B.v){ if(Math.abs(A.x-B.x)>1){ const Zj=Math.round(B.z/CHUNK)*CHUNK; P.push({x:A.x,z:Zj},{x:B.x,z:Zj}); } } else P.push({x:A.x,z:B.z}); }
    else { if(!B.v){ if(Math.abs(A.z-B.z)>1){ const Xj=Math.round(B.x/CHUNK)*CHUNK; P.push({x:Xj,z:A.z},{x:Xj,z:B.z}); } } else P.push({x:B.x,z:A.z}); }
    P.push(B,{x:pos.x,z:pos.z}); return P; }
  function backToPatrol(n){ // lights off, rejoin the traffic in the nearest lane
    stopSiren(n); if(n.red){ n.red.visible=false; n.blue.visible=false; }
    const A=snapRoad(n.lx,n.lz), axis=A.v?"z":"x", line=A.v?A.x:A.z, dir=A.v?(Math.cos(n.yaw)>=0?1:-1):(Math.sin(n.yaw)>=0?1:-1);
    let mov=(A.v?n.lz:n.lx)+dir*10; const m=((mov%CHUNK)+CHUNK)%CHUNK; if(m<9||m>31) mov+=dir*13;
    const L=lanePose(axis,line,dir,mov), gfx=Math.sin(L.h), gfz=Math.cos(L.h);
    Object.assign(n,{state:"free",wps:[[L.x-gfx*5,L.z-gfz*5],[L.x,L.z]],wpi:0,goal:{axis,line,dir,mov},freeT:0,mode:"normal",vel:Math.min(n.vel,4)}); }
  function chaseNPC(n,dt){ n.holding=false; const dP=Math.hypot(pos.x-n.lx,pos.z-n.lz);
    if(n.state==="talk"){ n.vel=Math.max(0,n.vel-dt*10); n.talkT+=dt; if(n.talkT>3){ copGiveUp(n); return; } }
    else if(n.state==="return"){ // giving up off-road: pick its way back to the nearest street, then rejoin traffic
      n.retT+=dt; const A=snapRoad(n.lx,n.lz);
      if(copOnRoad(n) || n.retT>25){ backToPatrol(n); return; }
      copDrive(n,dt,{x:A.x,z:A.z},6); }
    else {
      n.lostT = dP>SEE_R ? n.lostT+dt : 0;
      if(n.lostT>LOSE_T){ copGiveUp(n); const left=chasers().length; toast(left?"One patrol car gave up — "+left+" still after you":"You got away — the police gave up"); return; }
      if(Math.abs(speed)<0.6 && dP<16){ n.stopT+=dt; if(n.stopT>2.2){ n.state="talk"; n.talkT=0; pay(n.ticket); stats.fines++; floatMoney("−$"+n.ticket,"#d63a30");
          for(const o of chasers()) copGiveUp(o);                // one ticket covers it: the other patrol cars stand down
          toast("Officer: ticket −$"+n.ticket+" · "+[...new Set(n.why)].join(", ").toLowerCase()+". Ride safely!"); saveGame(); } } else n.stopT=0;
      n.routeT-=dt; if(n.routeT<=0 || !n.route){ n.routeT=0.35; n.route=policeRoute(n); n.seeYou=n.near?copSees(n,n.near):false; }
      // where to head: straight at you when there's a clear line (across a lawn if need be), else a few metres along the
      // street route in the right-hand lane; the feelers take it round traffic, into other lanes, or onto the verge
      const off=LANE*clamp((dP-6)/8,0,1), R=n.route; let acc=0, goal=R[R.length-1], cornerIn=1e9;
      if(!n.seeYou && dP>=16) for(let i=1;i<R.length;i++){ const L=Math.hypot(R[i].x-R[i-1].x,R[i].z-R[i-1].z); if(i>1 && i<R.length-1 && cornerIn===1e9) cornerIn=acc+L;
        if(acc+L>=8){ const u=(8-acc)/Math.max(L,1e-6), sh=Math.atan2(R[i].x-R[i-1].x,R[i].z-R[i-1].z);
          goal={x:R[i-1].x+(R[i].x-R[i-1].x)*u-Math.cos(sh)*off,z:R[i-1].z+(R[i].z-R[i-1].z)*u+Math.sin(sh)*off}; break; } acc+=L; }
      if(n.seeYou || dP<16) goal={x:pos.x,z:pos.z};
      let want = dP>16 ? CHASE_MAX : Math.max(0,Math.min(CHASE_MAX,Math.abs(speed)+(dP-9)*1.5)); if(cornerIn<13) want=Math.min(want,9);
      copDrive(n,dt,goal,want); }
    const ph=(performance.now()%500)<250, on=n.state!=="return"; if(n.red){ n.red.visible=on&&ph; n.blue.visible=on&&!ph; }
    for(const b of n.brake) b.visible=n.vel<0.5&&n.vel>=0; for(const r of n.rev) r.visible=n.vel<0;
    if(n.siren){ const t=snd.ctx.currentTime; n.siren.o.frequency.setTargetAtTime(650+550*(0.5+0.5*Math.sin(performance.now()*0.0042)),t,0.05);
      n.siren.g.gain.setTargetAtTime(n.state==="chase"?Math.max(0,0.06-dP*0.0005):0,t,0.1); } }
  function checkRules(dt){ if(!settings.fines || ap.active || towing || cruise.on) { prevJD=null; return; }
    speedCool=Math.max(0,speedCool-dt); fineCool=Math.max(0,fineCool-dt);
    const onHw=isHighwayCol(Math.round(pos.x/CHUNK)) && Math.abs(pos.x-Math.round(pos.x/CHUNK)*CHUNK)<3.6, lim=onHw?100/3.6:SPEED_LIMIT;
    if(Math.abs(speed)>lim+2.8 && pos.y<0.4){ overT+=dt; if(overT>2.5 && speedCool<=0){ fine(30,"Speeding — limit "+(onHw?100:60)+" km/h"); speedCool=25; overT=0; } } else overT=Math.max(0,overT-dt*2);
    // ran a red light: crossed the stop line toward a signalled junction while it was red for you
    const X=Math.round(pos.x/CHUNK)*CHUNK, Z=Math.round(pos.z/CHUNK)*CHUNK, vx=Math.sin(heading)*speed, vz=Math.cos(heading)*speed; let cur=null;
    if(hasLights(X,Z)){ if(Math.abs(vz)>Math.abs(vx) && Math.abs(pos.x-X)<hwCol(X)+0.2) cur={k:X+","+Z+"z",d:(Z-pos.z)*Math.sign(vz),axis:"z",sl:hwRow(Z)+3.6}; else if(Math.abs(vx)>Math.abs(vz) && Math.abs(pos.z-Z)<hwRow(Z)+0.2) cur={k:X+","+Z+"x",d:(X-pos.x)*Math.sign(vx),axis:"x",sl:hwCol(X)+3.6}; }
    if(cur && prevJD && prevJD.k===cur.k && prevJD.d>cur.sl && cur.d<=cur.sl && cur.d>0 && Math.abs(speed)>2 && lightState(X,Z,cur.axis)==="red" && fineCool<=0){ fine(50,"Ran a red light"); fineCool=4; }
    prevJD=cur;
    // crossing the tracks with the barriers down
    { const X=Math.round(pos.x/CHUNK)*CHUNK, k=Math.floor(pos.z/CHUNK), zr=k*CHUNK+20; if(isRailRow(k) && Math.abs(pos.x-X)<hwCol(X)+0.5 && Math.abs(pos.z-zr)<1.6 && Math.abs(speed)>1 && crossingClosed(X,zr) && fineCool<=0){ fine(80,"Crossed with the barriers down"); fineCool=6; } } }
  // police: a patrol car follows the exact path you drove (a breadcrumb trail), siren on, until you pull over
  const trail=[]; let police=null;
  function recordTrail(){ const l=trail[trail.length-1]; if(!l || Math.hypot(pos.x-l.x,pos.z-l.z)>1.5){ trail.push({x:pos.x,z:pos.z}); if(trail.length>420){ trail.shift(); if(police) police.s=Math.max(0,police.s-1); } } }
  function policeModel(){ const m=npcModel("sedan"), paint=m.body.children[0].material, blueP=new THREE.MeshLambertMaterial({color:0x1f4fb8}); m.body.traverse(o=>{ if(o.material===paint) o.material=blueP; });
    box(m.body,1.97,0.18,3.9,0,0.86,0,0xf4f5f2);                                   // white side stripe
    box(m.body,1.3,0.15,0.36,0,1.63,0.1,0x2a2d33);                                 // roof light bar
    box(m.body,0.5,0.13,0.3,0.36,1.73,0.1,new THREE.MeshBasicMaterial({color:0x8a1a14})); box(m.body,0.5,0.13,0.3,-0.36,1.73,0.1,new THREE.MeshBasicMaterial({color:0x14306e}));
    const red=glowLamp(m.body,0.36,1.75,0.27,0xff2a1a,0xff3018,0.48,0.14,2.4), blue=glowLamp(m.body,-0.36,1.75,0.27,0x2f6bff,0x3f7dff,0.48,0.14,2.4);
    red.children[1].position.z=0.25; blue.children[1].position.z=0.25;
    scene.add(m.g); return Object.assign(m,{red,blue}); }
  function spawnPolice(){ if(trail.length<20) return false; const m=policeModel(); const s=Math.max(0,trail.length-1-38);
    police={...m,s,t:0,stopT:0,mode:"chase",vel:Math.abs(speed),x:trail[s].x,z:trail[s].z,yaw:0,ticket:0,why:[]};
    if(snd.ctx){ const C=snd.ctx, o=C.createOscillator(), g=C.createGain(); o.type="triangle"; o.frequency.value=700; g.gain.value=0; o.connect(g); g.connect(snd.master); o.start(); police.siren={o,g}; } return true; }
  function endPolice(){ if(!police) return; scene.remove(police.g); if(police.siren){ try{ police.siren.o.stop(); }catch(e){} } police=null; }
  function updatePolice(dt){ if(!police) return; const P=police; P.t+=dt;
    const end=trail.length-1, gapIdx=end-P.s, gap=gapIdx*1.5;
    if(P.mode==="chase"){ const want=Math.abs(speed)+(gap-9)*0.9; P.vel+= (Math.max(0,Math.min(31,want))-P.vel)*Math.min(1,dt*2.2);
      if(Math.abs(speed)<0.6 && gap<16){ P.stopT+=dt; if(P.stopT>2.2){ P.mode="talk"; P.t=0; pay(P.ticket); stats.fines++; floatMoney("−$"+P.ticket,"#d63a30"); toast("Officer: ticket −$"+P.ticket+" · "+[...new Set(P.why)].join(", ").toLowerCase()+". Ride safely!"); saveGame(); } } else P.stopT=0;
      if(P.t>35){ P.mode="leave"; P.t=0; toast("You lost the police — no ticket"); } }
    else { P.vel=Math.max(0,P.vel-dt*12); if(P.mode==="talk" && P.t>3){ P.mode="leave"; P.t=0; } }
    if(P.mode!=="chase" && (P.t>14 || Math.hypot(pos.x-P.x,pos.z-P.z)>55)){ endPolice(); return; }
    P.s=Math.min(end-0.001, P.s+P.vel*dt/1.5); const i=Math.max(0,Math.floor(P.s)), u=P.s-i, a=trail[i], b=trail[Math.min(end,i+1)];
    const nx=a.x+(b.x-a.x)*u, nz=a.z+(b.z-a.z)*u; if(Math.hypot(b.x-a.x,b.z-a.z)>0.01) P.yaw+=wrapA(Math.atan2(b.x-a.x,b.z-a.z)-P.yaw)*Math.min(1,dt*8);
    P.x=nx; P.z=nz; P.g.position.set(nx,terrainH(nx,nz),nz); P.g.rotation.y=P.yaw; for(const w of P.wheels) w.rotation.x+=P.vel*dt/0.44;
    const ph=(performance.now()%500)<250, on=P.mode!=="leave"; P.red.visible=on&&ph; P.blue.visible=on&&!ph; for(const br of P.brake) br.visible=P.vel<0.5;
    if(P.siren){ const t=snd.ctx.currentTime, wail=650+550*(0.5+0.5*Math.sin(performance.now()*0.0042)); P.siren.o.frequency.setTargetAtTime(wail,t,0.05);
      P.siren.g.gain.setTargetAtTime(P.mode==="chase"?Math.max(0,0.06-Math.hypot(pos.x-P.x,pos.z-P.z)*0.0006):0,t,0.1); } }


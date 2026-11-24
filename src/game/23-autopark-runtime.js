  // ---- runtime state, on-ground visuals ----
  const ap={active:false,pts:null,cum:null,ends:null,s:0,v:0,pause:0,wait:0,slot:null,done:0,i:0,brake:false,gear:"P"};
  const apToast=document.getElementById("apToast"); let toastT=0;
  function toast(msg){ apToast.textContent=msg; apToast.hidden=false; toastT=2.6; }
  function makeMarker(color,op){ const g=new THREE.Group(), m=new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthWrite:false}), e=new THREE.MeshBasicMaterial({color,transparent:true,opacity:Math.min(1,op*3),depthWrite:false});
    const pl=(mat)=>{ const geo=new THREE.PlaneGeometry(1,1); geo.rotateX(-Math.PI/2); const me=new THREE.Mesh(geo,mat); g.add(me); return me; };
    g.userData={fill:pl(m),e:[pl(e),pl(e),pl(e),pl(e)]}; g.visible=false; scene.add(g); return g; }
  function fitMarker(g,s){ g.position.set(s.x,0.075,s.z); g.rotation.y=s.h; const u=g.userData, w=s.wid, l=s.len, t=0.16;
    u.fill.scale.set(w,1,l); u.e[0].scale.set(t,1,l); u.e[0].position.set(-w/2,0,0); u.e[1].scale.set(t,1,l); u.e[1].position.set(w/2,0,0);
    u.e[2].scale.set(w,1,t); u.e[2].position.set(0,0,l/2); u.e[3].scale.set(w,1,t); u.e[3].position.set(0,0,-l/2); g.visible=true; }
  const hoverMk=makeMarker(0x9ccfff,0.22), targetMk=makeMarker(0x2f8cff,0.30);
  const pathMatF=new THREE.MeshBasicMaterial({color:0x2f8cff,transparent:true,opacity:0.38,depthWrite:false});
  const pathMatR=new THREE.MeshBasicMaterial({color:0x1f6fe0,transparent:true,opacity:0.42,depthWrite:false});
  const pathLine=new THREE.MeshBasicMaterial({color:0xe8f4ff,transparent:true,opacity:0.95,depthWrite:false});
  const apGroup=new THREE.Group(); scene.add(apGroup); let ribbonT=0;
  function clearRibbon(){ apGroup.children.slice().forEach(c=>{ apGroup.remove(c); c.geometry.dispose(); }); }
  function drawRoute(P,from){ clearRibbon(); if(!P) return;
    let run=[]; const flush=(dir)=>{ if(run.length>1){ apGroup.add(ribbon(run,CAR_HW*2,0.06,dir>0?pathMatF:pathMatR)); apGroup.add(ribbon(run,0.12,0.065,pathLine)); } run=[]; };
    let d=null; for(let i=Math.max(0,from);i<P.length;i++){ const p=P[i]; if(d!==null && p.dir!==d){ run.push([p.x,p.z]); flush(d); } d=p.dir; run.push([p.x,p.z]); } flush(d); }
  function buildRibbon(){ drawRoute(ap.pts,ap.i); }

  // ---- slots: find the free bay under a point ----
  function slotsNear(x,z,r){ const out=[]; for(let cx=Math.floor((x-r)/CHUNK);cx<=Math.floor((x+r)/CHUNK);cx++) for(let cz=Math.floor((z-r)/CHUNK);cz<=Math.floor((z+r)/CHUNK);cz++){ const rec=chunks.get(cx+","+cz); if(rec) out.push(...rec.slots); } return out; }
  function slotAt(px,pz){ for(const s of slotsNear(px,pz,8)){ if(s.occ||s.npc) continue; const dx=px-s.x, dz=pz-s.z, lx=dx*Math.cos(s.h)-dz*Math.sin(s.h), lz=dx*Math.sin(s.h)+dz*Math.cos(s.h); if(Math.abs(lx)<s.wid/2 && Math.abs(lz)<s.len/2) return s; } return null; }
  const rc=new THREE.Raycaster(), ndc=new THREE.Vector2(), gPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0), gHit=new THREE.Vector3();
  function groundAt(cx,cy){ const r=dom.getBoundingClientRect(); ndc.set(((cx-r.left)/r.width)*2-1, -((cy-r.top)/r.height)*2+1); rc.setFromCamera(ndc,camera); return rc.ray.intersectPlane(gPlane,gHit); }

  // ---- start / stop ----
  // ---- chooser: after clicking a bay, offer only the parking modes that actually have a clear route ----
  const pm=document.getElementById("parkMenu"), pmOpts=document.getElementById("pmOpts"); let chooser=null;
  const MODE_UI={nose:["Nose in","M12 19V5M6 11l6-6 6 6"], reverse:["Reverse in","M12 5v14M6 13l6 6 6-6"], parallel:["Parallel park","M4 8h11l-3-3M20 16H9l3 3"]};
  function routeInfo(P){ let L=0, moves=1; for(let i=1;i<P.length;i++){ L+=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z); if(P[i].dir!==P[i-1].dir) moves++; } return Math.round(L)+" m · "+moves+(moves>1?" moves":" move"); }
  function closeChooser(keepMarker){ if(!chooser) return; chooser=null; pm.hidden=true; if(!ap.active){ clearRibbon(); if(!keepMarker) targetMk.visible=false; } }
  function openChooser(slot){
    closeChooser();
    if(health<=0){ toast("Bike broken down — press T to tow to a mechanic"); return; }
    if(pos.y>0.4){ toast("Ride down to the street first"); return; }
    if(fuel<=0){ toast("Out of fuel — press T for a tow"); return; }
    if(Math.hypot(slot.x-pos.x,slot.z-pos.z)>55){ toast("Get a little closer to that bay"); return; }
    const opts=[]; withPlayerR(()=>{ for(const m of modesFor(slot)){ const P=planMode(slot,m); if(P) opts.push({m,P}); } });
    if(!opts.length){ toast("No clear path into that bay"); return; }
    chooser={slot,opts,sx:pos.x,sz:pos.z,preview:opts[0].P};
    pmOpts.innerHTML="";
    for(const o of opts){ const [label,icon]=MODE_UI[o.m], b=document.createElement("button"); b.className="pm-opt"; b.type="button";
      b.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg><span>${label}<small>${routeInfo(o.P)}</small></span>`;
      b.addEventListener("pointerenter",()=>{ if(chooser){ chooser.preview=o.P; drawRoute(o.P,0); } });
      b.addEventListener("click",()=>beginPark(slot,o.P));
      pmOpts.appendChild(b); }
    pm.hidden=false; fitMarker(targetMk,slot); hoverMk.visible=false; drawRoute(opts[0].P,0); positionChooser();
  }
  const _v3=new THREE.Vector3();
  function positionChooser(){ if(!chooser) return; _v3.set(chooser.slot.x,0.5,chooser.slot.z).project(camera);
    const r=dom.getBoundingClientRect(), x=(_v3.x*0.5+0.5)*r.width, y=(-_v3.y*0.5+0.5)*r.height;
    pm.style.left=Math.max(100,Math.min(r.width-100,x))+"px"; pm.style.top=Math.max(150,Math.min(r.height-20,y))+"px"; }
  function startAutoPark(slot){ const pts=planToSlot(slot); if(!pts){ toast("No clear path into that bay"); return; } beginPark(slot,pts); }
  function beginPark(slot,pts,msg){
    closeChooser(true);
    const cum=[0]; for(let i=1;i<pts.length;i++) cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
    const ends=[]; for(let i=1;i<pts.length;i++) if(pts[i].dir!==pts[i-1].dir) ends.push(cum[i-1]); ends.push(cum[cum.length-1]);
    Object.assign(ap,{active:true,pts,cum,ends,s:0,i:0,v:Math.min(Math.abs(speed),3),pause:0,wait:0,slot,done:0,endMsg:"Parked",pedT:0,rpT:0,noReplan:false});
    sigLeft=sigRight=false; fitMarker(targetMk,slot); hoverMk.visible=false; buildRibbon(); if(msg || !document.body.classList.contains("compactmap")) toast(msg||"Auto-parking…");   // phones / small screens: the AUTOPARK panel already says so
  }
  function stopAutoPark(msg){ ap.active=false; ap.pts=null; clearRibbon(); targetMk.visible=false; ap.done=0; if(msg) toast(msg); }
  function cancelAll(msg){ if(ap.active) stopAutoPark(msg); else if(chooser) closeChooser(); }

  // ---- drive the car along the plan (called after normal physics, overrides pose) ----
  // auto-park (and AFK parking) obeys the road: stop for a red light before entering a signalled junction, give way at
  // ordinary junctions to cars already in it or about to reach it, and wait for anyone walking on a zebra in the path
  function apTrafficLimit(){ const P=ap.pts, cum=ap.cum, inJ=(x,z,X,Z,m)=>Math.abs(x-X)<hwCol(X)+m && Math.abs(z-Z)<hwRow(Z)+m;
    for(let k=ap.i+1;k<P.length && cum[k]-ap.s<18;k++){ const p=P[k], ahead=cum[k]-ap.s;
      for(const q of peds){ if((q.state==="cross"||q.state==="down") && ahead<9 && Math.hypot(q.x-p.x,q.z-p.z)<1.8) return {d:Math.max(0,ahead-CAR_HL-0.6),why:"ped"}; }
      for(const d of dogs){ if((d.state==="dart"||d.state==="down") && ahead<9 && Math.hypot(d.x-p.x,d.z-p.z)<1.6) return {d:Math.max(0,ahead-CAR_HL-0.6),why:"ped"}; }
      const X=Math.round(p.x/CHUNK)*CHUNK, Z=Math.round(p.z/CHUNK)*CHUNK; if(!inJ(p.x,p.z,X,Z,0.6) || isRoundabout(X,Z)) continue;
      if(inJ(pos.x,pos.z,X,Z,0.6+CAR_HL)) return null;                                         // already at/in it → clear it
      const d=ahead-5.2, axis=Math.abs(Math.sin(p.h))>Math.abs(Math.cos(p.h))?"x":"z";
      if(hasLights(X,Z)){ const st=lightState(X,Z,axis); return (st==="red"||(st==="yellow"&&d>2.5)) ? {d,why:"light"} : null; }
      const jr=Math.max(hwCol(X),hwRow(Z))+2.5;
      for(const n of npcs){ const v=n.vel||0, od=Math.hypot(n.mesh.position.x-X,n.mesh.position.z-Z);
        if(od<jr && v>0.4) return {d,why:"yield"};
        const dj=distToJunction(n,X,Z); if(dj!==null && dj>0 && dj<13 && v>1.5) return {d,why:"yield"}; }
      return null; }
    return null; }
  function apPedLimit(segEnd,dirNow){ // anyone (walking, waiting, crossing) inside the swept path of this gear's move
    const P=ap.pts, cum=ap.cum, ex=CAR_HW+0.55, ez=CAR_HL+0.45, ch=Math.cos(heading), sh=Math.sin(heading); let best=null;
    for(const q of peds){ const dx=q.x-pos.x, dz=q.z-pos.z; if(Math.abs(dx)+Math.abs(dz)>16) continue;
      const lx0=dx*ch-dz*sh, lz0=(dx*sh+dz*ch)*dirNow;
      if(Math.abs(lx0)<ex && Math.abs(lz0)<ez && lz0<CAR_HL-0.2) continue;              // already beside the car → they get nudged clear instead
      for(let k=ap.i;k<P.length && cum[k]<=segEnd+1e-4;k++){ const ahead=cum[k]-ap.s; if(ahead>11) break; if(ahead<-0.5) continue;
        const pp=P[k], c=Math.cos(pp.h), s_=Math.sin(pp.h), ddx=q.x-pp.x, ddz=q.z-pp.z, lx=ddx*c-ddz*s_, lz=ddx*s_+ddz*c;
        if(Math.abs(lx)<ex && Math.abs(lz)<ez){ const d=Math.max(0,ahead); if(!best||d<best.d) best={d,q,h:pp.h,side:lx>=0?1:-1}; break; } } }
    return best; }
  function apReplanPeds(){ // a person won't move: plan a fresh route into the same bay that goes round them
    if(!ap.slot || ap.noReplan) return false; apPedObs=true; let P=null; try{ P=planToSlot(ap.slot); } finally{ apPedObs=false; }
    if(!P) return false;
    const cum=[0]; for(let i=1;i<P.length;i++) cum.push(cum[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
    const ends=[]; for(let i=1;i<P.length;i++) if(P[i].dir!==P[i-1].dir) ends.push(cum[i-1]); ends.push(cum[cum.length-1]);
    Object.assign(ap,{pts:P,cum,ends,s:0,i:0,pause:0.3,v:0,wait:0}); buildRibbon(); return true; }
  function apStep(dt){
    const P=ap.pts, cum=ap.cum, total=cum[cum.length-1];
    while(ap.i<P.length-2 && cum[ap.i+1]<=ap.s) ap.i++;
    const segEnd=ap.ends.find(e=>e>ap.s+1e-4) ?? total, dirNow=P[Math.min(ap.i+1,P.length-1)].dir;
    let vPrev=ap.v;
    if(ap.pause>0){ ap.pause-=dt; ap.v=0; }
    else {
      const remain=segEnd-ap.s, quick=cruise.on, vmax=dirNow>0?(quick?5.4:3.8):(quick?3.0:2.2);   // AFK parking moves a little briskly
      let vt=Math.min(vmax, Math.sqrt(2*(quick?2.2:1.5)*Math.max(0,remain))+0.12);
      // wait for traffic in the way (up to a few seconds — NPCs give way to you too)
      const hx=Math.sin(heading)*dirNow, hz=Math.cos(heading)*dirNow; let blocked=false;
      for(const n of npcs){ const rx=n.mesh.position.x-pos.x, rz=n.mesh.position.z-pos.z, f=rx*hx+rz*hz, sd=Math.abs(rx*hz-rz*hx); if(f>0 && f<6.5 && sd<2.4){ blocked=true; break; } }
      if(blocked && ap.wait<5){ ap.wait+=dt; vt=0; } else if(!blocked) ap.wait=0;
      const tl=apTrafficLimit(); ap.why=null; if(ap.pedT>0.4) ap.why="ped";
      const pl=apPedLimit(segEnd,dirNow);
      if(pl){ vt=Math.min(vt, pl.d<0.3?0:Math.sqrt(2*2.4*(pl.d-0.3)));                     // ease off and stop short of them
        if(ap.v<0.3){ ap.pedT=(ap.pedT||0)+dt;
          if(ap.pedT>0.8 && !(pl.q.yieldT>0)){ pl.q.yieldT=2.6; pl.q.ydx=Math.cos(pl.h)*pl.side; pl.q.ydz=-Math.sin(pl.h)*pl.side; }   // they step aside
          if(ap.pedT>3.2 && (ap.rpT||0)<=0){ ap.rpT=3; if(apReplanPeds()) ap.pedT=0; } } }        // still there → drive round them
      else ap.pedT=0;
      ap.rpT=Math.max(0,(ap.rpT||0)-dt);
      if(tl){ ap.jw=(ap.jw||0)+dt; if(tl.why!=="yield" || ap.jw<9){ vt=Math.min(vt, tl.d<0.3?0:Math.sqrt(2*1.6*Math.max(0,tl.d-0.3))); if(ap.v<0.3) ap.why=tl.why; } } else ap.jw=0;
      ap.v = vt<ap.v ? Math.max(vt, ap.v-3.6*dt) : Math.min(vt, ap.v+(quick?2.8:1.8)*dt);
      ap.s=Math.min(segEnd, ap.s+ap.v*dt);
      if(ap.s>=segEnd-1e-4 && segEnd<total-1e-4){ ap.pause=quick?0.45:0.7; ap.v=0; }          // stop, change gear
    }
    ap.brake = ap.v<vPrev-0.01 || ap.pause>0;
    // interpolate the pose at distance s
    while(ap.i<P.length-2 && cum[ap.i+1]<=ap.s) ap.i++;
    const a=P[ap.i], b=P[ap.i+1]||a, segL=Math.max(1e-6,cum[ap.i+1]-cum[ap.i]), t=b===a?0:clamp((ap.s-cum[ap.i])/segL,0,1);
    pos.x=a.x+(b.x-a.x)*t; pos.z=a.z+(b.z-a.z)*t; heading=a.h+wrapA(b.h-a.h)*t;
    rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2);
    const dirUse=ap.pause>0 ? (P[Math.min(ap.i+2,P.length-1)].dir) : dirNow;
    speed=ap.v*dirNow; vLat=0; gas=0;
    const want=clamp(Math.atan(TURN_L*(b.k||0)*dirUse),-0.75,0.75);              // front wheels follow the curve
    delta += (want-delta)*Math.min(1,dt*(ap.pause>0?3:7));
    ap.gear = ap.pause>0 ? "N" : (dirNow>0?"D":"R");
    ribbonT+=dt; if(ribbonT>0.3){ ribbonT=0; buildRibbon(); }
    if(ap.s>=total-1e-3){ ap.active=false; speed=0; ap.v=0; ap.done=2.8; ap.gear="P"; clearRibbon(); targetMk.visible=false; if(ap.endMsg) toast(ap.endMsg); }
  }


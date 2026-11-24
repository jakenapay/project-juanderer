  const AP_RGBA=a=>{ const h=BRAND.colors.accent; return "rgba("+parseInt(h.slice(1,3),16)+","+parseInt(h.slice(3,5),16)+","+parseInt(h.slice(5,7),16)+","+a+")"; };
  // ---- head unit (Tesla-style top-down screen) ----
  const hu=document.getElementById("headunit"), hc=document.getElementById("huCanvas"), hx2=hc.getContext("2d"), huStatus=document.getElementById("huStatus");
  const gearEls=[...document.querySelectorAll("#huGears b")];
  (function(){ const d=Math.min(window.devicePixelRatio||1,2); hc.width=260*d; hc.height=210*d; hx2.scale(d,d); })();
  function drawHeadUnit(){
    const W=260,H=210, S=6.2, cx=W/2, cy=H*0.6, ch=Math.cos(heading), sh=Math.sin(heading);
    const toS=(x,z)=>{ const dx=x-pos.x, dz=z-pos.z, lx=dx*ch-dz*sh, lz=dx*sh+dz*ch; return [cx-lx*S, cy-lz*S]; };
    const g=hx2; g.clearRect(0,0,W,H);
    const bg=g.createLinearGradient(0,0,0,H); bg.addColorStop(0,"#f3f6fb"); bg.addColorStop(1,"#e8edf5"); g.fillStyle=bg; g.fillRect(0,0,W,H);
    const quad=(pts,fill,stroke)=>{ g.beginPath(); pts.forEach(([x,z],i)=>{ const [sx,sy]=toS(x,z); i?g.lineTo(sx,sy):g.moveTo(sx,sy); }); g.closePath(); if(fill){g.fillStyle=fill;g.fill();} if(stroke){g.strokeStyle=stroke;g.stroke();} };
    const rectW=(x,z,h,hw,hl,fill,stroke)=>{ const c=Math.cos(h), s=Math.sin(h), P=[[-hw,-hl],[hw,-hl],[hw,hl],[-hw,hl]].map(([a,b])=>[x+a*c+b*s, z-a*s+b*c]); quad(P,fill,stroke); };
    // roads
    const R0=30; for(let L=Math.floor((pos.x-R0)/CHUNK)*CHUNK; L<=pos.x+R0; L+=CHUNK) quad([[L-3,pos.z-R0],[L+3,pos.z-R0],[L+3,pos.z+R0],[L-3,pos.z+R0]],"#d5dae4");
    for(let L=Math.floor((pos.z-R0)/CHUNK)*CHUNK; L<=pos.z+R0; L+=CHUNK) quad([[pos.x-R0,L-3],[pos.x+R0,L-3],[pos.x+R0,L+3],[pos.x-R0,L+3]],"#d5dae4");
    // bays, buildings, parked cars, traffic
    g.lineWidth=1; for(const s of slotsNear(pos.x,pos.z,24)) rectW(s.x,s.z,s.h,s.wid/2,s.len/2,null,"rgba(90,96,121,0.22)");
    const o=gatherObs(pos.x-24,pos.z-24,pos.x+24,pos.z+24);
    for(const b of o.box) quad([[b.minX,b.minZ],[b.maxX,b.minZ],[b.maxX,b.maxZ],[b.minX,b.maxZ]],"#c6ccd8");
    for(const q of o.obb) rectW(q.x,q.z,Math.atan2(q.s,q.c),q.hx,q.hz,"#a3aabb");
    for(const n of npcs){ const m=n.mesh.position; if(Math.abs(m.x-pos.x)<26&&Math.abs(m.z-pos.z)<26) rectW(m.x,m.z,n.vyaw??n.yaw,1.0,2.0,"#7f889c"); }
    // target bay
    const tSlot = chooser&&!ap.active ? chooser.slot : ap.slot, rP = ap.active ? ap.pts : (chooser?chooser.preview:null), r0 = ap.active ? ap.i : 0;
    if(tSlot && (ap.active||ap.done>0||chooser)){ g.lineWidth=2; rectW(tSlot.x,tSlot.z,tSlot.h,tSlot.wid/2,tSlot.len/2,AP_RGBA(0.16),BRAND.colors.accent); }
    // remaining (or previewed) route
    if(rP){ g.lineCap="round"; g.lineJoin="round";
      for(const [w,col] of [[CAR_HW*2*S,AP_RGBA(0.16)],[2.5,AP_RGBA(0.9)]]){ g.lineWidth=w; g.strokeStyle=col; g.beginPath(); let first=true;
        for(let i=r0;i<rP.length;i+=2){ const [sx,sy]=toS(rP[i].x,rP[i].z); first?g.moveTo(sx,sy):g.lineTo(sx,sy); first=false; } g.stroke(); } }
    // projected wheel paths: front wheels when going forward, rear wheels when reversing
    const mv = ap.active ? (ap.gear==="R"?-1:1) : (speed<-0.3?-1:1), axleZ = mv>0 ? 1.25 : -1.25;
    for(const side of [1,-1]){ let x=pos.x, z=pos.z, h=heading; const k=Math.tan(delta)/TURN_L*mv;
      g.beginPath(); g.lineWidth=2.4; g.lineCap="round";
      const grd=g.createLinearGradient(cx,cy,cx,cy-mv*60); grd.addColorStop(0, mv>0?"rgba(43,47,69,0.75)":"rgba(224,138,40,0.95)"); grd.addColorStop(1, mv>0?"rgba(43,47,69,0)":"rgba(224,138,40,0)"); g.strokeStyle=grd;
      for(let st=0;st<=40;st++){ const wx=x+Math.cos(h)*0.95*side+Math.sin(h)*axleZ, wz=z-Math.sin(h)*0.95*side+Math.cos(h)*axleZ, [sx,sy]=toS(wx,wz); st?g.lineTo(sx,sy):g.moveTo(sx,sy);
        h+=k*0.2; x+=Math.sin(h)*0.2*mv; z+=Math.cos(h)*0.2*mv; }
      g.stroke(); }
    // the car (always pointing up) with steering front wheels
    g.save(); g.translate(cx,cy);
    const cw=CAR_HW*2*S, cl=CAR_HL*2*S;
    const wheel=(wx,wy,rot)=>{ g.save(); g.translate(wx,wy); g.rotate(rot); g.fillStyle="#2b2f45"; g.fillRect(-2.2,-4.5,4.4,9); g.restore(); };
    wheel(-cw/2,-1.25*S,-delta); wheel(cw/2,-1.25*S,-delta); wheel(-cw/2,1.25*S,0); wheel(cw/2,1.25*S,0);
    g.fillStyle="#ffffff"; g.strokeStyle="#2b2f45"; g.lineWidth=1.5; g.beginPath(); g.roundRect?g.roundRect(-cw/2,-cl/2,cw,cl,4):g.rect(-cw/2,-cl/2,cw,cl); g.fill(); g.stroke();
    g.fillStyle="#b8c3e6"; g.fillRect(-cw/2+3,-cl/2+cl*0.24,cw-6,cl*0.16); g.fillRect(-cw/2+3,cl/2-cl*0.22,cw-6,cl*0.1);
    g.restore();
    // gear + status
    gearEls.forEach(e=>e.classList.toggle("on", e.dataset.g===ap.gear));
    if(ap.active){ const rem=Math.max(0,ap.cum[ap.cum.length-1]-ap.s);
      huStatus.textContent = (ap.pause>0?"Changing gear":ap.why==="light"?"Red light — waiting":ap.why==="yield"?"Giving way":ap.why==="ped"?"Waiting for pedestrians":ap.wait>0&&ap.v<0.2?"Waiting for traffic":ap.gear==="R"?"Reversing into bay":"Riding to bay")+" · "+rem.toFixed(1)+" m"; }
    else if(chooser) huStatus.textContent="Choose how to park";
    else huStatus.textContent="Parked · Press W/S to ride";
  }
  function updateHeadUnit(dt){
    if(toastT>0){ toastT-=dt; if(toastT<=0) apToast.hidden=true; }
    if(ap.done>0){ ap.done-=dt; if(ap.done<=0){ targetMk.visible=false; ap.slot=null; } }
    if(chooser && Math.hypot(pos.x-chooser.sx,pos.z-chooser.sz)>0.6) closeChooser();      // car moved → that plan is stale
    positionChooser();
    const show = ap.active || ap.done>0 || !!chooser; hu.hidden=!show; if(show) drawHeadUnit();
  }

  // ---- mouse: hover highlights a free bay; a click (not a drag) starts auto-park ----
  let downX=0, downY=0, downT=0;
  dom.addEventListener("pointerdown",e=>{ downX=e.clientX; downY=e.clientY; downT=performance.now(); });
  dom.addEventListener("pointerup",e=>{
    if(Math.hypot(e.clientX-downX,e.clientY-downY)>6 || performance.now()-downT>450) return;
    const p=groundAt(e.clientX,e.clientY), s=p&&slotAt(p.x,p.z); if(s) openChooser(s); else closeChooser();
  });
  dom.addEventListener("pointermove",e=>{ if(dragging) return; const p=groundAt(e.clientX,e.clientY), s=p&&slotAt(p.x,p.z);
    if(s && s!==ap.slot && !(chooser&&s===chooser.slot)){ fitMarker(hoverMk,s); dom.style.cursor="pointer"; } else { hoverMk.visible=false; dom.style.cursor=""; } });
  addEventListener("keydown",e=>{ if(e.code==="Escape") cancelAll("Auto-park cancelled"); });


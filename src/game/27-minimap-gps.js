  // =========================== MINIMAP + GPS ===========================
  const mini=document.getElementById("mini"), mctx=mini.getContext("2d"), gpsInfo=document.getElementById("gpsInfo");
  const gpsBtns=[...document.querySelectorAll(".gps")]; let gps=null, gpsRouteT=0, miniTick=0;
  const GPS_NAME={gas:"Gas station",shop:"Mechanic",food:"Food",mtn:"Lookout",home:"Home"};
  function roadPtFor(cx,cz,fx,fz){ // the street point in front of something at (cx,cz) facing (fx,fz)
    if(Math.abs(fx)>0.5){ const X=(fx>0?Math.floor(cx/CHUNK)+1:Math.floor(cx/CHUNK))*CHUNK; return {x:X,z:cz}; }
    const Z=(fz>0?Math.floor(cz/CHUNK)+1:Math.floor(cz/CHUNK))*CHUNK; return {x:cx,z:Z}; }
  function gpsFind(kind){
    const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK); let best=null, bd=1e9;
    const consider=(t)=>{ const d=Math.hypot(t.x-pos.x,t.z-pos.z); if(d<bd){ bd=d; best=t; } };
    if(kind==="food"){ for(const [,rec] of chunks) for(const f of rec.food){ const [tx,tz]=worldFromLocal(f.cx,f.cz,f.yaw,0,(f.z0+f.z1)/2); const r=roadPtFor(f.cx,f.cz,Math.sin(f.yaw),Math.cos(f.yaw)); consider({x:tx,z:tz,rx:r.x,rz:r.z}); } return best; }
    for(let dx=-14;dx<=14;dx++) for(let dz=-14;dz<=14;dz++){ const gx=pcx+dx, gz=pcz+dz;
      if(kind==="gas" && hasGas(gx,gz)){ const t=gasTowPoint(gx,gz), r=roadPtFor(t.x,t.z,Math.sin(t.yaw),Math.cos(t.yaw)); consider({x:t.x,z:t.z,rx:r.x,rz:r.z}); }
      else if(kind==="shop" && hasShop(gx,gz)){ const t=shopSpawn(gx,gz), r=roadPtFor(t.x,t.z,Math.sin(t.yaw),Math.cos(t.yaw)); consider({x:t.x,z:t.z,rx:r.x,rz:r.z}); }
      else if(kind==="home" && isHome(gx,gz) && (!ownedHome || ownedHome===gx+","+gz)){ const h=homeSpot(gx,gz); consider({x:h.x,z:h.z,rx:h.rx,rz:h.rz}); }
      else if(kind==="mtn" && isMountain(gx,gz)){ const bx=gx*CHUNK+CHUNK/2, bz=gz*CHUNK+CHUNK/2, yaw=[Math.PI,0,Math.PI/2,-Math.PI/2][gasEdge(gx,gz)];
        const [tx,tz]=worldFromLocal(bx,bz,yaw,0,0), [rx,rz]=worldFromLocal(bx,bz,yaw,10,20); consider({x:tx,z:tz,rx,rz,top:true}); } }
    return best; }
  function gpsRoute(){ // a Manhattan route along the street grid: your road → the target's road → the target
    const t=gps.t, X0=Math.round(pos.x/CHUNK)*CHUNK, Z0=Math.round(pos.z/CHUNK)*CHUNK, dV=Math.abs(pos.x-X0), dH=Math.abs(pos.z-Z0);
    const onV=dV<=dH, A=onV?{x:X0,z:pos.z}:{x:pos.x,z:Z0}, B={x:t.rx,z:t.rz}, bV=Math.abs(B.x-Math.round(B.x/CHUNK)*CHUNK)<0.6;
    const P=[{x:pos.x,z:pos.z},A];
    if(onV){ if(bV){ if(Math.abs(A.x-B.x)>1){ const Zj=Math.round(B.z/CHUNK)*CHUNK; P.push({x:A.x,z:Zj},{x:B.x,z:Zj}); } } else P.push({x:A.x,z:B.z}); }
    else { if(!bV){ if(Math.abs(A.z-B.z)>1){ const Xj=Math.round(B.x/CHUNK)*CHUNK; P.push({x:Xj,z:A.z},{x:Xj,z:B.z}); } } else P.push({x:B.x,z:A.z}); }
    P.push(B,{x:t.x,z:t.z}); let L=0; for(let i=1;i<P.length;i++) L+=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z);
    gps.route=P; gps.len=L; }
  const beacon=(()=>{ const g=new THREE.Group(), m=new THREE.MeshBasicMaterial({color:brandColor(BRAND.colors.accent),transparent:true,opacity:0.32,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
    const c=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,46,12,1,true),m); c.position.y=23; g.add(c);
    const r=new THREE.Mesh(new THREE.RingGeometry(1.6,2.2,28),new THREE.MeshBasicMaterial({color:brandColor(BRAND.colors.accent),transparent:true,opacity:0.7,depthWrite:false,fog:false})); r.rotation.x=-Math.PI/2; r.position.y=0.12; g.add(r);
    g.visible=false; scene.add(g); return g; })();
  function setGps(kind){
    gpsBtns.forEach(b=>b.setAttribute("aria-pressed","false"));
    if(!kind || (gps&&gps.kind===kind)){ gps=null; gpsInfo.hidden=true; beacon.visible=false; return; }
    const t=gpsFind(kind); if(!t){ toast(kind==="food"?"No food places on the map nearby yet — ride around a bit":"None found nearby"); gps=null; gpsInfo.hidden=true; beacon.visible=false; return; }
    gps={kind,t}; gpsRoute(); gpsInfo.hidden=false; beacon.visible=true; beacon.position.set(t.x,terrainH(t.x,t.z),t.z);
    document.querySelector('.gps[data-gps="'+kind+'"]').setAttribute("aria-pressed","true"); }
  gpsBtns.forEach(b=>b.addEventListener("click",()=>setGps(b.dataset.gps)));
  function gpsTo(t,label){ gpsBtns.forEach(b=>b.setAttribute("aria-pressed","false")); gps={kind:"job",t:{x:t.x,z:t.z,rx:t.rx,rz:t.rz},label}; gpsRoute(); gpsInfo.hidden=true;   /* the job chip at the top already says where and how far */
    beacon.visible=true; beacon.position.set(t.x,terrainH(t.x,t.z),t.z); }
  function updateGps(dt){ if(!gps) return; gpsRouteT-=dt; if(gpsRouteT<=0){ gpsRouteT=0.4; gpsRoute(); }
    const d=Math.hypot(pos.x-gps.t.x,pos.z-gps.t.z);
    if(gps.kind!=="job" && d<(gps.t.top?7:13)){ toast("Arrived · "+GPS_NAME[gps.kind]); setGps(null); return; }
    const txt=(gps.label||GPS_NAME[gps.kind])+" · "+(gps.len<1000?Math.round(gps.len/10)*10+" m":(gps.len/1000).toFixed(1)+" km"); if(!gpsInfo.hidden && gpsInfo.textContent!==txt) gpsInfo.textContent=txt;
    beacon.children[1].scale.setScalar(1+0.15*Math.sin(performance.now()*0.004)); }
  // ---- phones / small screens: a small round minimap (roads, route, destination, police, you); the GPS buttons fold behind a pin ----
  const mapWrap=document.getElementById("mapWrap"), gpsToggle=document.getElementById("gpsToggle"), compactMQ=matchMedia("(max-width:560px)");
  let miniCompact=null;
  function syncMiniMode(){ miniCompact=TOUCH||compactMQ.matches; document.body.classList.toggle("compactmap",miniCompact); if(!miniCompact) openGpsList(false); }
  function openGpsList(on){ mapWrap.classList.toggle("gps-open",on); gpsToggle.setAttribute("aria-expanded",on?"true":"false"); }
  if(compactMQ.addEventListener) compactMQ.addEventListener("change",syncMiniMode); else compactMQ.addListener(syncMiniMode);
  gpsToggle.addEventListener("click",()=>openGpsList(!mapWrap.classList.contains("gps-open")));
  gpsBtns.forEach(b=>b.addEventListener("click",()=>{ if(miniCompact) openGpsList(false); }));   // picked a destination → fold the list away
  const MINI_GLYPH={gas:["#3f7d55","F"],shop:["#e0702a","M"],food:["#d94f45","S"],home:["#7a5bd1","H"],mtn:["#6b8f4e","▲"],job:[BRAND.colors.accent,"★"]};
  function drawMini(){
    const W=mini.clientWidth||168, dpr=Math.min(2,window.devicePixelRatio||1); if(mini.width!==Math.round(W*dpr)){ mini.width=Math.round(W*dpr); mini.height=Math.round(W*dpr); }
    if(miniCompact===null) syncMiniMode();
    const c=mctx, R=miniCompact?80:110, sc=(W/2)/R*dpr, half=W*dpr/2;
    const Fx=-Math.sin(camYaw), Fz=-Math.cos(camYaw), Rx=-Fz, Rz=Fx;      // screen-up = where the camera looks
    c.setTransform(1,0,0,1,0,0); c.fillStyle=nightF>0.5?"#dfe5dc":"#e9f0e2"; c.fillRect(0,0,mini.width,mini.height);
    const a=Rx*sc, b=-Fx*sc, cc=Rz*sc, d=-Fz*sc; c.setTransform(a,b,cc,d, half-(pos.x*a+pos.z*cc), half-(pos.x*b+pos.z*d));
    const x0=Math.floor((pos.x-R*1.5)/CHUNK), x1=Math.ceil((pos.x+R*1.5)/CHUNK), z0=Math.floor((pos.z-R*1.5)/CHUNK), z1=Math.ceil((pos.z+R*1.5)/CHUNK);
    if(miniCompact){ drawMiniCompact(c,x0,x1,z0,z1,half,sc,Fx,Fz,Rx,Rz,dpr); return; }
    for(let gx=x0;gx<x1;gx++) for(let gz=z0;gz<z1;gz++) if(isMountain(gx,gz)){ c.fillStyle="#bcd3a8"; c.beginPath(); c.arc(gx*CHUNK+20,gz*CHUNK+20,15,0,Math.PI*2); c.fill(); }
    for(let gz=z0;gz<z1;gz++){ if(isRiverRow(gz)){ c.fillStyle="#a9cfe4"; c.fillRect(x0*CHUNK,gz*CHUNK+3,(x1-x0)*CHUNK,CHUNK-6); } }
    c.strokeStyle="#b9bec7"; c.lineWidth=6.5; c.lineCap="butt"; c.beginPath();
    for(let gx=x0;gx<=x1;gx++){ c.moveTo(gx*CHUNK,z0*CHUNK); c.lineTo(gx*CHUNK,z1*CHUNK); }
    for(let gz=z0;gz<=z1;gz++){ c.moveTo(x0*CHUNK,gz*CHUNK); c.lineTo(x1*CHUNK,gz*CHUNK); } c.stroke();
    c.strokeStyle="#a4aab5"; c.lineWidth=13; c.beginPath(); for(let gx=x0;gx<=x1;gx++) if(isAveCol(gx)){ c.moveTo(gx*CHUNK,z0*CHUNK); c.lineTo(gx*CHUNK,z1*CHUNK); }
    for(let gz=z0;gz<=z1;gz++) if(isAveRow(gz)){ c.moveTo(x0*CHUNK,gz*CHUNK); c.lineTo(x1*CHUNK,gz*CHUNK); } c.stroke();                          // avenues: wider
    c.strokeStyle="#8f95a0"; c.lineWidth=8; c.beginPath(); for(let gx=x0;gx<=x1;gx++) if(isHighwayCol(gx)){ c.moveTo(gx*CHUNK,z0*CHUNK); c.lineTo(gx*CHUNK,z1*CHUNK); } c.stroke();
    c.strokeStyle="#8a6a4a"; c.lineWidth=1.6; c.setLineDash([3,2.4]); c.beginPath(); for(let gz=z0;gz<z1;gz++) if(isRailRow(gz)){ c.moveTo(x0*CHUNK,gz*CHUNK+20); c.lineTo(x1*CHUNK,gz*CHUNK+20); } c.stroke(); c.setLineDash([]);
    if(train){ c.fillStyle="#c43d33"; const tl=train.x-train.dir*train.len; c.fillRect(Math.min(train.x,tl),train.zr-1.6,Math.abs(train.x-tl),3.2); }
    for(let gx=x0;gx<=x1;gx++) for(let gz=z0;gz<=z1;gz++){ const X=gx*CHUNK, Z=gz*CHUNK;
      if(isRoundabout(X,Z)){ c.lineWidth=5.5; c.beginPath(); c.arc(X,Z,9,0,Math.PI*2); c.stroke(); c.fillStyle="#cfe0c0"; c.beginPath(); c.arc(X,Z,5.6,0,Math.PI*2); c.fill(); }
      else if(hasLights(X,Z)){ c.fillStyle="#f2c23e"; c.fillRect(X-2,Z-2,4,4); } }
    c.strokeStyle="#111"; c.lineWidth=2.2; c.setLineDash([]); c.strokeRect(-MAP_EDGE,-MAP_EDGE,2*MAP_EDGE,2*MAP_EDGE);   // the map's wall: a plain black line
    if(gps&&gps.route){ c.strokeStyle=BRAND.colors.accent; c.lineWidth=3.6; c.lineJoin="round"; c.beginPath(); gps.route.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z)); c.stroke(); }
    // icons (drawn upright in screen space)
    c.setTransform(1,0,0,1,0,0);
    const toS=(x,z)=>{ const dx=x-pos.x, dz=z-pos.z; return [half+(dx*Rx+dz*Rz)*sc, half-(dx*Fx+dz*Fz)*sc]; };
    const icon=(x,z,col,glyph,k=1)=>{ const [sx,sy]=toS(x,z); if(sx<-8||sy<-8||sx>mini.width+8||sy>mini.height+8) return; const r=6.2*dpr*k;
      c.fillStyle=col; c.beginPath(); c.arc(sx,sy,r,0,Math.PI*2); c.fill(); c.strokeStyle="#fff"; c.lineWidth=1.4*dpr; c.stroke();
      c.fillStyle="#fff"; c.font="800 "+(7.5*dpr*k)+"px Nunito Sans, sans-serif"; c.textAlign="center"; c.textBaseline="middle"; c.fillText(glyph,sx,sy+0.4*dpr); };
    for(let gx=x0;gx<x1;gx++) for(let gz=z0;gz<z1;gz++){
      if(hasGas(gx,gz)){ const t=gasTowPoint(gx,gz); icon(t.x,t.z,"#3f7d55","F"); }
      if(hasShop(gx,gz)){ const t=shopSpawn(gx,gz); icon(t.x,t.z,"#e0702a","M"); }
      if(isMountain(gx,gz)) icon(gx*CHUNK+20,gz*CHUNK+20,"#6b8f4e","▲"); }
    for(const ev of roadEvents) icon(ev.x,ev.z,"#e0a030","!");
    for(let gx=x0;gx<x1;gx++) for(let gz=z0;gz<z1;gz++) if(isHome(gx,gz)){ const hs=homeSpot(gx,gz), mine=ownedHome===gx+","+gz; icon(hs.x,hs.z,mine?"#7a5bd1":"#9aa0ad",mine?"H":"$"); }
    for(const [,rec] of chunks) for(const f of rec.food) icon(f.cx,f.cz,"#d94f45",f.kind==="restaurant"?"R":"S");
    if(job && job.stage==="pickup" && job.S) icon(job.S.x,job.S.z,BRAND.colors.primary,"★",1.6);   // the current pickup store: bigger, in the brand colour
    for(const n of npcs) if(n.police){ const [sx,sy]=toS(n.mesh.position.x,n.mesh.position.z), ch=n.state==="chase", fl=(performance.now()%500)<250;
      c.fillStyle=ch?(fl?"#d63a30":"#1f4fb8"):"#1f4fb8"; c.strokeStyle="#fff"; c.lineWidth=1.4*dpr; c.beginPath(); c.arc(sx,sy,4.4*dpr,0,Math.PI*2); c.fill(); c.stroke(); }
    c.fillStyle="#5a6079"; for(const n of npcs){ if(n.police) continue; const [sx,sy]=toS(n.mesh.position.x,n.mesh.position.z); c.fillRect(sx-1.6*dpr,sy-1.6*dpr,3.2*dpr,3.2*dpr); }
    if(gps){ const [sx,sy]=toS(gps.t.x,gps.t.z); c.strokeStyle=BRAND.colors.accent; c.lineWidth=2.4*dpr; c.beginPath(); c.arc(sx,sy,9*dpr,0,Math.PI*2); c.stroke(); }
    // you: an arrow pointing the way the bike faces, relative to the view
    const hx=Math.sin(heading), hz=Math.cos(heading), ang=Math.atan2(hx*Rx+hz*Rz, hx*Fx+hz*Fz);
    c.save(); c.translate(half,half); c.rotate(ang); c.fillStyle=BRAND.colors.accent; c.strokeStyle="#fff"; c.lineWidth=1.6*dpr;
    c.beginPath(); c.moveTo(0,-8*dpr); c.lineTo(5.6*dpr,6*dpr); c.lineTo(0,3*dpr); c.lineTo(-5.6*dpr,6*dpr); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  function drawMiniCompact(c,x0,x1,z0,z1,half,sc,Fx,Fz,Rx,Rz,dpr){
    for(let gz=z0;gz<z1;gz++) if(isRiverRow(gz)){ c.fillStyle="#a9cfe4"; c.fillRect(x0*CHUNK,gz*CHUNK+3,(x1-x0)*CHUNK,CHUNK-6); }
    c.strokeStyle="#b3b9c3"; c.lineWidth=9; c.lineCap="butt"; c.beginPath();   // every street the same: bold and plain
    for(let gx=x0;gx<=x1;gx++){ c.moveTo(gx*CHUNK,z0*CHUNK); c.lineTo(gx*CHUNK,z1*CHUNK); }
    for(let gz=z0;gz<=z1;gz++){ c.moveTo(x0*CHUNK,gz*CHUNK); c.lineTo(x1*CHUNK,gz*CHUNK); } c.stroke();
    c.strokeStyle="#111"; c.lineWidth=2.2; c.setLineDash([]); c.strokeRect(-MAP_EDGE,-MAP_EDGE,2*MAP_EDGE,2*MAP_EDGE);   // the map's wall: a plain black line
    if(gps&&gps.route){ c.strokeStyle=BRAND.colors.accent; c.lineWidth=6; c.lineJoin="round"; c.beginPath(); gps.route.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z)); c.stroke(); }
    c.setTransform(1,0,0,1,0,0);
    const toS=(x,z)=>{ const dx=x-pos.x, dz=z-pos.z; return [half+(dx*Rx+dz*Rz)*sc, half-(dx*Fx+dz*Fz)*sc]; };
    for(const n of npcs) if(n.police){ const [sx,sy]=toS(n.mesh.position.x,n.mesh.position.z), fl=n.state==="chase" && (performance.now()%500)<250;
      c.fillStyle=fl?"#d63a30":"#1f4fb8"; c.strokeStyle="#fff"; c.lineWidth=1.4*dpr; c.beginPath(); c.arc(sx,sy,4.6*dpr,0,Math.PI*2); c.fill(); c.stroke(); }
    if(gps){ let [sx,sy]=toS(gps.t.x,gps.t.z); const r=(gps.kind==="job" && job && job.stage==="pickup"?10:7.5)*dpr, lim=half-r-1.5*dpr, dx=sx-half, dy=sy-half, d=Math.hypot(dx,dy);
      if(d>lim){ sx=half+dx/d*lim; sy=half+dy/d*lim; }   // off the map: pinned to the rim, pointing the way
      const [col,gl]=gps.kind==="job" && job && job.stage==="pickup" ? [BRAND.colors.primary,"★"] : (MINI_GLYPH[gps.kind]||MINI_GLYPH.job);
      c.fillStyle=col; c.beginPath(); c.arc(sx,sy,r,0,Math.PI*2); c.fill(); c.strokeStyle="#fff"; c.lineWidth=1.8*dpr; c.stroke();
      c.fillStyle="#fff"; c.font="800 "+(8.5*dpr)+"px Nunito Sans, sans-serif"; c.textAlign="center"; c.textBaseline="middle"; c.fillText(gl,sx,sy+0.4*dpr); }
    gpsToggle.classList.toggle("on",!!gps);
    const hx=Math.sin(heading), hz=Math.cos(heading), ang=Math.atan2(hx*Rx+hz*Rz, hx*Fx+hz*Fz);
    c.save(); c.translate(half,half); c.rotate(ang); c.fillStyle=BRAND.colors.accent; c.strokeStyle="#fff"; c.lineWidth=1.8*dpr;
    c.beginPath(); c.moveTo(0,-9*dpr); c.lineTo(6.2*dpr,6.6*dpr); c.lineTo(0,3.3*dpr); c.lineTo(-6.2*dpr,6.6*dpr); c.closePath(); c.fill(); c.stroke(); c.restore(); }

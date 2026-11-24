  // ---- chunk generation (each 40×40 block, generated deterministically from its coords) ----
  const AVE_SIGN_TEX=(()=>{ const c=document.createElement("canvas"); c.width=128; c.height=128; const x=c.getContext("2d"); x.translate(64,64); x.rotate(Math.PI/4);
    x.fillStyle="#f2c23e"; x.fillRect(-42,-42,84,84); x.strokeStyle="#2b2f3a"; x.lineWidth=5; x.strokeRect(-38,-38,76,76); x.rotate(-Math.PI/4);
    x.strokeStyle="#2b2f3a"; x.lineWidth=7; x.lineCap="round"; x.beginPath(); x.moveTo(-12,34); x.lineTo(-12,-30); x.moveTo(14,34); x.lineTo(14,6); x.quadraticCurveTo(14,-8,-4,-20); x.stroke();
    return new THREE.CanvasTexture(c); })();
  function roadStrips(base){ // this chunk's west (x=base.x) and south (z=base.z) road arms + markings
    if(!ROAD_CFG) return;
    const L=CHUNK, hv=hwCol(base.x), hh=hwRow(base.z), A=ROAD_STYLES.asphalt;
    const cfgV=(isAveCol(base.x/CHUNK)||isHighwayCol(base.x/CHUNK))?A:ROAD_CFG, cfgH=isAveRow(base.z/CHUNK)?A:ROAD_CFG;   // avenues & the highway are always paved
    const mk=c=>new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:c.surf});
    const v=new THREE.Mesh(new THREE.PlaneGeometry(2*hv,L),mk(cfgV)); v.rotation.x=-Math.PI/2; v.position.set(base.x,0.025,base.z+L/2); v.receiveShadow=true; TARGET.add(v);
    const h=new THREE.Mesh(new THREE.PlaneGeometry(L,2*hh),mk(cfgH)); h.rotation.x=-Math.PI/2; h.position.set(base.x+L/2,0.026,base.z); h.receiveShadow=true; TARGET.add(h);
    // a painted line between two world points
    const seg=(x0,z0,x1,z1,w,mat,y)=>{ const len=Math.hypot(x1-x0,z1-z0); if(len<0.05) return; const g=new THREE.PlaneGeometry(w,len); g.rotateX(-Math.PI/2); const m=new THREE.Mesh(g,mat); m.position.set((x0+x1)/2,y||0.035,(z0+z1)/2); m.rotation.y=Math.atan2(x1-x0,z1-z0); TARGET.add(m); };
    const dmOf=c=>c.dash?new THREE.MeshLambertMaterial({color:c.dash}):null, emOf=c=>c.edge?new THREE.MeshLambertMaterial({color:c.edge}):null, ym=new THREE.MeshLambertMaterial({color:0xf2c23e}), wm=new THREE.MeshLambertMaterial({color:0xeef0ee});
    // the two arms in "road coordinates": u along the arm (0 at this chunk's junction), o across (signed)
    for(const vert of [true,false]){
      const line=vert?base.x:base.z, ave=vert?isAveCol(base.x/CHUNK):isAveRow(base.z/CHUNK), hw=vert?hv:hh, axis=vert?"z":"x", cf=vert?cfgV:cfgH, dm=dmOf(cf), em=emOf(cf);
      const P=(u,o)=>vert?[base.x+o,base.z+u]:[base.x+u,base.z+o];
      const uA=(vert?hwRow(base.z):hwCol(base.x))+0.4, uB=L-(vert?hwRow(base.z+L):hwCol(base.x+L))-0.4;   // between the two junction mouths
      const S=(u0,o0,u1,o1,w,mat)=>{ const a=P(u0,o0), b=P(u1,o1); seg(a[0],a[1],b[0],b[1],w,mat); };
      if(!ave){
        if(dm && !(vert && isHighwayCol(base.x/CHUNK))) for(let u=Math.max(6,uA+2);u<=Math.min(L-6,uB-2);u+=7) S(u-1,0,u+1,0,0.3,dm);
        if(em) for(const o of [-hw+0.12,hw-0.12]) S(uA,o,uB,o,0.2,em);
        continue; }
      // avenue: double yellow centre, dashed lane lines, solid edges; kerb lanes close where it narrows
      for(const o of [-0.16,0.16]) S(uA,o,uB,o,0.12,ym);
      for(const o of [-hw+0.15,hw-0.15]) S(uA,o,uB,o,0.2,wm);
      const k=Math.floor(((vert?base.z:base.x))/CHUNK), nar=isNarrow(axis,line,k);
      for(const dir of [1,-1]){ const sg=vert?(dir>0?-1:1):(dir>0?1:-1), oL=sg*AVE_LANE/2*2.07;   // lane line between inner & kerb lane (offset ~2.9)
        const tA=dir>0?10:30, tB=dir>0?22:18;                                                   // taper start → full closure (u)
        for(let u=uA+1;u<uB-1.5;u+=4){ const u1=Math.min(u+2,uB-1); if(nar && (dir>0?u1>tA:u<tA)) continue; S(u,oL,u1,oL,0.15,wm); }
        if(!nar) continue;
        const oK=sg*(hw-0.15);                                                                // kerb edge
        S(tA,oK,tB,oL,0.2,wm);                                                                // the taper line
        const uEnd=dir>0?uB:uA;
        for(let u=tB;dir>0?u<uEnd-0.5:u>uEnd+0.5;u+=dir*2.2) S(u,oL,u+dir*2.2*0.8,oK,0.22,wm); // hatching over the closed lane
        for(let u=tA;dir>0?u<tB:u>tB;u+=dir*2.2){ const f=Math.abs(u-tA)/12, oo=oK+(oL-oK)*f; S(u,oo,u+dir*1.6,oK,0.22,wm); }
        // painted merge arrow in the kerb lane before the taper, and a "lane ends" sign on the kerb
        const ua=dir>0?tA-4:tA+4, oc=sg*4.3; S(ua-dir*1.6,oc,ua+dir*0.6,oc,0.25,wm); S(ua+dir*0.6,oc,ua+dir*1.6,oc-sg*0.9,0.25,wm); S(ua+dir*1.6,oc-sg*0.9,ua+dir*0.5,oc-sg*0.55,0.22,wm); S(ua+dir*1.6,oc-sg*0.9,ua+dir*1.25,oc+sg*0.2,0.22,wm);
        const sp=P(dir>0?tA-2:tA+2, sg*(hw+0.9)), sgG=new THREE.Group(); sgG.position.set(sp[0],0,sp[1]); sgG.rotation.y=yawFor(axis,dir)+Math.PI; TARGET.add(sgG);
        box(sgG,0.09,2.1,0.09,0,1.05,0,tPole); const face=new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.0),new THREE.MeshLambertMaterial({map:AVE_SIGN_TEX,transparent:true})); face.position.set(0,2.35,0.06); sgG.add(face);
        obstacles.push({x:sp[0],z:sp[1],r:0.18}); }
    }
    // rounded kerbs: fill each junction corner with a quarter-round of road surface, like a real street
    const JC=(cfgV===A||cfgH===A)?A:ROAD_CFG;                                                  // the junction takes the paved surface if either street is paved
    if(!isRoundabout(base.x,base.z)){ const fm=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:JC.surf,side:THREE.DoubleSide}), r=3.2;
      for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){ const sh=new THREE.Shape(); sh.moveTo(sx*hv,-sz*hh); sh.lineTo(sx*(hv+r),-sz*hh);
        for(let i=1;i<=8;i++){ const t=-Math.PI/2-i*(Math.PI/2)/8; sh.lineTo(sx*(hv+r+r*Math.cos(t)), -sz*(hh+r+r*Math.sin(t))); }
        sh.lineTo(sx*hv,-sz*hh); const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),fm); m.rotation.x=-Math.PI/2; m.position.set(base.x,0.024,base.z); m.receiveShadow=true; TARGET.add(m); } }
    // yellow box junction at this block's corner: outline + an X (skipped on dirt / roundabouts)
    if((JC.dash||JC.edge) && !isRoundabout(base.x,base.z)){
      const Hx=hv-0.35, Hz=hh-0.35, T=0.22;
      seg(base.x-Hx,base.z-Hz-T/2,base.x-Hx,base.z+Hz+T/2,T,ym,0.04); seg(base.x+Hx,base.z-Hz-T/2,base.x+Hx,base.z+Hz+T/2,T,ym,0.04);
      seg(base.x-Hx-T/2,base.z-Hz,base.x+Hx+T/2,base.z-Hz,T,ym,0.04); seg(base.x-Hx-T/2,base.z+Hz,base.x+Hx+T/2,base.z+Hz,T,ym,0.04);
      seg(base.x-Hx,base.z-Hz,base.x+Hx,base.z+Hz,T,ym,0.04); seg(base.x-Hx,base.z+Hz,base.x+Hx,base.z-Hz,T,ym,0.04);
    }
  }
  function buildRing(x,z,R){ if(!ROAD_CFG) return;
    const ring=new THREE.Mesh(new THREE.RingGeometry(R-3,R+3,40),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:ROAD_CFG.surf})); ring.rotation.x=-Math.PI/2; ring.position.set(x,0.028,z); ring.receiveShadow=true; TARGET.add(ring);
    if(ROAD_CFG.dash){ const dm=new THREE.MeshLambertMaterial({color:ROAD_CFG.dash}); for(let a=0;a<6.28;a+=0.42){ const d=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.28),dm); d.rotation.x=-Math.PI/2; d.rotation.z=a; d.position.set(x+Math.cos(a)*R,0.036,z+Math.sin(a)*R); TARGET.add(d); } }
  }
  function sCurveChunk(bx,bz){ if(!ROAD_CFG) return;
    const amp=12, P0=[bx,bz-20],P1=[bx+amp,bz-7],P2=[bx-amp,bz+7],P3=[bx,bz+20], pts=[];
    for(let s=0;s<=26;s++){ const u=s/26,v=1-u; pts.push([v*v*v*P0[0]+3*v*v*u*P1[0]+3*v*u*u*P2[0]+u*u*u*P3[0], v*v*v*P0[1]+3*v*v*u*P1[1]+3*v*u*u*P2[1]+u*u*u*P3[1]]); }
    TARGET.add(ribbon(pts,6,0.027,new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:ROAD_CFG.surf})));
    if(ROAD_CFG.dash){ const dm=new THREE.MeshLambertMaterial({color:ROAD_CFG.dash}), dG=new THREE.PlaneGeometry(0.3,1.4); dG.rotateX(-Math.PI/2);
      for(let i=2;i<pts.length-2;i+=3){ const a=pts[i-1],b=pts[i+1], d=new THREE.Mesh(dG,dm); d.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]); d.position.set(pts[i][0],0.037,pts[i][1]); TARGET.add(d); } }
    placed.push({cx:bx,cz:bz,hx:16,hz:18});
  }
  function pickBuilding(){ const r=Math.random();
    if(r<0.09) return {hx:8,hz:3.6,b:bSchool};
    if(r<0.14) return {hx:3.6,hz:5.6,b:bChurch};
    if(r<0.26) return {hx:5.6,hz:3.6,b:bRestaurant};
    if(r<0.39) return {hx:4.2,hz:4.2,b:bApartment};
    if(r<0.60) return {hx:6,hz:2.6,b:bConvenience};
    return {hx:2.6,hz:3.1,b:bHouse};
  }
  function buildChunk(cx,cz){
    const rec={group:new THREE.Group(), lights:[], circles:[], boxes:[], obbs:[], pumps:[], tows:[], placed:[], slots:[], shops:[], food:[], schools:[]}; scene.add(rec.group);
    const save=[obstacles,boxObs,obbObs,pumps,towPoints,placed,slots,TARGET,shops,food,schoolsT]; schoolsT=rec.schools;
    obstacles=rec.circles; boxObs=rec.boxes; obbObs=rec.obbs; pumps=rec.pumps; towPoints=rec.tows; placed=rec.placed; slots=rec.slots; TARGET=rec.group; shops=rec.shops; food=rec.food;
    const base={x:cx*CHUNK,z:cz*CHUNK}, bxw=base.x+CHUNK/2, bzw=base.z+CHUNK/2;
    withSeed((hash2(cx,cz)^SEED)>>>0, ()=>{ NATURE=new Map();
      const DI=DISTRICTS[districtOf(cx,cz)], rural=DI.road==="dirt"; ROAD_CFG=ROAD_STYLES[DI.road]; rec.district=DI;
      const gt=new THREE.Mesh(new THREE.PlaneGeometry(CHUNK,CHUNK),GROUND_MATS[DI.ground]); gt.rotation.x=-Math.PI/2; gt.position.set(bxw,0,bzw); gt.receiveShadow=true; rec.group.add(gt); rec.gt=gt;
      roadStrips(base); junctionFurniture(base,rec); if(ROAD_CFG && isHighwayCol(cx)) highwayDecor(base);
      if(ROAD_CFG && isRoundabout(base.x,base.z)){ roundaboutAt(base.x,base.z,9); buildRing(base.x,base.z,9); }
      // keep this block's content clear of any roundabout on its four corners (corners are shared with neighbours)
      let nearRA=false;
      for(const [ccx,ccz] of [[base.x,base.z],[base.x+CHUNK,base.z],[base.x,base.z+CHUNK],[base.x+CHUNK,base.z+CHUNK]])
        if(isRoundabout(ccx,ccz)){ nearRA=true; placed.push({cx:ccx,cz:ccz,hx:13,hz:13}); }
      const roll=Math.random();
      // everything this block builds goes in `content`, which is squeezed back from any avenue beside it
      const content=new THREE.Group(); rec.group.add(content); TARGET=content;
      const n0={c:obstacles.length,b:boxObs.length,o:obbObs.length,p:pumps.length,t:towPoints.length,pl:placed.length,sl:slots.length,sh:shops.length,f:food.length,sc:schoolsT.length};
      if(isRiverRow(cz)){ buildRiver(base,rec); }                                     // a river with bridges on every crossing street
      else if(isRailRow(cz)){ buildRail(base,rec); }                                   // a railway line with level crossings
      else if(cx===0&&cz===0 || nearRA){ /* open: spawn block, or a block touching a roundabout */ }
      else if(isGas(cx,cz)){ placeGasStation(bxw,bzw,gasEdge(cx,cz)); }   // deterministic gas stations (~9%)
      else if(isShop(cx,cz)){ placeMechanic(bxw,bzw,gasEdge(cx,cz)); }   // deterministic mechanic garages (~5%)
      else if(isMountain(cx,cz) && ROAD_CFG){ rec.mtn=buildMountain(bxw,bzw,gasEdge(cx,cz)); }
      else if(isHome(cx,cz)){ rec.home=placeHome(bxw,bzw,gasEdge(cx,cz),cx,cz); }       // a house with a garage you can buy   // hill with a road spiralling up to a lookout (~5%)
      else if(isEatery(cx,cz)){ const [x,z,yaw]=fixedBuilding(cx,cz,EATERY.hz); placeFacing(x,z,yaw,EATERY.hx,EATERY.hz,bRestaurant,"front"); }          // delivery pickups (~7%)
      else if(isResidence(cx,cz)){ const [x,z,yaw]=fixedBuilding(cx,cz,RESIDENCE.hz); placeFacing(x,z,yaw,RESIDENCE.hx,RESIDENCE.hz,bHouse,"front"); }   // delivery drop-offs (~12%)
      else if(roll<0.05){ buildFence(bxw,bzw,14); }       // rare fenced yard
      else if(roll<0.08){ /* open grass */ }
      else if(roll<0.12 && ROAD_CFG){ sCurveChunk(bxw,bzw); }
      else if(rural && roll<0.5){ if(roll<0.2) buildFence(bxw,bzw,14); }               // countryside: fields and fenced paddocks
      else if(roll<0.21){ bParkingBlock(bxw,bzw); }       // standalone parking lot (~9%)
      else {                                              // the rest are buildings
        const t=pickBuilding(), style=pick(["front","front","angled","parallel"]);
        const lotDepth=style==="parallel"?3.6:9, back=t.hz+lotDepth+5.5, e=(Math.random()*4)|0; let px,pz,yaw;
        if(e===0){px=bxw;pz=bzw-20+back;yaw=Math.PI;} else if(e===1){px=bxw;pz=bzw+20-back;yaw=0;}
        else if(e===2){px=bxw+20-back;pz=bzw;yaw=Math.PI/2;} else {px=bxw-20+back;pz=bzw;yaw=-Math.PI/2;}
        placeFacing(px,pz,yaw,t.hx,t.hz,t.b,style);
      }
      if(ROAD_CFG && !isRiverRow(cz)) streetDetails(base);
      for(let i=0;i<(rural?18:9);i++){ const x=bxw+rand(-16,16), z=bzw+rand(-16,16);
        if(Math.abs(x-base.x)<ROAD_W||Math.abs(z-base.z)<ROAD_W||Math.abs(x-base.x-CHUNK)<ROAD_W||Math.abs(z-base.z-CHUNK)<ROAD_W) continue;
        if(placed.some(p=>Math.abs(x-p.cx)<p.hx+2 && Math.abs(z-p.cz)<p.hz+2)) continue;
        if(rec.mtn || isRiverRow(cz) || (isRailRow(cz) && Math.abs(z-(base.z+20))<5.5)) continue;
        const r=Math.random(), rk=DI.ground==="rocky"?0.5:DI.ground==="urban"?0.92:0.82; if(r<(DI.ground==="rocky"?0.25:0.42)) tree(x,z); else if(r<rk) bush(x,z); else rock(x,z);
      }
      natureFlush();
      if(!rec.river && !rec.rails) squeezeBlock(cx,cz,base,content,n0);
      placeBillboard(cx,cz,base,rec);                                                 // last: it looks for a spot clear of everything above
    });
    [obstacles,boxObs,obbObs,pumps,towPoints,placed,slots,TARGET,shops,food,schoolsT]=save; ROAD_CFG=ROAD_STYLES.asphalt;
    bakeChunk(rec);   // after the seeded part: baking makes materials, and their IDs use Math.random (07-world-bake.js)
    chunks.set(cx+","+cz, rec);
  }
  function squeezeBlock(cx,cz,base,content,n0){ // pull a block's content back from the avenue(s) beside it (x and/or z), records too
    const W=isAveCol(cx), E=isAveCol(cx+1), S=isAveRow(cz), N=isAveRow(cz+1); if(!W&&!E&&!S&&!N) return;
    const sx=(W||E)?AVE_S:1, sz=(S||N)?AVE_S:1, ox=W?(base.x+CHUNK)*(1-AVE_S):E?base.x*(1-AVE_S):0, oz=S?(base.z+CHUNK)*(1-AVE_S):N?base.z*(1-AVE_S):0;
    const mx=x=>x*sx+ox, mz=z=>z*sz+oz;
    content.scale.set(sx,1,sz); content.position.set(ox,0,oz);
    for(let i=n0.c;i<obstacles.length;i++){ const o=obstacles[i]; o.x=mx(o.x); o.z=mz(o.z); }
    for(let i=n0.b;i<boxObs.length;i++){ const o=boxObs[i]; o.minX=mx(o.minX); o.maxX=mx(o.maxX); o.minZ=mz(o.minZ); o.maxZ=mz(o.maxZ); }
    for(let i=n0.o;i<obbObs.length;i++){ const o=obbObs[i]; o.x=mx(o.x); o.z=mz(o.z); if(Math.abs(o.c)>0.7){ o.hx*=sx; o.hz*=sz; } else { o.hx*=sz; o.hz*=sx; } }
    for(const [arr,k0] of [[pumps,n0.p],[towPoints,n0.t],[slots,n0.sl]]) for(let i=k0;i<arr.length;i++){ arr[i].x=mx(arr[i].x); arr[i].z=mz(arr[i].z); }
    for(let i=n0.pl;i<placed.length;i++){ const o=placed[i]; o.cx=mx(o.cx); o.cz=mz(o.cz); }
    for(const [arr,k0] of [[shops,n0.sh],[food,n0.f],[schoolsT,n0.sc]]) for(let i=k0;i<arr.length;i++){ const o=arr[i]; o.cx=mx(o.cx); o.cz=mz(o.cz); if(o.spawn){ o.spawn.x=mx(o.spawn.x); o.spawn.z=mz(o.spawn.z); } } }
  function disposeChunk(rec){ scene.remove(rec.group); rec.group.traverse(o=>{ if(o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
  function unloadFar(ccx,ccz){ for(const [k,rec] of chunks){ const c=k.split(","); if(Math.abs(+c[0]-ccx)>UNLOAD_R||Math.abs(+c[1]-ccz)>UNLOAD_R){ disposeChunk(rec); chunks.delete(k); } } }
  function updateChunks(px,pz,full){
    const ccx=Math.floor(px/CHUNK), ccz=Math.floor(pz/CHUNK); let budget=full?999:1;   // one new chunk per frame while driving → no hitch
    for(let r=0;r<=CHUNK_R;r++) for(let dx=-r;dx<=r;dx++) for(let dz=-r;dz<=r;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
      const k=(ccx+dx)+","+(ccz+dz); if(!chunks.has(k)){ buildChunk(ccx+dx,ccz+dz); if(--budget<=0){ unloadFar(ccx,ccz); return; } }
    }
    unloadFar(ccx,ccz);
  }
  // chunks wholly inside the fog cannot be seen: hide them so the renderer skips all their objects
  function cullChunks(){ const lim=scene.fog.far+12, cx=camera.position.x, cz=camera.position.z;
    for(const [k,rec] of chunks){ if(rec.bx===undefined){ const c=k.split(","); rec.bx=+c[0]*CHUNK; rec.bz=+c[1]*CHUNK; }
      const dx=Math.max(rec.bx-cx,0,cx-rec.bx-CHUNK), dz=Math.max(rec.bz-cz,0,cz-rec.bz-CHUNK); rec.group.visible=dx*dx+dz*dz<lim*lim; } }
  function regenAll(){ for(const [,rec] of chunks) disposeChunk(rec); chunks.clear(); updateChunks(pos.x,pos.z,true); }


  // ---- avenues: some grid lines are 4-lane roads (2 lanes each way, ~11.8 m wide), never two side by side ----
  const AW=5.9, AVE_LANE=2.8, AVE_D=3.3, AVE_S=(CHUNK-AVE_D)/CHUNK;   // half-width · lane spacing · how far blocks beside an avenue pull back
  const rawAveCol=cx=>(((hash2(cx*53+7,911)^SEED)>>>0)%100)<25, rawAveRow=cz=>(((hash2(577,cz*59+13)^SEED)>>>0)%100)<30;
  const homeLine=(i,isCol)=>{ if(!ownedHome) return false; const [hx,hz]=ownedHome.split(",").map(Number); return isCol?(i===hx||i===hx+1):(i===hz||i===hz+1); };   // never re-plan the street at your house
  function isAveCol(cx){ return cx!==0 && rawAveCol(cx) && !rawAveCol(cx-1) && !isHighwayCol(cx) && !homeLine(cx,true); }
  function isAveRow(cz){ return cz!==0 && rawAveRow(cz) && !rawAveRow(cz-1) && !specialRow(cz) && !specialRow(cz-1) && !homeLine(cz,false); }
  const hwCol=X=>isAveCol(Math.round(X/CHUNK))?AW:3, hwRow=Z=>isAveRow(Math.round(Z/CHUNK))?AW:3;      // half-width of the street on that line
  const isAve=(axis,line)=>axis==="z"?isAveCol(Math.round(line/CHUNK)):isAveRow(Math.round(line/CHUNK));
  const byAvenue=(cx,cz)=>isAveCol(cx)||isAveCol(cx+1)||isAveRow(cz)||isAveRow(cz+1);
  // merges: on some avenue blocks the kerb-side lane ends (taper 10→22 m into the block for that direction) and traffic merges left
  function isNarrow(axis,line,k){ if(!isAve(axis,line)) return false; if(axis==="z" && specialRow(k)) return false; const L=Math.round(line/CHUNK);
    const raw=kk=>(((hash2(axis==="z"?L*7+3:kk*13+1, axis==="z"?kk*11+5:L*17+9)^SEED)>>>0)%100)<26; return raw(k) && !raw(k-1); }
  function outerClosed(axis,line,dir,mov){ const k=Math.floor(mov/CHUNK), u=mov-k*CHUNK; if(!isNarrow(axis,line,k)) return false; return dir>0 ? u>=22 : u<=18; }
  function closeAhead(axis,line,dir,mov){ // metres until the kerb lane ends ahead (0 if already closed), Infinity if it doesn't
    const k=Math.floor(mov/CHUNK); let best=Infinity;
    for(const kk of [k,k+dir]){ if(!isNarrow(axis,line,kk)) continue; const st=dir>0?kk*CHUNK+22:kk*CHUNK+18, d=dir*(st-mov);
      if(outerClosed(axis,line,dir,mov) && kk===k) return 0; if(d>=0) best=Math.min(best,d); } return best; }
  function isGas(cx,cz){ if((cx===0&&cz===0)||specialRow(cz)||byAvenue(cx,cz)) return false; return (((hash2(cx*13+5,cz*13+7)^SEED)>>>0)%100)<GAS_PCT; }
  function nearRAblk(cx,cz){ const X=cx*CHUNK, Z=cz*CHUNK; return isRoundabout(X,Z)||isRoundabout(X+CHUNK,Z)||isRoundabout(X,Z+CHUNK)||isRoundabout(X+CHUNK,Z+CHUNK); }
  function hasGas(cx,cz){ return isGas(cx,cz) && !nearRAblk(cx,cz); }
  function isShop(cx,cz){ if((cx===0&&cz===0)||specialRow(cz)||byAvenue(cx,cz)) return false; return (((hash2(cx*17+11,cz*19+3)^SEED)>>>0)%100)<5; }
  function hasShop(cx,cz){ return isShop(cx,cz) && !isGas(cx,cz) && !nearRAblk(cx,cz); }
  function shopSpawn(cx,cz){ const [x,z,yaw]=shopFrame(cx*CHUNK+CHUNK/2,cz*CHUNK+CHUNK/2,gasEdge(cx,cz)); const [sx,sz]=worldFromLocal(x,z,yaw,0,-0.6); return {x:sx,z:sz,yaw}; }
  function isMountain(cx,cz){ if((Math.abs(cx)<=1&&Math.abs(cz)<=1)||specialRow(cz)||byAvenue(cx,cz)) return false; return (((hash2(cx*23+7,cz*29+13)^SEED)>>>0)%100)<5 && !isGas(cx,cz) && !isShop(cx,cz) && !nearRAblk(cx,cz); }
  function isHome(cx,cz){ if((Math.abs(cx)<=1&&Math.abs(cz)<=1)||specialRow(cz)||(byAvenue(cx,cz)&&ownedHome!==cx+","+cz)) return false; return (((hash2(cx*47+3,cz*53+11)^SEED)>>>0)%100)<4 && !isGas(cx,cz) && !isShop(cx,cz) && !isMountain(cx,cz) && !nearRAblk(cx,cz); }
  // blocks that always hold one kind of building, so a delivery can send you there before the block is even built (30-jobs.js):
  // restaurants, where orders are picked up, and houses, where someone waits outside to receive them
  const EATERY={hx:5.6,hz:3.6}, RESIDENCE={hx:2.6,hz:3.1};   // the same footprints as pickBuilding's restaurant and house
  function plainBlock(cx,cz){ if((Math.abs(cx)<=1&&Math.abs(cz)<=1)||specialRow(cz)||byAvenue(cx,cz)||!ROAD_STYLES[DISTRICTS[districtOf(cx,cz)].road]) return false;
    return !isGas(cx,cz) && !isShop(cx,cz) && !isMountain(cx,cz) && !isHome(cx,cz) && !nearRAblk(cx,cz); }
  function isEatery(cx,cz){ return (((hash2(cx*61+19,cz*67+5)^SEED)>>>0)%100)<7 && plainBlock(cx,cz); }
  function isResidence(cx,cz){ return (((hash2(cx*71+23,cz*73+31)^SEED)>>>0)%100)<12 && !isEatery(cx,cz) && plainBlock(cx,cz); }
  // where such a block's building stands, [x, z, yaw]: set back from the block's gasEdge street with a parking lot in front, like any other building
  function fixedBuilding(cx,cz,hz){ const bxw=cx*CHUNK+CHUNK/2, bzw=cz*CHUNK+CHUNK/2, back=hz+9+5.5, e=gasEdge(cx,cz);
    if(e===0) return [bxw,bzw-20+back,Math.PI]; if(e===1) return [bxw,bzw+20-back,0]; if(e===2) return [bxw+20-back,bzw,Math.PI/2]; return [bxw-20+back,bzw,-Math.PI/2]; }
  function homePrice(cx,cz){ return 900+(((hash2(cx*5+1,cz*7+2)^SEED)>>>0)%6)*250; }
  function homeSpot(cx,cz){ const [x,z,yaw]=shopFrame(cx*CHUNK+CHUNK/2,cz*CHUNK+CHUNK/2,gasEdge(cx,cz)), [gx,gz]=worldFromLocal(x,z,yaw,5.2,0.5), [rx,rz]=worldFromLocal(x,z,yaw,5.2,13); return {x:gx,z:gz,rx,rz,yaw,cx:x,cz:z}; }
  function gasEdge(cx,cz){ return ((hash2(cx*3+2,cz*3+9)^SEED)>>>0)%4; }
  function gasTowPoint(cx,cz){ const bxw=cx*CHUNK+CHUNK/2, bzw=cz*CHUNK+CHUNK/2, back=15, e=gasEdge(cx,cz); let px,pz,yaw;
    if(e===0){px=bxw;pz=bzw-20+back;yaw=Math.PI;} else if(e===1){px=bxw;pz=bzw+20-back;yaw=0;} else if(e===2){px=bxw+20-back;pz=bzw;yaw=Math.PI/2;} else {px=bxw-20+back;pz=bzw;yaw=-Math.PI/2;}
    const [tx,tz]=worldFromLocal(px,pz,yaw,0,9.2); return {x:tx,z:tz,yaw}; }
  function laneFixed(axis,line,dir){ return axis==="z" ? line+(dir>0?-1:1)*LANE : line+(dir>0?1:-1)*LANE; }
  // avenue lanes: lp 0 = inner (1.5 m from the centre line), 1 = kerb lane (4.3 m); ordinary streets have one lane each way
  const laneSign=(axis,dir)=>axis==="z"?(dir>0?-1:1):(dir>0?1:-1);
  const laneCoord=(axis,line,dir,lp)=>line+laneSign(axis,dir)*(isAve(axis,line)?1.5+AVE_LANE*(lp||0):LANE);
  function laneFree(n,ln){ // room to slide into lane ln (nothing alongside or just behind/ahead in it)?
    const tc=laneCoord(n.axis,n.line,n.dir,ln), test=(x,z)=>{ const lat=n.axis==="z"?x:z, al=n.axis==="z"?z:x, d=n.dir*(al-n.mov); return Math.abs(lat-tc)<1.7 && d>-11 && d<9; };
    if(!n.isPlayer && test(pos.x,pos.z)) return false;
    for(const o of npcs){ if(o===n) continue; const p=o.mesh.position; if(test(p.x,p.z)) return false; }
    return true; }
  function mergeGap(n){ // a car stuck in the kerb lane must stop where that lane ends
    if(n.state!=="drive" || !(n.lp>0.5) || n.ln!==1 || !isAve(n.axis,n.line)) return Infinity; return closeAhead(n.axis,n.line,n.dir,n.mov); }
  function laneLogic(n,adv,gap){ // pick and change avenue lanes: get in lane for a turn, merge where the kerb lane ends, pass slow riders
    if(!isAve(n.axis,n.line)){ n.ln=n.lp=n.lpv=0; n.lcYaw=0; return; }
    if(n.ln===undefined){ n.ln=n.lp=n.lpv=0; }
    const d2j=n.dir*(n.nextInt-n.mov), cl=closeAhead(n.axis,n.line,n.dir,n.mov);
    if(n.lp===n.ln){ let want=n.ln;
      if(!n.decided && d2j>LEAD+1 && d2j<42){ const pl=npcPlanAt(n); if(pl==="right") want=0; else if(pl==="left" && !(cl<d2j)) want=1; }   // driver's left turn → inner lane, right turn → kerb lane
      const B=n.blocker; if(B && typeof B==="object" && !B.pts && (B.vel||0)<n.spd*0.6 && gap<14 && d2j>26 && (!n.mode||n.mode==="normal")) want=1-n.ln;   // pass a slow bike
      if(B==="player" && !n.isPlayer && Math.abs(speed)<0.3 && gap<16 && d2j>14 && (!n.mode||n.mode==="normal")) want=1-n.ln;   // you're stopped in its lane → move over early
      if(n.isPlayer && cruise.stopAt!=null && cruise.stopAt<45) want=1;
      if(n.wantKerb || n.js) want=1;                                                                                           // working NPC heading for the kerb                                                       // AFK: pull to the kerb lane for a pickup
      if(cl<36) want=0;                                                                                                        // lane ends ahead → merge
      if(want===1 && cl<14) want=0;
      if(want!==n.ln && laneFree(n,want)){ n.ln=want; n.lcS=gap<14?clamp((gap-1.2)/0.75,4.5,10):10; } }   // something close ahead → a tighter lane change
    if(n.lp!==n.ln){ const sg=n.ln>n.lp?1:-1, LS=n.lcS||10; n.lp=Math.max(0,Math.min(1,n.lp+sg*adv/LS)); if(n.lp===n.ln){ n.lcYaw=0; n.lcS=10; } else n.lcYaw=-sg*Math.atan(AVE_LANE*6*n.lp*(1-n.lp)/LS); }
    else n.lcYaw=(n.lcYaw||0)*0.8;
    n.lpv=n.lp*n.lp*(3-2*n.lp); }
  function yawFor(axis,dir){ return axis==="z" ? (dir>0?0:Math.PI) : (dir>0?Math.PI/2:-Math.PI/2); }
  function nextIntAhead(mov,dir){ return dir>0 ? (Math.floor(mov/CHUNK)+1)*CHUNK : (Math.ceil(mov/CHUNK)-1)*CHUNK; }
  const wrapA=a=>{ a=(a+Math.PI)%(Math.PI*2); if(a<0) a+=Math.PI*2; return a-Math.PI; };
  function setPose(n,x,z,yaw){ // route pose; a sudden jump becomes a visual offset that decays smoothly
    if(n.lx!==undefined){
      if(Math.hypot(x-n.lx,z-n.lz) > Math.max(0.6, Math.abs(n.vel||0)*0.12+0.3)){ n.ox+=n.lx-x; n.oz+=n.lz-z; }
      const dy=wrapA(n.yaw-yaw); if(Math.abs(dy)>0.25) n.oyaw+=dy;
    }
    n.lx=x; n.lz=z; n.yaw=yaw;
  }
  function setDrivePos(n){ // n.lat 0..1 = shifted into the oncoming lane (used when pulling around a blockage); n.lpv = avenue lane
    const sh=(n.lat||0)*2*LANE*(n.axis==="z"?n.dir:-n.dir), lc=laneCoord(n.axis,n.line,n.dir,n.lpv||0);
    if(n.axis==="z") setPose(n,lc+sh,n.mov,yawFor(n.axis,n.dir));
    else setPose(n,n.mov,lc+sh,yawFor(n.axis,n.dir));
  }
  // draw the car: follow the route pose, melt offsets, steer front wheels from the turn rate, pitch on brake, lean in turns
  function npcIndicator(n){ // which indicator this car shows right now: "L", "R", "H" (hazards) or null
    if(n.state==="wreck") return "H";
    if(n.state==="drive"){
      if(n.mode==="pass") return n.latT===1 ? (n.latP<0.98?"L":null) : (n.latP>0?"R":null);
      if(n.js) return n.js.phase==="stop" ? "H" : "L";                                                    // pulling over → right signal, then hazards
      if(n.ln!==undefined && n.lp!==n.ln) return n.ln>n.lp ? "L" : "R";                                  // changing lanes (labels mirrored: kerb lane = driver's right)
      const Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line, d=n.dir*(n.nextInt-n.mov);
      if(d>0 && d<28 && !isRoundabout(Xc,Zc)){ const pl=npcPlanAt(n); if(pl==="left") return "R"; if(pl==="right") return "L"; }   // labels are mirrored vs. the driver's view
      return null; }
    if(n.state==="turn") return n.tpar<0.85 ? (n.turnSide==="left"?"R":"L") : null;
    if(n.state==="ring") return (n.ringGo-n.ringTrav)<1.1 ? "R" : null;            // signal right to leave the roundabout
    if(n.state==="free") return n.police?null:"H";
    if(n.state==="chase"||n.state==="talk") return null;                                                // squeezing past on the shoulder
    if(n.state==="park" && n.parkSlot && n.fs<n.cum[n.cum.length-1]*0.55){ const s=n.parkSlot, lx=Math.cos(n.yaw), lz=-Math.sin(n.yaw);
      return (s.x-n.lx)*lx+(s.z-n.lz)*lz>0 ? "L" : "R"; }
    if(n.state==="unpark" && n.path && n.fs<n.cum[n.cum.length-1]-3){ const d=wrapA(n.path[n.path.length-1].h-n.yaw); return Math.abs(d)>0.3 ? (d>0?"L":"R") : null; }
    return null; }
  function renderNPC(n,dt){
    if(n.sigL){ const sg=npcIndicator(n), on=((performance.now()+n.id*137)%700)<350;
      for(const l of n.sigL) l.visible=on&&(sg==="L"||sg==="H"); for(const r of n.sigR) r.visible=on&&(sg==="R"||sg==="H"); }
    const k=Math.exp(-dt*5); n.ox*=k; n.oz*=k; n.oyaw*=k;
    const x=n.lx+n.ox, z=n.lz+n.oz, yaw=n.yaw+n.oyaw+(n.latYaw||0)+(n.lcYaw||0);
    const px=n.mesh.position.x, pz=n.mesh.position.z, pyaw=n.vyaw===undefined?yaw:n.vyaw;
    n.mesh.position.set(x,0,z); n.mesh.rotation.y=yaw; n.vyaw=yaw;
    const ds=(x-px)*Math.sin(yaw)+(z-pz)*Math.cos(yaw), v=ds/Math.max(dt,1e-3), yr=wrapA(yaw-pyaw)/Math.max(dt,1e-3);
    for(const w of n.wheels) w.rotation.x+=ds/0.44;                                   // roll with real movement (incl. reverse)
    const st=Math.abs(v)>0.4 ? Math.max(-0.55,Math.min(0.55,Math.atan(yr*2.6/v))) : (n.steerA||0);
    n.steerA=(n.steerA||0)+(st-(n.steerA||0))*Math.min(1,dt*8); for(const s2 of n.steer) s2.rotation.y=n.steerA;
    const acc=(v-(n.vv||0))/Math.max(dt,1e-3); n.vv=v;
    n.pitch=(n.pitch||0)+(Math.max(-0.06,Math.min(0.06,-acc*0.006))-(n.pitch||0))*Math.min(1,dt*6);   // nose dips when braking
    const rT = n.two ? Math.max(-0.42,Math.min(0.42,-yr*v*0.075)) : Math.max(-0.07,Math.min(0.07, yr*v*0.012));   // cars lean out of a turn, bikes lean into it
    n.roll =(n.roll ||0)+(rT-(n.roll ||0))*Math.min(1,dt*6);
    n.body.rotation.set(n.pitch,0,n.roll);
  }

  function spawnNPC(){
    const vert=Math.random()<0.5, ccx=Math.round(pos.x/CHUNK)*CHUNK, ccz=Math.round(pos.z/CHUNK)*CHUNK;
    const W=NPC_MAX>20?2:1;                                          // busy traffic: spread over 5 streets each way, not 3
    const axis=vert?"z":"x", line=(vert?ccx:ccz)+CHUNK*((Math.random()*(2*W+1)|0)-W), dir=Math.random()<0.5?1:-1;
    const mov=(vert?pos.z:pos.x)+(Math.random()<0.5?1:-1)*(50+Math.random()*55);
    { const sx=vert?line:mov, sz=vert?mov:line; if(Math.hypot(sx-pos.x,sz-pos.z)<45) return false;   // never pop in right beside you
      for(const o of npcs) if(Math.abs(o.mesh.position.x-sx)<11 && Math.abs(o.mesh.position.z-sz)<11) return false; }   // or on top of another car
    const isPol=settings.fines!==false && npcs.filter(o=>o.police&&o.state!=="wreck").length<3 && Math.random()<0.35;   // up to 3 patrol cars about
    const rr=Math.random(), ty=isPol?"police":(rr<0.1?"truck":rr<0.13?"bus":rr<0.23?"jeep":rr<0.33?"moto":rr<0.38?"bike":pick(NPC_TYPES)), truck=ty==="truck", two=ty==="moto"||ty==="bike", bus=ty==="bus", jeep=ty==="jeep";
    const sp=truck?6+Math.random()*3.5:bus?6+Math.random()*2.5:jeep?7+Math.random()*3:ty==="bike"?5+Math.random()*1.8:ty==="moto"?8+Math.random()*4.5:7+Math.random()*6, m=isPol?policeModel():npcModel(ty);
    // some of the traffic is working too: taxis, delivery vans, movers' trucks and school buses stop at the kerb now and then
    let jobber = bus?"bus":jeep?"jeep":truck&&Math.random()<0.7?"truck":null;
    if(ty==="sedan" && Math.random()<0.3){ jobber="taxi"; m.body.children[0].material.color.setHex(0xf2c23e); box(m.body,0.62,0.22,0.3,0,1.68,0.1,0x1f2229); for(const zz of [0.26,-0.06]){ const t=new THREE.Mesh(new THREE.PlaneGeometry(0.58,0.18),new THREE.MeshBasicMaterial({map:TAXI_TEX})); t.position.set(0,1.68,zz); if(zz<0) t.rotation.y=Math.PI; m.body.add(t); } }
    if(ty==="van" && Math.random()<0.5){ jobber="delivery"; m.body.children[0].material.color.setHex(0xeef0f2); const st=pick([0xe0702a,0xd94f45,0x2f9e9a,0x3f6fd1]); box(m.body,2.03,0.35,3.4,0,1.0,-0.3,st); }
    bakeModel(m);   // last, after the taxi / delivery / police dressing above: its fixed shapes become a few meshes (07-world-bake.js)
    const n={jobber,jobT:jeep?4+Math.random()*14:6+Math.random()*30,bus,jeep,truck,two,bike:ty==="bike",hl:truck?2.9:two?1.1:bus?4.7:jeep?3.45:2.1,id:++npcSeq,police:isPol,red:m.red,blue:m.blue,mesh:m.g,body:m.body,steer:m.steer,wheels:m.wheels,brake:m.brake,rev:m.rev,head:m.head,sigL:m.sigL,sigR:m.sigR,ox:0,oz:0,oyaw:0,latP:0,lat:0,latYaw:0,state:"drive",axis,line,dir,mov,nextInt:nextIntAhead(mov,dir),decided:false,spd:sp,vel:sp,yaw:0,wantPark:!isPol&&!truck&&!two&&!bus&&!jeep&&!jobber&&Math.random()<0.55,parkLook:2+Math.random()*6};
    n.ln=n.lp=n.lpv=(isAve(axis,line) && Math.random()<0.5 && !outerClosed(axis,line,dir,mov) && closeAhead(axis,line,dir,mov)>30)?1:0;
    setDrivePos(n); n.mesh.position.set(n.lx,0,n.lz); n.mesh.rotation.y=n.yaw; n.vyaw=n.yaw; scene.add(m.g); npcs.push(n);
  }
  function npcPlanAt(n){ if(n.isPlayer && cruiseGoal()) return errandPlan(n); const key=n.axis+n.line+"|"+n.nextInt; if(n.planFor!==key){ n.planFor=key; const c=Math.random(); n.plan=c<0.5?"straight":(c<0.75?"right":"left"); } return n.plan; }
  function enterTurn(n,Xc,Zc,side){ n.turnSide=side;
    let exAxis,exDir,exLine;
    if(n.axis==="z"){ exAxis="x"; exLine=Zc; exDir = n.dir>0 ? (side==="right"?1:-1) : (side==="right"?-1:1); }
    else { exAxis="z"; exLine=Xc; exDir = n.dir>0 ? (side==="right"?-1:1) : (side==="right"?1:-1); }
    let exMov=(n.axis==="z"?Xc:Zc)+exDir*LEAD;
    const exLn=(side==="left" && isAve(exAxis,exLine) && !outerClosed(exAxis,exLine,exDir,exMov))?1:0;     // the driver's right turn ends in the kerb lane, a left turn in the inner one
    const ef=laneCoord(n.axis,n.line,n.dir,n.lpv||0), xf=laneCoord(exAxis,exLine,exDir,exLn);
    let p0,p1,p2;
    if(n.axis==="z"){ p0=[ef,Zc-n.dir*LEAD]; p2=[exMov,xf]; p1=[ef,xf]; }
    else { p0=[Xc-n.dir*LEAD,ef]; p2=[xf,exMov]; p1=[xf,ef]; }
    n.state="turn"; n.p0=p0; n.p1=p1; n.p2=p2; n.tpar=0;
    n.tlen=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])+Math.hypot(p2[0]-p1[0],p2[1]-p1[1]);
    n.exit={axis:exAxis,line:exLine,dir:exDir,mov:exMov,ln:exLn}; n.lcYaw=0;
  }
  // ---- roundabouts: curve in from the lane onto the ring, circulate (island on the driver's left), curve out onto the exit lane ----
  const RING_IN=14, RING_SWEEP=0.6;   // (ring radius RING_R=9 is shared with auto-park) · curves on/off start 14 m from the centre · how far round the ring they join / leave
  const ringDir=a=>[Math.sin(a),-Math.cos(a)];  // travel direction on the ring at angle a (the angle decreases as cars go round)
  function lineHit(px,pz,dx,dz,qx,qz,ex,ez){ const den=dx*ez-dz*ex; return Math.abs(den)<1e-6?null:((qx-px)*ez-(qz-pz)*ex)/den; }   // p+s·d meets q+u·e → s
  function ringCurve(n,p0,d0,p2,d2){ // a smooth curve from p0 (heading d0) to p2 (heading d2): its control point is where the two headings meet
    const s=lineHit(p0[0],p0[1],d0[0],d0[1],p2[0],p2[1],d2[0],d2[1]), L=Math.hypot(p2[0]-p0[0],p2[1]-p0[1]);
    const p1=(s!==null && s>0.3 && s<L*1.5)?[p0[0]+d0[0]*s,p0[1]+d0[1]*s]:[(p0[0]+p2[0])/2,(p0[1]+p2[1])/2];
    n.rp0=p0; n.rp1=p1; n.rp2=p2; n.rt=0; n.rlen=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])+Math.hypot(p2[0]-p1[0],p2[1]-p1[1]); }
  function laneMeetsRing(Xc,Zc,px,pz,dx,dz){ // ring angle where a straight lane (through p, along d) crosses the ring, on p's side of the centre
    const rx=px-Xc, rz=pz-Zc, al=rx*dx+rz*dz, lx=rx-al*dx, lz=rz-al*dz, h=Math.sqrt(Math.max(0,RING_R*RING_R-lx*lx-lz*lz)), sg=al<0?-1:1;
    return Math.atan2(lz+sg*h*dz, lx+sg*h*dx); }
  function enterRing(n,Xc,Zc){
    const p0=[n.lx,n.lz], d0=[Math.sin(n.yaw),Math.cos(n.yaw)], far=Math.hypot(p0[0]-Xc,p0[1]-Zc)>RING_R+2;
    n.state="ring"; n.cx=Xc; n.cz=Zc; n.Rr=RING_R; n.ringTrav=0;
    if(far){ n.ang=laneMeetsRing(Xc,Zc,p0[0],p0[1],d0[0],d0[1])-RING_SWEEP; n.rph="in"; ringCurve(n,p0,d0,[Xc+Math.cos(n.ang)*RING_R,Zc+Math.sin(n.ang)*RING_R],ringDir(n.ang)); }
    else { n.ang=Math.atan2(p0[1]-Zc,p0[0]-Xc); n.rph="on"; }   // already at the ring (spawned there): just join it
    // which arm to leave by: first right / straight on / left (the AFK car takes the one towards its goal)
    const armIn=Math.round(Math.atan2(p0[1]-Zc,p0[0]-Xc)/(Math.PI/2)), arms=[1,2,3].map(k=>(armIn-k)*Math.PI/2), r=Math.random();
    let exitA=arms[r<0.35?0:r<0.75?1:2];
    if(n.isPlayer && cruiseGoal()){ const T=errandRoadPt(); let bd=-1e9; for(const c of arms){ const d=Math.cos(c)*(T.x-Xc)+Math.sin(c)*(T.z-Zc); if(d>bd){ bd=d; exitA=c; } } }
    const u=[Math.cos(exitA),Math.sin(exitA)], axis=Math.abs(u[0])>0.5?"x":"z", dir=(axis==="x"?u[0]:u[1])>0?1:-1, line=axis==="x"?Zc:Xc,
      mov=(axis==="x"?Xc:Zc)+dir*RING_IN, lc=laneCoord(axis,line,dir,0), q=axis==="x"?[mov,lc]:[lc,mov];
    const a2=laneMeetsRing(Xc,Zc,q[0],q[1],u[0],u[1])+RING_SWEEP;   // start curving off here
    n.ringOut={axis,line,dir,mov,p:q,d:u};
    const g=((n.ang-a2)%(2*Math.PI)+2*Math.PI)%(2*Math.PI); n.ringGo=g>2*Math.PI-0.3?0:g;   // a right turn barely touches the ring
    ringPose(n);
  }
  function npcLightGap(n){ // distance to the stop line if this car must stop for a light, else Infinity
    n.atLight=false; if(n.state!=="drive") return Infinity;
    if(n.axis==="z"){ const k0=Math.floor(n.mov/CHUNK); for(const k of [k0,k0+n.dir]){ if(!isRailRow(k)) continue; const zr=k*CHUNK+20, d=n.dir*(zr-n.mov);   // level crossing ahead, barriers down
        if(d>0 && d<45 && crossingClosed(n.line,zr)){ n.atLight=true; return Math.max(0,d-7.5); } } }
    const Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line, dist=n.dir*(n.nextInt-n.mov);
    if(!(dist>0) || !hasLights(Xc,Zc)) return Infinity;
    const st=lightState(Xc,Zc,n.axis), sd=dist-((n.axis==="z"?hwRow(Zc):hwCol(Xc))+5.8);
    if((st==="red" || (st==="yellow" && sd>n.vel*n.vel/10+1.5)) && sd>-0.3){   /* on yellow, stop only if it can be done smoothly */ n.atLight=true; return Math.max(0,sd); }
    return Infinity; }
  function driveNPC(n,dt,gap){
    const Xc=n.axis==="z"?n.line:n.nextInt, Zc=n.axis==="z"?n.nextInt:n.line, gapIn=gap;
    const dist=n.dir*(n.nextInt-n.mov);                       // distance to the junction centre (>0 ahead)
    // traffic light: stop behind the stop line on red (and on yellow if there's room to stop)
    const lit=hasLights(Xc,Zc), lg=npcLightGap(n); if(lg<Infinity) gap=Math.min(gap, lg+STOPGAP);
    const cw=n.axis==="z"?hwRow(Zc):hwCol(Xc), jr=Math.max(cw,n.axis==="z"?hwCol(Xc):hwRow(Zc))/3, holdAt=Math.max(LEAD,cw+3.6);   // bigger junctions on avenues
    { const mg=mergeGap(n); if(mg<Infinity) gap=Math.min(gap,mg+STOPGAP); }                       // kerb lane ends: wait to merge
    // yield: wait if another car is in this junction (or a closer car is about to enter it)
    if(dist>0 && dist<holdAt+7 && !isRoundabout(Xc,Zc)){
      const HOLD=Math.max(0,dist-holdAt-0.6)+STOPGAP;   // stop just before the junction (outside an avenue's lanes)
      const hold=()=>{ if(n.vel<1 || HOLD-STOPGAP >= n.vel*n.vel/14-0.3) gap=Math.min(gap,HOLD); };   // too close to stop comfortably → carry on through, like a real driver
      // take turns: wait for anyone already in the junction, and for cross/oncoming cars that arrived first
      for(const o of npcs){ if(o===n) continue;
        const od=Math.hypot(o.mesh.position.x-Xc,o.mesh.position.z-Zc);
        if(o.blocker===n) continue;                                                     // it's waiting on ME → I go first
        if(o.state!=="drive"){ if(od<5*jr){ hold(); break; } continue; }   // mid-turn in this junction
        if(od<3.2*jr){ hold(); break; }                                   // crossing it right now
        if(lit) continue;                                                              // with signals, the light decides who goes
        const oj=distToJunction(o,Xc,Zc);
        if(oj===null || oj<=0 || oj>holdAt+7) continue;
        if(o.axis===n.axis && o.dir===n.dir) continue;                                     // same lane: handled by following gap
        const first = oj < dist-0.4 || (Math.abs(oj-dist)<=0.4 && o.id<n.id);             // strict order → never both wait
        if(first){ hold(); break; }
      }
      if(!n.decided && dist>LEAD-0.3 && gap>=gapIn-1e-6){ let pl=npcPlanAt(n);
        if(isAve(n.axis,n.line)){ if(pl==="right" && n.lpv>0.5) pl="straight"; if(pl==="left" && n.lpv<0.5 && !outerClosed(n.axis,n.line,n.dir,n.mov)) pl="straight"; }
        if(!exitClear(n,pl,Xc,Zc)){ hold(); n.boxWait=(n.boxWait||0)+1; } else n.boxWait=0; }   // wait outside until there's room on the far side
    } else if(dist>0 && dist<RING_IN+5 && !n.decided && isRoundabout(Xc,Zc)){
      // roundabout rule: give way to traffic already circulating (approaching the entry from your left, CCW) — wait before the curve in
      const ea=Math.atan2(n.mesh.position.z-Zc, n.mesh.position.x-Xc);
      for(const o of npcs.concat(cruise.on&&cruise.n&&cruise.n!==n?[cruise.n]:[])){ if(o===n || o.state!=="ring" || o.rph==="out" || o.cx!==Xc || o.cz!==Zc) continue;
        const ad=((o.ang-ea)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);   // circulating car still "before" our entry point
        if(ad<1.7){ gap=Math.min(gap,Math.max(0,dist-RING_IN-0.3)); break; } }
    }
    n.holding = gap<gapIn;                                     // waiting its turn at a junction (not stuck)
    n.hg = gap<gapIn ? gap : Infinity;                         // next frame's speed eases down toward this point
    const sgap=(n.mode==="pass"||n.lp!==n.ln)&&n.blocker&&n.blocker!=="ped"?0.5:STOPGAP;   // nosing out round it may get a bit closer (bodies are already offset)
    const adv=Math.min(n.vel*dt, Math.max(0, gap-sgap));    // never close past the safe gap → no pushing/pile-ups
    if(adv < n.vel*dt-1e-4) n.vel=adv/Math.max(dt,1e-3);       // speed matches the real movement → it pulls away gently, no sudden launch
    n.mov += n.dir*adv;
    laneLogic(n,adv,gapIn);
    { const tgt=n.latT||0, sgn=tgt>n.latP+1e-4?1:(tgt<n.latP-1e-4?-1:0), S=(n.mode==="pass"&&n.latS)?n.latS:9;   // full lane change over ~9m of travel (tighter when pulling out round a stopped car)
      if(sgn){ n.latP=Math.max(0,Math.min(1,n.latP+sgn*adv/S)); n.latYaw=Math.atan(2*LANE*6*n.latP*(1-n.latP)/S)*sgn; } else n.latYaw*=0.8;
      n.lat=n.latP*n.latP*(3-2*n.latP); }
    const d2=n.dir*(n.nextInt-n.mov);
    if(d2<=(isRoundabout(Xc,Zc)?RING_IN:LEAD) && !n.decided && adv>0.01){   // decide only when actually moving (not yielding); roundabouts: start the curve in early
      n.decided=true;
      if(isRoundabout(Xc,Zc)){ enterRing(n,Xc,Zc); return; }
      let pl=npcPlanAt(n);
      if(isAve(n.axis,n.line)){ if(pl==="right" && n.lpv>0.5) pl="straight"; if(pl==="left" && n.lpv<0.5 && !outerClosed(n.axis,n.line,n.dir,n.mov)) pl="straight"; }   // only turn from the right lane
      if(pl!=="straight"){ enterTurn(n,Xc,Zc,pl); return; }
    }
    if(d2<=0.05){ n.nextInt+=CHUNK*n.dir; n.decided=false; }
    setDrivePos(n);
  }
  function turnPose(n){ const t=Math.min(1,Math.max(0,n.tpar)), u=1-t;
    const x=u*u*n.p0[0]+2*u*t*n.p1[0]+t*t*n.p2[0], z=u*u*n.p0[1]+2*u*t*n.p1[1]+t*t*n.p2[1];
    const tx=2*u*(n.p1[0]-n.p0[0])+2*t*(n.p2[0]-n.p1[0]), tz=2*u*(n.p1[1]-n.p0[1])+2*t*(n.p2[1]-n.p1[1]);
    setPose(n,x,z,Math.atan2(tx,tz)); return t; }
  function ringPose(n){
    if(n.rph==="in"||n.rph==="out"){ const t=Math.min(1,Math.max(0,n.rt)), u=1-t, P=n.rp0, Q=n.rp1, R=n.rp2;   // on the curve onto / off the ring
      setPose(n,u*u*P[0]+2*u*t*Q[0]+t*t*R[0], u*u*P[1]+2*u*t*Q[1]+t*t*R[1], Math.atan2(2*u*(Q[0]-P[0])+2*t*(R[0]-Q[0]), 2*u*(Q[1]-P[1])+2*t*(R[1]-Q[1]))); return; }
    setPose(n,n.cx+Math.cos(n.ang)*n.Rr,n.cz+Math.sin(n.ang)*n.Rr,Math.atan2(Math.sin(n.ang),-Math.cos(n.ang))); }   // island on the driver's left (right-hand traffic)
  function backNPC(n,d){ // roll backwards d units along whatever path the car is on
    if(n.state==="drive"){ n.mov-=n.dir*d; setDrivePos(n); }
    else if(n.state==="turn"){ n.tpar=Math.max(0,n.tpar-d/Math.max(1,n.tlen)); turnPose(n); }
    else { if(n.rph==="in"||n.rph==="out") n.rt=Math.max(0,n.rt-d/Math.max(1,n.rlen)); else { n.ang+=d/n.Rr; n.ringTrav-=d/n.Rr; } ringPose(n); }
  }
  function turnNPC(n,dt,gap){ n.holding=false;
    const adv=Math.min(n.vel*dt, Math.max(0, gap-STOPGAP));
    n.tpar += adv/Math.max(1,n.tlen); const t=turnPose(n);
    if(t>=1){ n.state="drive"; n.axis=n.exit.axis; n.line=n.exit.line; n.dir=n.exit.dir; n.mov=n.exit.mov; n.nextInt=nextIntAhead(n.mov,n.dir); n.decided=false; n.ln=n.lp=n.lpv=n.exit.ln||0; }
  }
  function ringNPC(n,dt,gap){ n.holding=false;
    const adv=Math.min(n.vel*dt, Math.max(0, gap-STOPGAP));
    if(n.rph==="in"||n.rph==="out"){ n.rt+=adv/Math.max(1,n.rlen);
      if(n.rt>=1){
        if(n.rph==="in"){ n.rph="on"; n.rt=0; }                                                   // joined the ring
        else { const o=n.ringOut; n.state="drive"; n.rph=null; n.axis=o.axis; n.line=o.line; n.dir=o.dir; n.mov=o.mov;   // back on a street
          n.nextInt=nextIntAhead(n.mov,n.dir); n.decided=false; n.ln=n.lp=n.lpv=0; setDrivePos(n); return; } } }
    else { const dA=adv/n.Rr; n.ang-=dA; n.ringTrav+=dA;
      if(n.ringTrav>=n.ringGo){ const o=n.ringOut; n.rph="out"; ringCurve(n,[n.cx+Math.cos(n.ang)*n.Rr,n.cz+Math.sin(n.ang)*n.Rr],ringDir(n.ang),o.p,o.d); } }
    ringPose(n);
  }
  function aheadGap(n){ // bumper distance to the nearest car/player directly ahead; also records WHO is blocking
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), nx=n.mesh.position.x, nz=n.mesh.position.z; let best=Infinity; n.blocker=null;
    const myX=(n.hl||2.1)-2.1;
    const test=(tx,tz,who)=>{ const rx=tx-nx, rz=tz-nz, fwd=rx*fx+rz*fz, side=Math.abs(rx*fz-rz*fx), ex=myX+(who==="player"?Math.max(0,CAR_HL-2.1):((who&&who.hl)||2.1)-2.1);   // longer trucks need more room
      if(fwd>0 && fwd<15+ex && side<2.3 && fwd-3.2-ex<best){ best=fwd-3.2-ex; n.blocker=who; } };
    const passFoot=(tx,tz,who,ohw)=>{ const rx=tx-nx, rz=tz-nz, fwd=rx*fx+rz*fz, side=Math.abs(rx*fz-rz*fx), ex=myX+(who==="player"?Math.max(0,CAR_HL-2.1):((who&&who.hl)||2.1)-2.1);
      if(fwd>0 && fwd<15+ex && side<npcHW(n)+ohw+0.15 && fwd-3.2-ex<best){ best=fwd-3.2-ex; n.blocker=who; } };   // pulling around: only blocked while our bodies still overlap sideways
    if(!n.isPlayer) passFoot(pos.x,pos.z,"player",CAR_HW);                // your car: blocked only while its body overlaps ours sideways
    for(const o of npcs){ if(o===n) continue;
      if(n.ghostT>0) continue;                                   // last resort: squeeze past other NPCs
      if(n.prioT>0 && o===n.prioOver) continue;                  // it was given right of way over this car
      if(n.mode==="pass" && o===n.passBlk){ passFoot(o.mesh.position.x,o.mesh.position.z,o,npcHW(o)); continue; }   // pulling around this one
      test(o.mesh.position.x,o.mesh.position.z,o); }
    for(const q of peds){ if(q.state!=="cross" && q.state!=="down") continue;                                   // only people actually on the road (not waiting on the kerb)
      const rx=q.x-nx, rz=q.z-nz, fwd=rx*fx+rz*fz, side=Math.abs(rx*fz-rz*fx); if(fwd>0 && fwd<13 && side<1.7 && fwd-2.6<best){ best=fwd-2.6; n.blocker="ped"; } }
    for(const d of dogs){ if(d.state!=="dart" && d.state!=="down") continue;                // a dog running across (or lying in) the road
      const rx=d.x-nx, rz=d.z-nz, fwd=rx*fx+rz*fz, side=Math.abs(rx*fz-rz*fx); if(fwd>0 && fwd<13 && side<1.6 && fwd-2.4<best){ best=fwd-2.4; n.blocker="ped"; } }
    for(const ev of roadEvents){ if(n.mode==="pass" && n.passBlk===ev) continue; for(const p of ev.pts) test(p.x,p.z,ev); }   // a broken-down car, cones, a fallen tree   // people crossing
    return best;
  }
  function npcHW(n){ return n.two?0.45:(n.bus||n.truck||n.jeep)?1.2:1.0; }
  function npcPlayerHit(n,m){ if(n.isPlayer) return false; const y=n.yaw+(n.oyaw||0)+(n.latYaw||0)+(n.lcYaw||0), x=n.lx+(n.ox||0), z=n.lz+(n.oz||0), c=Math.cos(y), s_=Math.sin(y), ch=Math.cos(heading), sh=Math.sin(heading);
    if(Math.abs(x-pos.x)+Math.abs(z-pos.z)>14) return false;
    return obbOverlap(x,z,c,-s_,s_,c,npcHW(n)-0.05+m,(n.hl||2.1)-0.1+m, pos.x,pos.z,ch,-sh,sh,ch,CAR_HW,CAR_HL); }
  function rearGap(n){ // room behind (for reversing)
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), nx=n.mesh.position.x, nz=n.mesh.position.z; let best=Infinity;
    const test=(tx,tz)=>{ const rx=tx-nx, rz=tz-nz, back=-(rx*fx+rz*fz), side=Math.abs(rx*fz-rz*fx); if(back>0 && back<12 && side<2.3) best=Math.min(best, back-3.2); };
    test(pos.x,pos.z); for(const o of npcs) if(o!==n) test(o.mesh.position.x,o.mesh.position.z);
    return best;
  }
  function laneClear(n){ // is the oncoming lane clear far enough ahead to pull around?
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), sh=2*LANE*(n.axis==="z"?n.dir:-n.dir);
    const ox=n.mesh.position.x+(n.axis==="z"?sh:0), oz=n.mesh.position.z+(n.axis==="x"?sh:0);
    for(const o of npcs){ if(o===n) continue; const rx=o.mesh.position.x-ox, rz=o.mesh.position.z-oz, f=rx*fx+rz*fz, sd=Math.abs(rx*fz-rz*fx); if(f>-3 && f<22 && sd<2.4) return false; }
    return n.dir*(n.nextInt-n.mov)>16;                          // and not about to enter a junction
  }
  function startReverse(n,dur,after,dist){ n.mode="reverse"; n.revT=dur; n.after=after; n.vel=0; n.revD=dist; }

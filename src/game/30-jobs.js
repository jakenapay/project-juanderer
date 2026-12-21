  // =========================== JOBS (parcel delivery / passenger pickups: which ones are on offer is the brand's service mode) ===========================
  // a delivery goes from a restaurant (pickup: the order waits on the pavement) to a house (drop-off: someone waits out front to receive it)
  const JOB_ICON={parcel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9M7.8 5.5l8.4 4"/></svg>',
    taxi:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.5" r="2.8"/><path d="M6.5 20.5v-3.8a5.5 5.5 0 0 1 11 0v3.8"/></svg>'};
  let job=null, offers=[], offersAt=-1e9;
  // AI-CONTEXT(scoring): a fixed table, the same for every delivery, so it can be explained in a legend. r = share of the drop-off timer left on arrival
  const SCORE={base:100,tiers:[{min:0.5,bonus:100,label:"Super fast!"},{min:0.25,bonus:50,label:"Fast"},{min:0,bonus:0,label:"On time"}],late:50,lateLabel:"Late"};
  const SCORE_MAX=SCORE.base+SCORE.tiers[0].bonus;
  function scoreFor(j){ if(j.tLeft<0) return {pts:SCORE.late,label:SCORE.lateLabel};
    const r=j.tLeft/j.time, t=SCORE.tiers.find(t=>r>=t.min)||SCORE.tiers[SCORE.tiers.length-1]; return {pts:SCORE.base+t.bonus,label:t.label}; }
  const jobChip=document.getElementById("jobChip"), jcTxt=document.getElementById("jcTxt"), jcTime=document.getElementById("jcTime");
  function curbSpot(fromX,fromZ,minD,maxD){ // a stopping spot in the right-hand lane, mid-block, plus the pavement beside it
    for(let t=0;t<60;t++){ const ang=Math.random()*Math.PI*2, d=minD+Math.random()*(maxD-minD), px=fromX+Math.cos(ang)*d, pz=fromZ+Math.sin(ang)*d;
      const axis=Math.random()<0.5?"z":"x", line=Math.round((axis==="z"?px:pz)/CHUNK)*CHUNK, along=Math.floor((axis==="z"?pz:px)/CHUNK)*CHUNK+20+(Math.random()-0.5)*10, dir=Math.random()<0.5?1:-1;
      const L=lanePose(axis,line,dir,along), rX=-Math.cos(L.h), rZ=Math.sin(L.h);
      if(isAve(axis,line)){ if(outerClosed(axis,line,dir,along)) continue; L.x+=rX*AVE_LANE; L.z+=rZ*AVE_LANE; }          // avenue: stop in the kerb lane
      const bx=Math.floor((L.x+rX*3)/CHUNK), bz=Math.floor((L.z+rZ*3)/CHUNK); if(isMountain(bx,bz) || specialRow(bz)) continue; if(axis==="z" && specialRow(Math.floor(along/CHUNK))) continue;   // never on a bridge / level crossing, nor beside the river or tracks
      return {x:L.x,z:L.z,h:L.h,sx:L.x+rX*2.9,sz:L.z+rZ*2.9,rx:L.x,rz:L.z,axis,line,dir,along}; }
    return null; }
  // the kerb in front of a building: the lane on its side of the street it faces, and the pavement between (the same shape as curbSpot's)
  function frontSpot(bx,bz,yaw){ const fx=Math.sin(yaw), fz=Math.cos(yaw), axis=Math.abs(fx)>0.5?"z":"x";
    const line=Math.round((axis==="z"?bx+fx*20:bz+fz*20)/CHUNK)*CHUNK, along=axis==="z"?bz:bx, side=Math.sign((axis==="z"?bx:bz)-line)||1, kerb=isAve(axis,line)?AVE_LANE:0;
    for(const dir of [1,-1]){ if(Math.sign(laneFixed(axis,line,dir)-line)!==side) continue;
      if(kerb && outerClosed(axis,line,dir,along)) return null;
      const L=lanePose(axis,line,dir,along);
      if(axis==="z"){ L.x+=side*kerb; return {x:L.x,z:L.z,h:L.h,sx:L.x+side*2.9,sz:L.z,rx:L.x,rz:L.z,axis,line,dir,along}; }
      L.z+=side*kerb; return {x:L.x,z:L.z,h:L.h,sx:L.x,sz:L.z+side*2.9,rx:L.x,rz:L.z,axis,line,dir,along}; }
    return null; }
  // restaurants between minD and maxD from (x, z): the fixed restaurant blocks (built or not yet), and any other restaurant already built
  function restaurantsNear(x,z,minD,maxD){ const out=[], R=Math.ceil(maxD/CHUNK)+1, cx0=Math.floor(x/CHUNK), cz0=Math.floor(z/CHUNK);
    for(let dx=-R;dx<=R;dx++) for(let dz=-R;dz<=R;dz++){ const cx=cx0+dx, cz=cz0+dz;
      if(isEatery(cx,cz)){ const [bx,bz,yaw]=fixedBuilding(cx,cz,EATERY.hz); out.push({bx,bz,yaw}); continue; }
      const rec=chunks.get(cx+","+cz); if(rec) for(const f of rec.food) if(f.kind==="restaurant") out.push({bx:f.cx,bz:f.cz,yaw:f.yaw}); }
    return out.filter(r=>{ const d=Math.hypot(r.bx-x,r.bz-z); return d>=minD && d<=maxD && inMap(r.bx,r.bz,ROAD_W+4); }); }   // only stores inside the map
  // a house on a fixed residential block between minD and maxD away, and the kerb in front of it. Random tries, so bounded
  function residenceFrom(x,z,minD,maxD){
    for(let t=0;t<200;t++){ const a=Math.random()*Math.PI*2, d=minD+Math.random()*(maxD-minD), cx=Math.floor((x+Math.cos(a)*d)/CHUNK), cz=Math.floor((z+Math.sin(a)*d)/CHUNK);
      if(!isResidence(cx,cz) || !inMap(cx*CHUNK+CHUNK/2,cz*CHUNK+CHUNK/2,CHUNK/2+ROAD_W)) continue;   // only houses inside the map
      const [bx,bz,yaw]=fixedBuilding(cx,cz,RESIDENCE.hz), spot=frontSpot(bx,bz,yaw); if(spot) return spot; }
    return null; }
  // a delivery: picked up at a restaurant near you, dropped off at a house across town
  function deliveryRoute(){ const near=restaurantsNear(pos.x,pos.z,40,300);
    for(let t=0;t<6 && near.length;t++){ const r=near.splice((Math.random()*near.length)|0,1)[0], P=frontSpot(r.bx,r.bz,r.yaw); if(!P) continue;
      const D=residenceFrom(P.x,P.z,260,820); if(D) return {P,D,S:{x:r.bx,z:r.bz}}; }   // S: the store building itself, for its sign
    return null; }
  const JOB_ON=t=>BRAND.jobTypes.includes(t);                                             // the one gate every job goes through
  const canCarry=o=>JOB_ON(o.type);
  const NAMES=["Ana","Ben","Carla","Dong","Ella","Jun","Mika","Paolo","Rosa","Tess","Lito","Grace","Nico","Bea"];
  const ORDERS=["Burger meal","Chicken meal","Pizza order","Noodle bowl","Rice meal","Milk tea","Pasta","Sandwiches"];
  function offerFor(type){ let P,D,S=null;
    if(type==="taxi"){ P=curbSpot(pos.x,pos.z,50,190); if(!P) return null; D=curbSpot(P.x,P.z,260,820); if(!D) return null; }
    else { const R=deliveryRoute(); if(!R) return null; P=R.P; D=R.D; S=R.S; }
    const dist=Math.abs(D.x-P.x)+Math.abs(D.z-P.z), o={type,P,D,S,dist};
    if(type==="taxi"){ o.party=1; o.name=pick(NAMES); o.label="Passenger · "+o.name; }
    else { o.name=pick(ORDERS); o.label="Parcel · "+o.name; }
    o.pay=SCORE_MAX;   // the most a delivery can score (see SCORE)
    o.time=Math.round(dist/8.2+30); return o; }
  const fmtT=t=>{ const a=Math.abs(Math.round(t)); return (t<0?"−":"")+Math.floor(a/60)+":"+String(a%60).padStart(2,"0"); };
  const fmtD=m=>m<1000?Math.round(m/10)*10+" m":(m/1000).toFixed(1)+" km";
  // what waits on the pavement: "person" (a passenger, or whoever receives the order, waving) or "parcel" (the order, ready at the restaurant)
  function jobMarker(spot,who){ const g=new THREE.Group(); g.position.set(spot.sx,terrainH(spot.sx,spot.sz),spot.sz); g.rotation.y=spot.h; scene.add(g);   // local x runs along the kerb
    if(who==="person"){ const m=pedModel(); scene.remove(m.g); m.g.rotation.y=Math.PI/2+(Math.random()-0.5)*0.6; g.add(m.g); m.arms[0].rotation.x=-2.6; g.userData.wave=m.arms[0]; g.userData.mats=m.mats; }   // the passenger, waving
    else { box(g,0.55,0.4,0.42,0,0.2,0,0xa8794a); box(g,0.56,0.05,0.1,0,0.4,0,0xe8d9b8); }
    return g; }
  // ---- the pickup store: a thick glowing beam, a pulsing ring with a radar-like ripple, and the brand logo flat on the road at the pickup spot ----
  const STORE_PING=1.2;   // seconds per ripple
  const storeSign=(()=>{ const g=new THREE.Group(), col=brandColor(BRAND.colors.primary);
    const glow=o=>new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,side:THREE.DoubleSide});
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,110,20,1,true),glow(0.5)); beam.position.y=55; g.add(beam);
    const halo=new THREE.Mesh(new THREE.CylinderGeometry(4.6,4.6,110,20,1,true),glow(0.14)); halo.position.y=55; g.add(halo);   // a wider faint glow around it
    const flat=o=>new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:o,depthWrite:false,fog:false,side:THREE.DoubleSide});
    const ring=new THREE.Mesh(new THREE.RingGeometry(5.5,6.8,48),flat(0.85)); ring.rotation.x=-Math.PI/2; ring.position.y=0.15; g.add(ring);
    const ripple=new THREE.Mesh(new THREE.RingGeometry(5.8,6.6,48),flat(0.6)); ripple.rotation.x=-Math.PI/2; ripple.position.y=0.17; g.add(ripple);
    const pad=new THREE.Group(); g.add(pad);   // on the road at the pickup spot: a brand-coloured disc, with the logo on it when there is one
    const rim=new THREE.Mesh(new THREE.CircleGeometry(2.6,40),flat(0.9)); rim.rotation.x=-Math.PI/2; pad.add(rim);
    if(BRAND.logo){ const lm=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide}), logo=new THREE.Mesh(new THREE.CircleGeometry(2.1,40),lm);
      logo.rotation.x=-Math.PI/2; logo.position.y=0.02; logo.visible=false; pad.add(logo);
      try{ new THREE.TextureLoader().setCrossOrigin("anonymous").load(BRAND.logo,t=>{ lm.map=t; lm.needsUpdate=true; logo.visible=true; },undefined,()=>{}); }catch(e){}   // no logo: just the disc
    }
    g.userData={ring,ripple,pad}; g.visible=false; scene.add(g); return g; })();
  // ---- the guide arrow (a plain V / chevron): lies on the road a few metres from the rider and turns to point at the pickup spot in front of the store, then the house (drop-off) ----
  const ARROW_R=5, ARROW_HIDE=9;   // its distance from the bike; it goes away once you're this close to the spot
  const guideArrow=(()=>{ const sh=new THREE.Shape(); [[0,0.55],[0.9,-0.35],[0.68,-0.58],[0,0.1],[-0.68,-0.58],[-0.9,-0.35]].forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y)); sh.closePath();
    const geo=new THREE.ShapeGeometry(sh), g=new THREE.Group();
    const mat=c=>new THREE.MeshBasicMaterial({color:brandColor(c),transparent:true,opacity:0.95,depthWrite:false,fog:false,side:THREE.DoubleSide});
    const edge=new THREE.Mesh(geo,mat(BRAND.colors.secondary)); edge.scale.setScalar(1.22); edge.position.y=-0.04; edge.renderOrder=20;   // a dark outline, so it reads on any ground
    const fill=new THREE.Mesh(geo,mat(BRAND.colors.primary)); fill.renderOrder=21;
    for(const m of [edge,fill]){ m.rotation.x=Math.PI/2; g.add(m); }   // the V's tip points along +y; laid flat it points along +z
    g.scale.setScalar(0.9); g.visible=false; scene.add(g); return g; })();
  function updateStoreSign(){ const S=job && job.stage==="pickup" && job.S; storeSign.visible=!!S;
    if(S){ const y=terrainH(S.x,S.z), u=storeSign.userData, now=performance.now()/1000, k=(now%STORE_PING)/STORE_PING; storeSign.position.set(S.x,y,S.z);
      u.ring.scale.setScalar(1+0.18*Math.sin(now*5));
      u.ripple.scale.setScalar(1+2.2*k); u.ripple.material.opacity=0.6*(1-k);   // expands and fades, then starts again
      const P=job.P; u.pad.position.set(P.x-S.x,terrainH(P.x,P.z)-y+0.12+0.08*Math.sin(now*3),P.z-S.z); u.pad.rotation.y=now*0.6; }
    const T=!job?null:job.stage==="pickup"?job.P:job.D, dx=T?T.x-pos.x:0, dz=T?T.z-pos.z:0, d=Math.hypot(dx,dz);
    guideArrow.visible=!!T && d>ARROW_HIDE; if(!guideArrow.visible) return;
    const a=Math.atan2(dx,dz), r=ARROW_R+0.25*Math.sin(performance.now()*0.006), x=pos.x+Math.sin(a)*r, z=pos.z+Math.cos(a)*r;   // a little bob toward the target
    guideArrow.position.set(x,terrainH(x,z)+0.35,z); guideArrow.rotation.y=a; }
  const jobTarget=()=>!job?null:job.stage==="pickup"?job.P:job.D;
  const pickTxt=o=>o.type==="taxi"?"Pick up "+o.name:"Pick up the "+o.name.toLowerCase()+" at "+BRAND.name;
  const dropTxt=o=>o.type==="taxi"?"Drop "+o.name+" off":"Deliver the "+o.name.toLowerCase()+" to the house";
  function startJob(o){ if(!canCarry(o)){ toast("This job isn't on offer"); return; } endJob(); job=Object.assign({stage:"pickup",tLeft:o.time,startHealth:health},o);
    job.t0=typeof roundNow==="function"?roundNow():0;   // the round's play clock, for the end-of-round breakdown
    job.marker=jobMarker(o.P,o.type==="taxi"?"person":"parcel"); job.mats=job.marker.userData.mats||null;
    gpsTo(o.P,pickTxt(o)); if(!document.body.classList.contains("touch")) toast("New delivery! "+pickTxt(o)); }   // phones: the job button already says it (one message, not two)
  function endJob(){ if(!job) return; if(job.marker){ scene.remove(job.marker); } job=null; storeSign.visible=false; guideArrow.visible=false; jobChip.hidden=true; document.body.classList.remove("hasjob"); if(gps&&gps.kind==="job") setGps(null); }
  function showJobRoute(){ const T=jobTarget(); if(!T) return; gpsTo(T, job.stage==="pickup"?pickTxt(job):dropTxt(job));
    toast("Route back to your "+(job.stage==="pickup"?"pickup":"drop-off")+" · "+fmtD(gps.len)); }
  // phones: a tap folds the banner down to just the package icon (and back), so it does not cover the road
  jobChip.addEventListener("click",()=>{ if(document.body.classList.contains("touch")){ const m=jobChip.classList.toggle("mini"); jobChip.classList.remove("dot"); jobChip.setAttribute("aria-expanded",String(!m)); jobChip.title=m?"Show the job":"Hide the job"; } else showJobRoute(); });
  // AI-CONTEXT(simplified): auto-accept. With no job, a new one (of the brand's job types) starts after a short pause; retried until the city has a route for it
  let autoT=1.2;
  function autoJob(dt){ autoT-=dt; if(autoT>0) return; autoT=2;
    const o=offerFor(pick(BRAND.jobTypes)); if(!o) return; offers=[o]; offersAt=performance.now(); startJob(o); }
  // what you're carrying shows on the bike: the passenger seated behind you, or the brand's delivery box on the rear rack
  let pillion=null;
  function updatePillion(){ const aboard=!!job && job.type==="taxi" && job.stage==="drop" && !!job.mats;
    if(bikeBox) bikeBox.visible=!aboard && (BRAND.service==="delivery" || (!!job && job.type==="parcel"));   // a delivery-only brand always rides with the box; with both services it's on for parcel jobs
    if(pillion && (!aboard || pillion.parent!==car)){ if(pillion.parent) pillion.parent.remove(pillion); pillion=null; }
    if(aboard && !pillion){ pillion=pillionModel(job.mats); car.add(pillion); } }
  function updateJob(dt){
    updatePillion(); updateStoreSign(); if(!job){ autoJob(dt); return; }
    const T=jobTarget(), d=Math.hypot(pos.x-T.x,pos.z-T.z);
    if(job.marker && job.marker.userData.wave) job.marker.userData.wave.rotation.z=Math.sin(performance.now()*0.008)*0.35;
    if(job.stage==="drop") job.tLeft-=dt;
    if(d<(isAve(T.axis,T.line)?9.6:6.5) && Math.abs(speed)<1.2){                     // on an avenue the pickup can be across all four lanes
      if(job.stage==="pickup"){ job.stage="drop"; job.startHealth=health; if(job.marker){ scene.remove(job.marker); job.marker=null; }
        if(job.type==="parcel") job.marker=jobMarker(job.D,"person");   // someone at the house, out front to receive it
        updatePillion(); gpsTo(job.D,dropTxt(job)); toast((job.type==="taxi"?job.name+" hopped on":"Picked up")+" · "+fmtT(job.tLeft)+" to the drop-off"); }
      else { const sc=scoreFor(job), amt=sc.pts; if(typeof roundLog==="function") roundLog(job,sc);
        // one short line: the speed tier is the news (the points already float up)
        earn(amt); stats.jobs++; floatMoney("+"+amt+" pts","#2f8a52");
        toast(sc.label+" +"+amt); endJob(); autoT=2.5; saveGame(); return; } }
    jobChip.hidden=false; document.body.classList.add("hasjob"); document.getElementById("jcIcon").innerHTML=JOB_ICON[job.type];
    if(job.seen!==job.stage){ job.seen=job.stage; if(jobChip.classList.contains("mini")) jobChip.classList.add("dot"); }   // red dot: something changed while folded
    const left=(gps&&gps.kind==="job")?gps.len:d, txt=(job.stage==="pickup"?pickTxt(job):dropTxt(job))+" · "+fmtD(left);
    if(jcTxt.textContent!==txt) jcTxt.textContent=txt;
    const tt=job.stage==="drop"?fmtT(job.tLeft):"≤"+job.pay+" pts"; if(jcTime.textContent!==tt) jcTime.textContent=tt; jcTime.classList.toggle("late",job.stage==="drop"&&job.tLeft<15);
  }


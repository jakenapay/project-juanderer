  // =========================== JOBS (parcel delivery / passenger pickups: which ones are on offer is the brand's service mode) ===========================
  // a delivery goes from a restaurant (pickup: the order waits on the pavement) to a house (drop-off: someone waits out front to receive it)
  const JOB_ICON={parcel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9M7.8 5.5l8.4 4"/></svg>',
    taxi:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.5" r="2.8"/><path d="M6.5 20.5v-3.8a5.5 5.5 0 0 1 11 0v3.8"/></svg>'};
  let job=null, offers=[], offersAt=-1e9;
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
    return out.filter(r=>{ const d=Math.hypot(r.bx-x,r.bz-z); return d>=minD && d<=maxD; }); }
  // a house on a fixed residential block between minD and maxD away, and the kerb in front of it. Random tries, so bounded
  function residenceFrom(x,z,minD,maxD){
    for(let t=0;t<200;t++){ const a=Math.random()*Math.PI*2, d=minD+Math.random()*(maxD-minD), cx=Math.floor((x+Math.cos(a)*d)/CHUNK), cz=Math.floor((z+Math.sin(a)*d)/CHUNK);
      if(!isResidence(cx,cz)) continue;
      const [bx,bz,yaw]=fixedBuilding(cx,cz,RESIDENCE.hz), spot=frontSpot(bx,bz,yaw); if(spot) return spot; }
    return null; }
  // a delivery: picked up at a restaurant near you, dropped off at a house across town
  function deliveryRoute(){ const near=restaurantsNear(pos.x,pos.z,50,190);
    for(let t=0;t<6 && near.length;t++){ const r=near.splice((Math.random()*near.length)|0,1)[0], P=frontSpot(r.bx,r.bz,r.yaw); if(!P) continue;
      const D=residenceFrom(P.x,P.z,260,820); if(D) return {P,D}; }
    return null; }
  const JOB_ON=t=>BRAND.jobTypes.includes(t);                                             // the one gate every job goes through (J panel, 1/2/3, AFK cruise)
  const canCarry=o=>JOB_ON(o.type);
  const capLine=()=>BRAND.service==="delivery"?"small parcels":BRAND.service==="passenger"?"1 passenger at a time":"1 passenger or a small parcel";
  const NAMES=["Ana","Ben","Carla","Dong","Ella","Jun","Mika","Paolo","Rosa","Tess","Lito","Grace","Nico","Bea"];
  const ORDERS=["Burger meal","Chicken meal","Pizza order","Noodle bowl","Rice meal","Milk tea","Pasta","Sandwiches"];
  function offerFor(type){ let P,D;
    if(type==="taxi"){ P=curbSpot(pos.x,pos.z,50,190); if(!P) return null; D=curbSpot(P.x,P.z,260,820); if(!D) return null; }
    else { const R=deliveryRoute(); if(!R) return null; P=R.P; D=R.D; }
    const dist=Math.abs(D.x-P.x)+Math.abs(D.z-P.z), o={type,P,D,dist};
    if(type==="taxi"){ o.party=1; o.name=pick(NAMES); o.label="Passenger · "+o.name; o.pay=Math.round(50+dist*0.18+20); }
    else { o.name=pick(ORDERS); o.label="Parcel · "+o.name; o.pay=Math.round(50+dist*0.18); }
    o.time=Math.round(dist/8.2+30); return o; }
  // up to three offers, only ever of the brand's job types. curbSpot can fail, so a bounded number of tries: an unlucky round is simply offered again (the J panel's button, AFK a few seconds later)
  function makeOffers(){ offers=[]; offersAt=performance.now(); const T=BRAND.jobTypes;
    const want=T.length>1?[T[0],T[1],pick(T)]:[T[0],T[0],T[0]];
    for(const t of want) for(let tries=0;tries<3;tries++){ const o=offerFor(t); if(o){ offers.push(o); break; } } }
  const fmtT=t=>{ const a=Math.abs(Math.round(t)); return (t<0?"−":"")+Math.floor(a/60)+":"+String(a%60).padStart(2,"0"); };
  const fmtD=m=>m<1000?Math.round(m/10)*10+" m":(m/1000).toFixed(1)+" km";
  function renderJobs(){ const box=PANELS.jobs[0], back=box.querySelector(".menu-back"); box.innerHTML=""; box.appendChild(back);
    const h=document.createElement("div"); h.innerHTML='<div class="job-h">Jobs</div><div class="job-sub">Your bike takes '+capLine()+'. Faster and undamaged pays more. · '+stats.jobs+' done · $'+Math.round(stats.earned)+' earned</div>'; box.appendChild(h);
    if(job){ const d=document.createElement("button"); d.className="job"; d.type="button"; d.title="Show the route on the map";
      d.innerHTML=JOB_ICON[job.type]+'<span><b>'+job.label+'</b><small>'+(job.stage==="pickup"?"Go to the pickup":"Drop-off · "+fmtT(job.tLeft)+" left")+' · tap for the route</small></span><span class="pay">$'+job.pay+'</span>';
      d.addEventListener("click",()=>{ showJobRoute(); openPanel(null); }); box.appendChild(d);
      const c=document.createElement("button"); c.className="danger"; c.type="button"; c.textContent="Cancel this job"; c.addEventListener("click",()=>{ endJob(); toast("Job cancelled"); renderJobs(); }); box.appendChild(c); return; }
    if(performance.now()-offersAt>45000 || !offers.length) makeOffers();
    offers.forEach((o,i)=>{ const b=document.createElement("button"); b.className="job"; b.type="button"; b.title="Press "+(i+1);
      b.innerHTML='<kbd class="jk">'+(i+1)+'</kbd>'+JOB_ICON[o.type]+'<span><b>'+o.label+'</b><small>'+fmtD(o.dist)+' · '+fmtT(o.time)+' limit</small></span><span class="pay">$'+o.pay+'</span>';
      b.addEventListener("click",()=>{ startJob(o); openPanel(null); }); box.appendChild(b); });
    if(!offers.length){ const n=document.createElement("div"); n.className="job-sub"; n.textContent="No jobs around here right now. Ride on a bit and try again."; box.appendChild(n); }
    const r=document.createElement("button"); r.className="menu-back"; r.type="button"; r.style.padding="2px"; r.textContent="↻ New offers"; r.addEventListener("click",()=>{ makeOffers(); renderJobs(); }); box.appendChild(r); }
  // what waits on the pavement: "person" (a passenger, or whoever receives the order, waving) or "parcel" (the order, ready at the restaurant)
  function jobMarker(spot,who){ const g=new THREE.Group(); g.position.set(spot.sx,terrainH(spot.sx,spot.sz),spot.sz); g.rotation.y=spot.h; scene.add(g);   // local x runs along the kerb
    if(who==="person"){ const m=pedModel(); scene.remove(m.g); m.g.rotation.y=Math.PI/2+(Math.random()-0.5)*0.6; g.add(m.g); m.arms[0].rotation.x=-2.6; g.userData.wave=m.arms[0]; g.userData.mats=m.mats; }   // the passenger, waving
    else { box(g,0.55,0.4,0.42,0,0.2,0,0xa8794a); box(g,0.56,0.05,0.1,0,0.4,0,0xe8d9b8); }
    return g; }
  const jobTarget=()=>!job?null:job.stage==="pickup"?job.P:job.D;
  const pickTxt=o=>o.type==="taxi"?"Pick up "+o.name:"Collect the "+o.name.toLowerCase()+" at the restaurant";
  const dropTxt=o=>o.type==="taxi"?"Drop "+o.name+" off":"Deliver the "+o.name.toLowerCase()+" to the house";
  function startJob(o){ if(!canCarry(o)){ toast("This job isn't on offer"); return; } endJob(); job=Object.assign({stage:"pickup",tLeft:o.time,startHealth:health},o);
    job.marker=jobMarker(o.P,o.type==="taxi"?"person":"parcel"); job.mats=job.marker.userData.mats||null;
    gpsTo(o.P,pickTxt(o)); toast(o.label+" — "+pickTxt(o).toLowerCase()); }
  function endJob(){ if(!job) return; if(job.marker){ scene.remove(job.marker); } job=null; jobChip.hidden=true; document.body.classList.remove("hasjob"); if(gps&&gps.kind==="job") setGps(null); }
  function showJobRoute(){ const T=jobTarget(); if(!T) return; gpsTo(T, job.stage==="pickup"?pickTxt(job):dropTxt(job));
    toast("Route back to your "+(job.stage==="pickup"?"pickup":"drop-off")+" · "+fmtD(gps.len)); }
  jobChip.addEventListener("click",showJobRoute);
  addEventListener("keydown",e=>{ if(e.repeat || PANELS.jobs[0].hidden) return; const m=/^(?:Digit|Numpad)([1-3])$/.exec(e.code); if(!m) return;   // 1 / 2 / 3 picks a job
    const cards=PANELS.jobs[0].querySelectorAll(".job"), c=cards[+m[1]-1]; if(c && c.tagName==="BUTTON"){ e.preventDefault(); c.click(); } });
  // what you're carrying shows on the bike: the passenger seated behind you, or the brand's delivery box on the rear rack
  let pillion=null;
  function updatePillion(){ const aboard=!!job && job.type==="taxi" && job.stage==="drop" && !!job.mats;
    if(bikeBox) bikeBox.visible=!aboard && (BRAND.service==="delivery" || (!!job && job.type==="parcel"));   // a delivery-only brand always rides with the box; with both services it's on for parcel jobs
    if(pillion && (!aboard || pillion.parent!==car)){ if(pillion.parent) pillion.parent.remove(pillion); pillion=null; }
    if(aboard && !pillion){ pillion=pillionModel(job.mats); car.add(pillion); } }
  function updateJob(dt){
    updatePillion(); if(!job) return;
    const T=jobTarget(), d=Math.hypot(pos.x-T.x,pos.z-T.z);
    if(job.marker && job.marker.userData.wave) job.marker.userData.wave.rotation.z=Math.sin(performance.now()*0.008)*0.35;
    if(job.stage==="drop") job.tLeft-=dt;
    if(d<(isAve(T.axis,T.line)?9.6:6.5) && Math.abs(speed)<1.2){                     // on an avenue the pickup can be across all four lanes
      if(job.stage==="pickup"){ job.stage="drop"; job.startHealth=health; if(job.marker){ scene.remove(job.marker); job.marker=null; }
        if(job.type==="parcel") job.marker=jobMarker(job.D,"person");   // someone at the house, out front to receive it
        updatePillion(); gpsTo(job.D,dropTxt(job)); toast((job.type==="taxi"?job.name+" hopped on":"Picked up")+" · "+fmtT(job.tLeft)+" to the drop-off"); }
      else { const tf=job.tLeft>=0?1+0.3*Math.min(1,job.tLeft/job.time):Math.max(0.5,1+job.tLeft/job.time), df=Math.max(0.4,1-(job.startHealth-health)*1.2), amt=Math.round(job.pay*tf*df);
        earn(amt); stats.jobs++; stats.earned+=amt; floatMoney("+$"+amt,"#2f8a52");
        toast("+$"+amt+" · "+(job.type==="taxi"?"Ride complete":"Delivered")+(job.tLeft<0?" (late)":(tf>1.15?" · speedy bonus":""))+(df<0.95?" · damage deducted":"")); endJob(); saveGame(); return; } }
    jobChip.hidden=false; document.body.classList.add("hasjob"); document.getElementById("jcIcon").innerHTML=JOB_ICON[job.type];
    const left=(gps&&gps.kind==="job")?gps.len:d, txt=(job.stage==="pickup"?pickTxt(job):dropTxt(job))+" · "+fmtD(left);
    if(jcTxt.textContent!==txt) jcTxt.textContent=txt;
    const tt=job.stage==="drop"?fmtT(job.tLeft):"$"+job.pay; if(jcTime.textContent!==tt) jcTime.textContent=tt; jcTime.classList.toggle("late",job.stage==="drop"&&job.tLeft<15);
  }


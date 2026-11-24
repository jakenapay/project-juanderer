  // ---- road-following routing (right-hand traffic): join the right lane, follow the grid, pull off at the lot ----
  function lanePose(axis,line,dir,along){ return axis==="z" ? {x:laneFixed("z",line,dir), z:along, h:yawFor("z",dir)} : {x:along, z:laneFixed("x",line,dir), h:yawFor("x",dir)}; }
  function alongOf(axis,p){ return axis==="z" ? p.z : p.x; }
  function laneStateOnRoad(p){ // if the car sits on a road and points along it, which lane-direction is it driving?
    const Xl=Math.round(p.x/CHUNK)*CHUNK, Zl=Math.round(p.z/CHUNK)*CHUNK, sh=Math.sin(p.h), ch=Math.cos(p.h);
    if(Math.abs(p.x-Xl)<3.3 && Math.abs(ch)>=0.6) return {axis:"z",line:Xl,dir:ch>0?1:-1,along:p.z};
    if(Math.abs(p.z-Zl)<3.3 && Math.abs(sh)>=0.6) return {axis:"x",line:Zl,dir:sh>0?1:-1,along:p.x};
    return null; }
  function junction(axis,line,along){ return axis==="z" ? {X:line,Z:along} : {X:along,Z:line}; }
  // poses for turning at junction J from (a,d) onto (b,e): 7 m before / after the centre, each in its own right lane
  function turnPoses(J,a,d,b,e){ const la=a==="z"?J.X:J.Z, aa=a==="z"?J.Z:J.X, lb=b==="z"?J.X:J.Z, ab=b==="z"?J.Z:J.X;
    return [lanePose(a,la,d,aa-d*7), lanePose(b,lb,e,ab+e*7)]; }
  // drive a roundabout: approach in lane, join the ring (turning right), circle counter-clockwise, leave at the exit (turning right)
  const RING_R=9;
  function ringTan(J,a){ return {x:J.X+Math.cos(a)*RING_R, z:J.Z+Math.sin(a)*RING_R, h:Math.atan2(Math.sin(a),-Math.cos(a))}; }
  function ringPoses(J,a,d,b,e){
    const la=a==="z"?J.X:J.Z, aa=a==="z"?J.Z:J.X, lb=b==="z"?J.X:J.Z, ab=b==="z"?J.Z:J.X;
    const inP=lanePose(a,la,d,aa-d*15), outP=lanePose(b,lb,e,ab+e*15);
    const aIn=Math.atan2(inP.z-J.Z,inP.x-J.X), aOut=Math.atan2(outP.z-J.Z,outP.x-J.X);
    const a0=aIn-0.45, a1=aOut+0.45; let sweep=((a0-a1)%TAU+TAU)%TAU; if(sweep<0.3) sweep+=TAU;   // angle decreases going round
    const P=[inP]; for(let t=0;t<=sweep+1e-6;t+=Math.min(0.5,sweep/Math.max(1,Math.ceil(sweep/0.5)))) P.push(ringTan(J,a0-t));
    P.push(ringTan(J,a1), outP); return P; }
  // shortest legal route over the street grid from a lane state to any exit point E; returns the pose chain
  function gridRoute(st,exits,firstTurnOK){
    const heap=new Heap(), best=new Map(), H0=junction(st.axis,st.line,nextIntAhead(st.along,st.dir));
    let bestTot=1e9, bestEnd=null;
    // an exit on the current stretch, straight ahead
    for(const E of exits) if(E.axis===st.axis && E.line===st.line && E.dir===st.dir){ const d=st.dir*(E.along-st.along), dj=st.dir*(alongOf(st.axis,{x:H0.X,z:H0.Z})-E.along);
      if(d>=6 && dj>2 && d+E.extra<bestTot){ bestTot=d+E.extra; bestEnd={E,chain:null}; } }
    const c0=st.dir*(alongOf(st.axis,{x:H0.X,z:H0.Z})-st.along);
    const depart=(J,axIn,dIn,cost,parent,allowTurn)=>{ const ra=isRoundabout(J.X,J.Z);
      const opts=[[axIn,dIn],[axIn==="z"?"x":"z",1],[axIn==="z"?"x":"z",-1]]; if(ra) opts.push([axIn,-dIn]);   // a roundabout also lets you turn round
      for(const [ax,dr] of opts){
        if((ax!==axIn || dr!==dIn) && !allowTurn) continue;
        let p=0; if(ra) p=8+(dr===-dIn&&ax===axIn?14:0);                                                    // ring travel
        else if(ax!==axIn){ const turn=wrapA(yawFor(ax,dr)-yawFor(axIn,dIn)); p = turn<0 ? 3 : 6; }        // right turns are cheaper than left
        const k=J.X+","+J.Z+","+ax+","+dr, c=cost+p; if((best.get(k)??1e9)<=c) continue; best.set(k,c);
        heap.push({J,ax,dr,c,parent,axIn,dIn},c); } };
    depart(H0,st.axis,st.dir,c0,null,firstTurnOK);
    for(let it=0; heap.a.length && it<4000; it++){
      const D=heap.pop(); if(D.c>=bestTot) break;
      if(Math.abs(D.J.X-H0.X)>6*CHUNK || Math.abs(D.J.Z-H0.Z)>6*CHUNK) continue;
      const line=D.ax==="z"?D.J.X:D.J.Z, a0=D.ax==="z"?D.J.Z:D.J.X;
      for(const E of exits) if(E.axis===D.ax && E.line===line && E.dir===D.dr){ const d=D.dr*(E.along-a0);   // exit somewhere on this stretch
        if(d>=9 && d<=CHUNK-6 && D.c+d+E.extra<bestTot){ bestTot=D.c+d+E.extra; bestEnd={E,chain:D}; } }
      const a1=a0+D.dr*CHUNK, J2=D.ax==="z"?{X:D.J.X,Z:a1}:{X:a1,Z:D.J.Z};
      depart(J2,D.ax,D.dr,D.c+CHUNK,D,true);
    }
    if(!bestEnd) return null;
    const ds=[]; for(let q=bestEnd.chain;q;q=q.parent) ds.unshift(q);
    const poses=[]; for(const D of ds){ if(isRoundabout(D.J.X,D.J.Z)) poses.push(...ringPoses(D.J,D.axIn,D.dIn,D.ax,D.dr)); else if(D.ax!==D.axIn) poses.push(...turnPoses(D.J,D.axIn,D.dIn,D.ax,D.dr)); }
    poses.push(lanePose(bestEnd.E.axis,bestEnd.E.line,bestEnd.E.dir,bestEnd.E.along));
    return {poses,E:bestEnd.E,cost:bestTot};
  }
  const TURN_R=AP_R;   // junction turns: the tightest curve hugs the inside kerb least on these 6 m streets
  function chainPts(from,poses,out){ let a=from; for(const b of poses){ const c=dubins(a,b,TURN_R)[0]; if(!c) return null; const i0=out.length; sampleSegs(a,c.segs,TURN_R,1,AP_DS,out); for(let i=i0;i<out.length;i++) out[i].grid=true; a=b; } return out; }
  // where to leave the road for this bay: lane points on the bay's block edges, 9–14 m before a finishing move, with a clear pull-off
  function pathLen(P){ let s=0; for(let i=1;i<P.length;i++) s+=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z); return s; }
  function localPlan(start,fins,obs,budget){ // inside a lot: quick forward curve, else the forward/reverse search
    const combos=[]; for(const f of fins) for(const d of dubins(start,f.S,AP_R)) combos.push({f,d,len:d.len+f.len}); combos.sort((a,b)=>a.len-b.len);
    for(const c of combos.slice(0,120)){ const pts=sampleSegs(start,c.d.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0.8)) continue; for(const pt of c.f.parts) partPts(pt,pts); if(longestReverse(pts)<=MAX_REVERSE) return pts; }
    return searchPlan(start,fins,obs,budget);
  }
  function exitsFor(slot,fins,obs){
    const X0=Math.floor(slot.x/CHUNK)*CHUNK, Z0=Math.floor(slot.z/CHUNK)*CHUNK, out=[];
    if(slot.lot && slot.lot.drives.length){                     // lot with driveways: road → driveway → aisle → bay
      for(const dv of slot.lot.drives){
        const inside=localPlan(dv.D1,fins,obs,110); if(!inside) continue;
        for(const dir of [1,-1]) for(const lead of [8,11]){
          const E=lanePose(dv.axis,dv.line,dir,dv.along-dir*lead), c=dubins(E,dv.D1,AP_R)[0]; if(!c || c.len>lead+14) continue;
          const pts=sampleSegs(E,c.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0)) continue;
          pts.push(...inside.slice(1)); out.push({axis:dv.axis,line:dv.line,dir,along:dv.along-dir*lead,conn:pts,extra:pathLen(pts),full:true}); } }
      if(out.length) return out;
    }
    const roads=[["z",X0],["z",X0+CHUNK],["x",Z0],["x",Z0+CHUNK]];
    for(const f of fins.slice().sort((p,q)=>p.len-q.len).slice(0,14)) for(const [ax,line] of roads){
      const off=ax==="z"?Math.abs(f.S.x-line):Math.abs(f.S.z-line); if(off>24) continue;
      for(const dir of [1,-1]) for(const lead of [9,13]){
        const along=alongOf(ax,f.S)-dir*lead, nj=Math.round(along/CHUNK)*CHUNK, jx=ax==="z"?line:nj, jz=ax==="z"?nj:line;
        if(Math.abs(along-nj)<(isRoundabout(jx,jz)?17:9)) continue;                                                  // not inside a junction / roundabout
        const E=lanePose(ax,line,dir,along), c=dubins(E,f.S,AP_R)[0]; if(!c || c.len>lead+off+14) continue;          // a sensible pull-off, no loops
        const pts=sampleSegs(E,c.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0)) continue;
        out.push({axis:ax,line,dir,along,f,conn:pts,extra:c.len+f.len});
      } }
    return out;
  }
  function roadPlan(start,slot,fins){
    const span=110, obs=gatherObs(Math.min(start.x,slot.x)-span,Math.min(start.z,slot.z)-span,Math.max(start.x,slot.x)+span,Math.max(start.z,slot.z)+span);
    const exits=exitsFor(slot,fins,gatherObs(slot.x-32,slot.z-32,slot.x+32,slot.z+32)); if(!exits.length) return null;
    const finish=(pts,E)=>{ pts.push(...E.conn.slice(1)); if(!E.full) for(const pt of E.f.parts) partPts(pt,pts); return pts; };
    let st=laneStateOnRoad(start);
    if(st){                                                                  // already on a road: merge into the right lane just ahead
      const lat=Math.abs((st.axis==="z"?start.x:start.z)-(st.axis==="z"?lanePose(st.axis,st.line,st.dir,0).x:lanePose(st.axis,st.line,st.dir,0).z));
      const ahead=Math.max(6,4*lat+4), P0=lanePose(st.axis,st.line,st.dir,st.along+st.dir*ahead), H=nextIntAhead(st.along,st.dir);   // merge gently into the right lane
      const build=(firstTurn)=>{ const r=gridRoute({...st,along:st.along+st.dir*ahead}, exits, firstTurn); if(!r) return null;
        const keep=[]; let prev=start; for(const q of [P0,...r.poses]){ if((q.x-prev.x)*Math.sin(prev.h)+(q.z-prev.z)*Math.cos(prev.h)<2.5) continue; keep.push(q); prev=q; }   // never double back
        if(!keep.length) return null; const pts=[{x:start.x,z:start.z,h:start.h,dir:1,k:0}];
        const m=dubins(start,keep[0],AP_R)[0]; if(!m) return null; sampleSegs(start,m.segs,AP_R,1,AP_DS,pts);
        if(!chainPts(keep[0],keep.slice(1),pts)) return null; finish(pts,r.E);
        return pathClear(pts,obs,0.8) ? pts : null; };
      const A=build(true), B=build(false);
      let best=A&&B ? (pathLen(A)<=pathLen(B)?A:B) : (A||B);
      // bay behind you? a quick three-point turn in the road usually beats looping the block
      const back=[]; for(const k of [3,6,9]){ const al=st.along+st.dir*k, r=gridRoute({axis:st.axis,line:st.line,dir:-st.dir,along:al},exits,true); if(r) back.push({S:lanePose(st.axis,st.line,-st.dir,al),parts:[],len:0,r,cost:r.cost}); }
      back.sort((a,b)=>a.cost-b.cost);
      if(back.length && (!best || back[0].cost+16 < pathLen(best))){
        const lk=gatherObs(start.x-25,start.z-25,start.x+25,start.z+25), on=searchPlan(start,back.slice(0,3),lk,120,true);
        if(on && longestReverse(on)<7){ const c=on.fin, pts=on; if(chainPts(c.S,c.r.poses,pts)){ finish(pts,c.r.E); if(pathClear(pts,obs,0.8) && (!best || pathLen(pts)+6<pathLen(best))) best=pts; } }
      }
      return best;
    }
    // parked in a lot with driveways: back out if needed, drive to a driveway, turn onto the road
    const rec=chunks.get(Math.floor(start.x/CHUNK)+","+Math.floor(start.z/CHUNK)), lotS=rec&&rec.slots.find(q=>q.lot)?.lot;
    if(lotS && lotS.drives.length){
      const lo2=gatherObs(start.x-40,start.z-40,start.x+40,start.z+40), dc=[];
      for(const dv of lotS.drives){ const D1o={x:dv.D1.x,z:dv.D1.z,h:dv.D1.h+Math.PI}; let bestC=null;
        for(const dir of [1,-1]) for(const lead of [7,10]){ const Ln=lanePose(dv.axis,dv.line,dir,dv.along+dir*lead), c=dubins(D1o,Ln,AP_R)[0]; if(!c||c.len>lead+14) continue;
          const pre=sampleSegs(D1o,c.segs,AP_R,1,AP_DS); if(!pathClear(pre,lo2,0)) continue;
          const r=gridRoute({axis:dv.axis,line:dv.line,dir,along:dv.along+dir*lead},exits,true); if(!r) continue;
          const cost=r.cost+c.len; if(!bestC||cost<bestC.cost) bestC={S:D1o,parts:[],len:0,pre,Ln,r,cost}; }
        if(bestC) dc.push(bestC); }
      dc.sort((a,b)=>a.cost-b.cost);
      for(const c of dc){ const on=searchPlan(start,[c],lo2,160); if(!on) continue; const pts=on; pts.push(...c.pre.slice(1)); if(!chainPts(c.Ln,c.r.poses,pts)) continue; finish(pts,c.r.E); return pts; }
    }
    // parked / off-road: get onto a lane of this block first (backing out if needed), choosing entries that lead toward the bay
    const X0=Math.floor(start.x/CHUNK)*CHUNK, Z0=Math.floor(start.z/CHUNK)*CHUNK, cands=[];
    for(const [ax,line] of [["z",X0],["z",X0+CHUNK],["x",Z0],["x",Z0+CHUNK]]) for(const dir of [1,-1]){
      const lo=(ax==="z"?Z0:X0)+11, hi=lo+CHUNK-22;
      for(let al=lo; al<=hi; al+=6){ const r=gridRoute({axis:ax,line,dir,along:al},exits,true); if(r) cands.push({S:lanePose(ax,line,dir,al),parts:[],len:0,st:{axis:ax,line,dir,along:al},r,cost:r.cost+Math.hypot(start.x-(ax==="z"?line:al),start.z-(ax==="z"?al:line))}); } }
    if(!cands.length) return null;
    cands.sort((a,b)=>a.cost-b.cost); const pick=cands.slice(0,8);
    const lo=gatherObs(start.x-40,start.z-40,start.x+40,start.z+40), on=searchPlan(start,pick,lo); if(!on) return null;
    const c=on.fin, pts=on; if(!chainPts(c.S,c.r.poses,pts)) return null; finish(pts,c.r.E);
    return pts;
  }
  // ---- direct manoeuvre for nearby bays: turn straight in (crossing the road if needed), backing up / three-point turning at the start if that's quicker ----
  const blkOf=(x,z)=>Math.floor(x/CHUNK)+","+Math.floor(z/CHUNK);
  function sensible(P,start,slot){ // stays within your block, the bay's block and the road between; no driving down the wrong side
    if(!P || longestReverse(P)>MAX_REVERSE) return false;
    const okB=new Set(); for(const q of [start,slot]) for(const ox of [-4,0,4]) for(const oz of [-4,0,4]) okB.add(blkOf(q.x+ox,q.z+oz)); let wrong=0, stray=0;
    for(let i=1;i<P.length;i++){ const q=P[i], l=Math.hypot(q.x-P[i-1].x,q.z-P[i-1].z);
      const X=Math.round(q.x/CHUNK)*CHUNK, Z=Math.round(q.z/CHUNK)*CHUNK, onV=Math.abs(q.x-X)<3.2, onH=Math.abs(q.z-Z)<3.2;
      if(!onV && !onH){ if(!okB.has(blkOf(q.x,q.z))) stray+=l; continue; }
      if(onV&&onH) continue;
      const fw=q.dir>0?1:-1;   // which way the car is actually travelling
      if(onV && Math.abs(Math.cos(q.h))>0.8 && (q.x-X)*Math.cos(q.h)*fw>0.4) wrong+=l;
      if(onH && Math.abs(Math.sin(q.h))>0.8 && (q.z-Z)*Math.sin(q.h)*fw<-0.4) wrong+=l; }
    return wrong<=8 && stray<=3;
  }
  function directPlan(start,slot,fins){
    const d=Math.hypot(slot.x-start.x,slot.z-start.z); if(d>34) return null;
    const obs=gatherObs(Math.min(start.x,slot.x)-26,Math.min(start.z,slot.z)-26,Math.max(start.x,slot.x)+26,Math.max(start.z,slot.z)+26);
    let best=null;
    const combos=[]; for(const f of fins) for(const c of dubins(start,f.S,AP_R)) combos.push({f,c,len:c.len+f.len}); combos.sort((a,b)=>a.len-b.len);
    for(const k of combos.slice(0,90)){ const pts=sampleSegs(start,k.c.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0.8)) continue; for(const pt of k.f.parts) partPts(pt,pts); if(sensible(pts,start,slot)){ best=pts; break; } }
    const s=searchPlan(start,fins,obs,Math.hypot(slot.x-start.x,slot.z-start.z)<25?260:140,true);                   // with a back-up / three-point turn allowed at the start
    if(sensible(s,start,slot) && (!best || pathLen(s)<pathLen(best))) best=s;
    return best;
  }
  function planMode(slot,mode){
    const start={x:pos.x,z:pos.z,h:heading}, x0=Math.min(start.x,slot.x), x1=Math.max(start.x,slot.x), z0=Math.min(start.z,slot.z), z1=Math.max(start.z,slot.z);
    const obs=gatherObs(x0-30,z0-30,x1+30,z1+30);
    const fins=buildFins(slot,mode).filter(f=>{ const pts=[]; for(const pt of f.parts) partPts(pt,pts); f.pts=pts; return pathClear(pts,obs,0); });
    if(!fins.length) return null;
    const sameBlock = Math.floor(start.x/CHUNK)===Math.floor(slot.x/CHUNK) && Math.floor(start.z/CHUNK)===Math.floor(slot.z/CHUNK) && !laneStateOnRoad(start);
    if(!sameBlock){                                                         // nearby? just manoeuvre in; otherwise drive there on the roads
      const dp=directPlan(start,slot,fins), r=roadPlan(start,slot,fins);
      if(dp && (!r || pathLen(dp)<=pathLen(r)*0.95)) return dp;
      if(r) return r; }
    // inside the same lot (or right beside the bay): manoeuvre locally
    if(!sameBlock && Math.hypot(start.x-slot.x,start.z-slot.z)>16) return null;
    const combos=[]; for(const f of fins) for(const d of dubins(start,f.S,AP_R)) combos.push({f,d,len:d.len+f.len}); combos.sort((a,b)=>a.len-b.len);
    for(const c of combos.slice(0,120)){ const pts=sampleSegs(start,c.d.segs,AP_R,1,AP_DS); if(!pathClear(pts,obs,0.8)) continue; for(const pt of c.f.parts) partPts(pt,pts); if(longestReverse(pts)<=MAX_REVERSE) return pts; }
    return searchPlan(start,fins,obs);
  }
  function modesFor(slot){ return slot.kind==="parallel" ? ["parallel"] : ["nose","reverse"]; }
  function planToSlot(slot){ return withPlayerR(()=>{ for(const m of modesFor(slot)){ const p=planMode(slot,m); if(p) return p; } return null; }); }


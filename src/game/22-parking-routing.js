  // ---- lanes and the "is this manoeuvre sensible" check used by NPC parking ----
  function lanePose(axis,line,dir,along){ return axis==="z" ? {x:laneFixed("z",line,dir), z:along, h:yawFor("z",dir)} : {x:along, z:laneFixed("x",line,dir), h:yawFor("x",dir)}; }
  const RING_R=9;   // roundabout ring radius (NPC traffic drives round it)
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

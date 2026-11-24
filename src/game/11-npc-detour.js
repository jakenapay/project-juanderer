  // ---- off-road detour: when properly boxed in, drive around the blockage on the shoulder and rejoin the route ----
  function startDetour(n,B){
    const bp = B==="player"?pos:(B&&B.mesh?B.mesh.position:null);
    let goal;
    if(n.state==="drive"){
      const along = bp ? n.dir*((n.axis==="z"?bp.z:bp.x)-n.mov) : 5;
      goal={axis:n.axis,line:n.line,dir:n.dir,mov:n.mov+n.dir*(Math.max(along,3)+12)};
    } else if(n.state==="turn"){
      const e=n.exit, along = bp ? e.dir*((e.axis==="z"?bp.z:bp.x)-e.mov) : 0;
      goal={axis:e.axis,line:e.line,dir:e.dir,mov:e.mov+e.dir*(Math.max(along,0)+12)};
    } else return false;
    const gx = goal.axis==="z" ? laneFixed("z",goal.line,goal.dir) : goal.mov;
    const gz = goal.axis==="z" ? goal.mov : laneFixed("x",goal.line,goal.dir);
    const gy=yawFor(goal.axis,goal.dir), gfx=Math.sin(gy), gfz=Math.cos(gy);
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), rX=-Math.cos(n.yaw), rZ=Math.sin(n.yaw);   // my forward / my right
    const sideS = bp && ((n.lx-bp.x)*rX+(n.lz-bp.z)*rZ) < -0.8 ? -1 : 1;                      // already out to its left? keep going that side
    const ref = bp ? [bp.x,bp.z] : [n.lx+fx*5, n.lz+fz*5], OFF=3.3*sideS;                      // swing out to the shoulder
    const w1=[ref[0]+rX*OFF-fx*1.5, ref[1]+rZ*OFF-fz*1.5], w2=[ref[0]+rX*OFF+fx*3.5, ref[1]+rZ*OFF+fz*3.5];
    const wps=[]; if((w1[0]-n.lx)*fx+(w1[1]-n.lz)*fz > 1) wps.push(w1);                         // skip a point that's already behind
    wps.push(w2, [gx-gfx*5, gz-gfz*5], [gx,gz]);
    Object.assign(n,{wps,wpi:0,goal,state:"free",freeT:0,mode:"normal",latT:0,latP:0,lat:0,latYaw:0,vel:Math.min(n.vel,1)});
    return true;
  }
  function finishFree(n){
    const g=n.goal; Object.assign(n,{state:"drive",axis:g.axis,line:g.line,dir:g.dir,mov:g.mov,tries:0,stuckT:0,ghostT:1.5,ln:0,lp:0,lpv:0,lcYaw:0});
    n.nextInt=nextIntAhead(n.mov,n.dir); n.decided = n.dir*(n.nextInt-n.mov) < LEAD+1;          // too close to the next junction to turn → go straight
    setDrivePos(n);
  }
  function freeNPC(n,dt){ // steer like a car toward each waypoint (no sliding), stop for the player
    n.freeT+=dt; n.holding=false;
    const wp=n.wps[n.wpi], dx=wp[0]-n.lx, dz=wp[1]-n.lz, d=Math.hypot(dx,dz);
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), rx=pos.x-n.lx, rz=pos.z-n.lz, f=rx*fx+rz*fz, sd=Math.abs(rx*fz-rz*fx);
    const tgtV = (f>0 && f<4.2 && sd<npcHW(n)+CAR_HW+0.15) ? 0 : (f>0 && f<9 && sd<3.2 ? 2.2 : 4);   // edge past your car slowly
    n.vel += (tgtV-n.vel)*Math.min(1,dt*(tgtV<n.vel?8:2));
    const step=n.vel*dt, diff=wrapA(Math.atan2(dx,dz)-n.yaw), maxT=step/3.6;                      // ~3.6 m turning circle
    const h=n.yaw+Math.max(-maxT,Math.min(maxT,diff));
    setPose(n, n.lx+Math.sin(h)*step, n.lz+Math.cos(h)*step, h);
    for(const b of n.brake) b.visible = tgtV<n.vel-0.05 || n.vel<0.4; for(const r of n.rev) r.visible=false;
    if(d<1.8 && ++n.wpi>=n.wps.length) finishFree(n);
    else if(n.freeT>14 && (Math.hypot(pos.x-n.lx,pos.z-n.lz)>7 || n.freeT>40)){ finishFree(n); if(Math.hypot(n.ox,n.oz)>3){ n.ox=n.oz=0; n.oyaw=0; } }   // safety net (never slides through your car)
  }

  function recover(n){ // the car has been genuinely stuck for a while — work out how to get going again
    const b=n.blocker; n.stuckT=0;
    if(n.state==="drive" && isAve(n.axis,n.line) && n.lp===n.ln){ const t=1-(n.ln||0); if(!(t===1 && closeAhead(n.axis,n.line,n.dir,n.mov)<14) && laneFree(n,t)){   // avenue: just change lanes
        const g=aheadGap(n), room=Math.max(0,rearGap(n)-STOPGAP); n.blocker=b; n.latT=0; if(n.mode==="pass") n.mode="normal";
        if(g<4.8 && room>0.8){ startReverse(n,3.2,"lane",clamp(5.4-g,0.6,room)); return; }               // too close to swing out → back up first
        n.ln=t; n.lcS=clamp((g-1.6)/0.72,4.5,10); return; } }
    n.tries=(n.tries||0)+1;
    if(n.tries>=5){ n.ghostT=3.5; n.tries=0; return; }                         // nothing else worked: squeeze past
    if(n.state==="drive" && isAve(n.axis,n.line) && n.lp!==n.ln && n.tries<3 && rearGap(n)>1.5){ n.lcS=6; startReverse(n,3.2,"normal",Math.min(rearGap(n)-STOPGAP,2.5)); return; }   // half way across: back up a touch, then finish the lane change
    if(n.mode==="pass" && n.tries<3 && rearGap(n)>1.5){ const room=Math.max(0,rearGap(n)-STOPGAP); startReverse(n,3.2,"pass",Math.min(room,3)); return; }   // half way out: back up a little more and finish pulling round
    if(n.tries>=2){ const g=aheadGap(n), room=Math.max(0,rearGap(n)-STOPGAP); n.blocker=b;
      if(g<4 && room>1){ n.passBlk=b; startReverse(n,3.2,"detour",clamp(5.5-g,0.8,room)); return; }   // make room to swing out first
      if(startDetour(n,b)) return; }                                            // second time stuck: go off-road around it
    if(b && b!=="player" && (b.blocker===n || b.stuckT>1.2)){                   // nose-to-nose deadlock
      if(n.id<b.id){ n.prioOver=b; n.prioT=4; }                                  // this one gets right of way…
      else if(rearGap(n)>1.5) startReverse(n,1.6,"normal");                      // …the other backs out of its path
      else startDetour(n,b);                                                     // …or, boxed in behind, drives around it
      return;
    }
    if(b==="player" && !n.honked && Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z)<30){ honk(0.05); n.honked=true; }
    if(rearGap(n)<1.5 && startDetour(n,b)) return;                              // no room to back up → straight to the shoulder
    { const g=aheadGap(n), room=Math.max(0,rearGap(n)-STOPGAP), need=clamp(6.2-g,0.6,room);   // back off enough to swing out without touching it
      n.passBlk=b; startReverse(n,need>0.6?3.2:0.8, n.state==="drive"?"pass":"normal", need); }
  }

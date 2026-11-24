  // ---- smarter junctions ----
  // (1) while turning, look along the actual curve (not a straight ray), so cars waiting beside the arc don't freeze a turn;
  //     between two turning cars the one further round goes first
  function bezAt(n,t){ const u=1-t; return [u*u*n.p0[0]+2*u*t*n.p1[0]+t*t*n.p2[0], u*u*n.p0[1]+2*u*t*n.p1[1]+t*t*n.p2[1]]; }
  function turnGap(n){ n.blocker=null; let best=Infinity; const K=12, rem=(1-n.tpar)*n.tlen, pts=[];
    for(let j=1;j<=K;j++){ const t=n.tpar+(1-n.tpar)*j/K; pts.push([...bezAt(n,t), rem*j/K]); }
    const ex=n.exit, ex0=ex.axis==="z"?0:ex.dir, ez0=ex.axis==="z"?ex.dir:0;
    for(let k=1;k<=8;k++) pts.push([n.p2[0]+ex0*k, n.p2[1]+ez0*k, rem+k]);
    const myHL=n.hl||2.1;
    const test=(x,z,yaw,hl,who)=>{ const fx=Math.sin(yaw), fz=Math.cos(yaw);
      for(const [px,pz,sAl] of pts){ if(sAl-myHL>=best) break;
        const rx=px-x, rz=pz-z, al=Math.max(-hl,Math.min(hl,rx*fx+rz*fz)), dx=rx-fx*al, dz=rz-fz*al;   // distance to the other car's centreline
        if(dx*dx+dz*dz<1.7*1.7){ best=Math.max(0,sAl-myHL-0.6); n.blocker=who; break; } } };
    if(!n.isPlayer) test(pos.x,pos.z,heading,CAR_HL,"player");
    for(const o of npcs){ if(o===n || (n.ghostT>0)) continue; if(o.state==="parked") continue;
      if(o.state==="turn" && o.cx===undefined && o.p1 && o.tpar>n.tpar+0.05 && Math.hypot(o.p1[0]-n.p1[0],o.p1[1]-n.p1[1])<30) { /* it's further round: it may block us */ }
      else if(o.state==="turn" && o.tpar<n.tpar-0.05 && Math.hypot(o.mesh.position.x-n.mesh.position.x,o.mesh.position.z-n.mesh.position.z)<14) continue;   // we're further round → it waits for us
      const q=o.mesh.position; test(q.x,q.z,o.vyaw===undefined?o.yaw:o.vyaw,(o.hl||2.1)-0.2,o); }
    for(const q of peds){ if(q.state!=="cross" && q.state!=="down") continue; for(const [px,pz,sAl] of pts){ if(sAl>12) break; if(Math.hypot(q.x-px,q.z-pz)<1.3){ best=Math.min(best,Math.max(0,sAl-myHL-0.6)); n.blocker="ped"; break; } } }
    for(const ev of roadEvents) for(const pp of ev.pts) for(const [px,pz,sAl] of pts){ if(Math.hypot(pp.x-px,pp.z-pz)<1.6){ if(sAl-myHL<best){ best=Math.max(0,sAl-myHL-0.6); n.blocker=ev; } break; } }
    return best; }
  // (2) don't block the box: only enter a junction if there's room to clear it on the other side
  function exitClear(n,pl,Xc,Zc){ let ax=n.axis, line=n.line, dir=n.dir, ln=n.ln||0;
    if(pl==="right"||pl==="left"){ if(n.axis==="z"){ ax="x"; line=Zc; dir=n.dir>0?(pl==="right"?1:-1):(pl==="right"?-1:1); } else { ax="z"; line=Xc; dir=n.dir>0?(pl==="right"?-1:1):(pl==="right"?1:-1); }
      ln=(pl==="left" && isAve(ax,line))?1:0; }                                   // (code "left" = the driver's right → kerb lane)
    const c=ax==="z"?Zc:Xc, cw=ax==="z"?hwRow(Zc):hwCol(Xc), edge=c+dir*(cw+0.3), lc=laneCoord(ax,line,dir,ln), need=(n.hl||2.1)*2+2.5;
    const blocks=(x,z,v,hl)=>{ const lat=ax==="z"?x:z, al=ax==="z"?z:x, d=dir*(al-edge); return Math.abs(lat-lc)<1.5 && d>-1.5 && d-hl<need && v<2.5; };
    if(!n.isPlayer && blocks(pos.x,pos.z,Math.abs(speed),CAR_HL)) return false;
    for(const o of npcs){ if(o===n) continue; const q=o.mesh.position; if(blocks(q.x,q.z,o.vel||0,o.hl||2.1)) return false; }
    return true; }
  function distToJunction(o,Xc,Zc){ // how far a driving car is from junction (Xc,Zc) along its road, or null if not headed there
    if(o.state!=="drive") return null;
    if(o.axis==="z" && o.line===Xc && o.nextInt===Zc) return o.dir*(o.nextInt-o.mov);
    if(o.axis==="x" && o.line===Zc && o.nextInt===Xc) return o.dir*(o.nextInt-o.mov);
    return null;
  }
  // NOTE: (a^b) is a signed int in JS — the >>>0 keeps it unsigned so the % checks are true percentages
  const isRiverRow=cz=>(((cz%9)+9)%9)===4, isRailRow=cz=>!isRiverRow(cz)&&(((cz%13)+13)%13)===9, isHighwayCol=cx=>(((cx%11)+11)%11)===6, specialRow=cz=>isRiverRow(cz)||isRailRow(cz);
  function isRoundabout(X,Z){ const cx=X/CHUNK, cz=Z/CHUNK; if(!Number.isInteger(cx)||!Number.isInteger(cz)||(cx===0&&cz===0)) return false; if(isRiverRow(cz)||isRiverRow(cz-1)||isHighwayCol(cx)||isAveCol(cx)||isAveRow(cz)) return false; return (((hash2(cx*7+1,cz*7+3)^SEED)>>>0)%100)<2; }
  const GAS_PCT=9;

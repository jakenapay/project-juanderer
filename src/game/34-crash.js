  // =========================== CRASHES ===========================
  // A hard hit knocks a traffic car out of traffic for good: it becomes a "wreck" with its own momentum, spin and (on big hits)
  // a hop and roll, slides to a stop against the world, sits with its hazards on, then fades away (normal traffic refills).
  // Your car gets the other half of the impulse: a shove, a spin if hit off-centre, a jolt, camera shake, debris and a crunch.
  const CRASH_MIN=5.5;   // m/s closing speed (~20 km/h) before a bump becomes a crash
  const crash={spin:0, shake:0, joltT:9, joltA:0, joltS:1, hopY:0, hopV:0};
  const carMass=t=>({moto:0.35,taho:0.5,buggy:0.8,sports:1,civic:1,hilux:1.3,fortuner:1.5,hiace:1.6,icecream:1.8,jeep:2,truck:2.6,garbage:3,bus:3.2})[t]||1.2;
  const npcMass=n=>n.two?0.3:n.bus?3.2:n.truck?2.6:n.jeep?2:n.police?1.4:1.2;
  function npcVel(n){ if(n.state==="wreck") return [n.wvx,n.wvz]; const v=n.vel||0; return [Math.sin(n.yaw)*v, Math.cos(n.yaw)*v]; }

  // the player's car just got pushed out of NPC n by (pushX,pushZ); pvx/pvz = the player's velocity before the hit
  // returns the player's velocity change + spin, or null for a gentle bump (the old behaviour handles those)
  function crashNPC(n,pushX,pushZ,pvx,pvz){
    const L=Math.hypot(pushX,pushZ); if(L<1e-5 || (n.crashCool||0)>0) return null;
    const nx=pushX/L, nz=pushZ/L, [ovx,ovz]=npcVel(n);                        // normal points from the NPC to you
    const closing=-(pvx-ovx)*nx-(pvz-ovz)*nz;
    if(closing<CRASH_MIN){ if(n.state==="wreck" && closing>0.3){ const k=closing*carMass(currentCar)/(carMass(currentCar)+npcMass(n)); n.wvx-=nx*k; n.wvz-=nz*k; }   // nudging a wreck shoves it along
      return null; }
    n.crashCool=0.35;
    const m1=carMass(currentCar), m2=npcMass(n), J=(1+0.25)*closing/(1/m1+1/m2);
    const m=n.mesh.position, cx=(pos.x+m.x)/2, cz=(pos.z+m.z)/2;               // contact: roughly between the two
    crashFx(cx,(n.two?0.7:0.9),cz,-nx,-nz,closing);
    // you: shoved back along the normal, spun by the off-centre part of the blow
    const dvx=J/m1*nx, dvz=J/m1*nz, rx=cx-pos.x, rz=cz-pos.z;
    const out={dvx,dvz,spin:clamp((rx*dvz-rz*dvx)*0.55,-3.2,3.2),closing,heavy:m2>m1*1.6};
    { const was=n.state;
      if(n.state!=="wreck") wreckStart(n);
      const ax=J/m2*(-nx), az=J/m2*(-nz); n.wvx+=ax; n.wvz+=az;
      const ex=cx-m.x, ez=cz-m.z; n.wspin=clamp(n.wspin+(ex*az-ez*ax)*(n.two?0.9:0.4),n.two?-6:-4,n.two?6:4);
      const big=closing>13 && m2<=m1*1.3;                                     // a big hit on a car no heavier than yours: it gets thrown
      const pSpd=Math.hypot(pvx,pvz);
      if(n.police && pSpd>=POL_FLIP && m1>=0.8 && !n.wFlip){                 // ram a patrol car at 80 km/h+: up, over, and onto its roof
        const vy=Math.min(6.2,4.2+(pSpd-POL_FLIP)*0.18), T=2*vy/19.6; n.wFlip=true; n.wRecover=false; n.wvy=Math.max(n.wvy,vy); n.wrollV=(ex*az-ez*ax>=0?1:-1)*Math.PI/T; }
      else if(big && !n.police){ n.wvy=Math.max(n.wvy,Math.min(6.5,2+(closing-13)*0.32)); n.wrollV+=(Math.random()<0.5?-1:1)*Math.min(7,2+(closing-13)*0.45); }
      else if(n.two) n.wrollV+=(Math.random()<0.5?-1:1)*2.2;                 // bikes go over
      if(n.police && was!=="wreck") policeWrecked(n,was);                     // a patrol car reacts like any car — and its chase ends
      if(n.police && was!=="wreck") fine(150,"Rammed a police car");          // another patrol car nearby saw it
    }
    crashSound(clamp(closing/20,0.25,1.4));
    return out; }

  function wreckStart(n){
    npcReleaseBay(n); n.js=null; n.wantPark=false; n.mode="normal";
    const v0=n.state==="parked"?0:(n.vel||0), y0=n.vyaw===undefined?n.yaw:n.vyaw;
    n.state="wreck"; n.wvx=Math.sin(y0)*v0; n.wvz=Math.cos(y0)*v0;   /* it keeps the speed it had */ n.wvy=0; n.wy=0; n.wspin=0; n.wroll=0; n.wrollV=0; n.wpitch=0; n.wStop=false; n.wT=0; n.wFade=-1;
    n.yaw=n.vyaw===undefined?n.yaw:n.vyaw; n.lx=n.mesh.position.x; n.lz=n.mesh.position.z; n.ox=n.oz=n.oyaw=0; n.latYaw=0; n.lcYaw=0; n.vel=0;
    if(n.brake) for(const b of [].concat(n.brake)) if(b) b.visible=false;
    if(n.police){ n.wRecover=true; n.wRT=0; } }   // a patrol car under 80 km/h: knocked aside, then it drives on

  // wreck physics, once per frame: slide with friction, spin down, fall, roll, bounce off the world, other cars and you
  function wreckStep(n,dt){
    if(!isFinite(n.wvx+n.wvz+n.wvy+n.wy+n.wroll+n.wrollV+n.wspin+n.lx+n.lz+n.yaw)){   // safety net: never let a bad number spread
      n.wvx=n.wvz=n.wvy=n.wy=n.wroll=n.wrollV=n.wspin=0; if(!isFinite(n.lx+n.lz)){ n.lx=n.mesh.position.x; n.lz=n.mesh.position.z; } if(!isFinite(n.yaw)) n.yaw=0; }
    const air=n.wy>0.02||n.wvy>0;
    if(air){ n.wvy-=19.6*dt; n.wy+=n.wvy*dt; n.wroll+=n.wrollV*dt;
      if(n.wy<=0){ n.wy=0; if(n.wvy<-3){ n.wvy=-n.wvy*0.25; n.wrollV*=0.5; crashSound(0.35); } else n.wvy=0; } }
    else {   // on the ground: rubber (or the roof) scrubs speed; the roll settles to upright, or onto its roof if it landed that way
      const sp=Math.hypot(n.wvx,n.wvz), fr=(Math.abs(Math.cos(n.wroll))<0.5?11:7.5)*dt;
      if(sp>fr){ n.wvx-=n.wvx/sp*fr; n.wvz-=n.wvz/sp*fr; } else { n.wvx=0; n.wvz=0; }
      n.wspin*=Math.exp(-dt*2.6); if(Math.abs(n.wspin)<0.05) n.wspin=0;
      const up=n.wFlip ? Math.round((n.wroll-Math.PI)/(2*Math.PI))*2*Math.PI+Math.PI : Math.round(n.wroll/Math.PI)*Math.PI; n.wrollV=0; n.wroll+=(up-n.wroll)*Math.min(1,dt*7); }   // a flipped car stays on its roof
    const px=n.lx, pz=n.lz;
    n.lx+=n.wvx*dt; n.lz+=n.wvz*dt; n.yaw+=n.wspin*dt;
    wreckWorld(n,px,pz);
    if(!air){   // other traffic: a fast wreck knocks them loose too; a slow one just stops against them
      for(const o of npcs){ if(o===n) continue; const om=o.mesh.position, dx=om.x-n.lx, dz=om.z-n.lz, d=Math.hypot(dx,dz), r=npcHW(n)+npcHW(o)+0.6;
        if(d>=r || d<1e-4) continue; const ux=dx/d, uz=dz/d, sp=n.wvx*ux+n.wvz*uz;
        n.lx-=ux*(r-d)*0.5; n.lz-=uz*(r-d)*0.5;
        if(sp>4 && (o.crashCool||0)<=0){ if(o.state!=="wreck"){ const was=o.state; wreckStart(o); if(o.police) policeWrecked(o,was); } o.crashCool=0.35; const k=sp*0.6*npcMass(n)/(npcMass(n)+npcMass(o));
          o.wvx+=ux*k; o.wvz+=uz*k; o.wspin+=(Math.random()-0.5)*2; n.wvx-=ux*sp*0.6; n.wvz-=uz*sp*0.6; crashFx((n.lx+om.x)/2,0.9,(n.lz+om.z)/2,ux,uz,sp); crashSound(clamp(sp/20,0.2,1)); }
        else if(sp>0){ n.wvx-=ux*sp*1.2; n.wvz-=uz*sp*1.2; } }
      if(npcPlayerHit(n,0.05)){ const dx=pos.x-n.lx, dz=pos.z-n.lz, d=Math.hypot(dx,dz)||1, sp=(n.wvx*dx+n.wvz*dz)/d; if(sp>0){ n.wvx-=dx/d*sp*1.2; n.wvz-=dz/d*sp*1.2; n.lx=px; n.lz=pz; } } }   // only stops it moving INTO you
    if(n.wRecover){ n.wRT+=dt;   // shoved + spun: once it has slowed and settled upright, it rolls on as normal traffic
      if(n.wRT>0.9 && !air && Math.abs(n.wroll)<0.05 && Math.abs(n.wspin)<1.2 && Math.hypot(n.wvx,n.wvz)<2.5){ policeRecover(n); return; } }
    const sp=Math.hypot(n.wvx,n.wvz);
    if(!n.wStop && sp<0.15 && !air && Math.abs(n.wspin)<0.1){ n.wStop=true; n.wT=0; }
    if(n.wStop){ n.wT+=dt; if(n.wFade<0 && n.wT>14) wreckFadeStart(n); }
    if(n.wFade>=0){ n.wFade+=dt/1.6; const a=Math.max(0,1-n.wFade); for(const mt of n.wMats) mt.opacity=a*(mt.userData.o0??1); }
  }
  // keep the wreck out of buildings, walls, poles and trees: test 3 circles along its length, push out, bounce off with most speed lost
  function wreckWorld(n,px,pz){
    const fx=Math.sin(n.yaw), fz=Math.cos(n.yaw), hw=npcHW(n), off=Math.max(0,(n.hl||2.1)-hw), r=hw+0.05;
    const cx0=Math.floor(n.lx/CHUNK), cz0=Math.floor(n.lz/CHUNK);
    for(let pass=0;pass<2;pass++) for(const k of [-1,0,1]){ const sx=n.lx+fx*off*k, sz=n.lz+fz*off*k; let hx=0, hz=0;
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((cx0+dx)+","+(cz0+dz)); if(!rec) continue;
        for(const o of rec.circles){ const ex=sx-o.x, ez=sz-o.z, d=Math.hypot(ex,ez), R=o.r+r; if(d<R && d>1e-4){ hx+=ex/d*(R-d); hz+=ez/d*(R-d); } }
        for(const b of rec.boxes){ const qx=clamp(sx,b.minX,b.maxX), qz=clamp(sz,b.minZ,b.maxZ), ex=sx-qx, ez=sz-qz, d=Math.hypot(ex,ez);
          if(d<r){ if(d>1e-4){ hx+=ex/d*(r-d); hz+=ez/d*(r-d); } else { n.lx=px; n.lz=pz; n.wvx*=-0.2; n.wvz*=-0.2; return; } } }
        for(const o of rec.obbs){ const ex=sx-o.x, ez=sz-o.z, lx=ex*o.c-ez*o.s, lz=ex*o.s+ez*o.c, qx=clamp(lx,-o.hx,o.hx), qz=clamp(lz,-o.hz,o.hz), dx2=lx-qx, dz2=lz-qz, d=Math.hypot(dx2,dz2);
          if(d<r){ if(d>1e-4){ const wx=(dx2*o.c+dz2*o.s)/d, wz=(-dx2*o.s+dz2*o.c)/d; hx+=wx*(r-d); hz+=wz*(r-d); } else { n.lx=px; n.lz=pz; n.wvx*=-0.2; n.wvz*=-0.2; return; } } } }
      const H=Math.hypot(hx,hz); if(H>1e-4){ n.lx+=hx; n.lz+=hz; const ux=hx/H, uz=hz/H, vn=n.wvx*ux+n.wvz*uz;
        if(vn<0){ n.wvx-=ux*vn*1.3; n.wvz-=uz*vn*1.3; n.wvx*=0.6; n.wvz*=0.6; n.wspin*=0.6; if(vn<-4) crashSound(clamp(-vn/20,0.2,0.8)); } } } }
  function policeRecover(n){ const v=Math.hypot(n.wvx,n.wvz);
    Object.assign(n,{wRecover:false,wy:0,wvy:0,wroll:0,wrollV:0,wspin:0,wStop:false,wT:0,wFade:-1,vel:v});
    n.body.rotation.set(0,0,0); n.mesh.position.y=0; copGiveUp(n); n.vel=Math.max(n.vel,2); }
  function wreckPose(n){   // after renderNPC: the hop, and the roll about the car's middle (not its wheels) so it never sinks into the road
    const h=n.two?0.55:0.75, y=terrainH(n.lx,n.lz)+n.wy+h*(1-Math.cos(n.wroll));
    n.mesh.position.y=y; n.body.rotation.set(0,0,n.wroll);
    if(n.head) n.head.visible=false; }
  function wreckFadeStart(n){ n.wFade=0; n.wMats=[];   // its own copies of the materials, so fading it leaves every other car alone
    n.mesh.traverse(o=>{ if(!o.material) return; const ms=Array.isArray(o.material)?o.material:[o.material];
      const cl=ms.map(mt=>{ const c=mt.clone(); c.userData.o0=mt.opacity; c.transparent=true; c.depthWrite=false; n.wMats.push(c); return c; }); o.material=Array.isArray(o.material)?cl:cl[0]; }); }
  function wreckGone(n){ return n.wFade>=1; }
  function wreckDispose(n){ for(const mt of n.wMats||[]) mt.dispose(); }

  // ---- your car: apply a crash result ----
  function crashPlayer(r){
    if(!r || !isFinite(r.dvx+r.dvz+r.spin+r.closing)) return;
    if(cruise.on){ crash.shake=Math.min(1,crash.shake+r.closing*0.03); return; }   // AFK cruise keeps driving; just a shudder
    if(ap.active) cancelAll("Auto-park cancelled · crash");
    const fx=Math.sin(heading), fz=Math.cos(heading), gx=-Math.cos(heading), gz=Math.sin(heading);
    speed=speed*0.5+(r.dvx*fx+r.dvz*fz); vLat=vLat*0.4+(r.dvx*gx+r.dvz*gz)*0.8;
    crash.spin=clamp(crash.spin+r.spin,-3.5,3.5);
    crash.shake=Math.min(1.2,crash.shake+r.closing*0.045);
    crash.joltT=0; crash.joltA=Math.min(0.16,r.closing*0.009); crash.joltS=Math.random()<0.5?-1:1;
    if(r.heavy && r.closing>11 || (currentCar==="moto"||currentCar==="taho") && r.closing>9) crash.hopV=Math.min(4,1.2+r.closing*0.12); }
  function crashWall(impact){ if(impact<5) return; crash.shake=Math.min(1,crash.shake+impact*0.035); crash.joltT=0; crash.joltA=Math.min(0.1,impact*0.006); crash.joltS=Math.random()<0.5?-1:1;
    crashFx(pos.x+Math.sin(heading)*CAR_HL*Math.sign(speed||1),0.7,pos.z+Math.cos(heading)*CAR_HL*Math.sign(speed||1),-Math.sin(heading),-Math.cos(heading),impact); crashSound(clamp(impact/22,0.2,1)); }
  // per frame: spin, hop, jolt and shake wind down; returns the pose extras for the car body + camera offset
  function crashTick(dt){
    if(Math.abs(crash.spin)>0.01){ heading+=crash.spin*dt; crash.spin*=Math.exp(-dt*2.4); } else crash.spin=0;
    if(crash.hopY>0 || crash.hopV>0){ crash.hopV-=19.6*dt; crash.hopY=Math.max(0,crash.hopY+crash.hopV*dt); if(crash.hopY===0) crash.hopV=0; }
    crash.joltT+=dt; crash.shake=Math.max(0,crash.shake-dt*2.2); }
  function crashJolt(){ const t=crash.joltT; return t>1.2?0:crash.joltA*crash.joltS*Math.sin(t*26)*Math.exp(-t*5); }
  function crashShakeOffset(){ const s=crash.shake*crash.shake*0.5; return s<1e-3?null:[(Math.random()-0.5)*s,(Math.random()-0.5)*s*0.6,(Math.random()-0.5)*s]; }

  // ---- debris + sparks: a small pool, reused ----
  const DEB_MATS=[new THREE.MeshLambertMaterial({color:0x2b2f3a}),new THREE.MeshLambertMaterial({color:0xbfd4e6,transparent:true,opacity:0.8}),new THREE.MeshLambertMaterial({color:0x8a8f99})];
  const SPARK_MAT=new THREE.MeshBasicMaterial({color:0xffd27a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  const DEB_GEO=new THREE.BoxGeometry(0.16,0.05,0.12), SPARK_GEO=new THREE.BoxGeometry(0.05,0.05,0.22);
  const debris=[]; for(let i=0;i<36;i++){ const spark=i>=24, m=new THREE.Mesh(spark?SPARK_GEO:DEB_GEO,spark?SPARK_MAT:DEB_MATS[i%3]); m.visible=false; m.castShadow=false; scene.add(m); debris.push({m,spark,life:0,vx:0,vy:0,vz:0,rx:0,rz:0}); }
  let debI=0, sparkI=24;
  function crashFx(x,y,z,dx,dz,impact){ const nDeb=Math.min(12,Math.round(impact*0.6)), nSp=Math.min(12,Math.round(impact*0.8));
    for(let k=0;k<nDeb+nSp;k++){ const spark=k>=nDeb; let d;
      if(spark){ d=debris[sparkI]; sparkI=sparkI+1>=36?24:sparkI+1; } else { d=debris[debI]; debI=(debI+1)%24; }
      const a=Math.atan2(dx,dz)+(Math.random()-0.5)*2.4, sp=(spark?5:2.5)+Math.random()*impact*(spark?0.35:0.22);
      d.vx=Math.sin(a)*sp; d.vz=Math.cos(a)*sp; d.vy=1.5+Math.random()*(spark?3:4.5); d.life=spark?0.35+Math.random()*0.3:2+Math.random()*1.5;
      d.rx=(Math.random()-0.5)*14; d.rz=(Math.random()-0.5)*14; d.m.position.set(x+(Math.random()-0.5)*0.6,y,z+(Math.random()-0.5)*0.6); d.m.visible=true; } }
  function updateDebris(dt){ for(const d of debris){ if(!d.m.visible) continue; d.life-=dt; if(d.life<=0){ d.m.visible=false; continue; }
      const p=d.m.position, g=terrainH(p.x,p.z); d.vy-=(d.spark?6:16)*dt; p.x+=d.vx*dt; p.y+=d.vy*dt; p.z+=d.vz*dt;
      if(d.spark){ d.m.lookAt(p.x+d.vx,p.y+d.vy,p.z+d.vz); continue; }
      if(p.y<=g+0.03){ p.y=g+0.03; d.vy*=-0.25; d.vx*=0.55; d.vz*=0.55; d.rx*=0.5; d.rz*=0.5; }
      d.m.rotation.x+=d.rx*dt; d.m.rotation.z+=d.rz*dt; } }

  // ---- the crunch: a low thump, a metallic clang and a scatter of glass ----
  function crashSound(level){ if(!snd.ctx||!snd.master||!snd.buf) return; const C=snd.ctx, t=C.currentTime+0.005;
    const burst=(type,fq,q,peak,dur,rate)=>{ const src=C.createBufferSource(); src.buffer=snd.buf; src.playbackRate.value=rate; const f=C.createBiquadFilter(); f.type=type; f.frequency.value=fq; f.Q.value=q;
      const g=C.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.006); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      src.connect(f); f.connect(g); g.connect(snd.master); src.start(t,Math.random()*1.4); src.stop(t+dur+0.05); };
    burst("lowpass",180,0.8,0.55*level,0.32,0.6); burst("bandpass",1400+Math.random()*900,3,0.22*level,0.45,1); if(level>0.5) burst("highpass",4200,0.7,0.12*level,0.6,1.3);
    const o=C.createOscillator(), og=C.createGain(); o.type="triangle"; o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(40,t+0.25);   // body thud
    og.gain.setValueAtTime(0.0001,t); og.gain.exponentialRampToValueAtTime(0.4*level,t+0.01); og.gain.exponentialRampToValueAtTime(0.0001,t+0.3); o.connect(og); og.connect(snd.master); o.start(t); o.stop(t+0.35); }

  // =========================== PEOPLE: knocked over, then back on their feet ===========================
  // A car that hits someone faster than PED_KNOCK throws them; they tumble, lie there a moment, get up and walk back to the pavement.
  // Slower than that, people just step out of the way (13-pedestrians). Lying people are pushed aside, never driven through.
  const PED_KNOCK=3;   // m/s (~11 km/h)
  const npcBoxHW=n=>n.truck?1.12:n.bus?1.27:n.two?0.45:1.05, npcBoxHL=n=>n.truck?2.9:n.bus?4.7:n.jeep?3.45:n.two?1.05:2.0;
  function pedBlocked(x,z){ const rec=chunks.get(Math.floor(x/CHUNK)+","+Math.floor(z/CHUNK)); if(!rec) return false;
    for(const o of rec.circles) if(Math.hypot(x-o.x,z-o.z)<o.r+0.15) return true;
    for(const b of rec.boxes) if(x>b.minX-0.15&&x<b.maxX+0.15&&z>b.minZ-0.15&&z<b.maxZ+0.15) return true;
    for(const o of rec.obbs){ const ex=x-o.x, ez=z-o.z, lx=ex*o.c-ez*o.s, lz=ex*o.s+ez*o.c; if(Math.abs(lx)<o.hx+0.15 && Math.abs(lz)<o.hz+0.15) return true; }
    return false; }
  // a car box (centre cx,cz · facing yaw · half sizes hw,hl · velocity vx,vz) against person q; true if it knocked them over
  function pedCarHit(q,cx,cz,yaw,hw,hl,vx,vz,byPlayer){
    const c=Math.cos(yaw), s=Math.sin(yaw), qx=q.x, qz=q.z, dx=qx-cx, dz=qz-cz, lx=dx*c-dz*s, lz=dx*s+dz*c, ex=hw+0.3, ez=hl+0.3;
    if(Math.abs(lx)>=ex || Math.abs(lz)>=ez) return false;
    if(q.state==="down"){ let nx=lx, nz=lz; if(ex-Math.abs(lx)<ez-Math.abs(lz)) nx=(lx>=0?1:-1)*ex; else nz=(lz>=0?1:-1)*ez;   // slide them clear of the car
      const px=q.x+(nx-lx)*c+(nz-lz)*s, pz=q.z-(nx-lx)*s+(nz-lz)*c; if(!pedBlocked(px,pz)){ q.x=px; q.z=pz; } return false; }
    const d=Math.hypot(dx,dz)||1, closing=(vx*dx+vz*dz)/d, v=Math.hypot(vx,vz);
    if(v<PED_KNOCK || closing<PED_KNOCK*0.6) return false;
    pedKnock(q,vx,vz,dx/d,dz/d,v); if(byPlayer && !(q.hitCool>performance.now())){ q.hitCool=performance.now()+6000; fine(100,"Hit a pedestrian"); }
    return true; }
  function pedKnock(q,vx,vz,ox,oz,v){
    const ux=vx/v, uz=vz/v, side=(ox*uz-oz*ux)>0.05?1:(ox*uz-oz*ux)<-0.05?-1:(Math.random()<0.5?1:-1);   // thrown forward and off to one side, clear of the car
    let tx=ux*0.7+uz*side*0.8, tz=uz*0.7-ux*side*0.8; const tl=Math.hypot(tx,tz)||1; tx/=tl; tz/=tl;
    const k=clamp(v*0.6,2.2,9);
    if(q.state==="buy") q.bought=true;                       // a customer who got knocked over goes home (they leave the queue)
    q.ox=q.oz=0; q.yieldT=0;                                  // q.x/q.z already include the step-aside offset
    Object.assign(q,{state:"down",kvx:tx*k,kvz:tz*k,kvy:Math.min(5,1.2+v*0.22),ky:0,tilt:0,downT:0,spinV:(Math.random()-0.5)*(v>8?7:3),arrived:false});
    q.yaw=Math.atan2(-tx,-tz); q.g.rotation.order="YXZ";
    if(q.umb) q.umb.visible=false;
    crashSound(clamp(v/40,0.12,0.35)); }
  function pedDownStep(q,dt){ q.downT+=dt;
    if(!isFinite(q.x+q.z+q.kvx+q.kvz+q.kvy+q.ky)){ q.kvx=q.kvz=q.kvy=q.ky=0; if(!isFinite(q.x+q.z)){ q.x=q.g.position.x; q.z=q.g.position.z; } }
    if(q.ky>0 || q.kvy>0){ q.kvy-=18*dt; q.ky+=q.kvy*dt; q.yaw+=q.spinV*dt;
      if(q.ky<=0){ q.ky=0; q.kvy=q.kvy<-3?-q.kvy*0.25:0; q.kvx*=0.55; q.kvz*=0.55; q.spinV*=0.4; } }
    else { const sp=Math.hypot(q.kvx,q.kvz), ns=Math.max(0,sp-8*dt); if(sp>0){ q.kvx*=ns/sp; q.kvz*=ns/sp; } q.yaw+=q.spinV*dt*Math.min(1,sp/2); }
    const nx=q.x+q.kvx*dt, nz=q.z+q.kvz*dt; if(pedBlocked(nx,nz)){ q.kvx*=-0.25; q.kvz*=-0.25; } else { q.x=nx; q.z=nz; }
    const still=q.ky<=0 && Math.hypot(q.kvx,q.kvz)<0.2;
    if(!q.upT && still && q.downT>2.6) q.upT=q.downT;                                      // lain there long enough: get up
    const tgt=q.upT?0:Math.PI/2; q.tilt+=(tgt-q.tilt)*Math.min(1,dt*(q.upT?3.2:9));
    pedPose(q,0); const lim=1-q.tilt/(Math.PI/2);
    q.arms[0].rotation.z=0; q.arms[0].rotation.x=-1.3*(1-lim)-0.2; q.arms[1].rotation.x=-1.0*(1-lim)-0.2;      // arms flung out while lying
    q.legs[0].rotation.x=0.25*(1-lim);
    q.g.position.set(q.x,terrainH(q.x,q.z)+q.ky+0.13*Math.sin(q.tilt),q.z); q.g.rotation.set(-q.tilt,q.yaw,0);
    if(q.upT && q.downT-q.upT>1.2){ q.tilt=0; q.g.rotation.set(0,q.yaw,0); delete q.upT;                        // up again: walk back to the pavement
      Object.assign(q,{state:"back",wx:q.x,wz:q.z,ox:0,oz:0,arrived:false,cool:3}); } }
  // traffic and wrecks against people (the player's car is handled in the frame)
  function pedTraffic(q){ if(Math.abs(q.x-pos.x)>60 || Math.abs(q.z-pos.z)>60) return;
    for(const n of npcs){ const m=n.mesh.position; if(Math.abs(m.x-q.x)>6 || Math.abs(m.z-q.z)>6) continue; if(n.state==="wreck" && n.wy>1.2) continue;
      const [vx,vz]=npcVel(n), y=n.vyaw===undefined?n.yaw:n.vyaw; if(pedCarHit(q,m.x,m.z,y,npcBoxHW(n),npcBoxHL(n),vx,vz,false)) return; } }
  // a path for someone walking to (tx,tz) that goes round the player's car instead of through it; null = the straight line is clear
  function pedDetour(px,pz,tx,tz){ const c=Math.cos(heading), s=Math.sin(heading), ex=CAR_HW+0.45, ez=CAR_HL+0.4;
    const L=(x,z)=>{ const dx=x-pos.x, dz=z-pos.z; return [dx*c-dz*s, dx*s+dz*c]; }, [ax,az]=L(px,pz), [bx,bz]=L(tx,tz);
    if(Math.abs(ax)>ex+6 && Math.abs(az)>ez+6) return null;
    let t0=0, t1=1; for(const [p,d,h] of [[ax,bx-ax,ex],[az,bz-az,ez]]){ if(Math.abs(d)<1e-6){ if(Math.abs(p)>=h) return null; continue; }   // slab test: does the line cross the car?
      let u=(-h-p)/d, w=(h-p)/d; if(u>w) [u,w]=[w,u]; t0=Math.max(t0,u); t1=Math.min(t1,w); if(t0>=t1) return null; }
    const sz=Math.abs(az)>ez ? Math.sign(az) : (Math.hypot(ax-ex*Math.sign(ax||1),az-ez)+Math.hypot(bx,bz-ez) < Math.hypot(ax-ex*Math.sign(ax||1),az+ez)+Math.hypot(bx,bz+ez) ? 1 : -1);
    const sx=Math.abs(az)>ez ? Math.sign(bx||1) : Math.sign(ax||1), wx=sx*(ex+0.35), wz=sz*(ez+0.45);
    return [pos.x+wx*c+wz*s, pos.z-wx*s+wz*c]; }

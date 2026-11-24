  // ---- pedestrians: walk the pavement ring round each block, cross at zebras when it's safe (on red where there are lights) ----
  const peds=[]; let PED_MAX=22; const PED_O=4.4, PED_S=CHUNK-2*PED_O;
  const SKIN=[0xf1c9a5,0xd9a47a,0xb57b52,0x8a5a3b,0xffe0c4], SHIRT=[0xd94f45,0x3f6fd1,0x3f7d55,0xe0a030,0xf4efe6,0x7a5bd1,0x2b2f3a,0xe07aa8], PANTS=[0x2b2f3a,0x3d4f7a,0x6b5a46,0x50565f];
  // people: tapered limbs with knees & elbows, shoes, hands, a neck, varied hair (or a cap), some carry a bag; random height & build
  const HAIR=[0x2b2118,0x5a3b22,0xc9a36a,0x1c1c1c,0x8a4b2a,0x6e6e6e];
  // each body part's pieces are merged (one mesh per colour per moving part) → lots of detail, few draw calls
  const P_DARK=matOf(0x1c1c22), P_LIP=matOf(0x9a5444), P_BELT=matOf(0x3a2a1e), P_WHITE=matOf(0xf4f1ea), P_PHONE=matOf(0x23262d), P_SCREEN=matOf(0x9fd3ff);
  const UMB_MATS=[0xd94f45,0x3f6fd1,0x2b2f3a,0xf2c23e,0x3f7d55,0xe07aa8].map(c=>new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide})), TOTE_COLS=[0xc9a36a,0xe8d9b8,0x8a5a3c,0x3f7d55];
  function pedModel(){ const g=new THREE.Group(), lm=(c)=>new THREE.MeshLambertMaterial({color:c}), sh=lm(pick(SHIRT)), pa=lm(pick(PANTS)), sk=lm(pick(SKIN)), shoe=matOf(pick([0x23262d,0x5a3b22,0xeceee9,0x3f4b66]));
    const H=0.93+Math.random()*0.14, Wd=0.9+Math.random()*0.25, skirt=Math.random()<0.18;
    const MG=new Map(), add=(parent,geo,mat,x,y,z,rx,ry,rz,sx,sy,sz)=>{ let m=MG.get(parent); if(!m){ m=new Merger(); MG.set(parent,m); } m.geo(geo,mat,x,y,z,rx,ry,rz,sx,sy,sz); };
    const seg=(parent,len,r0,r1,mat,y)=>{ add(parent,new THREE.CylinderGeometry(r1,r0,len,9),mat,0,y-len/2,0); add(parent,new THREE.SphereGeometry(r0,8,6),mat,0,y,0); };
    const leg=(x)=>{ const p=new THREE.Group(); p.position.set(x*Wd,0.88,0); g.add(p); seg(p,0.44,0.085,0.07,pa,0);
      const kn=new THREE.Group(); kn.position.y=-0.44; p.add(kn); seg(kn,0.4,0.065,0.05,skirt?sk:pa,0);
      add(kn,new THREE.BoxGeometry(0.11,0.07,0.24),shoe,0,-0.42,0.05); add(kn,new THREE.BoxGeometry(0.115,0.02,0.25),P_WHITE,0,-0.46,0.05);   // shoe + sole
      p.userData.knee=kn; return p; };
    const longSleeve=Math.random()<0.5;
    const arm=(x)=>{ const p=new THREE.Group(); p.position.set(x*Wd,1.4,0); g.add(p); seg(p,0.3,0.055,0.048,longSleeve?sh:sk,0);
      add(p,new THREE.CylinderGeometry(0.062,0.066,0.13,9),sh,0,-0.06,0);   // the sleeve over the shoulder
      const el=new THREE.Group(); el.position.y=-0.3; p.add(el); seg(el,0.27,0.046,0.04,longSleeve?sh:sk,0); add(el,new THREE.SphereGeometry(0.045,8,6),sk,0,-0.29,0); p.userData.elbow=el; return p; };
    const legs=[leg(0.1),leg(-0.1)], arms=[arm(0.25),arm(-0.25)];
    if(skirt) add(g,new THREE.CylinderGeometry(0.17*Wd,0.25*Wd,0.4,10),pa,0,0.78,0);
    else { add(g,new THREE.SphereGeometry(0.16,10,8),pa,0,0.9,0,0,0,0,1.15*Wd,0.6,0.85); add(g,new THREE.CylinderGeometry(0.176*Wd,0.176*Wd,0.045,12),P_BELT,0,0.93,0,0,0,0,1,1,0.66); }   // hips + belt
    add(g,new THREE.CylinderGeometry(0.2*Wd,0.17*Wd,0.55,10),sh,0,1.17,0,0,0,0,1,1,0.62);
    if(Math.random()<0.3) add(g,new THREE.CylinderGeometry(0.196*Wd,0.188*Wd,0.08,10),matOf(pick([0xf4efe6,0x2b2f3a,0xf2c23e,0xd94f45])),0,1.2,0,0,0,0,1.03,1,0.66);   // a stripe across the shirt
    add(g,new THREE.SphereGeometry(0.13,10,8),sh,0,1.42,0,0,0,0,1.7*Wd,0.55,0.75);
    add(g,new THREE.CylinderGeometry(0.075,0.08,0.05,10),Math.random()<0.4?P_WHITE:sh,0,1.47,0.005);   // collar
    add(g,new THREE.CylinderGeometry(0.045,0.05,0.1,8),sk,0,1.5,0);
    add(g,new THREE.SphereGeometry(0.135,12,10),sk,0,1.65,0,0,0,0,0.92,1.05,1);
    add(g,new THREE.BoxGeometry(0.03,0.04,0.04),sk,0,1.64,0.135);                                                             // nose
    for(const s of [1,-1]){ add(g,new THREE.SphereGeometry(0.018,6,5),P_DARK,s*0.045,1.672,0.118);                             // eyes
      add(g,new THREE.SphereGeometry(0.032,6,5),sk,s*0.124,1.65,0,0,0,0,0.5,1,0.8); }                                          // ears
    add(g,new THREE.BoxGeometry(0.05,0.012,0.012),P_LIP,0,1.598,0.127);                                                        // mouth
    let hm=null; const hs=Math.random();
    const brow=hs<0.75?null:P_DARK;
    if(hs<0.75){ hm=lm(pick(HAIR)); add(g,new THREE.SphereGeometry(0.142,12,7,0,Math.PI*2,0,Math.PI*(hs<0.25?0.62:0.5)),hm,0,1.66,-0.01);
      if(hs<0.25) add(g,new THREE.SphereGeometry(0.07,8,6),hm,0,1.6,-0.15,0,0,0,0.8,1.4,0.8); }   // long hair / ponytail
    else if(hs<0.9){ const cap=matOf(pick([0xd94f45,0x3f6fd1,0x23262d,0xf2c23e])); add(g,new THREE.SphereGeometry(0.145,12,7,0,Math.PI*2,0,Math.PI*0.45),cap,0,1.68,0); add(g,new THREE.BoxGeometry(0.2,0.02,0.14),cap,0,1.72,0.15); }
    for(const s of [1,-1]) add(g,new THREE.BoxGeometry(0.045,0.01,0.01),hm||brow||P_DARK,s*0.045,1.7,0.124,0,0,s*-0.12);       // eyebrows
    if(Math.random()<0.15){ for(const s of [1,-1]) add(g,new THREE.BoxGeometry(0.05,0.038,0.008),P_DARK,s*0.046,1.672,0.133); add(g,new THREE.BoxGeometry(0.04,0.01,0.008),P_DARK,0,1.68,0.135); }   // glasses
    // one thing to carry: a backpack, a tote bag, or a phone they're looking at
    const acc=Math.random(); let phone=false;
    if(acc<0.22) add(g,new THREE.BoxGeometry(0.26,0.32,0.12),matOf(pick([0x8a5a3c,0x3f6fd1,0x23262d,0x7a5bd1])),0,1.18,-0.19);
    else if(acc<0.36){ const el=arms[1].userData.elbow, tm=matOf(pick(TOTE_COLS)); add(el,new THREE.BoxGeometry(0.22,0.24,0.08),tm,0,-0.47,0); add(el,new THREE.TorusGeometry(0.06,0.01,4,10,Math.PI),tm,0,-0.35,0); }
    else if(acc<0.46){ phone=true; const el=arms[0].userData.elbow; add(el,new THREE.BoxGeometry(0.07,0.12,0.012),P_PHONE,0,-0.3,0.03,0.3,0,0); add(el,new THREE.BoxGeometry(0.06,0.1,0.004),P_SCREEN,0,-0.3,0.038,0.3,0,0); }
    for(const [p,m] of MG) m.build(p);
    // an umbrella, only out when it rains (held up in the left hand)
    const umb=new THREE.Group(), um=pick(UMB_MATS), uM=new Merger();
    uM.geo(new THREE.ConeGeometry(0.62,0.26,10,1,true),um,0,0.13,0); uM.geo(new THREE.CylinderGeometry(0.012,0.012,0.95,5),P_DARK,0,-0.35,0); uM.geo(new THREE.SphereGeometry(0.025,6,4),P_DARK,0,0.27,0);
    uM.build(umb); umb.position.set(-0.24*Wd,2.1,0.4); umb.visible=false; g.add(umb);
    g.scale.setScalar(H); scene.add(g); return {g,legs,arms,umb,phone,mats:{sh,pa,sk,hm}}; }
  function pedPose(m,sw){ // swing legs with a knee bend on the back-swing, arms opposite with a little elbow bend
    m.legs[0].rotation.x=sw; m.legs[1].rotation.x=-sw; const k0=m.legs[0].userData.knee, k1=m.legs[1].userData.knee; if(k0){ k0.rotation.x=Math.max(0,-sw)*1.1+0.05; k1.rotation.x=Math.max(0,sw)*1.1+0.05; }
    m.arms[0].rotation.x=-sw*0.8; m.arms[1].rotation.x=sw*0.8; const e0=m.arms[0].userData.elbow, e1=m.arms[1].userData.elbow; if(e0){ e0.rotation.x=-0.25-Math.abs(sw)*0.3; e1.rotation.x=-0.25-Math.abs(sw)*0.3; } }
  // a passenger sitting behind you on the motorcycle — same shirt, trousers, skin (and hair) as the person you picked up
  function pillionModel(M){ const g=new THREE.Group(), z0=-0.66;
    ball(g,0.15,0,1.07,z0,M.pa,1.1,0.7,1.0);
    for(const sd of [1,-1]){ const hip=[sd*0.11,1.05,z0], knee=[sd*0.21,0.93,-0.32], foot=[sd*0.23,0.5,-0.44];
      limb(g,hip,knee,0.08,0.068,M.pa,true); limb(g,knee,foot,0.064,0.052,M.pa,false);
      const sho=[sd*0.19,1.5,z0+0.12], elb=[sd*0.27,1.31,-0.42], hand=[sd*0.16,1.16,-0.3];                                  // arms round the rider's waist
      limb(g,sho,elb,0.056,0.05,M.sh,true); limb(g,elb,hand,0.048,0.044,M.sh,false); ball(g,0.045,hand[0],hand[1],hand[2],M.sk); }
    const t=limb(g,[0,1.09,z0],[0,1.52,z0+0.1],0.15,0.165,M.sh,false); t.scale.x=1.18; ball(g,0.125,0,1.5,z0+0.1,M.sh,1.55,0.6,0.95);
    limb(g,[0,1.52,z0+0.1],[0,1.63,z0+0.12],0.05,0.05,M.sk,false); ball(g,0.14,0,1.75,z0+0.14,M.sk);
    ball(g,0.168,0,1.76,z0+0.13,RIDER_HELMET,1,1.03,1.1);                                                                 // the spare helmet
    return g; }
  const PED_AVE=AVE_D+PED_O*AVE_S;                                   // pavement offset beside an avenue
  function pedRect(bx,bz){ const cx=Math.round(bx/CHUNK), cz=Math.round(bz/CHUNK), w=isAveCol(cx)?PED_AVE:PED_O, e=isAveCol(cx+1)?PED_AVE:PED_O, s=isAveRow(cz)?PED_AVE:PED_O, n=isAveRow(cz+1)?PED_AVE:PED_O;
    const x0=bx+w, x1=bx+CHUNK-e, z0=bz+s, z1=bz+CHUNK-n; return {w,e,s,n,x0,x1,z0,z1,Wx:x1-x0,Wz:z1-z0,per:2*(x1-x0)+2*(z1-z0)}; }
  function ringPos(bx,bz,p){ const r=pedRect(bx,bz); p=((p%r.per)+r.per)%r.per;
    if(p<r.Wx) return raAvoid(r.x0+p,r.z0); p-=r.Wx; if(p<r.Wz) return raAvoid(r.x1,r.z0+p); p-=r.Wz; if(p<r.Wx) return raAvoid(r.x1-p,r.z1); p-=r.Wx; return raAvoid(r.x0,r.z1-p); }
  // a roundabout's ring road reaches ~12 m from its centre, past the pavement corners: walk round it instead (an arc just outside the road)
  const RA_CLEAR=13.5;
  function raAvoid(x,z){ const X=Math.round(x/CHUNK)*CHUNK, Z=Math.round(z/CHUNK)*CHUNK, dx=x-X, dz=z-Z, d=Math.hypot(dx,dz);
    if(d>=RA_CLEAR || d<1e-6 || !isRoundabout(X,Z)) return [x,z]; return [X+dx/d*RA_CLEAR, Z+dz/d*RA_CLEAR]; }
  function ringParam(bx,bz,x,z){ const r=pedRect(bx,bz), cX=v=>Math.max(0,Math.min(r.Wx,v)), cZ=v=>Math.max(0,Math.min(r.Wz,v));
    const d=[Math.abs(z-r.z0),Math.abs(x-r.x1),Math.abs(z-r.z1),Math.abs(x-r.x0)], side=d.indexOf(Math.min(...d));
    if(side===0) return cX(x-r.x0); if(side===1) return r.Wx+cZ(z-r.z0); if(side===2) return r.Wx+r.Wz+cX(r.x1-x); return 2*r.Wx+r.Wz+cZ(r.z1-z); }
  function blockCrossings(bx,bz){ // the 8 zebra ends that touch this block's pavement, each with where it leads
    const out=[], add=(J,x,z,roadAxis)=>{ if(!hasCross(J[0],J[1])) return; const tx=roadAxis==="z"?2*J[0]-x:x, tz=roadAxis==="x"?2*J[1]-z:z; if(specialRow(Math.floor(tz/CHUNK))) return; out.push({J,x,z,tx,tz,axis:roadAxis,p:ringParam(bx,bz,x,z)}); };
    const r=pedRect(bx,bz), L=CHUNK, cR=Z=>hwRow(Z)+2.2, cC=X=>hwCol(X)+2.2;     // zebra centre: just outside the crossing street
    add([bx,bz],bx+r.w,bz+cR(bz),"z"); add([bx,bz],bx+cC(bx),bz+r.s,"x");
    add([bx+L,bz],bx+L-r.e,bz+cR(bz),"z"); add([bx+L,bz],bx+L-cC(bx+L),bz+r.s,"x");
    add([bx+L,bz+L],bx+L-r.e,bz+L-cR(bz+L),"z"); add([bx+L,bz+L],bx+L-cC(bx+L),bz+L-r.n,"x");
    add([bx,bz+L],bx+r.w,bz+L-cR(bz+L),"z"); add([bx,bz+L],bx+cC(bx),bz+L-r.n,"x");
    return out; }
  function spawnPed(initial){
    for(let tries=0;tries<8;tries++){ const bx=(Math.floor(pos.x/CHUNK)+((Math.random()*5|0)-2))*CHUNK, bz=(Math.floor(pos.z/CHUNK)+((Math.random()*5|0)-2))*CHUNK, p=Math.random()*pedRect(bx,bz).per;
      if(specialRow(bz/CHUNK)) continue; const [x,z]=ringPos(bx,bz,p), d=Math.hypot(x-pos.x,z-pos.z); if(d>105 || (!initial && d<40)) continue;
      const m=pedModel(), q={...m,bx,bz,p,dir:Math.random()<0.5?1:-1,spd:1.1+Math.random()*0.5,state:"walk",x,z,yaw:0,ph:Math.random()*6,waitT:0,cool:0};
      q.g.position.set(x,terrainH(x,z),z); peds.push(q); return; } }
  function carsNear(c){ // anything driving over this crossing soon?
    const J=c.J, mx=(c.x+c.tx)/2, mz=(c.z+c.tz)/2, near=(x,z,v)=>{ const along=c.axis==="z"?Math.abs(z-mz):Math.abs(x-mx), lat=c.axis==="z"?Math.abs(x-J[0]):Math.abs(z-J[1]); return lat<(c.axis==="z"?hwCol(J[0]):hwRow(J[1]))+0.8 && (along<4.5 || (along<15 && v>0.4)); };
    if(near(pos.x,pos.z,Math.abs(speed))) return true;
    for(const n of npcs) if(near(n.mesh.position.x,n.mesh.position.z,n.vel||0)) return true; return false; }
  function updatePeds(dt){
    const raining=wx.rain>0.25, tNow=performance.now();
    for(let i=peds.length-1;i>=0;i--){ const q=peds[i]; if(Math.hypot(q.x-pos.x,q.z-pos.z)>125){ scene.remove(q.g); q.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); peds.splice(i,1); } }
    let guard=0; while(peds.length<PED_MAX && guard++<4) spawnPed(peds.length<PED_MAX/2);
    for(const q of peds){ if(q.state==="down"){ pedDownStep(q,dt); pedTraffic(q); continue; }   // knocked over (34-crash)
      let moving=false; const px=q.x, pz=q.z; q.cool=Math.max(0,q.cool-dt);
      // keep clear of the player's car
      const dcar=Math.hypot(pos.x-q.x,pos.z-q.z), carClose = dcar<2.8 && Math.abs(speed)>0.3;
      if(q.state==="walk"){
        if(!carClose){ const np=q.p+q.dir*q.spd*dt;
          if(q.cool<=0) for(const c of blockCrossings(q.bx,q.bz)){ const a=q.p, b=np; if((a-c.p)*(b-c.p)<=0 && Math.abs(a-b)<2 && Math.random()<0.55){ q.state="wait"; q.cr=c; q.waitT=0; q.p=c.p; break; } }
          if(q.state==="walk"){ q.p=np; moving=true; } }
        [q.x,q.z]=ringPos(q.bx,q.bz,q.p);
      } else if(q.state==="wait"){ q.waitT+=dt; const c=q.cr;
        const ok = !carsNear(c) && (!hasLights(c.J[0],c.J[1]) || lightState(c.J[0],c.J[1],c.axis)==="red");
        if(ok && q.waitT>0.6){ q.state="cross"; q.ct=0; q.cl=Math.hypot(c.tx-c.x,c.tz-c.z); }
        else if(q.waitT>16){ q.state="walk"; q.cool=4; }
        q.x=c.x; q.z=c.z;
      } else if(q.state==="cross"){ const c=q.cr; if(!carClose){ q.ct=Math.min(1,q.ct+q.spd*1.15*dt/q.cl); moving=true; }
        q.x=c.x+(c.tx-c.x)*q.ct; q.z=c.z+(c.tz-c.z)*q.ct;
        if(q.ct>=1){ q.bx=Math.floor(c.tx/CHUNK)*CHUNK; q.bz=Math.floor(c.tz/CHUNK)*CHUNK; q.p=ringParam(q.bx,q.bz,c.tx,c.tz); q.dir=Math.random()<0.5?1:-1; q.state="walk"; q.cool=3; }
      }
      { if(q.ox===undefined){ q.ox=0; q.oz=0; } let tox=q.ox, toz=q.oz;
        if(q.yieldT>0){ q.yieldT-=dt; if(Math.hypot(q.ox,q.oz)<2.4){ tox+=q.ydx*1.4*dt; toz+=q.ydz*1.4*dt; } }
        else { const L=Math.hypot(tox,toz); if(L>0){ const k=Math.max(0,L-0.7*dt)/L; tox*=k; toz*=k; } }        // drift back onto their line
        const ex=CAR_HW+0.45, ez=CAR_HL+0.4, ch=Math.cos(heading), sh=Math.sin(heading), dx=q.x+tox-pos.x, dz=q.z+toz-pos.z, lx=dx*ch-dz*sh, lz=dx*sh+dz*ch;
        if(Math.abs(lx)<ex && Math.abs(lz)<ez && Math.abs(speed)<PED_KNOCK){ let nx=lx, nz=lz; if(ex-Math.abs(lx)<ez-Math.abs(lz)) nx=(lx>=0?1:-1)*ex; else nz=(lz>=0?1:-1)*ez;   // step out of the car's way
          let wx=(nx-lx)*ch+(nz-lz)*sh, wz=-(nx-lx)*sh+(nz-lz)*ch; const L=Math.hypot(wx,wz), mx=Math.max(4,Math.abs(speed)+2)*dt; if(L>mx){ wx*=mx/L; wz*=mx/L; } tox+=wx; toz+=wz; }
        if(Math.abs(tox-q.ox)+Math.abs(toz-q.oz)>0.3*dt) moving=true;
        q.ox=tox; q.oz=toz; q.x+=q.ox; q.z+=q.oz; }
      pedTraffic(q); if(q.state==="down") continue;
      if(moving){ const dx=q.x-px, dz=q.z-pz; if(dx*dx+dz*dz>1e-6){ const ty=Math.atan2(dx,dz); q.yaw+=wrapA(ty-q.yaw)*Math.min(1,dt*10); } }
      else if(q.state==="wait"){ const c=q.cr, ty=Math.atan2(c.tx-c.x,c.tz-c.z); q.yaw+=wrapA(ty-q.yaw)*Math.min(1,dt*6); }
      q.ph += moving ? q.spd*dt*6.2 : 0; const sw=moving?Math.sin(q.ph)*0.55:q.legs[0].rotation.x*0.85;
      pedPose(q,sw);
      if(q.phone){ q.arms[0].rotation.x=-0.35; q.arms[0].userData.elbow.rotation.x=-1.5; }                     // eyes on the phone
      if(q.umb){ q.umb.visible=raining; if(raining){ q.arms[1].rotation.x=-0.5; q.arms[1].userData.elbow.rotation.x=-1.3; } }
      q.g.position.set(q.x,terrainH(q.x,q.z)+(moving?Math.abs(Math.sin(q.ph))*0.03:0),q.z); q.g.rotation.y=q.yaw; }
    updateDogs(dt); updateDust(dt);   // the dogs share the pavements (34-dogs)
  }


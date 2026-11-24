  // =========================== DOGS: roam the pavements, sometimes dash across the road ===========================
  // Five breeds in a few coats each. They trot round the block, stop to sniff, and now and then bolt across the street
  // without looking. Hit one and what happens depends on the speed: a dodge, a yelp and a scamper, a roll onto its side,
  // or (fast) thrown and dazed for a moment. Nothing gory: they always get back up and run off.
  const dogs=[]; let DOG_MAX=7;
  const DOG_BUMP=1.5, DOG_KNOCK=5, DOG_HARD=11;   // m/s: dodge below BUMP · yelp & run · knocked over · thrown & dazed
  // [main coat, second colour (muzzle/belly/legs), third (beagle saddle)]
  const BREEDS={
    aspin:    {len:0.62,r:0.15,w:0.85,leg:0.3, lr:0.035,hr:0.12, sn:0.1, snR:0.05, ear:"up",   tail:"curl", size:1,   coats:[[0xc8955a,0xf0dcc0],[0x2b2520,0x2b2520],[0xe8e0d0,0xe8e0d0],[0x8a5a35,0xd9b48a],[0xb07a3e,0x2b2520]]},
    dachshund:{len:0.64,r:0.1, w:0.9, leg:0.1, lr:0.03, hr:0.095,sn:0.12,snR:0.04, ear:"long", tail:"thin", size:0.7, coats:[[0x9a4a1e,0x9a4a1e],[0x1f1a17,0xb5733a],[0x5a3420,0x5a3420],[0xc98a4a,0xc98a4a]]},
    shihtzu:  {len:0.34,r:0.12,w:1,   leg:0.1, lr:0.04, hr:0.1,  sn:0.035,snR:0.04,ear:"fluff",tail:"plume",size:0.6, fluffy:true, coats:[[0xf3efe8,0xc79a5a],[0xf3efe8,0x2b2826],[0xd8b07a,0xf3efe8]]},
    labrador: {len:0.78,r:0.18,w:0.9, leg:0.36,lr:0.05, hr:0.13, sn:0.13,snR:0.065,ear:"flop", tail:"otter",size:1.4, coats:[[0xe6c88f,0xe6c88f],[0x1e1b19,0x1e1b19],[0x5c3a24,0x5c3a24]]},
    beagle:   {len:0.55,r:0.14,w:0.9, leg:0.24,lr:0.04, hr:0.11, sn:0.1, snR:0.05, ear:"long", tail:"flag", size:0.9, coats:[[0xb8743a,0xf4f1ea,0x1f1b18]]} };
  const BREED_KEYS=Object.keys(BREEDS), D_DARK=0x16130f, D_NOSE=0x221c1a, D_TONGUE=0xd9707a, COLLARS=[0xd94f45,0x3f6fd1,0x3f7d55,0xf2c23e,0x7a5bd1,0xe07aa8];
  function dogModel(key){ const B=BREEDS[key], [main,sec,third]=pick(B.coats), g=new THREE.Group(), MG=new Map();
    const add=(parent,geo,c,x,y,z,rx,ry,rz,sx,sy,sz)=>{ let m=MG.get(parent); if(!m){ m=new Merger(); MG.set(parent,m); } m.geo(geo,c,x,y,z,rx,ry,rz,sx,sy,sz); };
    const L=B.len, R=B.r, H=B.leg, yb=H+R*0.8, legC=key==="beagle"?sec:key==="dachshund"?sec:main, muz=key==="labrador"?main:sec;
    // body: a stretched ellipsoid, a lighter belly/chest, the beagle's black saddle, the shih tzu's long coat
    add(g,new THREE.SphereGeometry(R,12,9),main,0,yb,0,0,0,0,B.w,0.9,L/(2*R));
    if(sec!==main) add(g,new THREE.SphereGeometry(R*0.8,10,8),sec,0,yb-R*0.25,L*0.18,0,0,0,B.w*0.95,0.8,L/(2*R)*0.7);
    if(third) add(g,new THREE.SphereGeometry(R*1.02,12,8,0,Math.PI*2,0,Math.PI*0.42),third,0,yb+R*0.02,-L*0.08,0,0,0,B.w,0.9,L/(2*R)*0.75);
    if(B.fluffy) add(g,new THREE.CylinderGeometry(R*B.w*0.95,R*B.w*1.25,yb*0.95,10),main,0,yb*0.52,0,0,0,0,1,1,L/(2*R)*0.85);
    add(g,new THREE.CylinderGeometry(R*0.5,R*0.62,R*1.3,9),main,0,yb+R*0.45,L*0.42,-0.55,0,0);                                  // neck
    add(g,new THREE.TorusGeometry(R*0.52,0.016,5,12),pick(COLLARS),0,yb+R*0.5,L*0.43,Math.PI/2-0.55,0,0);                      // collar
    add(g,new THREE.SphereGeometry(0.022,6,5),0xf2c23e,0,yb+R*0.05,L*0.5+R*0.2);                                               // the tag
    // head (its own group so it can bob and dip to sniff)
    const head=new THREE.Group(), hr=B.hr; head.position.set(0,yb+R*0.95,L*0.5+hr*0.25); g.add(head);
    add(head,new THREE.SphereGeometry(hr,12,10),main,0,0,0,0,0,0,0.95,0.95,1.05);
    add(head,new THREE.CylinderGeometry(B.snR*0.8,B.snR,B.sn,9),muz,0,-hr*0.25,hr*0.75+B.sn/2,Math.PI/2,0,0);                 // muzzle
    add(head,new THREE.SphereGeometry(B.snR*0.55,8,6),D_NOSE,0,-hr*0.15,hr*0.78+B.sn);                                        // nose
    add(head,new THREE.BoxGeometry(B.snR*0.9,0.008,0.03),D_TONGUE,0,-hr*0.25-B.snR*0.85,hr*0.7+B.sn*0.6);                      // tongue
    for(const s of [1,-1]){ add(head,new THREE.SphereGeometry(hr*0.13,6,5),D_DARK,s*hr*0.42,hr*0.22,hr*0.82);                  // eyes
      if(key==="dachshund" && third===undefined && sec!==main) add(head,new THREE.SphereGeometry(hr*0.09,6,5),sec,s*hr*0.42,hr*0.45,hr*0.75);   // black & tan "eyebrows"
      if(B.ear==="up") add(head,new THREE.ConeGeometry(hr*0.36,hr*0.85,6),main,s*hr*0.52,hr*0.95,-hr*0.1,0,0,-s*0.28);
      else if(B.ear==="fluff") add(head,new THREE.SphereGeometry(hr*0.42,8,7),sec,s*hr*0.88,-hr*0.25,-hr*0.05,0,0,0,0.55,1.5,0.85);
      else { const el=B.ear==="long"?hr*1.25:hr*0.9; add(head,new THREE.SphereGeometry(hr*0.5,8,7),main,s*hr*0.9,hr*0.25-el*0.45,-hr*0.05,0,0,s*0.12,0.3,el/(hr),0.75); } }
    if(B.fluffy){ add(head,new THREE.SphereGeometry(hr*0.42,8,6),sec,0,hr*0.95,0); add(head,new THREE.SphereGeometry(hr*0.16,6,5),pick(COLLARS),0,hr*1.3,0); }   // shih tzu topknot + bow
    // legs: pivots at the hips/shoulders, a paw at the bottom
    const legs=[]; for(const [sx,sz] of [[1,1],[-1,1],[1,-1],[-1,-1]]){ const p=new THREE.Group(); p.position.set(sx*R*B.w*0.55,H,sz*(L/2-R*0.55)); g.add(p);
      add(p,new THREE.CylinderGeometry(B.lr*(B.fluffy?1.5:1.15),B.lr,H,7),legC,0,-H/2,0); add(p,new THREE.SphereGeometry(B.lr*1.25,7,5),legC,0,-H+B.lr*0.6,B.lr*0.5,0,0,0,1,0.6,1.3); legs.push(p); }
    // tail
    const tail=new THREE.Group(); tail.position.set(0,yb+R*0.35,-L/2+R*0.1); g.add(tail);
    const stick=(len,r0,r1,ang,c)=>add(tail,new THREE.CylinderGeometry(r1,r0,len,7),c,0,Math.sin(ang)*len/2,-Math.cos(ang)*len/2,ang-Math.PI/2,0,0);
    if(B.tail==="curl") add(tail,new THREE.TorusGeometry(R*0.55,R*0.17,6,10,Math.PI*1.3),main,0,R*0.55,-R*0.15,0,Math.PI/2,0);
    else if(B.tail==="plume") add(tail,new THREE.SphereGeometry(R*0.6,9,7),sec===main?main:sec,0,R*0.55,-R*0.1,0,0,0,0.7,0.9,1.3);
    else if(B.tail==="otter") stick(0.36,0.05,0.022,0.25,main);
    else if(B.tail==="flag"){ stick(0.24,0.03,0.018,1.05,main); add(tail,new THREE.SphereGeometry(0.03,6,5),sec,0,Math.sin(1.05)*0.24,-Math.cos(1.05)*0.24); }
    else stick(0.26,0.022,0.01,-0.2,main);
    for(const [p,m] of MG) m.build(p);
    const stars=new THREE.Sprite(DOG_STARS); stars.scale.set(0.7,0.35,1); stars.position.y=yb+R+hr*2+0.25; stars.visible=false; stars.renderOrder=20; g.add(stars);
    g.rotation.order="YXZ"; const sc=0.93+Math.random()*0.14; g.scale.setScalar(sc); scene.add(g);
    return {g,legs,head,tail,stars,key,B,yb,rad:Math.max(0.22,L*0.45)*sc,lift:R*B.w*sc}; }
  // dizzy stars over a dog that took a hard knock
  const DOG_STARS=(()=>{ const c=document.createElement("canvas"); c.width=128; c.height=64; const x=c.getContext("2d");
    const star=(cx,cy,r)=>{ x.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, rr=i%2?r*0.45:r; x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr); } x.closePath(); x.fill(); x.stroke(); };
    x.fillStyle="#ffd84a"; x.strokeStyle="#9a6a00"; x.lineWidth=3; star(22,34,17); star(64,24,20); star(106,36,17);
    return new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,transparent:true}); })();

  // ---- spawning (round the blocks near you, like the people) ----
  function spawnDog(initial){
    for(let tries=0;tries<8;tries++){ const bx=(Math.floor(pos.x/CHUNK)+((Math.random()*5|0)-2))*CHUNK, bz=(Math.floor(pos.z/CHUNK)+((Math.random()*5|0)-2))*CHUNK;
      if(specialRow(bz/CHUNK)) continue; const p=Math.random()*pedRect(bx,bz).per, [x,z]=ringPos(bx,bz,p), d=Math.hypot(x-pos.x,z-pos.z); if(d>105 || (!initial && d<40)) continue;
      const m=dogModel(pick(BREED_KEYS)), d0={...m,bx,bz,p,dir:Math.random()<0.5?1:-1,spd:1.2+Math.random()*0.6,state:"walk",x,z,yaw:0,ph:Math.random()*6,t:0,
        tilt:0,ky:0,kvx:0,kvz:0,kvy:0,barkT:8+Math.random()*20};
      m.g.position.set(x,terrainH(x,z),z); dogs.push(d0); return; } }
  function dogRemove(d){ scene.remove(d.g); d.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); }
  // which side of its block the dog is on, and the point straight across the street from it
  function dogAcross(d){ const r=pedRect(d.bx,d.bz), q=((d.p%r.per)+r.per)%r.per; let tx=d.x, tz=d.z;
    if(q<r.Wx) tz=2*d.bz-d.z; else if(q<r.Wx+r.Wz) tx=2*(d.bx+CHUNK)-d.x; else if(q<2*r.Wx+r.Wz) tz=2*(d.bz+CHUNK)-d.z; else tx=2*d.bx-d.x;
    if(specialRow(Math.floor(tz/CHUNK))) return null; const X=Math.round(tx/CHUNK)*CHUNK, Z=Math.round(tz/CHUNK)*CHUNK;
    if(isRoundabout(X,Z) && Math.hypot(tx-X,tz-Z)<RA_CLEAR+2) return null; return [tx,tz]; }
  function dogFree(d,state,t){ d.state=state; d.stT=t||0; }
  function dogToPavement(d){ d.bx=Math.floor(d.x/CHUNK)*CHUNK; d.bz=Math.floor(d.z/CHUNK)*CHUNK; d.p=ringParam(d.bx,d.bz,d.x,d.z); dogFree(d,"back"); }
  function dogInCar(x,z,m){ const c=Math.cos(heading), s=Math.sin(heading), dx=x-pos.x, dz=z-pos.z; return Math.abs(dx*c-dz*s)<CAR_HW+m && Math.abs(dx*s+dz*c)<CAR_HL+m; }
  function dogMoveTo(d,tx,tz,v,dt){ const dx=tx-d.x, dz=tz-d.z, L=Math.hypot(dx,dz); if(L<0.15) return true; const st=Math.min(L,v*dt), nx=d.x+dx/L*st, nz=d.z+dz/L*st;
    if(pedBlocked(nx,nz)) return true; d.x=nx; d.z=nz; return false; }

  function updateDogs(dt){ const tNow=performance.now();
    for(let i=dogs.length-1;i>=0;i--){ const d=dogs[i]; if(Math.hypot(d.x-pos.x,d.z-pos.z)>125){ dogRemove(d); dogs.splice(i,1); } }
    let guard=0; while(dogs.length<DOG_MAX && guard++<3) spawnDog(dogs.length<DOG_MAX/2);
    for(const d of dogs){ const px=d.x, pz=d.z; let gait=0; d.t+=dt; d.stT=(d.stT||0)+dt;
      if(d.state==="down"){ dogDownStep(d,dt); dogTraffic(d); dogPose(d,dt,0,tNow); continue; }
      if(d.state==="walk"){
        const np=d.p+d.dir*d.spd*dt, [nx,nz]=ringPos(d.bx,d.bz,np);
        if(dogInCar(nx,nz,d.rad+0.2)) d.dir=-d.dir;                                           // your car's on the pavement: turn round
        else { d.p=np; d.x=nx; d.z=nz; gait=1; }
        const near=Math.hypot(d.x-pos.x,d.z-pos.z)<70;
        if(Math.random()<dt*0.07) dogFree(d,"sniff");
        else if(Math.random()<dt*0.012) d.dir=-d.dir;
        else if(near && Math.random()<dt*0.022){ const T=dogAcross(d); if(T){ d.tx=T[0]; d.tz=T[1]; d.dspd=4.5+Math.random()*2; dogFree(d,"dart"); } }   // bolt across the road
      } else if(d.state==="sniff"){ if(d.stT>1.5+Math.random()*3) dogFree(d,"walk");
      } else if(d.state==="dart"){ gait=2; if(dogMoveTo(d,d.tx,d.tz,d.dspd,dt)) dogToPavement(d);
      } else if(d.state==="flee"){ gait=2; const nx=d.x+d.fx*d.fspd*dt, nz=d.z+d.fz*d.fspd*dt;
        if(pedBlocked(nx,nz) || dogInCar(nx,nz,d.rad)){ const a=Math.atan2(d.fx,d.fz)+(Math.random()<0.5?1.6:-1.6); d.fx=Math.sin(a); d.fz=Math.cos(a); } else { d.x=nx; d.z=nz; }
        if(d.stT>d.fT) dogToPavement(d);
      } else if(d.state==="back"){ gait=1.4; const [tx,tz]=ringPos(d.bx,d.bz,d.p); if(dogMoveTo(d,tx,tz,2.6,dt) || d.stT>12){ d.x=tx; d.z=tz; dogFree(d,"walk"); } }
      if(gait){ const dx=d.x-px, dz=d.z-pz; if(dx*dx+dz*dz>1e-6) d.yaw+=wrapA(Math.atan2(dx,dz)-d.yaw)*Math.min(1,dt*10); }
      if(d.ky>0 || d.kvy>0){ d.kvy-=18*dt; d.ky=Math.max(0,d.ky+d.kvy*dt); if(d.ky<=0) d.kvy=0; }   // the little hop after a bump
      dogTraffic(d); if(d.state==="down") continue;
      // a rare bark at your car when it rolls past slowly nearby
      d.barkT-=dt; if(d.barkT<=0){ d.barkT=14+Math.random()*25; if(Math.hypot(d.x-pos.x,d.z-pos.z)<14) dogBark(d); }
      dogPose(d,dt,gait,tNow); } }
  function dogPose(d,dt,gait,tNow){ const B=d.B, sp=gait===2?(d.state==="dart"?d.dspd:d.fspd||5):gait?d.spd*gait:0;
    d.ph+=sp*dt*(2.6/(B.leg+0.12)); const amp=gait===2?0.85:gait?0.5:0, s=Math.sin(d.ph);
    if(d.state==="down"){ const k=d.tilt?0.35:0; d.legs[0].rotation.x=k; d.legs[1].rotation.x=k; d.legs[2].rotation.x=-k; d.legs[3].rotation.x=-k; }
    else if(gait===2){ const s2=Math.sin(d.ph+0.6); d.legs[0].rotation.x=s*amp; d.legs[1].rotation.x=s2*amp; d.legs[2].rotation.x=-s*amp; d.legs[3].rotation.x=-s2*amp; }   // gallop: front pair, then back pair
    else { d.legs[0].rotation.x=s*amp; d.legs[3].rotation.x=s*amp; d.legs[1].rotation.x=-s*amp; d.legs[2].rotation.x=-s*amp; }                              // trot: diagonal pairs
    const scared=d.state==="flee"||d.state==="dart"||(d.state==="down"), sniff=d.state==="sniff";
    d.tail.rotation.y=scared?Math.sin(d.t*6)*0.1:Math.sin(d.t*(sniff?16:11))*0.55; d.tail.rotation.x=scared?0.7:0;
    d.head.rotation.x=sniff?0.55+Math.sin(d.t*9)*0.08:gait?Math.sin(d.ph*2)*0.05:0; d.head.rotation.y=sniff?Math.sin(d.t*1.7)*0.35:0;
    const bob=d.state==="down"?0:gait?Math.abs(Math.cos(d.ph))*(gait===2?0.05:0.02):0;
    d.g.position.set(d.x,terrainH(d.x,d.z)+bob+d.ky+d.lift*Math.abs(Math.sin(d.tilt)),d.z); d.g.rotation.set(0,d.yaw,d.tilt);
    d.stars.visible=d.state==="down" && d.dazed && d.ky<=0; if(d.stars.visible) DOG_STARS.rotation=tNow*0.004; }

  // ---- getting hit ----
  // a car box (centre cx,cz · facing yaw · half sizes hw,hl · velocity vx,vz) against dog d → 0 nothing · 1 dodged/bumped · 2 knocked over · 3 hard hit
  function dogCarHit(d,cx,cz,yaw,hw,hl,vx,vz,byPlayer){
    const c=Math.cos(yaw), s=Math.sin(yaw), dx=d.x-cx, dz=d.z-cz, lx=dx*c-dz*s, lz=dx*s+dz*c, ex=hw+d.rad, ez=hl+d.rad;
    if(Math.abs(lx)>=ex || Math.abs(lz)>=ez) return 0;
    let nx=lx, nz=lz; if(ex-Math.abs(lx)<ez-Math.abs(lz)) nx=(lx>=0?1:-1)*ex; else nz=(lz>=0?1:-1)*ez;                   // out of the car's way
    const px=d.x+(nx-lx)*c+(nz-lz)*s, pz=d.z-(nx-lx)*s+(nz-lz)*c; if(!pedBlocked(px,pz)){ d.x=px; d.z=pz; }
    if(d.state==="down") return 0;
    const dl=Math.hypot(dx,dz)||1, ox=dx/dl, oz=dz/dl, v=Math.hypot(vx,vz), closing=(vx*ox+vz*oz);
    if(v<DOG_BUMP || closing<DOG_BUMP*0.6){ if(d.state!=="flee") dogFlee(d,ox,oz,2,5.5); return 1; }
    if(v<DOG_KNOCK){ dogYelp(d,1,0.5); dogDust(d.x,d.z,4); d.kvy=2.4; d.ky=0.01; dogFlee(d,ox,oz,3.2,6); return 1; }                           // a bump: yelp, a hop, and away
    const hard=v>=DOG_HARD, ux=vx/v, uz=vz/v, side=(ox*uz-oz*ux)>0.05?1:(ox*uz-oz*ux)<-0.05?-1:(Math.random()<0.5?1:-1);
    let tx=ux*0.7+uz*side*0.85, tz=uz*0.7-ux*side*0.85; const tl=Math.hypot(tx,tz)||1; tx/=tl; tz/=tl;
    const k=clamp(v*(hard?0.7:0.55),2.5,12)/Math.sqrt(d.B.size);
    Object.assign(d,{state:"down",stT:0,kvx:tx*k,kvz:tz*k,kvy:Math.min(hard?6.5:4,1.5+v*0.25),ky:0.01,rollV:(hard?14:9)*(Math.random()<0.5?1:-1),spinV:(Math.random()-0.5)*(hard?9:4),
      dazed:hard,lieT:hard?3.4:1.5,upAt:0,fx:tx,fz:tz});
    dogYelp(d,hard?3:2,hard?1:0.75); dogDust(d.x,d.z,hard?12:7);
    if(byPlayer && !(d.hitCool>performance.now())){ d.hitCool=performance.now()+6000; fine(50,"Hit a dog"); }
    return hard?3:2; }
  function dogFlee(d,ox,oz,t,v){ const a=Math.atan2(ox,oz)+(Math.random()-0.5)*0.8; d.fx=Math.sin(a); d.fz=Math.cos(a); d.fT=t; d.fspd=v; dogFree(d,"flee"); }
  function dogDownStep(d,dt){
    if(!isFinite(d.x+d.z+d.kvx+d.kvz+d.kvy+d.ky+d.tilt)){ d.kvx=d.kvz=d.kvy=d.ky=0; d.tilt=Math.PI/2; if(!isFinite(d.x+d.z)){ d.x=d.g.position.x; d.z=d.g.position.z; } }
    const air=d.ky>0||d.kvy>0;
    if(air){ d.kvy-=18*dt; d.ky+=d.kvy*dt; d.tilt+=d.rollV*dt; d.yaw+=d.spinV*dt;
      if(d.ky<=0){ d.ky=0; if(d.kvy<-3.5){ d.kvy=-d.kvy*0.3; dogDust(d.x,d.z,3); } else d.kvy=0; d.kvx*=0.6; d.kvz*=0.6; d.rollV*=0.5; d.spinV*=0.4; } }
    else { const sp=Math.hypot(d.kvx,d.kvz), ns=Math.max(0,sp-9*dt); if(sp>0){ d.kvx*=ns/sp; d.kvz*=ns/sp; } d.yaw+=d.spinV*dt*Math.min(1,sp/2); }
    const nx=d.x+d.kvx*dt, nz=d.z+d.kvz*dt; if(pedBlocked(nx,nz)){ d.kvx*=-0.3; d.kvz*=-0.3; } else { d.x=nx; d.z=nz; }
    if(!air){ const side=Math.sin(d.tilt)>=0?1:-1, tgt=d.upAt?0:side*Math.PI/2;                                        // settle on whichever side it landed, later roll back up
      d.tilt=wrapA(d.tilt); d.tilt+=(tgt-d.tilt)*Math.min(1,dt*(d.upAt?4:10)); }
    if(!d.upAt && !air && Math.hypot(d.kvx,d.kvz)<0.2) d.upAt=d.stT+d.lieT;
    if(d.upAt && d.stT>d.upAt+0.5){ d.tilt=0; d.dazed=false; dogFlee(d,d.fx,d.fz,3,6.5); } }
  // traffic and wrecks against dogs (your car is handled in the frame)
  function dogTraffic(d){ if(Math.abs(d.x-pos.x)>60 || Math.abs(d.z-pos.z)>60) return;
    for(const n of npcs){ const m=n.mesh.position; if(Math.abs(m.x-d.x)>6 || Math.abs(m.z-d.z)>6) continue; if(n.state==="wreck" && n.wy>1) continue;
      const [vx,vz]=npcVel(n), y=n.vyaw===undefined?n.yaw:n.vyaw; if(dogCarHit(d,m.x,m.z,y,npcBoxHW(n),npcBoxHL(n),vx,vz,false)>=2) return; } }

  // ---- effects: dust puffs, yelps, barks ----
  const DUST_MAT=new THREE.MeshLambertMaterial({color:0xc9bda6,transparent:true,opacity:0.6,depthWrite:false}), DUST_GEO=new THREE.SphereGeometry(0.12,7,5);
  const dust=[]; for(let i=0;i<24;i++){ const m=new THREE.Mesh(DUST_GEO,DUST_MAT.clone()); m.visible=false; m.castShadow=false; scene.add(m); dust.push({m,life:0,vx:0,vy:0,vz:0}); }
  let dustI=0;
  function dogDust(x,z,n){ const y=terrainH(x,z); for(let i=0;i<n;i++){ const p=dust[dustI++%dust.length], a=Math.random()*Math.PI*2, v=0.6+Math.random()*1.6;
      p.m.position.set(x+Math.cos(a)*0.15,y+0.1,z+Math.sin(a)*0.15); p.vx=Math.cos(a)*v; p.vz=Math.sin(a)*v; p.vy=0.4+Math.random()*0.9; p.life=p.max=0.55+Math.random()*0.4; p.m.scale.setScalar(0.6); p.m.visible=true; } }
  function updateDust(dt){ for(const p of dust){ if(!p.m.visible) continue; p.life-=dt; if(p.life<=0){ p.m.visible=false; continue; }
      const k=1-p.life/p.max; p.m.position.x+=p.vx*dt; p.m.position.y+=p.vy*dt; p.m.position.z+=p.vz*dt; p.vx*=0.92; p.vz*=0.92; p.vy*=0.9;
      p.m.scale.setScalar(0.6+k*1.8); p.m.material.opacity=0.55*(1-k); } }
  function dogVoice(d,dist){ return snd.ctx && snd.master && dist<45 ? Math.max(0.15,1-dist/45) : 0; }
  // "kai-kai!": short squeals sweeping down; small dogs higher, more of them for a harder knock
  function dogYelp(d,n,level){ const vol=dogVoice(d,Math.hypot(d.x-pos.x,d.z-pos.z)); if(!vol) return; const C=snd.ctx, base=1500/Math.sqrt(d.B.size);
    for(let i=0;i<n;i++){ const t=C.currentTime+0.02+i*0.17, o=C.createOscillator(), g=C.createGain(), f=C.createBiquadFilter(); o.type="sawtooth"; f.type="bandpass"; f.frequency.value=base*1.1; f.Q.value=2.5;
      const f0=base*(1.05-i*0.06)*(0.95+Math.random()*0.1); o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f0*1.25,t+0.03); o.frequency.exponentialRampToValueAtTime(f0*0.55,t+0.14);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.32*level*vol,t+0.012); g.gain.exponentialRampToValueAtTime(0.0001,t+0.15);
      o.connect(f); f.connect(g); g.connect(snd.master); o.start(t); o.stop(t+0.18); } }
  function dogBark(d){ const vol=dogVoice(d,Math.hypot(d.x-pos.x,d.z-pos.z)); if(!vol) return; const C=snd.ctx, base=420/Math.sqrt(d.B.size), n=1+(Math.random()*2|0);
    for(let i=0;i<n;i++){ const t=C.currentTime+0.02+i*0.22, o=C.createOscillator(), g=C.createGain(), f=C.createBiquadFilter(); o.type="square"; f.type="bandpass"; f.frequency.value=base*2.2; f.Q.value=1.6;
      o.frequency.setValueAtTime(base*1.3,t); o.frequency.exponentialRampToValueAtTime(base*0.8,t+0.09);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.2*vol,t+0.008); g.gain.exponentialRampToValueAtTime(0.0001,t+0.11);
      o.connect(f); f.connect(g); g.connect(snd.master); o.start(t); o.stop(t+0.13); } }

  // ---- highway: a long north–south road every 11 blocks, 100 km/h, darker tarmac, double yellow, green signs ----
  const HW_SURF=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x45484e}), HW_YEL=new THREE.MeshLambertMaterial({color:0xf2c23e}), HW_WHT=new THREE.MeshLambertMaterial({color:0xeef0ee});
  const HW_SIGN_TEX=(()=>{ const c=document.createElement("canvas"); c.width=256; c.height=128; const x=c.getContext("2d"); x.fillStyle="#1f6b3f"; x.fillRect(0,0,256,128); x.strokeStyle="#fff"; x.lineWidth=6; x.strokeRect(8,8,240,112);
    x.fillStyle="#fff"; x.font="800 40px Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("HIGHWAY",128,46); x.font="700 30px Nunito Sans, sans-serif"; x.fillText("limit 100 km/h",128,90); return new THREE.CanvasTexture(c); })();
  function highwayDecor(base){ const X=base.x, z0=base.z+7, z1=base.z+33;
    const ov=new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W,z1-z0),HW_SURF); ov.rotation.x=-Math.PI/2; ov.position.set(X,0.027,(z0+z1)/2); ov.receiveShadow=true; TARGET.add(ov);
    for(const o of [-0.16,0.16]){ const l=new THREE.Mesh(new THREE.PlaneGeometry(0.12,z1-z0),HW_YEL); l.rotation.x=-Math.PI/2; l.position.set(X+o,0.037,(z0+z1)/2); TARGET.add(l); }
    for(const o of [-2.75,2.75]){ const l=new THREE.Mesh(new THREE.PlaneGeometry(0.16,z1-z0),HW_WHT); l.rotation.x=-Math.PI/2; l.position.set(X+o,0.037,(z0+z1)/2); TARGET.add(l); }
    if(!isRiverRow(base.z/CHUNK) && !isRailRow(base.z/CHUNK) && ((base.z/CHUNK)&1)===0){ const g=new THREE.Group(); g.position.set(X-4.2,0,base.z+22); g.rotation.y=Math.PI; TARGET.add(g);   // faces northbound traffic
      box(g,0.14,3.2,0.14,-0.9,1.6,0,tPole); box(g,0.14,3.2,0.14,0.9,1.6,0,tPole);
      const b=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.2),new THREE.MeshBasicMaterial({map:HW_SIGN_TEX})); b.position.set(0,3.2,0.09); g.add(b); box(g,2.5,1.3,0.1,0,3.2,0,0x1f6b3f);
      obstacles.push({x:X-4.2-0.9,z:base.z+22,r:0.15},{x:X-4.2+0.9,z:base.z+22,r:0.15}); } }

  // ---- river row: water fills the block, stone banks, and every crossing street becomes a bridge with railings and piers ----
  const WATER_MAT=new THREE.MeshPhongMaterial({color:0x2c6a8e,shininess:28,specular:0x3c6a84,transparent:true,opacity:0.94}), RSTONE=new THREE.MeshLambertMaterial({color:0x9a958c}), RAILM=new THREE.MeshLambertMaterial({color:0xd5d8dc});
  function buildRiver(base,rec){ rec.gt.visible=false; rec.river=true; const X=base.x, Z=base.z, L=CHUNK, hW=hwCol(X), hE=hwCol(X+L), wx0=X+hW+0.2, wx1=X+L-hE-0.2;
    const w=new THREE.Mesh(new THREE.PlaneGeometry(wx1-wx0,L-6),WATER_MAT); w.rotation.x=-Math.PI/2; w.position.set((wx0+wx1)/2,-0.55,Z+L/2); w.receiveShadow=true; TARGET.add(w); rec.water=w;
    const bed=new THREE.Mesh(new THREE.PlaneGeometry(L,L),new THREE.MeshLambertMaterial({color:0x2c4f60})); bed.rotation.x=-Math.PI/2; bed.position.set(X+L/2,-1.4,Z+L/2); TARGET.add(bed);
    // stone banks / bridge sides down to the water
    box(TARGET,wx1-wx0,1.5,0.4,(wx0+wx1)/2,-0.7,Z+3.2,RSTONE); box(TARGET,wx1-wx0,1.5,0.4,(wx0+wx1)/2,-0.7,Z+L-3.2,RSTONE);
    box(TARGET,0.4,1.5,L-6,wx0,-0.7,Z+L/2,RSTONE); box(TARGET,0.4,1.5,L-6,wx1,-0.7,Z+L/2,RSTONE);
    // this chunk's bridge (the street along x = X): deck edge, railings both sides, piers — wider for an avenue
    const rw=hW+0.15; box(TARGET,2*hW+0.6,0.42,L-6,X,-0.2,Z+L/2,0x6e7178);
    for(const sd of [-1,1]){ for(let z=Z+3.6;z<=Z+L-3.4;z+=3.05) box(TARGET,0.14,0.95,0.14,X+sd*rw,0.47,z,RAILM);
      box(TARGET,0.1,0.12,L-6.6,X+sd*rw,0.95,Z+L/2,RAILM); box(TARGET,0.08,0.08,L-6.6,X+sd*rw,0.55,Z+L/2,RAILM);
      boxObs.push({minX:X+sd*rw-0.18,maxX:X+sd*rw+0.18,minZ:Z+3.4,maxZ:Z+L-3.4}); }
    for(const z of [Z+14,Z+26]){ const p=new THREE.Mesh(new THREE.CylinderGeometry(0.75,0.85,1.6,12),RSTONE); p.position.set(X,-1.0,z); g_add(p); }
    boxObs.push({minX:wx0+0.2,maxX:wx1-0.2,minZ:Z+3.4,maxZ:Z+L-3.4});                     // the water itself: you can't drive in
    if(Math.random()<0.45){ const b=new THREE.Group(); b.position.set(wx0+5+Math.random()*(wx1-wx0-10),-0.5,Z+12+Math.random()*16); b.rotation.y=Math.random()*3; TARGET.add(b);   // a little moored boat
      box(b,1.4,0.5,3.4,0,0.1,0,0xf4efe6); box(b,1.0,0.4,1.1,0,0.55,-0.3,0x3f6fd1); rec.boat=b; }
    placed.push({cx:X+L/2,cz:Z+L/2,hx:L/2,hz:L/2}); }
  function g_add(m){ m.castShadow=true; TARGET.add(m); }

  // ---- railway row: a line through the middle of the block, level crossings with barriers where streets cross ----
  const SLEEPER_GEO=new THREE.BoxGeometry(0.32,0.1,2.5), SLEEPER_MAT=new THREE.MeshLambertMaterial({color:0x6b5440}), RAIL_MAT=new THREE.MeshLambertMaterial({color:0x8d939b}),
        BALLAST=new THREE.MeshLambertMaterial({color:0x8f8a82}), STRIPE_TEX=(()=>{ const c=document.createElement("canvas"); c.width=128; c.height=8; const x=c.getContext("2d"); for(let i=0;i<8;i++){ x.fillStyle=i%2?"#ffffff":"#d63a30"; x.fillRect(i*16,0,16,8); } return new THREE.CanvasTexture(c); })();
  function buildRail(base,rec){ const X=base.x, Z=base.z, zr=Z+20, L=CHUNK, hW=hwCol(X), hE=hwCol(X+L); rec.rails=[];
    const bal=new THREE.Mesh(new THREE.PlaneGeometry(L,3.4),BALLAST); bal.rotation.x=-Math.PI/2; bal.position.set(X+L/2,0.03,zr); bal.receiveShadow=true; TARGET.add(bal);
    const sl=new THREE.InstancedMesh(SLEEPER_GEO,SLEEPER_MAT,29), mm=new THREE.Matrix4(); for(let i=0;i<29;i++){ mm.makeTranslation(X+0.7+i*1.4,0.08,zr); sl.setMatrixAt(i,mm); } sl.receiveShadow=true; TARGET.add(sl);
    for(const o of [-0.72,0.72]) box(TARGET,L,0.12,0.1,X+L/2,0.18,zr+o,RAIL_MAT).castShadow=false;
    // low fences keep cars off the tracks inside the block
    { const f0=X+hW+1.4, f1=X+L-hE-1.4; for(const sd of [-1,1]){ const fz=zr+sd*2.9; box(TARGET,f1-f0,0.08,0.08,(f0+f1)/2,0.75,fz,0xb98a63); for(let x=f0+0.1;x<=f1-0.1;x+=3.5) box(TARGET,0.12,0.9,0.12,x,0.45,fz,0x9c7450);
      boxObs.push({minX:f0,maxX:f1,minZ:fz-0.15,maxZ:fz+0.15}); } }
    // level crossing on this chunk's street (x = X): a rubber panel, a barrier + lights for each direction
    const pan=new THREE.Mesh(new THREE.PlaneGeometry(2*hW,3.4),new THREE.MeshLambertMaterial({color:0x3a3c40})); pan.rotation.x=-Math.PI/2; pan.position.set(X,0.031,zr); TARGET.add(pan);
    for(const o of [-0.72,0.72]) box(TARGET,2*hW,0.04,0.1,X,0.05,zr+o,RAIL_MAT);
    const R={X,zr,arms:[],lamps:[],ang:1.45};
    for(const [sd,dz] of [[-1,-1],[1,1]]){ // sd=-1: northbound side (west of the centre line), +1 southbound
      const px=X+sd*(hW+0.7), pz=zr+dz*4.3, g=new THREE.Group(); g.position.set(px,0,pz); TARGET.add(g);
      box(g,0.18,1.4,0.18,0,0.7,0,0x5d6470); box(g,0.3,0.3,0.3,0,1.05,0,0x2a2d33);
      const piv=new THREE.Group(); piv.position.set(0,1.05,0); g.add(piv);
      const aL=hW+0.5, arm=new THREE.Mesh(new THREE.BoxGeometry(aL,0.1,0.1),new THREE.MeshLambertMaterial({map:STRIPE_TEX})); arm.position.x=-sd*aL/2; arm.castShadow=true; piv.add(arm);
      R.arms.push({piv,sd});
      const lg=new THREE.Group(); lg.position.set(0,2.1,0); g.add(lg); box(lg,0.12,0.9,0.12,0,-0.3,0,0x5d6470);
      const cb=new THREE.Group(); cb.position.set(0,0.55,0); lg.add(cb); for(const r of [0.62,-0.62]){ const m=box(cb,1.0,0.14,0.04,0,0,0,0xffffff); m.rotation.z=r; }
      for(const lx of [-0.26,0.26]){ const lamp=glowLamp(lg,lx,0,dz>0?0.08:-0.08,0xff2a1a,0xff3018,0.2,0.2,1.3); if(dz<0) lamp.children[1].position.z=-0.25; else lamp.children[1].position.z=0.25; R.lamps.push(lamp); }
      obstacles.push({x:px,z:pz,r:0.25}); }
    rec.rails.push(R);
    placed.push({cx:X+L/2,cz:zr,hx:L/2,hz:4}); }

  // ---- a home for sale: house + garage + driveway (buy it with G when parked in front) ----
  const SALE_CACHE={}, SALE_TEX=(price)=>{ if(SALE_CACHE[price]) return SALE_CACHE[price]; const c=document.createElement("canvas"); c.width=256; c.height=160; const x=c.getContext("2d"); x.fillStyle="#ffffff"; x.fillRect(0,0,256,160); x.fillStyle="#d63a30"; x.fillRect(0,0,256,54);
    x.fillStyle="#fff"; x.font="800 38px Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("FOR SALE",128,29); x.fillStyle="#2b2f45"; x.font="800 44px Fredoka, Nunito Sans, sans-serif"; x.fillText("$"+price.toLocaleString(),128,106); return SALE_CACHE[price]=outsideSeed(()=>new THREE.CanvasTexture(c)); };   // one per price, however many times a home is streamed in
  function placeHome(bx,bz,e,cx,cz){ const [hx,hz,yaw]=shopFrame(bx,bz,e), price=homePrice(cx,cz), owned=(ownedHome===cx+","+cz);
    const g=new THREE.Group(); g.position.set(hx,0,hz); g.rotation.y=yaw; TARGET.add(g);
    const ob=(lx,lz,ex,ez)=>{ const [wx,wz]=worldFromLocal(hx,hz,yaw,lx,lz); obbObs.push({x:wx,z:wz,c:Math.cos(yaw),s:Math.sin(yaw),hx:ex,hz:ez}); };
    const hg=new THREE.Group(); hg.position.set(-4.6,0,-0.4); hg.scale.setScalar(1.35); g.add(hg); bHouse(hg); ob(-4.6,-0.4,3.45,4.1);
    const wall=new THREE.MeshLambertMaterial({color:0xe9e2d4}), H=3;
    box(g,6.2,H,0.25,5.2,H/2,-2.9,wall); ob(5.2,-2.9,3.1,0.13); for(const sx of [2.1,8.3]){ box(g,0.25,H,7.2,sx,H/2,0.6,wall); ob(sx,0.6,0.13,3.6); }
    box(g,6.2,0.6,0.25,5.2,H-0.3,4.1,wall); box(g,5.6,0.3,0.4,5.2,H-0.75,3.95,0x8a8f97);
    const roof=new THREE.Group(); g.add(roof); box(roof,6.8,0.3,7.8,5.2,H+0.15,0.6,HOUSE_ROOF_B);
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(5.9,6.9),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0xb5b1a8})); fl.rotation.x=-Math.PI/2; fl.position.set(5.2,0.036,0.6); fl.receiveShadow=true; g.add(fl);
    const dw=new THREE.Mesh(new THREE.PlaneGeometry(5.6,6.4),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x9a9da0})); dw.rotation.x=-Math.PI/2; dw.position.set(5.2,0.04,7.3); dw.receiveShadow=true; g.add(dw);
    const sale=new THREE.Group(); sale.position.set(0.6,0,9.2); g.add(sale); box(sale,0.1,1.6,0.1,0,0.8,0,tPole);
    const bd=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.82),new THREE.MeshBasicMaterial({map:SALE_TEX(price)})); bd.position.set(0,1.6,0.06); sale.add(bd); box(sale,1.36,0.88,0.06,0,1.6,0,0xffffff); sale.visible=!owned;
    const mail=new THREE.Group(); mail.position.set(1.5,0,9.6); g.add(mail); box(mail,0.1,1.0,0.1,0,0.5,0,tPole); box(mail,0.45,0.32,0.6,0,1.12,0,0x7a5bd1); mail.visible=owned;
    { const [wx,wz]=worldFromLocal(hx,hz,yaw,0.6,9.2); obstacles.push({x:wx,z:wz,r:0.18}); }
    placed.push({cx:hx,cz:hz,hx:9,hz:9});
    return {key:cx+","+cz,cx:hx,cz:hz,yaw,roof,sale,mail,price}; }


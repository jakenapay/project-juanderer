  // ---- street furniture & greenery ----
  const tPole=new THREE.MeshLambertMaterial({color:0x5d6470}), tSignG=new THREE.MeshLambertMaterial({color:0x2f7d4f}), tWhite=new THREE.MeshLambertMaterial({color:0xf4f5f2}), tRed=new THREE.MeshLambertMaterial({color:0xd23b31});
  const BUSH_COLS=[0x6f9a4f,0x5f8a45,0x7fa95a,0x587f3e];
  function freeSpot(x,z,m){ return !placed.some(p=>Math.abs(x-p.cx)<p.hx+m && Math.abs(z-p.cz)<p.hz+m); }
  function streetLamp(x,z,yaw){ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; TARGET.add(g);
    box(g,0.16,4.7,0.16,0,2.35,0,tPole); box(g,0.1,0.1,1.5,0,4.62,0.7,tPole); box(g,0.6,0.16,0.34,0,4.5,1.4,tLampHead).castShadow=false;
    const gl=new THREE.Mesh(LAMP_GLOW_GEO,LAMP_GLOW_MAT); gl.position.set(0,0.07,1.8); gl.renderOrder=2; g.add(gl);
    obstacles.push({x,z,r:0.25}); }
  function streetSign(x,z){ const g=new THREE.Group(); g.position.set(x,0,z); TARGET.add(g);   // corner street-name blades
    box(g,0.1,3.1,0.1,0,1.55,0,tPole); box(g,1.7,0.34,0.05,0,3.0,0,tSignG); box(g,0.05,0.34,1.7,0,2.6,0,tSignG);
    box(g,1.1,0.07,0.07,0,3.0,0,tWhite); box(g,0.07,0.07,1.1,0,2.6,0,tWhite);
    obstacles.push({x,z,r:0.2}); }
  function speedSign(x,z,yaw){ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; TARGET.add(g);   // round speed-limit sign facing traffic
    box(g,0.09,2.2,0.09,0,1.1,0,tPole);
    const ring=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.05,20),tRed); ring.rotation.x=Math.PI/2; ring.position.set(0,2.35,0.05); g.add(ring);
    const face=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.32,0.06,20),tWhite); face.rotation.x=Math.PI/2; face.position.set(0,2.35,0.07); g.add(face);
    for(const dx of [-0.11,0.11]){ box(g,0.13,0.26,0.03,dx,2.35,0.11,tDark); box(g,0.06,0.15,0.035,dx,2.35,0.115,tWhite); }   // stylised "40"
    obstacles.push({x,z,r:0.18}); }
  function bush(x,z){ const g=new THREE.Group(); g.position.set(x,0,z); if(!NATURE) TARGET.add(g); const n=2+(Math.random()*3|0);
    for(let i=0;i<n;i++){ const r=0.45+Math.random()*0.35, col=pick(BUSH_COLS), px=(Math.random()-0.5)*1.1, pz=(Math.random()-0.5)*1.1, rx=Math.random()*3, ry=Math.random()*3; part(g,new THREE.IcosahedronGeometry(r,0),col,px,r*0.75,pz,rx,ry,0); }
    obstacles.push({x,z,r:0.85}); }
  function streetDetails(base){
    const raNear=(X,Z,x,z)=>isRoundabout(X,Z)&&Math.hypot(x-X,z-Z)<15;
    const corners=[[base.x,base.z],[base.x,base.z+CHUNK],[base.x+CHUNK,base.z]];
    const inLot=(x,z)=>slots.some(sl=>Math.hypot(sl.x-x,sl.z-z)<4.4) || placed.some(p=>Math.abs(x-p.cx)<p.hx+1.6 && Math.abs(z-p.cz)<p.hz+1.6);   // keep posts out of parking lots & their driveways
    const offRoad=(x,z)=>{ const X=Math.round(x/CHUNK)*CHUNK, Z=Math.round(z/CHUNK)*CHUNK; return Math.abs(x-X)>hwCol(X)+0.4 && Math.abs(z-Z)>hwRow(Z)+0.4; };   // not on any street or avenue
    const okAt=(x,z)=>offRoad(x,z) && freeSpot(x,z,0.4) && !inLot(x,z) && !corners.some(([X,Z])=>raNear(X,Z,x,z));
    const kx=base.x+hwCol(base.x), kz=base.z+hwRow(base.z);   // kerb of the west / south road (a 4-lane avenue is twice as wide as a street)
    // lamps along this block's west and south roads (clear of the mid-block driveways)
    for(const t of [12,28]){ for(const dt of [0,-5,5,-9,9]){ const a=[kx+0.7,base.z+t+dt]; if(okAt(a[0],a[1])){ streetLamp(a[0],a[1],-Math.PI/2); break; } }   // slide along the kerb to a clear spot (beside the building, not in the lot)
      for(const dt of [0,-5,5,-9,9]){ const b=[base.x+t+dt,kz+0.7]; if(okAt(b[0],b[1])){ streetLamp(b[0],b[1],Math.PI); break; } } }
    if(!isRoundabout(base.x,base.z) && !hasLights(base.x,base.z) && okAt(kx+2.6,kz+2.6)) streetSign(kx+2.6,kz+2.6);
    if(Math.random()<0.45){ if(Math.random()<0.5){ if(okAt(kx+0.9,base.z+33)) speedSign(kx+0.9,base.z+33,0); }       // for southbound traffic
      else if(okAt(base.x+33,kz+0.9)) speedSign(base.x+33,kz+0.9,-Math.PI/2); }                                      // for eastbound traffic
  }


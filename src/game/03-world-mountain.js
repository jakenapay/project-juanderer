  // ---- mountain block: a hill whose road climbs from the street, spirals round and tops out at a lookout ----
  const MTN_H=6, MTN_N=69, MTN_RES=0.5, MTN_HALF=17;   // summit height; height-grid size / spacing (local metres)
  function mtnCenterline(){ // local coords; the street is at +z (local z = 17 is the kerb). Returns [{x,z,y}] every ~0.5 m
    const pts=[], R0=10, R1=4.6, TH=1.4*Math.PI, LS=17;
    for(let z=17;z>0;z-=0.5) pts.push({x:R0,z,s:17-z});
    const n=Math.ceil(TH*8/0.5);
    for(let i=0;i<=n;i++){ const u=i/n, th=-u*TH, r=R0+(R1-R0)*u*u*(3-2*u)*0.9+(R1-R0)*0.1*u; pts.push({x:r*Math.cos(th),z:r*Math.sin(th),th}); }   // from the east side, round the back, the far side and up toward the street side
    let L=0; for(let i=0;i<pts.length;i++){ if(i) L+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z); pts[i].s=L; }
    const flat=6, tot=L; for(const p of pts){ const u=Math.max(0,(p.s-flat)/(tot-flat)); p.y=MTN_H*(u*u*(3-2*u)*0.35+u*0.65); }   // gentle start, steady climb
    return pts;
  }
  const MTN_LINE=mtnCenterline();
  function mtnHeightLocal(x,z,mesh){ // terrain height at a local point: road surface on the road, steep-ish embankments, flat summit pad (mesh=true: tucked just under the road so it never pokes through)
    let bd=1e9, by=0; for(let i=0;i<MTN_LINE.length;i+=1){ const p=MTN_LINE[i], d=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z); if(d<bd){ bd=d; by=p.y; } }
    const d=Math.sqrt(bd), r=Math.hypot(x,z);
    if(d<=3.1) return mesh ? by-0.3 : by;
    let h=Math.max(0, by-1.15*(d-3.1)); if(mesh && d<3.9) h=Math.min(h,by-0.3+(d-3.1)*0.4);                               // falls away from the road edge
    const pad = r<6.2 ? MTN_H : Math.max(0, MTN_H-1.6*(r-6.2));   // flat summit reaches past the railing        // summit pad and its slopes
    h=Math.max(h,pad);
    const m=Math.max(Math.abs(x),Math.abs(z)); h*=Math.max(0,Math.min(1,(16-m)/2.6));   // back to street level at the block edge
    return h;
  }
  function buildMountain(bx,bz,e){
    const yaw=[Math.PI,0,Math.PI/2,-Math.PI/2][e];
    const g=new THREE.Group(); g.position.set(bx,0,bz); g.rotation.y=yaw; TARGET.add(g);
    // height grid (local), shared by the terrain mesh and the driving physics
    const H=new Float32Array(MTN_N*MTN_N); for(let j=0;j<MTN_N;j++) for(let i=0;i<MTN_N;i++) H[j*MTN_N+i]=mtnHeightLocal(-MTN_HALF+i*MTN_RES,-MTN_HALF+j*MTN_RES);
    const M={cx:bx,cz:bz,yaw,c:Math.cos(yaw),s:Math.sin(yaw),H};
    // terrain mesh
    const seg=68, geo=new THREE.PlaneGeometry(MTN_HALF*2,MTN_HALF*2,seg,seg); geo.rotateX(-Math.PI/2);
    const pa=geo.attributes.position; for(let k=0;k<pa.count;k++){ const lx=pa.getX(k), lz=pa.getZ(k), m=Math.max(Math.abs(lx),Math.abs(lz)); pa.setY(k, (m>16.2?0:Math.max(0,mtnHeightLocal(lx,lz,true)))+0.015); }
    geo.computeVertexNormals();
    const hill=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x86a865,polygonOffset:true,polygonOffsetFactor:-1})); hill.receiveShadow=true; hill.castShadow=true; g.add(hill);
    // road ribbon that follows the climb
    const N=MTN_LINE.length, W=5.6, rp=new Float32Array(N*6), idx=[];
    for(let i=0;i<N;i++){ const p=MTN_LINE[i], a=MTN_LINE[Math.max(0,i-1)], b=MTN_LINE[Math.min(N-1,i+1)]; let tx=b.x-a.x, tz=b.z-a.z; const tl=Math.hypot(tx,tz)||1; tx/=tl; tz/=tl;
      const nx=-tz, nz=tx; rp.set([p.x+nx*W/2,p.y+0.08,p.z+nz*W/2, p.x-nx*W/2,p.y+0.08,p.z-nz*W/2],i*6); }
    for(let i=0;i<N-1;i++){ const a=i*2,b=i*2+1,c=(i+1)*2,d=(i+1)*2+1; idx.push(a,c,b,b,c,d); }
    const rg=new THREE.BufferGeometry(); rg.setAttribute("position",new THREE.BufferAttribute(rp,3)); rg.setIndex(idx); rg.computeVertexNormals();
    const road=new THREE.Mesh(rg,new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:ROAD_CFG.surf,side:THREE.DoubleSide})); road.receiveShadow=true; g.add(road);
    // summit pad
    const padM=new THREE.Mesh(new THREE.CircleGeometry(5.4,28),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x9c9a94})); padM.rotation.x=-Math.PI/2; padM.position.y=MTN_H+0.07; padM.receiveShadow=true; g.add(padM);
    // centre-line dashes
    if(ROAD_CFG.dash){ const dm=new THREE.MeshLambertMaterial({color:ROAD_CFG.dash}), dg=new THREE.PlaneGeometry(0.28,1.6); dg.rotateX(-Math.PI/2);
      for(let i=4;i<N-6;i+=7){ const p=MTN_LINE[i], q=MTN_LINE[i+2], d=new THREE.Mesh(dg,dm); d.position.set(p.x,p.y+0.11,p.z); d.rotation.order="YXZ"; d.rotation.y=Math.atan2(q.x-p.x,q.z-p.z); d.rotation.x=-Math.atan2(q.y-p.y,Math.hypot(q.x-p.x,q.z-p.z)); g.add(d); } }
    // guard-rail on the drop side once the road is up off the ground
    const rail=new THREE.MeshLambertMaterial({color:0xd5d8dc}), postM=new THREE.MeshLambertMaterial({color:0x6c727b}); let lastPost=null;
    for(let i=0;i<N;i+=5){ const p=MTN_LINE[i]; if(p.y<0.7 || p.s>MTN_LINE[N-1].s-3) { lastPost=null; continue; }
      const a=MTN_LINE[Math.max(0,i-1)], b=MTN_LINE[Math.min(N-1,i+1)]; let tx=b.x-a.x, tz=b.z-a.z; const tl=Math.hypot(tx,tz)||1;
      // outward = away from the hill centre
      let nx=-tz/tl, nz=tx/tl; if(nx*p.x+nz*p.z<0){ nx=-nx; nz=-nz; }
      const px=p.x+nx*3.25, pz=p.z+nz*3.25, py=p.y;
      box(g,0.14,0.9,0.14,px,py+0.45,pz,postM);
      if(lastPost){ const dx=px-lastPost[0], dz=pz-lastPost[1], dy=py-lastPost[2], L=Math.hypot(dx,dz); const r=box(g,0.08,0.22,L,(px+lastPost[0])/2,(py+lastPost[2])/2+0.75,(pz+lastPost[1])/2,rail); r.rotation.order="YXZ"; r.rotation.y=Math.atan2(dx,dz); r.rotation.x=-Math.atan2(dy,L); r.castShadow=false; }
      lastPost=[px,pz,py];
      const [wx,wz]=worldFromLocal(bx,bz,yaw,px,pz); obstacles.push({x:wx,z:wz,r:0.25}); }
    // lookout: railing ring (open where the road arrives), benches, a coin telescope and a sign
    const endP=MTN_LINE[N-1], openA=Math.atan2(endP.z,endP.x), wood=new THREE.MeshLambertMaterial({color:0x9c7450});
    for(let k=0;k<26;k++){ const a=k/26*Math.PI*2, da=Math.abs(Math.atan2(Math.sin(a-openA),Math.cos(a-openA))); if(da<0.75) continue;
      const x=Math.cos(a)*5.1, z=Math.sin(a)*5.1; box(g,0.14,1.0,0.14,x,MTN_H+0.5,z,wood);
      const a2=(k+1)/26*Math.PI*2, da2=Math.abs(Math.atan2(Math.sin(a2-openA),Math.cos(a2-openA)));
      if(da2>=0.75){ const x2=Math.cos(a2)*5.1, z2=Math.sin(a2)*5.1, L=Math.hypot(x2-x,z2-z); const r=box(g,0.08,0.1,L,(x+x2)/2,MTN_H+0.9,(z+z2)/2,wood); r.rotation.y=Math.atan2(x2-x,z2-z); }
      const [wx,wz]=worldFromLocal(bx,bz,yaw,x,z); obstacles.push({x:wx,z:wz,r:0.3}); }
    const bench=(a)=>{ const x=Math.cos(a)*3.9, z=Math.sin(a)*3.9, b=new THREE.Group(); b.position.set(x,MTN_H,z); b.rotation.y=Math.atan2(-x,-z)+Math.PI; g.add(b);
      box(b,1.6,0.08,0.45,0,0.45,0,wood); box(b,1.6,0.4,0.06,0,0.75,-0.22,wood); box(b,0.08,0.45,0.4,-0.7,0.22,0,tDark); box(b,0.08,0.45,0.4,0.7,0.22,0,tDark);
      const [wx,wz]=worldFromLocal(bx,bz,yaw,x,z); obstacles.push({x:wx,z:wz,r:0.8}); };
    bench(openA+Math.PI*0.75); bench(openA-Math.PI*0.75);
    { const a=openA+Math.PI, x=Math.cos(a)*3.6, z=Math.sin(a)*3.6; box(g,0.12,1.1,0.12,x,MTN_H+0.55,z,tDark);
      const sc=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.17,0.7,10),new THREE.MeshLambertMaterial({color:0x3f7d55})); sc.rotation.x=Math.PI/2.4; sc.position.set(x,MTN_H+1.2,z); sc.rotation.y=a; g.add(sc);
      const [wx,wz]=worldFromLocal(bx,bz,yaw,x,z); obstacles.push({x:wx,z:wz,r:0.35}); }
    // brown "lookout" sign at the bottom, beside the entrance
    { const x=13.6, z=15.2; box(g,0.1,2.0,0.1,x,1.0,z,tPole); box(g,1.2,0.8,0.08,x,2.2,z+0.06,0x7a4b2a);
      const tri=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.45,3),tWhite); tri.position.set(x,2.2,z+0.13); tri.rotation.x=Math.PI/2; tri.rotation.z=Math.PI; tri.scale.z=0.15; g.add(tri);
      const [wx,wz]=worldFromLocal(bx,bz,yaw,x,z); obstacles.push({x:wx,z:wz,r:0.2}); }
    // pines and rocks on the slopes, standing on the ground
    for(let t=0;t<34;t++){ const x=rand(-15,15), z=rand(-15,15); let bd=1e9; for(let i=0;i<N;i+=3){ const p=MTN_LINE[i]; bd=Math.min(bd,Math.hypot(p.x-x,p.z-z)); }
      if(bd<4.4 || Math.hypot(x,z)<6.2) continue; const y=sampleMtnLocal(M,x,z);
      const tr=new THREE.Group(); tr.position.set(x,y,z); g.add(tr);
      if(Math.random()<0.75){ const th=rand(0.9,1.5); const trunk=mesh(new THREE.CylinderGeometry(0.16,0.22,th,6),pick(BARK),true); trunk.position.y=th/2; tr.add(trunk);
        let base=th-0.2, cr=rand(0.9,1.3), ch=rand(1.2,1.6); for(let k=0;k<3;k++){ const cone=mesh(new THREE.ConeGeometry(cr*(1-k*0.24),ch,7),pick(LEAF),true); cone.position.y=base+ch/2; tr.add(cone); base+=ch*0.52; } }
      else { const rk=mesh(new THREE.DodecahedronGeometry(rand(0.4,0.8),0),0x9a9690,true); rk.position.y=0.25; rk.rotation.set(rand(0,3),rand(0,3),0); tr.add(rk); }
      const [wx,wz]=worldFromLocal(bx,bz,yaw,x,z); obstacles.push({x:wx,z:wz,r:0.7}); }
    placed.push({cx:bx,cz:bz,hx:14,hz:14});
    return M;
  }
  function sampleMtnLocal(M,x,z){ // bilinear lookup in a mountain's height grid (local coords)
    const fx=(x+MTN_HALF)/MTN_RES, fz=(z+MTN_HALF)/MTN_RES; if(fx<0||fz<0||fx>=MTN_N-1||fz>=MTN_N-1) return 0;
    const i=Math.floor(fx), j=Math.floor(fz), u=fx-i, v=fz-j, H=M.H, k=j*MTN_N+i;
    return (H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+MTN_N]*(1-u)+H[k+MTN_N+1]*u)*v; }
  function terrainH(x,z){ const rec=chunks.get(Math.floor(x/CHUNK)+","+Math.floor(z/CHUNK)); if(!rec||!rec.mtn) return 0;
    const M=rec.mtn, dx=x-M.cx, dz=z-M.cz; return sampleMtnLocal(M, dx*M.c-dz*M.s, dx*M.s+dz*M.c); }


  // =========================== MAP BORDER ===========================
  // a low concrete wall with a brand-coloured stripe all round the fixed map (see MAP_HALF in 01-world-chunks.js).
  // The player bumps into it (42-frame.js); traffic and people that wander past it are taken away behind it.
  const MAP_WALLS=[[0,MAP_EDGE+0.35,MAP_EDGE+0.7,0.35],[0,-MAP_EDGE-0.35,MAP_EDGE+0.7,0.35],[MAP_EDGE+0.35,0,0.35,MAP_EDGE+0.7],[-MAP_EDGE-0.35,0,0.35,MAP_EDGE+0.7]].map(([x,z,hx,hz])=>({x,z,hx,hz}));
  (()=>{ const SEG=8, H=2.4, n=Math.ceil(2*(MAP_EDGE+0.7)/SEG), geo=new THREE.BoxGeometry(SEG+0.05,H,0.7), stripeGeo=new THREE.BoxGeometry(SEG+0.06,0.35,0.72);
    const wall=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:0xc9c6bf}),n*4), stripe=new THREE.InstancedMesh(stripeGeo,new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.primary)}),n*4);
    const m=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1), p=new THREE.Vector3(); let k=0;
    for(const w of MAP_WALLS){ const alongX=w.hx>w.hz; q.setFromAxisAngle(up,alongX?0:Math.PI/2);
      for(let i=0;i<n;i++){ const t=-(MAP_EDGE+0.7)+SEG*(i+0.5), x=alongX?t:w.x, z=alongX?w.z:t, y=terrainH(x,z)-0.3;   // sunk a little, so slopes leave no gap
        m.compose(p.set(x,y+H/2,z),q,one); wall.setMatrixAt(k,m); m.compose(p.set(x,y+H-0.45,z),q,one); stripe.setMatrixAt(k,m); k++; } }
    for(const im of [wall,stripe]){ im.castShadow=im===wall; im.receiveShadow=true; im.frustumCulled=false; scene.add(im); } })();
  // AI-CONTEXT(map-haze): the city past the wall is still built (the streets carry on), so it's veiled: three layers of haze in the
  // sky's colour stand just outside the wall, thick at the ground and thinning upward, so the buildings behind look soft and blurred.
  // (A real blur pass would cost a full-screen effect every frame; on low-end devices this is nearly free.)
  const HAZE=(()=>{ const cv=document.createElement("canvas"); cv.width=4; cv.height=128; const x=cv.getContext("2d"), gr=x.createLinearGradient(0,0,0,128);
    gr.addColorStop(0,"#000"); gr.addColorStop(0.45,"#555"); gr.addColorStop(1,"#fff"); x.fillStyle=gr; x.fillRect(0,0,4,128);
    const mat=new THREE.MeshBasicMaterial({color:0xffffff,alphaMap:new THREE.CanvasTexture(cv),transparent:true,opacity:0.5,depthWrite:false,fog:false,side:THREE.DoubleSide});
    const H=60, L=2*(MAP_EDGE+30);
    for(const off of [1.2,7,16]){ const geo=new THREE.PlaneGeometry(L+off*2,H), e=MAP_EDGE+0.7+off;
      for(const [x,z,ry] of [[0,e,0],[0,-e,0],[e,0,Math.PI/2],[-e,0,Math.PI/2]]){ const m=new THREE.Mesh(geo,mat); m.position.set(x,H/2-6,z); m.rotation.y=ry; m.renderOrder=2; m.frustumCulled=false; scene.add(m); } }
    return mat; })();
  // trains run on endless rails, so a train is cut off at the wall's middle: it seems to come out of the wall and go back into it
  renderer.localClippingEnabled=true;
  const WALL_CLIP=[new THREE.Plane(new THREE.Vector3(-1,0,0),MAP_EDGE+0.35),new THREE.Plane(new THREE.Vector3(1,0,0),MAP_EDGE+0.35)], clipMats=new Map();
  function clipAtWall(g){ g.traverse(o=>{ if(!o.material) return; const one=m=>{ let c=clipMats.get(m); if(!c){ c=m.clone(); c.clippingPlanes=WALL_CLIP; clipMats.set(m,c); } return c; };
    o.material=Array.isArray(o.material)?o.material.map(one):one(o.material); }); }
  function keepCrowdInMap(){
    HAZE.color.copy(scene.fog.color);   // the haze follows the sky through the day, night and weather
    for(let i=npcs.length-1;i>=0;i--){ const n=npcs[i], p=n.mesh.position; if(n.state!=="chase" && !inMap(p.x,p.z,-3)){ npcReleaseBay(n); stopSiren(n); scene.remove(n.mesh); npcFree(n); if(n.wMats) wreckDispose(n); npcs.splice(i,1); } }
    for(let i=peds.length-1;i>=0;i--){ const q=peds[i]; if(!inMap(q.x,q.z,-3)){ scene.remove(q.g); q.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); peds.splice(i,1); } } }

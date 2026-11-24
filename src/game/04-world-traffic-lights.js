  // ---- traffic lights + zebra crossings (deterministic per junction) ----
  let tlT=0;   // traffic-light clock (s)
  function hasLights(X,Z){ const cx=X/CHUNK, cz=Z/CHUNK; if(!Number.isInteger(cx)||!Number.isInteger(cz)||isRoundabout(X,Z)||(cx===0&&cz===0)) return false; return (((hash2(cx*31+3,cz*37+5)^SEED)>>>0)%100)<((isAveCol(cx)?1:0)+(isAveRow(cz)?1:0)===2?101:(isAveCol(cx)||isAveRow(cz))?70:30); }
  function hasCross(X,Z){ const cx=X/CHUNK, cz=Z/CHUNK; if(!Number.isInteger(cx)||!Number.isInteger(cz)||isRoundabout(X,Z)) return false; if(hasLights(X,Z)) return true; return (((hash2(cx*41+9,cz*43+1)^SEED)>>>0)%100)<40; }
  function lightState(X,Z,axis){ // axis "z" = north/south traffic, "x" = east/west; 22 s cycle with an all-red gap
    const off=((hash2(X/CHUNK*3+1,Z/CHUNK*5+2)^SEED)>>>0)%22, u=(tlT+off)%22;
    if(axis==="z") return u<8?"green":(u<10.5?"yellow":"red");
    return u<11?"red":(u<19?"green":(u<21.5?"yellow":"red")); }
  const ZEBRA_MAT=new THREE.MeshLambertMaterial({color:0xf2f3ef}), LT_OFF=new THREE.MeshBasicMaterial({color:0x2a2d33}),
        LT_ON={red:new THREE.MeshBasicMaterial({color:0xff3b30}),yellow:new THREE.MeshBasicMaterial({color:0xffc23a}),green:new THREE.MeshBasicMaterial({color:0x34d17a})};
  function junctionFurniture(J,rec){ // J = this chunk's south-west junction; builds its crossings, stop lines and signals
    if(!ROAD_CFG) return; const cross=hasCross(J.x,J.z), lit=hasLights(J.x,J.z); if(!cross && !lit) return;
    const P=[], quad=(x0,z0,x1,z1)=>{ const y=0.045; P.push(x0,y,z0, x0,y,z1, x1,y,z0, x1,y,z0, x0,y,z1, x1,y,z1); };
    const hv=hwCol(J.x), hh=hwRow(J.z);                                   // half-widths of the N–S and E–W streets here
    if(cross){ for(let k=-(hv-0.3);k<=hv-0.29;k+=0.9){ quad(J.x+k-0.22,J.z+hh+1.2,J.x+k+0.22,J.z+hh+3.2); quad(J.x+k-0.22,J.z-hh-3.2,J.x+k+0.22,J.z-hh-1.2); }   // zebras just outside the junction
      for(let k=-(hh-0.3);k<=hh-0.29;k+=0.9){ quad(J.x+hv+1.2,J.z+k-0.22,J.x+hv+3.2,J.z+k+0.22); quad(J.x-hv-3.2,J.z+k-0.22,J.x-hv-1.2,J.z+k+0.22); } }
    if(lit){ quad(J.x-hv,J.z-hh-3.75,J.x,J.z-hh-3.4); quad(J.x,J.z+hh+3.4,J.x+hv,J.z+hh+3.75); quad(J.x-hv-3.75,J.z,J.x-hv-3.4,J.z+hh); quad(J.x+hv+3.4,J.z-hh,J.x+hv+3.75,J.z); }   // stop lines (approach lanes)
    const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(P),3)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,ZEBRA_MAT); m.receiveShadow=true; TARGET.add(m);
    if(!lit) return;
    // a signal for each approach, on the near-right corner with its head out over the lane
    for(const [dx,dz,axis] of [[0,1,"z"],[1,0,"x"],[0,-1,"z"],[-1,0,"x"]]){
      const h=Math.atan2(dx,dz), rX=-Math.cos(h), rZ=Math.sin(h);                 // driver's right
      const own=axis==="z"?hv:hh, crossW=axis==="z"?hh:hv, back=crossW+1.7, side=own+1.7, hd=own>3?2.9:1.5;   // set back past the crossing street; over the lanes
      const px=J.x-dx*back+rX*side, pz=J.z-dz*back+rZ*side, hx=J.x-dx*back+rX*hd, hz=J.z-dz*back+rZ*hd;
      const g=new THREE.Group(); TARGET.add(g);
      const pole=box(g,0.16,4.9,0.16,px,2.45,pz,tPole);
      const al=side-hd+0.1, arm=box(g,Math.abs(rX)>0.5?al:0.12,0.12,Math.abs(rZ)>0.5?al:0.12,(px+hx)/2,4.75,(pz+hz)/2,tPole);
      const head=new THREE.Group(); head.position.set(hx,4.25,hz); head.rotation.y=h+Math.PI; g.add(head);   // faces the oncoming approach
      box(head,0.42,1.12,0.3,0,0,0,tDark).castShadow=false; box(head,0.52,1.2,0.04,0,0,-0.17,tPole);
      const L={axis,X:J.x,Z:J.z,state:null,lamps:{}}; let yy=0.34;
      for(const c of ["red","yellow","green"]){ const lm=new THREE.Mesh(new THREE.CircleGeometry(0.13,14),LT_OFF); lm.position.set(0,yy,0.16); head.add(lm); L.lamps[c]=lm; yy-=0.34; }
      rec.lights.push(L); obstacles.push({x:px,z:pz,r:0.22}); }
  }
  function updateLights(){ for(const [,rec] of chunks) for(const L of rec.lights){ const st=lightState(L.X,L.Z,L.axis); if(st===L.state) continue; L.state=st;
      for(const c in L.lamps) L.lamps[c].material = c===st ? LT_ON[c] : LT_OFF; } }


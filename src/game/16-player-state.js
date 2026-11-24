  // ---- modifiable ground + roads (applied across the streamed chunks) ----
  let currentGround="grass", currentRoad="asphalt";
  const GROUND_COLORS={grass:0x8fb06f, rocky:0x9a938a, trail:0xc8a97a, urban:0xb8bbbe};
  function setGround(type){
    groundMat.color.setHex(GROUND_COLORS[type]!=null?GROUND_COLORS[type]:0x8fb06f);  // shared material → instant
    currentGround=type; try{localStorage.setItem(BK("ground_type"),type);}catch(e){}
    if(typeof envMark==="function") envMark("ground",type);
  }
  function setRoad(type){
    ROAD_CFG=ROAD_STYLES[type]||ROAD_STYLES.asphalt;
    currentRoad=type; try{localStorage.setItem(BK("road_type"),type);}catch(e){}
    if(typeof envMark==="function") envMark("road",type);
    if(chunks.size) regenAll();   // rebuild loaded chunks in the new surface
  }
  // build a flat road ribbon that follows a centreline of [x,z] points
  function ribbon(points,W,y,mat){
    const N=points.length, pos=new Float32Array(N*6), idx=[];
    for(let i=0;i<N;i++){
      const p=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(N-1,i+1)];
      let tx=b[0]-a[0], tz=b[1]-a[1]; const tl=Math.hypot(tx,tz)||1; tx/=tl; tz/=tl;
      const nx=-tz, nz=tx, li=i*6;
      pos[li]=p[0]+nx*W/2; pos[li+1]=y; pos[li+2]=p[1]+nz*W/2;
      pos[li+3]=p[0]-nx*W/2; pos[li+4]=y; pos[li+5]=p[1]-nz*W/2;
    }
    for(let i=0;i<N-1;i++){ const a=i*2,b=i*2+1,c=(i+1)*2,d=(i+1)*2+1; idx.push(a,c,b,b,c,d); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute("position",new THREE.BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; return m;
  }


  // ---- state / physics (bicycle model + handbrake drift) ----
  const pos={x:0,y:0,z:0};
  let rx=0, rz=0;                       // rear-axle position — the car pivots about here so the rear tracks
  let heading=0, speed=0, delta=0, vLat=0, gas=0, lmX=1e9, lmZ=1e9;  // speed=forward, vLat=slide, gas=throttle; lm*=last skid
  let money=200; const stats={jobs:0,earned:0,fines:0};   // wallet ($) and career stats
  let lastBlink=false;
  let slopeP=0, rollP=0;   // terrain pitch (+ = nose up) and roll under the car
  let fuel=1, refueling=false, towing=false, health=1, dmgCool=0, repairing=false, repairOn=false, shopHere=null, hunger=1, eating=false, eatOn=false, foodHere=null, starveToast=false;   // health 0..1: car condition                         // fuel 0..1; refuelling at a pump; towing = fade in progress
  let sigLeft=false, sigRight=false, hazard=false, audioCtx=null;    // turn signals / hazards / horn audio
  const P_RADIUS=1.25, WHEELBASE=2.5, MAX_STEER=0.55; let TURN_L=3.8; // TURN_L>WHEELBASE widens the arc → calmer yaw
  const ACCEL=22, MAXSPEED=27, BOOSTMAX=42, REVERSE=13, FRICTION=12, BRAKE=34;
  const PERF_STD={top:1,acc:1};
  const GRIP_ROAD=10, GRIP_DRIFT=1.8, REARLOOSE=2.6;   // lateral grip: high = planted, low = long drifts

  // ---- skid-mark trail (pooled flat quads dropped behind the rear wheels while drifting) ----
  const MARK_N=600, marks=[]; let markIdx=0;
  const markGeo=new THREE.PlaneGeometry(0.26,0.7); markGeo.rotateX(-Math.PI/2);
  for(let i=0;i<MARK_N;i++){
    const mm=new THREE.Mesh(markGeo,new THREE.MeshBasicMaterial({color:0x202024,transparent:true,opacity:0,depthWrite:false}));
    mm.position.y=0.06; mm.visible=false; scene.add(mm); marks.push({mesh:mm,life:0});
  }
  function dropMark(x,z,ang){const o=marks[markIdx];markIdx=(markIdx+1)%MARK_N;o.mesh.position.set(x,terrainH(x,z)+0.1,z);o.mesh.rotation.y=ang;o.mesh.visible=true;o.life=1;}


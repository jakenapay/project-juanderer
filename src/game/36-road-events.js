  // =========================== ROAD EVENTS + FLAT TYRES ===========================
  const roadEvents=[]; let evCool=25, rainedT=0, flat=false, flatSide=1, flatWheel=null, flatChk=0;
  const CONE_GEO=new THREE.ConeGeometry(0.28,0.75,10), CONE_MAT=new THREE.MeshLambertMaterial({color:0xf07a26}), CONE_BAND=new THREE.MeshLambertMaterial({color:0xffffff});
  function evObs(ev,kind,item){ const rec=chunks.get(Math.floor(item.x/CHUNK)+","+Math.floor(item.z/CHUNK)); if(!rec) return; const arr=kind==="c"?rec.circles:rec.obbs; arr.push(item); ev.obs.push({arr,item}); }
  function spawnRoadEvent(){ const sp=curbSpot(pos.x,pos.z,75,170); if(!sp) return; if(roadEvents.some(e=>Math.hypot(e.x-sp.x,e.z-sp.z)<40)) return;
    const types=["breakdown","works"]; if(rainedT>0) types.push("tree","tree"); const type=pick(types), h=sp.h, fx=Math.sin(h), fz=Math.cos(h), rX=-Math.cos(h), rZ=Math.sin(h);
    if(type==="works"){ sp.x+=fx*3.5; sp.z+=fz*3.5; }
    const g=new THREE.Group(); g.position.set(sp.x,0,sp.z); g.rotation.y=h; scene.add(g); const ev={type,x:sp.x,z:sp.z,h,mesh:g,pts:[{x:sp.x,z:sp.z}],obs:[],t:0};
    if(type==="breakdown"){ const m=npcModel(pick(NPC_TYPES)); g.add(m.g); ev.sigs=[...m.sigL,...m.sigR];
      const tri=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.5,3),new THREE.MeshLambertMaterial({color:0xd63a30})); tri.position.set(0,0.25,-6); tri.rotation.x=Math.PI/2; tri.rotation.z=Math.PI; tri.scale.z=0.25; g.add(tri);
      evObs(ev,"o",{x:sp.x,z:sp.z,c:Math.cos(h),s:Math.sin(h),hx:1.05,hz:2.1}); }
    else if(type==="works"){ for(let i=0;i<5;i++){ const lz=-i*1.9, lx=(i===4?0.9:0.2), c=new THREE.Mesh(CONE_GEO,CONE_MAT); c.position.set(lx,0.37,lz); c.castShadow=true; g.add(c);
        const b=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.21,0.12,10),CONE_BAND); b.position.set(lx,0.42,lz); g.add(b);
        const wx=sp.x+fx*lz-rX*lx, wz=sp.z+fz*lz-rZ*lx; ev.pts.push({x:wx,z:wz}); evObs(ev,"c",{x:wx,z:wz,r:0.4}); }
      const sign=new THREE.Group(); sign.position.set(-1.1,0,-10.5); g.add(sign); box(sign,0.08,1.2,0.08,0,0.6,0,tPole);
      const dia=box(sign,0.8,0.8,0.05,0,1.45,0,0xf2a12e); dia.rotation.z=Math.PI/4; box(sign,0.42,0.08,0.06,0,1.45,0.01,tDark);
      const w=pedModel(); scene.remove(w.g); w.g.position.set(-2.2,0,-5); w.g.rotation.y=Math.PI/2; g.add(w.g); w.g.children.forEach(o=>{ if(o.material && o.position.y>1 && o.position.y<1.4) o.material=new THREE.MeshLambertMaterial({color:0xf2a12e}); });
      const [ex,ez]=[sp.x+fx*-10.5-rX*-1.1, sp.z+fz*-10.5-rZ*-1.1]; evObs(ev,"c",{x:ex,z:ez,r:0.25}); }
    else { const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.42,4.6,9),new THREE.MeshLambertMaterial({color:0x7a5a3c})); trunk.rotation.z=Math.PI/2; trunk.position.set(-0.4,0.38,0); trunk.castShadow=true; g.add(trunk);
      const leaves=mesh(new THREE.IcosahedronGeometry(1.5,0),pick(LEAF),true); leaves.position.set(-3.0,1.0,0.3); g.add(leaves);
      for(const lx of [-1.6,0,1.4]){ const wx=sp.x-rX*lx, wz=sp.z-rZ*lx; ev.pts.push({x:wx,z:wz}); }
      evObs(ev,"o",{x:sp.x-rX*0.4,z:sp.z-rZ*0.4,c:Math.cos(h),s:Math.sin(h),hx:2.4,hz:0.5}); }
    roadEvents.push(ev);
    if(radio.on) toast(STATIONS[radio.st].name+" traffic: "+(type==="breakdown"?"a broken-down car":type==="works"?"roadworks":"a fallen tree")+" ahead — "+fmtD(Math.hypot(sp.x-pos.x,sp.z-pos.z))); }
  function removeEvent(i){ const ev=roadEvents[i]; scene.remove(ev.mesh); for(const o of ev.obs){ const k=o.arr.indexOf(o.item); if(k>=0) o.arr.splice(k,1); } roadEvents.splice(i,1); }
  function fixFlat(){ flat=false; if(flatWheel){ flatWheel.pivot.position.y=flatWheel.y0; for(const m of (flatWheel.extra||[])){ flatWheel.pivot.remove(m); m.geometry.dispose(); } flatWheel=null; } }
  let flatDist=0, flatPh=0; function flatThump(){ if(!snd.ctx) return; const C=snd.ctx, t=C.currentTime, o=C.createOscillator(), g=C.createGain(); o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(48,t+0.09); g.gain.setValueAtTime(0.09,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.12); o.connect(g); g.connect(snd.master); o.start(t); o.stop(t+0.14); }
  function updateRoadEvents(dt){
    rainedT = wx.rain>0.4 ? 240 : Math.max(0,rainedT-dt);
    evCool-=dt; if(evCool<=0){ evCool=45+Math.random()*45; if(roadEvents.length<3) spawnRoadEvent(); }
    const blink=(performance.now()%700)<350;
    for(let i=roadEvents.length-1;i>=0;i--){ const ev=roadEvents[i]; ev.t+=dt; if(ev.sigs) for(const l of ev.sigs) l.visible=blink;
      if(ev.t>300 || Math.hypot(ev.x-pos.x,ev.z-pos.z)>240) removeEvent(i); }
    // flat tyres: rare, only while driving
    flatChk+=dt; if(flatChk>=1){ flatChk=0; if(!flat && Math.abs(speed)>8 && !ap.active && Math.random()<1/700){ flat=true; flatSide=Math.random()<0.5?1:-1;
        flatWheel=wheels.find(w=>w.front && (Math.sign(w.pivot.position.x)===flatSide || currentCar==="moto"))||null;
        if(flatWheel){ const r=flatWheel.pivot.position.y; flatWheel.y0=r; flatWheel.pivot.position.y=r*0.74;
          const bulge=new THREE.Mesh(new THREE.SphereGeometry(1,18,10),darkMat); bulge.scale.set(r*0.56,r*0.3,r*0.92); bulge.position.y=-r*0.58; bulge.castShadow=true; flatWheel.pivot.add(bulge);
          const flap=new THREE.Mesh(new THREE.BoxGeometry(r*0.05,r*0.55,r*0.4),darkMat); flap.position.set(Math.sign(flatWheel.pivot.position.x)*r*0.5,-r*0.25,-r*0.55); flap.rotation.x=0.6; flatWheel.pivot.add(flap);
          flatWheel.extra=[bulge,flap]; }
        toast("Flat tyre! The bike pulls to the "+(flatSide>0?"left":"right")+" — fix it at a mechanic"); } } }


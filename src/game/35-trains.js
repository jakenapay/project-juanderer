  // =========================== TRAINS ===========================
  let train=null, trainCool=12, bellT=0;
  function crossingClosed(X,zr){ if(!train || train.zr!==zr) return false; const head=train.x, tail=head-train.dir*train.len; return (X-tail)*train.dir>-14 && (X-head)*train.dir<125; }
  // trains: a diesel loco (nose, cab, hood, stripes, horns, handrails, ditch lights) + a mix of coaches, boxcars and tank cars, all on bogies
  function bogie(M,x){ M.box(2.6,0.35,2.3,x,0.62,0,0x2a2d33); for(const dx of [-0.85,0.85]) for(const sd of [1,-1]){ M.cyl(0.42,0.42,0.12,14,x+dx,0.45,sd*0.72,0x3a3d44,Math.PI/2).cyl(0.18,0.18,0.14,10,x+dx,0.45,sd*0.79,0x9a9da4,Math.PI/2); }
    for(const sd of [1,-1]) M.box(2.2,0.12,0.06,x,0.6,sd*1.17,0x6b6f76); }
  function trainModel(n){ const g=new THREE.Group(), R=0xc43d33, Y=0xf2c23e, WH=0xf4efe6, DK=0x2a2d33;
    { const M=new Merger(), loco=new THREE.Group(); g.add(loco);
      M.box(10.2,0.45,2.95,0,0.95,0,DK);                                                           // frame
      M.box(6.4,2.2,2.5,-1.6,2.25,0,R).box(2.4,2.75,2.9,2.9,2.5,0,R).box(1.2,1.6,2.7,4.7,1.95,0,R,0,0,0.12);   // long hood, cab, sloped nose
      M.box(6.42,0.18,2.52,-1.6,1.5,0,Y).box(2.42,0.18,2.92,2.9,1.5,0,Y).box(1.22,0.18,2.72,4.7,1.5,0,Y);       // yellow stripe
      M.box(2.42,0.8,2.92,2.9,3.2,0,tGlass).box(0.06,0.75,2.0,4.12,3.15,0,tGlass);                                 // cab windows
      for(let i=0;i<6;i++) for(const sd of [1,-1]) M.box(0.6,0.9,0.04,-4.2+i*1.05,2.3,sd*1.26,0x9c3029);           // hood doors
      M.box(1.6,0.35,1.2,-3.0,3.5,0,0x6b6f76).cyl(0.45,0.45,0.3,14,-0.6,3.45,0,0x3a3d44);                          // radiator box + fan
      M.cyl(0.07,0.07,0.5,8,1.9,4.0,0.3,0xb9bec6,0,0,Math.PI/2).cyl(0.07,0.07,0.6,8,1.9,4.0,-0.3,0xb9bec6,0,0,Math.PI/2);   // horns
      for(const sd of [1,-1]){ M.box(9.6,0.05,0.05,0,1.95,sd*1.42,WH).box(0.05,0.8,0.05,4.7,1.55,sd*1.42,WH).box(0.05,0.8,0.05,-4.7,1.55,sd*1.42,WH); }   // handrails
      M.box(0.3,0.6,1.2,5.3,0.95,0,DK).box(0.08,0.3,0.6,5.35,2.2,0,WH);                                            // pilot + number board
      bogie(M,-3.2); bogie(M,3.0); M.build(loco);
      const hl=glowLamp(loco,5.32,2.5,0,0xfffbea,0xfff3cf,0.35,0.35,1.8); hl.rotation.y=Math.PI/2; hl.visible=true;
      for(const sd of [1,-1]){ const d=glowLamp(loco,5.38,1.2,sd*0.9,0xfffbea,0xfff3cf,0.2,0.2,1.1); d.rotation.y=Math.PI/2; d.visible=true; } }
    const kinds=["coach","box","tank","coach","box"], CC=[0x5d6b78,0x3f7d55,0x8a5a3c,0x6b6f76,0x2f5f9e,0x9c3029];
    for(let i=1;i<n;i++){ const w=new THREE.Group(); w.position.x=-i*10.6; g.add(w); const M=new Merger(), k=pick(kinds), c=pick(CC);
      M.box(10.0,0.4,2.8,0,0.95,0,DK).box(0.5,0.3,0.4,5.1,1.0,0,DK).box(0.5,0.3,0.4,-5.1,1.0,0,DK);                 // frame + couplers
      if(k==="coach"){ M.box(9.8,2.3,2.8,0,2.3,0,c).box(9.8,0.3,2.6,0,3.55,0,0xb9bec6).cyl(1.4,1.4,9.8,16,0,3.45,0,0xb9bec6,0,0,Math.PI/2,0.3,1,1);   // gently curved roof
        for(let j=0;j<7;j++) for(const sd of [1,-1]) M.box(0.95,0.75,0.04,-3.9+j*1.3,2.65,sd*1.41,tGlass); for(const sd of [1,-1]) for(const x of [-4.55,4.55]) M.box(0.6,1.7,0.04,x,2.0,sd*1.41,0x3a3d44);
        M.box(9.82,0.12,2.82,0,1.85,0,WH); }
      else if(k==="box"){ M.box(9.8,2.6,2.8,0,2.45,0,c); for(let j=0;j<12;j++) for(const sd of [1,-1]) M.box(0.08,2.5,0.06,-4.6+j*0.84,2.45,sd*1.42,0x5a3b2a);
        for(const sd of [1,-1]) M.box(2.0,2.2,0.06,0,2.3,sd*1.44,0x6b4a33); M.box(9.9,0.12,2.9,0,3.8,0,0x6b6f76); }
      else { M.cyl(1.25,1.25,9.2,16,0,2.45,0,pick([0x2a2d33,0xeceee9,0x3f6fd1]),0,0,Math.PI/2).cyl(0.35,0.35,0.4,10,0,3.8,0,0x6b6f76);
        for(const x of [-3,0,3]) M.box(0.12,0.12,2.6,x,2.45,0,DK); for(const sd of [1,-1]) M.box(9.4,0.06,0.06,0,1.55,sd*1.3,WH); }
      bogie(M,-3.4); bogie(M,3.4); M.build(w); }
    scene.add(g); return g; }
  function trainHorn(){ if(!snd.ctx) return; const C=snd.ctx, t=C.currentTime, g=C.createGain(); g.connect(snd.master);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.08,t+0.05); g.gain.setValueAtTime(0.08,t+1.0); g.gain.exponentialRampToValueAtTime(0.0001,t+1.3);
    for(const fq of [311,370,466]){ const o=C.createOscillator(); o.type="sawtooth"; o.frequency.value=fq; const lp=C.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=1400; o.connect(lp); lp.connect(g); o.start(t); o.stop(t+1.35); } }
  function bell(){ if(!snd.ctx) return; const C=snd.ctx, t=C.currentTime, o=C.createOscillator(), g=C.createGain(); o.type="sine"; o.frequency.value=1380; g.gain.setValueAtTime(0.06,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.35); o.connect(g); g.connect(snd.master); o.start(t); o.stop(t+0.4); }
  function updateTrains(dt){
    if(!train){ trainCool-=dt; if(trainCool<=0){ trainCool=8;
        const k0=Math.round(pos.z/CHUNK); for(let k=k0-5;k<=k0+5;k++){ if(!isRailRow(k)) continue; const zr=k*CHUNK+20; if(Math.abs(zr-pos.z)>190 || Math.abs(zr)>MAP_EDGE-4) continue;
          const dir=Math.random()<0.5?1:-1, cars=4+(Math.random()*3|0); train={zr,dir,x:pos.x-dir*260,speed:17+Math.random()*5,len:cars*10.6,g:trainModel(cars),honk:false}; train.g.rotation.y=dir>0?0:Math.PI; clipAtWall(train.g); trainHorn(); trainCool=30+Math.random()*50; break; } } }
    else { train.x+=train.dir*train.speed*dt; train.g.position.set(train.x,0,train.zr);
      if(!train.honk && Math.abs(train.x-pos.x)<95 && (pos.x-train.x)*train.dir>0){ train.honk=true; trainHorn(); }
      if((train.x-pos.x)*train.dir>260+train.len){ scene.remove(train.g); train.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); train=null; } }
    let ringing=false;
    for(const [,rec] of chunks) if(rec.rails) for(const R of rec.rails){ const closed=crossingClosed(R.X,R.zr); R.ang+=((closed?0:1.45)-R.ang)*Math.min(1,dt*(closed?1.4:0.9));
      for(const a of R.arms) a.piv.rotation.z=a.sd<0?R.ang:-R.ang;
      const fl=closed&&((performance.now()%800)<400); R.lamps.forEach((l,i)=>l.visible=closed&&(i%2===0?fl:!fl));
      if(closed && Math.hypot(pos.x-R.X,pos.z-R.zr)<70) ringing=true; }
    bellT-=dt; if(ringing && bellT<=0){ bell(); bellT=0.5; }
    // getting hit by a train
    if(train && Math.abs(pos.z-train.zr)<1.55+CAR_HW){ const tl=train.x-train.dir*train.len, lo=Math.min(train.x,tl)-CAR_HL, hi=Math.max(train.x,tl)+CAR_HL;
      if(pos.x>lo && pos.x<hi){ pos.z = train.zr + (pos.z>=train.zr?1:-1)*(1.6+CAR_HW+0.3); speed=-speed*0.3; vLat=0; if(dmgCool<=0){ dmgCool=1.5; toast("Watch out for the train!"); } } } }   // pushed back, no damage (simplified game)


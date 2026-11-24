  function frame(){
    requestAnimationFrame(frame);
    const fT0=performance.now(); if(!perfGate(fT0)) return;   // frame-rate limit (Settings)
    const dt=Math.min(clock.getDelta(),0.05);
    if(photo.on){ updatePhoto(dt); updateEnv(dt); tlT+=dt; updateLights(); updatePeds(dt); updateNPCs(dt); if(snd.ctx){ speed=0; updateSound(false); } cullChunks(); renderer.render(scene,camera); perfDone(fT0); return; }
    updateChunks(pos.x,pos.z);   // stream the world around the player

    if(keys.BracketLeft){camYaw+=1.4*dt;manualTimer=AUTO_DELAY;idleTimer=0;}
    if(keys.BracketRight){camYaw-=1.4*dt;manualTimer=AUTO_DELAY;idleTimer=0;}
    if(cruise.on && (keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.Space)) cruiseStop("AFK cruise off · you have control");
    if((ap.active||chooser) && (keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.Space)) cancelAll("Auto-park cancelled · you have control");

    // throttle / brake / reverse — the pedal eases in (no instant launch) and force tapers toward top speed
    const throttle=joy.on?joy.thr:(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);   // the phone joystick is analog
    const drifting=(keys.Space===true) && Math.abs(speed)>4;   // handbrake drift, needs some speed
    const boost=keys.ShiftLeft||keys.ShiftRight;
    const broken=health<=0, outOfGas=fuel<=0||broken, lowGas=fuel>0.001 && fuel<0.15;
    const misfire=lowGas && (performance.now()%900<190);        // running on fumes → rhythmic power cuts
    const perf=PERF_STD;
    const maxF=(boost?BOOSTMAX:MAXSPEED)*perf.top*(lowGas?0.55:1)*(hunger<=0?0.6:1)*(flat?0.72:1);   // a starving driver takes it slow        // and reduced power
    gas += (throttle-gas)*Math.min(1,dt*5);                    // pedal response ramps over ~0.2s
    if(gas>0.02 && !outOfGas && !misfire){
      if(speed<-0.1) speed += BRAKE*gas*dt;                    // pressing forward while rolling back = brake
      else speed += ACCEL*perf.acc*gas*(1-clamp(speed/maxF,0,1))*dt;    // weaker push as you near top speed
    } else if(gas<-0.02 && !outOfGas && !misfire){
      if(speed>0.1) speed += BRAKE*gas*dt;                     // brake
      else speed += ACCEL*gas*0.6*(1-clamp(-speed/REVERSE,0,1))*dt; // reverse (gentler)
    } else {
      const f=(drifting?FRICTION*0.4:FRICTION)*(Math.abs(slopeP)>0.03?0.18:1)*dt; speed = Math.abs(speed)<=f?0:speed-Math.sign(speed)*f; // coast (rolls freely on a hill)
    }
    if(misfire && Math.abs(speed)>0.3) speed -= Math.sign(speed)*7*dt;  // the lurch as it stutters
    speed -= 9.8*0.32*Math.sin(slopeP)*Math.cos(slopeP)*dt*Math.min(1,1+Math.abs(slopeP));   // gravity: slows you uphill, pulls you downhill
    speed=clamp(speed,-REVERSE*1.3,maxF*(slopeP<-0.03?1.2:1));

    // fuel: drains with use; press T at a pump (stopped) to refill
    let nearPump=false, pumpNear=null, pnD=26;
    { const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK);
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((pcx+dx)+","+(pcz+dz)); if(rec) for(const p of rec.pumps){ const d=Math.hypot(pos.x-p.x,pos.z-p.z); if(d<4.8) nearPump=true; if(d<pnD){ pnD=d; pumpNear=p; } } } }
    if(nearPump && keys.KeyG && Math.abs(speed)<1.5 && fuel<0.999){ if(!refueling) toast("Refuelling the bike · $"+PRICE.fuel+" a full tank"); refueling=true; }   // stop beside a pump and press G
    if(pumpNear && fuel<0.999 && !refueling) showSign(fuelSign,pumpNear.x,5.8,pumpNear.z,nearPump); else fuelSign.visible=false;
    if(refueling){
      if((!nearPump && !curbSvc("gas")) || Math.abs(speed)>2.5 || fuel>=1) refueling=false;
      else if(money<=0){ refueling=false; toast("Not enough money — take a job (J)"); }
      else { const add=Math.min(1-fuel,dt/5); fuel+=add; pay(add*PRICE.fuel); }   /* empty → full in 5 s */
    }
    if(!refueling) fuel=Math.max(0, fuel-(Math.abs(speed)*0.0004+0.001)*dt/2.25*0.55);   /* a motorcycle sips fuel */   // tank lasts 2.25× the original
    if(keys.KeyT && outOfGas && !towing) startTow();   // roadside tow: gas station (empty) or mechanic (broken)
    // food: hunger drains (~10 min from full); stop in a convenience store or restaurant lot to eat (empty → full in 5 s)
    // eating is optional: in a convenience-store / restaurant lot, stop and press G (a floating "G · Eat" marks the building)
    foodHere=null; let foodNear=null, fnD=24;
    { const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK);
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((pcx+dx)+","+(pcz+dz)); if(!rec) continue;
        for(const fz of rec.food){ const c=Math.cos(fz.yaw), sn=Math.sin(fz.yaw), ddx=pos.x-fz.cx, ddz=pos.z-fz.cz, lx=ddx*c-ddz*sn, lz=ddx*sn+ddz*c;
          if(Math.abs(lx)<fz.hw && lz>fz.z0 && lz<fz.z1) foodHere=fz;
          const d=Math.hypot(ddx,ddz); if(d<fnD){ fnD=d; foodNear=fz; } } } }
    if(foodHere && keys.KeyG && Math.abs(speed)<1.5 && hunger<0.999) eatOn=true;
    if((!foodHere && !curbSvc("food")) || Math.abs(speed)>2.5 || hunger>=0.999) eatOn=false;
    eating=eatOn;
    if(eating && money<=0){ eatOn=false; eating=false; toast("Not enough money — take a job (J)"); }
    if(eating){ const add=Math.min(1-hunger,dt/5); hunger+=add; pay(add*PRICE.food); } else hunger=Math.max(0,hunger-dt/600);
    { const m=foodHere||foodNear; eatSign.visible=!!m && hunger<0.999 && !eating;
      if(eatSign.visible){ eatSign.position.set(m.cx,6.3+Math.sin(performance.now()*0.004)*0.18,m.cz); const k=foodHere?1.15:1; eatSign.scale.set(4.25*k,1.7*k,1); eatSign.material.opacity=foodHere?1:0.8; } }
    if(hunger<=0 && !starveToast){ starveToast=true; toast("You're starving — grab food at a convenience store or restaurant"); } if(hunger>0.1) starveToast=false;
    // mechanic garages: stopped inside one → repairs over a few seconds; roof is cut away while you're inside
    let inShop=null, shopNear=null, snD=26;
    { const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK);
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((pcx+dx)+","+(pcz+dz)); if(!rec) continue;
        for(const sh of rec.shops){ const c=Math.cos(sh.yaw), sn=Math.sin(sh.yaw), ddx=pos.x-sh.cx, ddz=pos.z-sh.cz, lx=ddx*c-ddz*sn, lz=ddx*sn+ddz*c;
          const inside=Math.abs(lx)<5.4 && lz>-5 && lz<5.6; sh.roof.visible=!inside; const d=Math.hypot(ddx,ddz);
          if(inside) inShop=sh;
          if(d<snD){ snD=d; shopNear=sh; } } } }
    if(inShop && keys.KeyG && !broken && Math.abs(speed)<1.5 && (health<0.999||flat)){ if(!repairOn) toast("Repairing the bike · $"+PRICE.repair+" for a full fix"); repairOn=true; if(flat){ fixFlat(); pay(25); toast("Tyre replaced · −$25"); } }   // drive in, stop, press G
    if((!inShop && !curbSvc("shop")) || Math.abs(speed)>2.5 || health>=0.999 || broken) repairOn=false;
    if(repairOn && money<=0){ repairOn=false; toast("Not enough money — take a job (J)"); }
    repairing=repairOn; if(repairing){ const add=Math.min(1-health,dt/5); health+=add; pay(add*PRICE.repair); }   /* 0 → 100% in 5 s */
    if(shopNear && (health<0.999||flat) && !broken && !repairing) showSign(fixSign,shopNear.cx,6.4,shopNear.cz,!!inShop); else fixSign.visible=false;
    shopHere=inShop;
    updateFuelHUD(nearPump); updateSpeedo(dt);

    // front-wheel steering angle eases toward the held direction (recenters when released)
    const steerInput=joy.on?joy.steer:(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
    const sRate=(steerInput!==0?2.6:5.2)*dt;
    delta += clamp(steerInput*MAX_STEER - delta, -sRate, sRate);
    // speed-sensitive steering: the faster you go, the less the lock bites (calmer, more stable yaw)
    const effDelta=delta*clamp(1-0.55*Math.abs(speed)/MAXSPEED,0.45,1)+(flat&&Math.abs(speed)>1?flatSide*0.045:0);   // a flat pulls the car to its side

    // lateral (slide) dynamics: tyres grip hard normally, so vLat is killed and the rear tracks the turn;
    // the handbrake drops rear grip, the rear breaks loose, and momentum carries the car sideways — a drift
    if(drifting) vLat += speed*Math.tan(effDelta)*REARLOOSE*dt;
    vLat *= Math.max(0, 1-(drifting?GRIP_DRIFT:GRIP_ROAD*(1-0.35*wx.rain))*dt);
    vLat = clamp(vLat,-14,14);
    if(Math.abs(vLat)>0.5) speed -= Math.sign(speed)*Math.abs(vLat)*0.18*dt; // sliding scrubs off speed

    // heading yaw from the (speed-adjusted) steering over a wide turning length → no fast spins
    if(Math.abs(speed)>0.05) heading += (speed/TURN_L)*Math.tan(effDelta)*dt;
    crashTick(dt);   // spin / hop / jolt / shake left over from a crash

    // move the rear axle: forward along heading + sideways by the slide
    const fx=Math.sin(heading), fz=Math.cos(heading), gx=-Math.cos(heading), gz=Math.sin(heading);
    const prevX=pos.x, prevZ=pos.z, prevH=terrainH(pos.x,pos.z);
    rx += (fx*speed + gx*vLat)*dt;
    rz += (fz*speed + gz*vLat)*dt;
    pos.x = rx + fx*(WHEELBASE/2);
    pos.z = rz + fz*(WHEELBASE/2);

    // collisions — the player's oriented box vs the nearby chunks' shapes and the NPC traffic
    let hitAny=false, npcHit=0; const preSpeed=Math.hypot(speed,vLat), cbx=pos.x, cbz=pos.z;
    { const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK);
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((pcx+dx)+","+(pcz+dz)); if(!rec) continue;
        for(const o of rec.circles){ if(resolveCircle(o.x,o.z,o.r)) hitAny=true; }
        for(const b of rec.boxes){ if(resolveOBB((b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2,1,0,0,1,(b.maxX-b.minX)/2,(b.maxZ-b.minZ)/2)) hitAny=true; }
        for(const o of rec.obbs){ if(resolveOBB(o.x,o.z,o.c,-o.s,o.s,o.c,o.hx,o.hz)) hitAny=true; }
      } }
    for(const q of peds) if(Math.abs(q.x-pos.x)<5&&Math.abs(q.z-pos.z)<5 && pedCarHit(q,pos.x,pos.z,heading,CAR_HW,CAR_HL,fx*speed+gx*vLat,fz*speed+gz*vLat,true)){ speed*=0.9; crash.shake=Math.min(1,crash.shake+0.15); }   // people: knocked over, no damage to the car
    for(const d of dogs) if(Math.abs(d.x-pos.x)<5&&Math.abs(d.z-pos.z)<5){ const h=dogCarHit(d,pos.x,pos.z,heading,CAR_HW,CAR_HL,fx*speed+gx*vLat,fz*speed+gz*vLat,true);   // dogs: dodge, yelp, or get knocked over
      if(h>=2){ speed*=h===3?0.95:0.98; crash.shake=Math.min(1,crash.shake+(h===3?0.12:0.05)); } }
    if(police && Math.abs(police.x-pos.x)<6 && Math.abs(police.z-pos.z)<6){ const vy=police.yaw; if(resolveOBB(police.x,police.z,Math.cos(vy),-Math.sin(vy),Math.sin(vy),Math.cos(vy),1.05,2.0)) hitAny=true; }
    const wallPX=pos.x-cbx, wallPZ=pos.z-cbz, pvx=fx*speed+gx*vLat, pvz=fz*speed+gz*vLat; let crashR=null;   // pushed out of walls by this much; your velocity going in
    for(const n of npcs){ const m=n.mesh.position; if(n.state==="wreck" && n.wy>0.9) continue;   // a car flying over you doesn't block you
      if(Math.abs(m.x-pos.x)<7&&Math.abs(m.z-pos.z)<7){ const vy=n.vyaw===undefined?n.yaw:n.vyaw, bx=pos.x, bz=pos.z; if(resolveOBB(m.x,m.z,Math.cos(vy),-Math.sin(vy),Math.sin(vy),Math.cos(vy),n.truck?1.12:n.bus?1.27:n.two?0.45:1.05,n.truck?2.9:n.bus?4.7:n.jeep?3.45:n.two?1.05:2.0)){ hitAny=true; npcHit=Math.max(npcHit,Math.abs(n.vel||0)); const r=crashNPC(n,pos.x-bx,pos.z-bz,pvx,pvz); if(r && (!crashR || r.closing>crashR.closing)) crashR=r; } } }
    dmgCool=Math.max(0,dmgCool-dt);
    if(crashR) crashPlayer(crashR);
    else if(hitAny){ const L=Math.hypot(wallPX,wallPZ); if(L>1e-4 && (crash.wallCool||0)<=0){ const into=-(pvx*wallPX+pvz*wallPZ)/L; if(into>5){ crashWall(into); crash.wallCool=0.5; } } }
    crash.wallCool=Math.max(0,(crash.wallCool||0)-dt);
    if(hitAny){ if(!crashR){ speed*=0.55; vLat*=0.4; }
      // damage scales with impact speed (yours + a fraction of the other car's); gentle nudges and scrapes are free
      const impact=preSpeed+npcHit*0.7;
      if(impact>2.5 && dmgCool<=0 && !cruise.on){ damage(Math.min(0.5,(impact-2.5)*0.013+0.02)); dmgCool=0.45;
        let hx=-(pos.x-cbx), hz=-(pos.z-cbz); if(Math.hypot(hx,hz)<1e-4){ hx=fx*Math.sign(speed||1); hz=fz*Math.sign(speed||1); }
        const lf=hx*fx+hz*fz, ll=hx*(-gx)+hz*(-gz); addDent(Math.abs(lf)>=Math.abs(ll)?(lf>0?"front":"rear"):(ll>0?"left":"right"),impact);
        if(impact>9) addDent(Math.abs(lf)>=Math.abs(ll)?(lf>0?"front":"rear"):(ll>0?"left":"right"),impact); } }
    // hills: the car can't climb a steep bank — it's a wall
    { const hN=terrainH(pos.x,pos.z), mv=Math.hypot(pos.x-prevX,pos.z-prevZ);
      if(hN-prevH > 0.85*mv+0.06){ pos.x=prevX; pos.z=prevZ; speed*=0.25; vLat*=0.3; } }
    rx = pos.x - fx*(WHEELBASE/2); rz = pos.z - fz*(WHEELBASE/2); // feed collisions back to the axle
    if(cruise.on) cruiseApply(dt);                                  // AFK cruise drives the car like a calm local driver
    if(ap.active) apStep(dt);                                       // autopilot drives the car along its planned route

    updateSmoke(dt,fx,fz);
    // lay down skid marks while the rear is sliding, then fade the existing ones
    if(drifting && Math.abs(vLat)>1.5 && Math.abs(speed)>3 && ((pos.x-lmX)**2+(pos.z-lmZ)**2)>0.09){
      const vx=fx*speed+gx*vLat, vz=fz*speed+gz*vLat, ang=Math.atan2(vx,vz);
      for(const lx of (currentCar==="moto"?[0]:[-0.95,0.95])) dropMark(pos.x+lx*fz+(-1.25)*fx, pos.z-lx*fx+(-1.25)*fz, ang);
      lmX=pos.x; lmZ=pos.z;
    }
    for(let i=0;i<marks.length;i++){const o=marks[i]; if(o.life>0){o.life-=dt*0.22; o.mesh.material.opacity=Math.max(0,o.life)*0.5; if(o.life<=0)o.mesh.visible=false;}}

    // apply to car (slight body lean into the drift)
    const bob=(Math.abs(speed)>0.5)?Math.sin(performance.now()*0.012)*0.05:0;
    { const hc=terrainH(pos.x,pos.z), cl=v=>Math.max(hc-0.45,Math.min(hc+0.45,v));   // wheels can't hang far off an edge — the chassis bridges it
      const hf=cl(terrainH(pos.x+fx*1.3,pos.z+fz*1.3)), hb=cl(terrainH(pos.x-fx*1.3,pos.z-fz*1.3)), hl=cl(terrainH(pos.x-gx*0.9,pos.z-gz*0.9)), hr=cl(terrainH(pos.x+gx*0.9,pos.z+gz*0.9));
      const tp=clamp(Math.atan2(hf-hb,2.6),-0.3,0.3), tr=clamp(Math.atan2(hl-hr,1.8),-0.16,0.16); slopeP+=(tp-slopeP)*Math.min(1,dt*10); rollP+=(tr-rollP)*Math.min(1,dt*10);   /* clamped: never tips over */
      pos.y += ((hf+hb+hl+hr)/4 - pos.y)*Math.min(1,dt*14); }
    car.position.set(pos.x,pos.y+bob+crash.hopY,pos.z); const jolt=crashJolt();
    let fRoll=0, fPitch=0; if(flat && flatWheel){ flatPh+=Math.abs(speed)*dt; const wob=Math.abs(speed)>1?Math.sin(flatPh*2.2)*0.012:0; fRoll=-flatSide*0.055+wob; fPitch=0.028;
      flatDist+=Math.abs(speed)*dt; if(Math.abs(speed)>1.5 && flatDist>flatWheel.y0*Math.PI*2){ flatDist=0; flatThump(); } }
    if(currentCar==="moto"){ const yr=wrapA(heading-(lastHeadMoto??heading))/Math.max(dt,1e-3); lastHeadMoto=heading; motoLean+=(clamp(-yr*speed*0.075,-0.5,0.5)-motoLean)*Math.min(1,dt*7); } else motoLean=0;
    car.rotation.order="YXZ"; car.rotation.set(-slopeP+fPitch+jolt*0.5, heading, (currentCar==="moto" ? rollP*0.3+motoLean : rollP+fRoll+clamp(-vLat*0.012,-0.12,0.12))+jolt);   // a bike leans into the turn
    const roll=speed*dt/0.46;
    wheels.forEach(w=>{w.mesh.rotation.x+=roll; if(w.front) w.pivot.rotation.y=delta;});
    const blinkOn=(performance.now()%700)<350;
    if(blinkOn!==lastBlink){ lastBlink=blinkOn; if(sigLeft||sigRight||hazard) tick(blinkOn); }   // tick… tock… of the indicators                 // turn-signal / hazard blink
    const lOn=(sigLeft||hazard)&&blinkOn, rOn=(sigRight||hazard)&&blinkOn; syncTouchLights(blinkOn);
    for(const m of signalLeft) m.visible=lOn; for(const m of signalRight) m.visible=rOn;
    const pBrake=(gas<-0.05 && speed>0.4) || (gas>0.05 && speed<-0.4) || (ap.active && ap.brake) || (cruise.on && (cruise.n.brk || speed<0.3)), pRev=speed<-0.3 || (ap.active && ap.gear==="R");
    for(const m of brakeLights) m.visible=pBrake; for(const m of revLights) m.visible=pRev;

    // idle attract-cam: after a few seconds parked & untouched, pull back high and slowly orbit
    const anyInput = keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight
      ||keys.Space||keys.ShiftLeft||keys.ShiftRight||keys.BracketLeft||keys.BracketRight||keys.KeyT||keys.KeyG||keys.KeyQ||keys.KeyE||keys.KeyX||keys.KeyZ||keys.KeyC||dragging||ap.active||ap.done>0||!!chooser;
    if(anyInput || Math.abs(speed)>0.5) idleTimer=0; else idleTimer+=dt;
    const idle = idleTimer>IDLE_DELAY;

    manualTimer=Math.max(0,manualTimer-dt);
    revCamT = speed<-0.6 ? revCamT+dt : (speed>0.6 ? 0 : revCamT);   // backing up for a moment → swing round to look out the back
    const reversing = !idle && manualTimer<=0 && revCamT>0.35;
    const chasing = !idle && manualTimer<=0 && (speed>2.5 || reversing);
    if(idle){ camYaw += 0.18*dt; }                             // gentle orbit while idle
    else if(chasing){
      const target=heading+(reversing?0:Math.PI)+(TOUCH?camYawOff:0);   // reversing: camera sits ahead of the car, looking over the boot (plus the phone player's own angle)
      if(!TOUCH) camTilt+=(1-camTilt)*Math.min(1,dt*2.4);     // desktop: driving always swings back to the normal view behind the car
      let d=((target-camYaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
      camYaw+=d*Math.min(1,dt*2.4);
    }
    const tDist=idle?40:camDist, tHeight=idle?30:(chasing?CAM_CHASE:CAM_HIGH)*camTilt;
    camDistEff += (tDist-camDistEff)*Math.min(1,dt*1.6);        // smooth zoom out / back in
    camHeight  += (tHeight-camHeight)*Math.min(1,dt*1.6);

    const off=new THREE.Vector3(0,camHeight,camDistEff).applyAxisAngle(Y,camYaw);
    camera.position.set(pos.x+off.x,pos.y+off.y,pos.z+off.z);
    camera.lookAt(pos.x,pos.y+1,pos.z);
    { const sh=crashShakeOffset(); if(sh){ camera.position.x+=sh[0]; camera.position.y+=sh[1]; camera.position.z+=sh[2]; } }
    updateDebris(dt);
    updateEnv(dt); updateFloats(dt); recordTrail(); checkRules(dt); policeWatch(dt); updateTrains(dt); updateRoadEvents(dt); updateHome(dt); updateJob(dt); updateDamage(); updateCash();
    tlT+=dt; updateLights(); updatePeds(dt);
    updateNPCs(dt);   // moving traffic

    updateGps(dt); if((++miniTick&1)===0) drawMini(); updateSound(drifting);
    updateHeadUnit(dt);
    cullChunks(); camera.far=scene.fog.far+4; camera.updateProjectionMatrix();   // nothing past the fog is visible, so do not draw it
    renderer.render(scene,camera); perfDone(fT0);
  }


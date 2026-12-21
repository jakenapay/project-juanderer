  function frame(){
    requestAnimationFrame(frame);
    const fT0=performance.now(); if(!perfGate(fT0)) return;   // no frame-rate limit: always draws
    const dt=Math.min(clock.getDelta(),0.05);
    updateChunks(pos.x,pos.z);   // stream the world around the player

    if(keys.BracketLeft){camYaw+=1.4*dt;manualTimer=AUTO_DELAY;idleTimer=0;}
    if(keys.BracketRight){camYaw-=1.4*dt;manualTimer=AUTO_DELAY;idleTimer=0;}

    // throttle / brake / reverse — the pedal eases in (no instant launch) and force tapers toward top speed
    const throttle=joy.on?joy.thr:(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);   // the phone joystick is analog
    const drifting=(keys.Space===true) && Math.abs(speed)>4;   // handbrake drift, needs some speed
    const boost=keys.ShiftLeft||keys.ShiftRight;
    // AI-CONTEXT(simplified): no fuel, hunger or bike damage any more, so nothing slows the bike down
    const perf=PERF_STD;
    const maxF=(boost?BOOSTMAX:MAXSPEED)*perf.top;
    gas += (throttle-gas)*Math.min(1,dt*5);                    // pedal response ramps over ~0.2s
    if(gas>0.02){
      if(speed<-0.1) speed += BRAKE*gas*dt;                    // pressing forward while rolling back = brake
      else speed += ACCEL*perf.acc*gas*(1-clamp(speed/maxF,0,1))*dt;    // weaker push as you near top speed
    } else if(gas<-0.02){
      if(speed>0.1) speed += BRAKE*gas*dt;                     // brake
      else speed += ACCEL*gas*0.6*(1-clamp(-speed/REVERSE,0,1))*dt; // reverse (gentler)
    } else {
      const f=(drifting?FRICTION*0.4:FRICTION)*(Math.abs(slopeP)>0.03?0.18:1)*dt; speed = Math.abs(speed)<=f?0:speed-Math.sign(speed)*f; // coast (rolls freely on a hill)
    }
    speed -= 9.8*0.32*Math.sin(slopeP)*Math.cos(slopeP)*dt*Math.min(1,1+Math.abs(slopeP));   // gravity: slows you uphill, pulls you downhill
    speed=clamp(speed,-REVERSE*1.3,maxF*(slopeP<-0.03?1.2:1));

    // AI-CONTEXT(simplified): no fuel, food or mechanic stops; gas stations, restaurants and garages are scenery
    updateSpeedo(dt);

    // front-wheel steering angle eases toward the held direction (recenters when released)
    const steerInput=joy.on?joy.steer:(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
    const sRate=(steerInput!==0?2.6:5.2)*dt;
    delta += clamp(steerInput*MAX_STEER - delta, -sRate, sRate);
    autoLights(dt,steerInput);   // signals / hazards switch themselves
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
    // AI-CONTEXT(simplified): no crashes and no damage. Walls and cars still stop the bike, but nothing spins, dents or breaks.
    // People and dogs are not solid: the bike rides through them and they are never knocked over.
    let hitAny=false;
    { const pcx=Math.floor(pos.x/CHUNK), pcz=Math.floor(pos.z/CHUNK);
      for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ const rec=chunks.get((pcx+dx)+","+(pcz+dz)); if(!rec) continue;
        for(const o of rec.circles){ if(resolveCircle(o.x,o.z,o.r)) hitAny=true; }
        for(const b of rec.boxes){ if(resolveOBB((b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2,1,0,0,1,(b.maxX-b.minX)/2,(b.maxZ-b.minZ)/2)) hitAny=true; }
        for(const o of rec.obbs){ if(resolveOBB(o.x,o.z,o.c,-o.s,o.s,o.c,o.hx,o.hz)) hitAny=true; }
      } }
    for(const n of npcs){ const m=n.mesh.position; if(n.state==="wreck" && n.wy>0.9) continue;
      if(Math.abs(m.x-pos.x)<7&&Math.abs(m.z-pos.z)<7){ const vy=n.vyaw===undefined?n.yaw:n.vyaw; if(resolveOBB(m.x,m.z,Math.cos(vy),-Math.sin(vy),Math.sin(vy),Math.cos(vy),n.truck?1.12:n.bus?1.27:n.two?0.45:1.05,n.truck?2.9:n.bus?4.7:n.jeep?3.45:n.two?1.05:2.0)) hitAny=true; } }
    if(!inMap(pos.x,pos.z,12)) for(const w of MAP_WALLS){ if(resolveOBB(w.x,w.z,1,0,0,1,w.hx,w.hz)) hitAny=true; }   // the wall round the map
    if(hitAny){ speed*=0.55; vLat*=0.4; }   // a soft bump: you just stop against it
    dmgCool=Math.max(0,dmgCool-dt);          // only paces the train warning now
    // hills: the car can't climb a steep bank — it's a wall
    { const hN=terrainH(pos.x,pos.z), mv=Math.hypot(pos.x-prevX,pos.z-prevZ);
      if(hN-prevH > 0.85*mv+0.06){ pos.x=prevX; pos.z=prevZ; speed*=0.25; vLat*=0.3; } }
    rx = pos.x - fx*(WHEELBASE/2); rz = pos.z - fz*(WHEELBASE/2); // feed collisions back to the axle

    // AI-CONTEXT(simplified): no engine smoke, the bike never gets damaged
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
    if(beeWings){ const f=0.35+0.25*Math.sin(performance.now()*(0.02+Math.min(1,Math.abs(speed)/20)*0.03)); beeWings[0].rotation.z=f; beeWings[1].rotation.z=-f; }   // the bee rider's wings flutter, faster as you ride
    if(currentCar==="moto"){ const yr=wrapA(heading-(lastHeadMoto??heading))/Math.max(dt,1e-3); lastHeadMoto=heading; motoLean+=(clamp(-yr*speed*0.075,-0.5,0.5)-motoLean)*Math.min(1,dt*7); } else motoLean=0;
    car.rotation.order="YXZ"; car.rotation.set(-slopeP+fPitch+jolt*0.5, heading, (currentCar==="moto" ? rollP*0.3+motoLean : rollP+fRoll+clamp(-vLat*0.012,-0.12,0.12))+jolt);   // a bike leans into the turn
    const roll=speed*dt/0.46;
    wheels.forEach(w=>{w.mesh.rotation.x+=roll; if(w.front) w.pivot.rotation.y=delta;});
    const blinkOn=(performance.now()%700)<350;
    if(blinkOn!==lastBlink){ lastBlink=blinkOn; if(sigLeft||sigRight||hazard) tick(blinkOn); }   // tick… tock… of the indicators                 // turn-signal / hazard blink
    const lOn=(sigLeft||hazard)&&blinkOn, rOn=(sigRight||hazard)&&blinkOn; syncTouchLights(blinkOn);
    for(const m of signalLeft) m.visible=lOn; for(const m of signalRight) m.visible=rOn;
    const pBrake=(gas<-0.05 && speed>0.4) || (gas>0.05 && speed<-0.4), pRev=speed<-0.3;
    for(const m of brakeLights) m.visible=pBrake; for(const m of revLights) m.visible=pRev;

    // idle attract-cam: after a few seconds parked & untouched, pull back high and slowly orbit
    const anyInput = keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight
      ||keys.Space||keys.ShiftLeft||keys.ShiftRight||keys.BracketLeft||keys.BracketRight||keys.KeyT||keys.KeyG||keys.KeyQ||keys.KeyE||keys.KeyX||keys.KeyZ||keys.KeyC||dragging;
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
    updateEnv(dt); updateFloats(dt); updateTrains(dt); updateRoadEvents(dt); updateJob(dt); updateCash(); keepCrowdInMap();   // no police, fines, homes or damage in the simplified game
    updateTutorial(dt);   // the guided first delivery (45-tutorial.js)
    updateRound(dt);   // the 5:00 round clock (46-round.js)
    tlT+=dt; updateLights(); updatePeds(dt);
    updateNPCs(dt);   // moving traffic

    updateGps(dt); if((++miniTick&1)===0) drawMini(); updateSound(drifting);
    updateToast(dt);
    cullChunks(); camera.far=scene.fog.far+4; camera.updateProjectionMatrix();   // nothing past the fog is visible, so do not draw it
    renderer.render(scene,camera); perfDone(fT0);
  }


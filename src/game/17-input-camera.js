  // ---- input ----
  const keys=Object.create(null);
  const MOVE=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"]);
  addEventListener("keydown",e=>{keys[e.code]=true;if(MOVE.has(e.code))e.preventDefault();});
  addEventListener("keyup",e=>{keys[e.code]=false;});
  // controls that toggle once per press: signals (Q/E), hazards (X), headlights (C)
  // horn: a dual-tone electric horn (two notes a major third apart), buzzy diaphragm tone shaped by resonant filters.
  // Hold Z to keep it sounding; NPCs give short beeps.
  let hornCurve=null;
  function hornVoice(vol){ audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==="suspended") audioCtx.resume();
    const C=audioCtx, t=C.currentTime, out=C.createGain(); out.gain.setValueAtTime(0.0001,t); out.gain.exponentialRampToValueAtTime(vol,t+0.018);
    if(!hornCurve){ hornCurve=new Float32Array(1024); for(let i=0;i<1024;i++){ const x=i/511.5-1; hornCurve[i]=Math.tanh(x*3.2); } }
    const ws=C.createWaveShaper(); ws.curve=hornCurve; ws.oversample="2x";
    const bp=C.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=1150; bp.Q.value=1.1;
    const pk=C.createBiquadFilter(); pk.type="peaking"; pk.frequency.value=2500; pk.Q.value=2.2; pk.gain.value=7;
    const hp=C.createBiquadFilter(); hp.type="highpass"; hp.frequency.value=280;
    const mix=C.createGain(); mix.gain.value=0.5; mix.connect(ws); ws.connect(bp); bp.connect(pk); pk.connect(hp); hp.connect(out); out.connect(snd.master||C.destination);
    const oscs=[]; for(const [f,d] of [[392,0],[494,0],[393.5,0],[495.8,0]]){ const o=C.createOscillator(); o.type="sawtooth"; o.frequency.value=f; const g=C.createGain(); g.gain.value=f<450?0.55:0.45;
      o.connect(g); g.connect(mix); o.start(t); oscs.push(o); }
    return {C,out,oscs}; }
  function hornRelease(v,at){ const t=Math.max(v.C.currentTime,at||0); v.out.gain.cancelScheduledValues(t); v.out.gain.setValueAtTime(Math.max(0.0001,v.out.gain.value),t); v.out.gain.exponentialRampToValueAtTime(0.0001,t+0.06);
    for(const o of v.oscs){ o.frequency.setTargetAtTime(o.frequency.value*0.97,t,0.03); o.stop(t+0.08); } }
  function honk(vol){ try{ const v=hornVoice(vol||0.12); hornRelease(v,v.C.currentTime+0.28); }catch(e){} }   // a short beep (NPCs)
  let hornHeld=null;
  function hornDown(){ if(hornHeld) return; try{ hornHeld=hornVoice(0.16); }catch(e){} }
  function hornUp(){ if(!hornHeld) return; try{ hornRelease(hornHeld); }catch(e){} hornHeld=null; }
  addEventListener("keyup",e=>{ if(e.code==="KeyZ") hornUp(); }); addEventListener("blur",hornUp);
  addEventListener("keydown",e=>{ if(e.repeat) return;
    if(e.code==="KeyZ"){ hornDown(); }
  });
  // AI-CONTEXT(auto-lights): the simplified game has no light keys or buttons. The lights are all automatic: the signal follows
  // your steering (and stays on a moment after), the hazards flash while you're stopped at the pickup / drop-off,
  // and the headlights come on at night and in bad weather (26-env-weather).
  let sigUntil=0;   // real time, so a slow frame rate doesn't keep it on longer
  function autoLights(dt,steer){
    if(steer!==0 && Math.abs(speed)>2){ sigLeft=steer>0; sigRight=steer<0; sigUntil=performance.now()+800; }
    else if(performance.now()>sigUntil){ sigLeft=sigRight=false; }
    const T=jobTarget(); hazard=!!T && Math.abs(speed)<0.5 && Math.hypot(T.x-pos.x,T.z-pos.z)<14; }

  // ---- camera orbit (auto-chases when driving; idle attract-cam when parked & untouched) ----
  let revCamT=0, camYaw=Math.PI, camDist=21, camHeight=15, camDistEff=21;
  const CAM_HIGH=15, CAM_CHASE=11;   // resting height vs. lower driving-chase height
  const AUTO_DELAY=2.2;              // seconds of no manual input before auto-follow resumes
  const IDLE_DELAY=5;                // seconds parked & untouched before the attract-cam kicks in
  let manualTimer=0, idleTimer=0;
  let dragging=false,lastX=0,lastY=0;
  // your own view: drag sideways to orbit, up/down to tilt (camTilt scales the camera height), pinch or scroll to zoom.
  // On phones the angle you pick also sticks while driving (camYawOff = where round the car the chase camera sits);
  // on desktop the camera swings back behind the car as soon as you drive forward.
  const CAM_DIST0=21; let camTilt=1, camYawOff=0, camCustom=false;
  const camPtrs=new Map(); let pinchD=0;   // fingers on the 3D view (not on the buttons), by pointer id
  const dom=renderer.domElement;
  function camTouched(){ manualTimer=AUTO_DELAY; idleTimer=0; camCustom=Math.abs(camTilt-1)>0.04 || Math.abs(camDist-CAM_DIST0)>0.5 || Math.abs(camYawOff)>0.05; }
  function camResetView(){ camTilt=1; camYawOff=0; camDist=CAM_DIST0; camCustom=false; manualTimer=0; settings.cam=null; saveGame(); }
  dom.addEventListener("pointerdown",e=>{ camPtrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(camPtrs.size===1){ dragging=true; lastX=e.clientX; lastY=e.clientY; } else { const [a,b]=[...camPtrs.values()]; pinchD=Math.hypot(a.x-b.x,a.y-b.y); }
    manualTimer=AUTO_DELAY; idleTimer=0; });
  addEventListener("pointermove",e=>{ const p=camPtrs.get(e.pointerId); if(!p) return; p.x=e.clientX; p.y=e.clientY;
    if(camPtrs.size>=2){ const [a,b]=[...camPtrs.values()], d=Math.hypot(a.x-b.x,a.y-b.y); if(pinchD>20 && d>20) camDist=clamp(camDist*pinchD/d,8,40); pinchD=d; camTouched(); return; }
    if(!dragging) return; const dx=e.clientX-lastX, dy=e.clientY-lastY; lastX=e.clientX; lastY=e.clientY;
    camYaw-=dx*0.006; if(TOUCH) camYawOff=wrapA(camYawOff-dx*0.006);
    camTilt=clamp(camTilt+dy*0.004,0.3,2.1); camTouched(); });
  const camUp=e=>{ if(!camPtrs.delete(e.pointerId)) return;
    if(camPtrs.size===1){ const p=[...camPtrs.values()][0]; lastX=p.x; lastY=p.y; pinchD=0; }
    if(!camPtrs.size){ dragging=false; settings.cam=camCustom?{d:+camDist.toFixed(2),t:+camTilt.toFixed(3),o:+camYawOff.toFixed(3)}:null; saveGame(); } };
  addEventListener("pointerup",camUp); addEventListener("pointercancel",camUp);
  dom.addEventListener("wheel",e=>{e.preventDefault();camDist=Math.min(36,Math.max(10,camDist+e.deltaY*0.02));idleTimer=0;},{passive:false});


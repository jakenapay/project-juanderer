  // =========================== SOUND ===========================
  const snd={on:true,ctx:null}; try{ snd.on=localStorage.getItem(BK("sound"))!=="0"; }catch(e){}
  const sndBtn=document.getElementById("sndBtn");
  function sndUI(){ sndBtn.setAttribute("aria-pressed",snd.on?"true":"false"); sndBtn.querySelector(".w").style.display=snd.on?"":"none"; sndBtn.querySelector(".x").style.display=snd.on?"none":""; }
  function audioInit(){ if(snd.ctx){ if(snd.ctx.state==="suspended") snd.ctx.resume(); return; }
    try{ const C=new (window.AudioContext||window.webkitAudioContext)(); snd.ctx=C; audioCtx=C;
      const master=C.createGain(); master.gain.value=snd.on?1:0; master.connect(C.destination); snd.master=master;
      const o1=C.createOscillator(), o2=C.createOscillator(), lp=C.createBiquadFilter(), eg=C.createGain(); o1.type="sawtooth"; o2.type="square"; lp.type="lowpass"; lp.frequency.value=380; lp.Q.value=1.1; eg.gain.value=0;
      const og2=C.createGain(); og2.gain.value=0.5; o1.connect(lp); o2.connect(og2); og2.connect(lp); lp.connect(eg); eg.connect(master); o1.start(); o2.start(); Object.assign(snd,{o1,o2,lp,eg});
      const buf=C.createBuffer(1,C.sampleRate*2,C.sampleRate), ch=buf.getChannelData(0); for(let i=0;i<ch.length;i++) ch[i]=Math.random()*2-1; snd.buf=buf;
      const noise=(type,fq,q)=>{ const src=C.createBufferSource(); src.buffer=buf; src.loop=true; const bf=C.createBiquadFilter(); bf.type=type; bf.frequency.value=fq; bf.Q.value=q; const g=C.createGain(); g.gain.value=0; src.connect(bf); bf.connect(g); g.connect(master); src.start(); return g; };
      { const ro=C.createOscillator(), rg=C.createGain(); ro.type="square"; ro.frequency.value=1040; rg.gain.value=0; const rf=C.createBiquadFilter(); rf.type="lowpass"; rf.frequency.value=2400; ro.connect(rf); rf.connect(rg); rg.connect(master); ro.start(); snd.rev=rg; }   // reversing beeper
      snd.squeal=noise("bandpass",2300,7); snd.rain=noise("highpass",900,0.4); snd.road=noise("lowpass",260,0.6);
      // jeepney: open straight pipe — hard-clipped bark, sharp individual exhaust pulses, raw rasp, lots of crackle
      { const mo=C.createOscillator(); mo.type="sawtooth"; const ws=C.createWaveShaper(), cv=new Float32Array(1024); for(let i=0;i<1024;i++){ const x=i/511.5-1; cv[i]=Math.tanh(x*10); } ws.curve=cv;
        const mlp=C.createBiquadFilter(); mlp.type="lowpass"; mlp.frequency.value=1200; mlp.Q.value=1.2; const pulse=C.createGain(); pulse.gain.value=0.08;
        const lfo=C.createOscillator(); lfo.type="sawtooth"; const gate=C.createWaveShaper(), gc=new Float32Array(256); for(let i=0;i<256;i++){ const x=i/127.5-1; gc[i]=x>0.45?1:0; } gate.curve=gc;   // short, punchy firing pulses (~27% duty)
        const lg=C.createGain(); lg.gain.value=0.92; lfo.connect(gate); gate.connect(lg); lg.connect(pulse.gain);
        const mg=C.createGain(); mg.gain.value=0; mo.connect(ws); ws.connect(mlp); mlp.connect(pulse); pulse.connect(mg); mg.connect(master); mo.start(); lfo.start();
        const rsrc=C.createBufferSource(); rsrc.buffer=buf; rsrc.loop=true; const rbp=C.createBiquadFilter(); rbp.type="bandpass"; rbp.frequency.value=700; rbp.Q.value=0.7; const rpul=C.createGain(); rpul.gain.value=0.05; lg.connect(rpul.gain);
        const rg=C.createGain(); rg.gain.value=0; rsrc.connect(rbp); rbp.connect(rpul); rpul.connect(rg); rg.connect(master); rsrc.start();
        Object.assign(snd,{mo,mlp,lfo,mg,rbp,rg,popT:0}); }
      // sports car: a modified turbo inline-six — saturated core, a high-rev wail on top, exhaust rasp, turbo whistle; loud, held in by a compressor
      { const comp=C.createDynamicsCompressor(); comp.threshold.value=-14; comp.ratio.value=4; comp.attack.value=0.003; comp.release.value=0.15; comp.connect(master);
        const sg=C.createGain(); sg.gain.value=0; sg.connect(comp);
        const sat=C.createWaveShaper(), sc=new Float32Array(1024); for(let i=0;i<1024;i++){ const x=i/511.5-1; sc[i]=Math.tanh(x*3.2); } sat.curve=sc;
        const slp=C.createBiquadFilter(); slp.type="lowpass"; slp.Q.value=3.5;
        const s1=C.createOscillator(), s2=C.createOscillator(), s2g=C.createGain(); s1.type="sawtooth"; s2.type="square"; s2g.gain.value=0.55;   // firing note + the burble an octave down
        s1.connect(sat); s2.connect(s2g); s2g.connect(sat); sat.connect(slp); slp.connect(sg);
        const s3=C.createOscillator(), s3bp=C.createBiquadFilter(), s3g=C.createGain(); s3.type="sawtooth"; s3bp.type="bandpass"; s3bp.Q.value=1.4; s3g.gain.value=0;   // the scream at high revs
        s3.connect(s3bp); s3bp.connect(s3g); s3g.connect(sg);
        const rn=C.createBufferSource(); rn.buffer=buf; rn.loop=true; const rbp=C.createBiquadFilter(); rbp.type="bandpass"; rbp.Q.value=1.2; const rng=C.createGain(); rng.gain.value=0;   // exhaust rasp
        rn.connect(rbp); rbp.connect(rng); rng.connect(sg);
        const tw=C.createOscillator(), twg=C.createGain(); tw.type="sine"; twg.gain.value=0; tw.connect(twg); twg.connect(comp);   // turbo whistle
        for(const o of [s1,s2,s3,tw]) o.start(); rn.start();
        snd.sp={comp,sg,slp,s1,s2,s3,s3g,s3bp,rbp,rng,tw,twg,rN:0.1,boost:0,gear:0,cutT:0,lastGas:0,popT:0,bovT:0}; }
    }catch(e){} }
  // short sound effects for the sports car: a pop on each upshift, overrun crackles, and the blow-off valve "pssh-tu-tu-tu"
  function spBurst(t,fq,q,peak,dur,rate){ const C=snd.ctx, src=C.createBufferSource(); src.buffer=snd.buf; src.playbackRate.value=rate||1;
    const bp=C.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=fq; bp.Q.value=q; const g=C.createGain();
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak,t+0.004); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    src.connect(bp); bp.connect(g); g.connect(snd.sp.comp); src.start(t,Math.random()*1.5); src.stop(t+dur+0.05); }
  function spBlowOff(level){ const C=snd.ctx, t=C.currentTime+0.01, src=C.createBufferSource(); src.buffer=snd.buf;
    const hp=C.createBiquadFilter(); hp.type="bandpass"; hp.frequency.setValueAtTime(3200,t); hp.frequency.exponentialRampToValueAtTime(1500,t+0.5); hp.Q.value=0.8;
    const env=C.createGain(), fl=C.createGain(), lfo=C.createOscillator(), lg=C.createGain(); lfo.type="square"; lfo.frequency.setValueAtTime(26,t); lfo.frequency.linearRampToValueAtTime(15,t+0.55);
    fl.gain.value=0.55; lg.gain.value=0.45; lfo.connect(lg); lg.connect(fl.gain);                                    // the flutter: tu-tu-tu
    env.gain.setValueAtTime(0.0001,t); env.gain.exponentialRampToValueAtTime(0.32*level,t+0.012); env.gain.exponentialRampToValueAtTime(0.0001,t+0.6);
    src.connect(hp); hp.connect(fl); fl.connect(env); env.connect(snd.sp.comp); src.start(t,Math.random()*1.2); lfo.start(t); src.stop(t+0.65); lfo.stop(t+0.65); }
  addEventListener("keydown",audioInit); addEventListener("pointerdown",audioInit);
  function setSound(on){ snd.on=on; try{ localStorage.setItem(BK("sound"),on?"1":"0"); }catch(e){} if(snd.master) snd.master.gain.setTargetAtTime(on?1:0,snd.ctx.currentTime,0.05); sndUI(); }
  sndBtn.addEventListener("click",()=>setSound(!snd.on)); addEventListener("keydown",e=>{ if(e.code==="KeyM" && !e.repeat) setSound(!snd.on); }); sndUI();
  function tick(hi){ if(!snd.ctx||!snd.master) return; const C=snd.ctx, t=C.currentTime, o=C.createOscillator(), g=C.createGain(), bp=C.createBiquadFilter();   // indicator relay click
    o.type="square"; o.frequency.value=hi?2100:1500; bp.type="bandpass"; bp.frequency.value=hi?2600:1900; bp.Q.value=3;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(hi?0.16:0.11,t+0.002); g.gain.exponentialRampToValueAtTime(0.0001,t+0.028);
    o.connect(bp); bp.connect(g); g.connect(snd.master); o.start(t); o.stop(t+0.035); }
  function updateSound(drifting){ if(!snd.ctx) return; const t=snd.ctx.currentTime, v=Math.abs(speed), running=fuel>0 && health>0 && !towing;
    // AI-CONTEXT(audio): rpm is clamped — boost (speed up to 42) used to push top-gear revs past 1, so pitch, filter brightness and gain kept climbing
    const gear=Math.min(4,Math.floor(v/8)), inGear=Math.min(8,v-gear*8), rpm=Math.min(1,0.22+inGear/8*0.62+Math.max(0,gas)*0.16);   // a little gearbox: revs climb and drop through 5 gears
    const f=36+rpm*92; snd.o1.frequency.setTargetAtTime(f,t,0.06); snd.o2.frequency.setTargetAtTime(f*0.5,t,0.06); snd.lp.frequency.setTargetAtTime(240+rpm*520,t,0.1);
    const J=currentCar==="jeep";
    const SPC=currentCar==="sports";
    // AI-CONTEXT(audio): bike engine ~45% quieter than before and hard-capped so boost / high revs can't get harsh
    const ENG_MAX=0.03, engLvl=Math.min(ENG_MAX,0.55*(0.022+0.03*Math.abs(gas)+rpm*0.012));
    snd.eg.gain.setTargetAtTime(running&&!SPC?(J?0.6:1)*engLvl:0,t,0.12);
    if(snd.sp){ const S=snd.sp, g=Math.max(0,gas);
      if(SPC && running){
        // 6 short gears that rev out high; standing still, the throttle just blips the revs
        const gr=Math.min(5,Math.floor(v/7.5)), inG=(v-gr*7.5)/7.5;
        let want=v<0.6 ? 0.1+g*0.82 : 0.14+(gr===5?Math.min(1,inG*0.6):inG)*0.8+g*0.1; want=clamp(want,0.08,1);
        S.rN+=(want-S.rN)*(want>S.rN?0.22:0.12);
        const f=(850+S.rN*7400)/20;                                                                             // inline-six firing note: rpm/60 × 3
        if(gr>S.gear && g>0.3 && v>2){ S.cutT=0.09; spBurst(t,900,1.1,0.07,0.06,0.8); } S.gear=gr;               // upshift: a split-second cut and a pop
        S.cutT-=1/60;
        const limiter=S.rN>0.97 && g>0.5 && (performance.now()%90)<45;                                           // bouncing off the rev limiter
        const level=(0.1+0.11*g+S.rN*0.08)*(limiter?0.3:1)*(S.cutT>0?0.2:1);
        S.sg.gain.setTargetAtTime(level,t,0.025);
        S.s1.frequency.setTargetAtTime(f,t,0.025); S.s2.frequency.setTargetAtTime(f*0.5,t,0.025); S.s3.frequency.setTargetAtTime(f*2.003,t,0.025);
        S.slp.frequency.setTargetAtTime(500+S.rN*3300+g*1400,t,0.04);
        S.s3bp.frequency.setTargetAtTime(f*2.2,t,0.04); S.s3g.gain.setTargetAtTime(S.rN*S.rN*0.6*(0.35+g),t,0.04);
        S.rbp.frequency.setTargetAtTime(300+S.rN*2300,t,0.04); S.rng.gain.setTargetAtTime(0.04+0.13*g*S.rN,t,0.04);
        // turbo: boost builds with throttle at mid-high revs; lift off with boost up → blow-off valve
        S.bovT-=1/60;
        if(S.lastGas>0.4 && g<0.1 && S.boost>0.35 && S.bovT<=0){ spBlowOff(S.boost); S.bovT=0.8; S.boost=0; }
        const bw=g*clamp((S.rN-0.3)/0.5,0,1); S.boost+=(bw-S.boost)*(bw>S.boost?0.025:0.15);
        S.tw.frequency.setTargetAtTime(2300+S.boost*4300,t,0.08); S.twg.gain.setTargetAtTime(S.boost*0.02,t,0.08);
        S.lastGas=g;
        // overrun: lifting off at speed, the exhaust crackles
        S.popT-=1/60; if(g<0.05 && v>6 && S.rN>0.3 && S.popT<=0 && Math.random()<0.3){ S.popT=0.05+Math.random()*0.18; spBurst(t,1200+Math.random()*1800,1,0.05+Math.random()*0.04,0.04+Math.random()*0.05,0.7+Math.random()*0.6); }
      } else { S.sg.gain.setTargetAtTime(0,t,0.06); S.twg.gain.setTargetAtTime(0,t,0.06); S.boost=0; S.lastGas=0; } }
    if(snd.mo){ const fj=24+rpm*70;                                                                          // jeepney open pipe: raw and loud
      snd.mo.frequency.setTargetAtTime(fj,t,0.04); snd.lfo.frequency.setTargetAtTime(fj*0.5,t,0.04); snd.mlp.frequency.setTargetAtTime(800+rpm*1600+Math.max(0,gas)*900,t,0.06);
      snd.rbp.frequency.setTargetAtTime(450+rpm*1100,t,0.06);
      snd.mg.gain.setTargetAtTime(J&&running?0.07+0.08*Math.abs(gas)+rpm*0.04:0,t,0.06); snd.rg.gain.setTargetAtTime(J&&running?0.06+0.11*Math.abs(gas)+rpm*0.05:0,t,0.06);
      // lifting off (and now and then at idle): the open pipe pops and crackles
      snd.popT-=1/60; const off=gas<=0.05&&v>4, idle=v<1;
      if(J && running && snd.popT<=0 && Math.random()<(off?0.35:idle?0.02:0)){ snd.popT=off?0.04+Math.random()*0.14:0.6+Math.random()*1.2; const C=snd.ctx, src=C.createBufferSource(); src.buffer=snd.buf; src.playbackRate.value=0.7+Math.random()*0.7;
        const bp=C.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=600+Math.random()*1400; bp.Q.value=0.9; const g=C.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.085+Math.random()*0.06,t+0.003); g.gain.exponentialRampToValueAtTime(0.0001,t+0.04+Math.random()*0.05);
        src.connect(bp); bp.connect(g); g.connect(snd.master); src.start(t,Math.random()*1.5); src.stop(t+0.14); } }
    snd.squeal.gain.setTargetAtTime(drifting&&Math.abs(vLat)>2?Math.min(0.07,Math.abs(vLat)*0.012):0,t,0.05);
    snd.road.gain.setTargetAtTime(Math.min(0.05,v*0.0022),t,0.1);
    snd.rain.gain.setTargetAtTime(wx.rain*0.05,t,0.3);
    const reversing=speed<-0.3 && running, beepOn=reversing && (performance.now()%900)<450;   // beep… beep… while backing up
    if(snd.rev) snd.rev.gain.setTargetAtTime(beepOn?0.05:0,t,0.008); }

  // =========================== TOUCH CONTROLS ===========================
  const TOUCH=(window.matchMedia&&matchMedia("(hover: none) and (pointer: coarse)").matches) || /[?&]touch=1/.test(location.search);
  if(TOUCH){ document.body.classList.add("touch"); document.getElementById("cash").after(document.getElementById("speedo"));   // phones: the speed sits in the top bar, after the points
    const tl=document.getElementById("touch"); tl.hidden=false;
    for(const b of tl.querySelectorAll(".tb[data-k]")){ const code=b.dataset.k;
      const down=e=>{ e.preventDefault(); try{ b.setPointerCapture(e.pointerId); }catch(_){} b.classList.add("on"); dispatchEvent(new KeyboardEvent("keydown",{code})); audioInit(); };
      const up=e=>{ if(!b.classList.contains("on")) return; b.classList.remove("on"); dispatchEvent(new KeyboardEvent("keyup",{code})); };
      b.addEventListener("pointerdown",down); b.addEventListener("pointerup",up); b.addEventListener("pointercancel",up); b.addEventListener("lostpointercapture",up);
      b.addEventListener("contextmenu",e=>e.preventDefault()); }
    setupJoy(); document.getElementById("camReset").addEventListener("click",()=>camResetView()); }
  // the joystick (Settings → Driving controls): sideways steers, up is gas, down brakes then reverses. Analog, with a small dead zone.
  const joy={on:false,steer:0,thr:0,id:null};
  function setupJoy(){ const base=document.getElementById("tJoy"), knob=document.getElementById("tJoyKnob"); let cx=0, cy=0, R=1;
    const dz=0.14, shape=v=>Math.abs(v)<dz?0:Math.sign(v)*(Math.abs(v)-dz)/(1-dz);
    const set=(x,y)=>{ let dx=x-cx, dy=y-cy; const L=Math.hypot(dx,dy); if(L>R){ dx*=R/L; dy*=R/L; } knob.style.transform="translate("+dx.toFixed(1)+"px,"+dy.toFixed(1)+"px)";
      joy.steer=-shape(dx/R); joy.thr=-shape(dy/R);
      keys.KeyA=joy.steer>0.05; keys.KeyD=joy.steer<-0.05; keys.KeyW=joy.thr>0.05; keys.KeyS=joy.thr<-0.05; };   // the stick drives through the same keys as the buttons
    base.addEventListener("pointerdown",e=>{ e.preventDefault(); if(joy.id!==null) return; joy.id=e.pointerId; try{ base.setPointerCapture(e.pointerId); }catch(_){}
      const r=base.getBoundingClientRect(); cx=r.left+r.width/2; cy=r.top+r.height/2; R=r.width*0.34; joy.on=true; base.classList.add("on"); set(e.clientX,e.clientY); audioInit(); });
    base.addEventListener("pointermove",e=>{ if(e.pointerId===joy.id) set(e.clientX,e.clientY); });
    const end=e=>{ if(e.pointerId!==joy.id) return; joy.id=null; joy.on=false; joy.steer=joy.thr=0; keys.KeyA=keys.KeyD=keys.KeyW=keys.KeyS=false; knob.style.transform=""; base.classList.remove("on"); };
    base.addEventListener("pointerup",end); base.addEventListener("pointercancel",end); base.addEventListener("lostpointercapture",end); base.addEventListener("contextmenu",e=>e.preventDefault()); }
  // the light buttons show what's on: signals blink with the car's indicators, hazards amber, headlights lit
  let tLightsKey="";
  function syncTouchLights(blink){ if(!TOUCH) return; const k=(sigLeft?"L":"")+(sigRight?"R":"")+(hazard?"H":"")+(headOn?"B":"")+(blink?"*":"")+(camCustom?"C":"");
    if(k===tLightsKey) return; tLightsKey=k;
    for(const b of document.querySelectorAll("#tLights .tl[data-lt]")){ const t=b.dataset.lt, on=t==="L"?sigLeft:t==="R"?sigRight:t==="H"?hazard:headOn;
      b.classList.toggle("lit",on); b.classList.toggle("blink",on && t!=="B" && !blink); }
    document.getElementById("camReset").hidden=!camCustom; }


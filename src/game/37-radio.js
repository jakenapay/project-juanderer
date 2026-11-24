  // =========================== RADIO (R) ===========================
  const STATIONS=[{name:"Chill FM 88.1",bpm:82,kind:"chill"},{name:"Synth City 96.5",bpm:112,kind:"synth"},{name:"Café Jazz 101.3",bpm:104,kind:"jazz"}];
  const radio={on:false,st:STATIONS[SAVED&&SAVED.settings&&SAVED.settings.radioSt]?SAVED.settings.radioSt:0,out:null,next:0,step:0};
  const mf=m=>440*Math.pow(2,(m-69)/12);
  function radioOut(){ if(radio.out||!snd.ctx) return; const C=snd.ctx, g=C.createGain(), lp=C.createBiquadFilter(); g.gain.value=0; lp.type="lowpass"; lp.frequency.value=5200; g.connect(lp); lp.connect(snd.master); radio.out=g; }
  function rNote(t,m,dur,type,vol,att){ const C=snd.ctx, o=C.createOscillator(), g=C.createGain(); o.type=type; o.frequency.value=mf(m); att=att||0.01;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+att); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(g); g.connect(radio.out); o.start(t); o.stop(t+dur+0.05); }
  function rNoise(t,dur,vol,type,fq){ const C=snd.ctx, src=C.createBufferSource(); src.buffer=snd.buf; const bf=C.createBiquadFilter(); bf.type=type; bf.frequency.value=fq; const g=C.createGain();
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); src.connect(bf); bf.connect(g); g.connect(radio.out); src.start(t,Math.random()*1.5); src.stop(t+dur+0.02); }
  function rKick(t,v){ const C=snd.ctx, o=C.createOscillator(), g=C.createGain(); o.frequency.setValueAtTime(130,t); o.frequency.exponentialRampToValueAtTime(42,t+0.14); g.gain.setValueAtTime(v||0.32,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.22); o.connect(g); g.connect(radio.out); o.start(t); o.stop(t+0.25); }
  function radioStep(t,i){ const S=STATIONS[radio.st], bar=Math.floor(i/16)%4, st=i%16, sp=60/S.bpm/4;
    if(S.kind==="chill"){ const ch=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,65]][bar];
      if(st===0) for(const m of ch) rNote(t,m,sp*16*0.95,"triangle",0.028,0.25);
      if(st===0||st===8||(st===10&&bar%2)) rKick(t,0.26); if(st%4===2) rNoise(t,0.04,0.035,"highpass",7000); if(st===4||st===12) rNoise(t,0.12,0.05,"bandpass",1800);
      if(st%2===0 && Math.random()<0.24) rNote(t,pick([72,74,76,79,81]),sp*3,"sine",0.05,0.02); }
    else if(S.kind==="synth"){ const root=[45,41,48,43][bar];
      if(st%2===0) rNote(t,root+(st%4===2?12:0),sp*1.7,"sawtooth",0.04,0.005); if(st%4===0) rKick(t,0.3); if(st===4||st===12) rNoise(t,0.16,0.07,"bandpass",2000);
      if(st%2===1) rNoise(t,0.03,0.02,"highpass",8000); if(st===0) for(const m of [root+24,root+27,root+31]) rNote(t,m,sp*15,"sawtooth",0.012,0.3);
      if(bar%2===1 && Math.random()<0.55) rNote(t,pick([69,72,74,76,79,81]),sp*0.9,"square",0.02,0.005); }
    else { const ch=[[43,58,62,65],[48,58,64,67],[41,57,64,69],[41,57,64,69]][bar];
      if(st%4===0) rNote(t,ch[0]+pick([0,0,7,12,10]),sp*3.6,"sine",0.07,0.01);
      if(st%4===0||st%4===3) rNoise(t,0.09,st%4===0?0.03:0.018,"bandpass",5200);
      if(st===4||st===11) for(const m of ch.slice(1)) { rNote(t,m,sp*2.6,"sine",0.022,0.01); rNote(t,m+12,sp*1.4,"triangle",0.008,0.01); }
      if(st%2===0 && Math.random()<0.18) rNote(t,pick([65,67,69,72,74]),sp*2,"triangle",0.035,0.01); } }
  setInterval(()=>{ if(!radio.on||!snd.ctx||!radio.out) return; const C=snd.ctx, sp=60/STATIONS[radio.st].bpm/4; if(radio.next<C.currentTime) radio.next=C.currentTime+0.05;
    while(radio.next<C.currentTime+0.35){ radioStep(radio.next,radio.step); radio.next+=sp; radio.step++; } },70);
  function radioSet(on,st){ audioInit(); radioOut(); if(st!==undefined && st!==radio.st){ radio.st=st; radio.step=0; settings.radioSt=st; saveGame(); } radio.on=on;
    if(radio.out) radio.out.gain.setTargetAtTime(on?0.55:0,snd.ctx.currentTime,0.08); if(on){ radio.next=snd.ctx.currentTime+0.08; } toast(on?"📻 "+STATIONS[radio.st].name+" · R to turn off":"📻 Radio off"); refreshMenu(); }
  function radioToggle(){ radioSet(!radio.on); }
  function radioCycle(){ if(!radio.on) radioSet(true,radio.st); else if(radio.st<STATIONS.length-1) radioSet(true,radio.st+1); else radioSet(false,0); }
  function radioWeather(w){ if(!radio.on||!snd.ctx) return; const t=snd.ctx.currentTime+0.05; [72,76,79].forEach((m,i)=>rNote(t+i*0.14,m,0.5,"sine",0.06,0.01));
    toast(STATIONS[radio.st].name+": weather update — "+({clear:"clearing up",cloudy:"clouds rolling in",rain:"rain on the way",fog:"fog settling in"})[w]); }
  addEventListener("keydown",e=>{ if(e.repeat) return; if(e.code==="KeyR" && !photo.on) radioToggle(); });


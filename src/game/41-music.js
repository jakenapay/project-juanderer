  // =========================== MUSIC ===========================
  // AI-CONTEXT(music): an original, cute and bouncy background loop played by the Web Audio synth (no audio files to load):
  // a toy-piano melody on a C major pentatonic, a soft bass, a gentle kick and shaker, and a little chime at each bar.
  // It goes through snd.master, so the sound button (M), Mute and the Volume slider apply to it too. Settings → Music turns it off.
  const MUSIC_BPM=112, MUSIC_LEVEL=0.5, EIGHTH=60/MUSIC_BPM/2;
  const MUSIC_ROOTS=[0,-3,5,7, 0,-3,5,7];   // C, Am, F, G, twice: semitones from middle C
  const _=null, MUSIC_TUNE=[                 // one bar = 8 eighth notes; _ = rest
    [4,7,9,7, 4,_,0,2], [4,_,0,_, -3,0,2,_], [0,2,4,7, 9,7,4,_], [2,_,4,2, -1,-5,_,_],
    [12,_,9,7, 9,_,7,4], [7,4,0,4, 2,_,_,_], [5,4,5,9, 12,9,7,_], [7,9,11,12, _,_,_,_]];
  const music={bus:null, next:0, step:0, notes:0};
  const hz=s=>261.63*Math.pow(2,s/12);
  function musicVoice(type,f,t,dur,vol,dest){ const C=snd.ctx, o=C.createOscillator(), g=C.createGain(); o.type=type; o.frequency.value=f;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.012); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t+dur+0.05); music.notes++; }
  function musicStep(i,t){ const C=snd.ctx, bar=(i>>3)%8, e=i&7, root=MUSIC_ROOTS[bar], n=MUSIC_TUNE[bar][e], B=music.bus;
    if(n!==null){ musicVoice("triangle",hz(n),t,0.32,0.16,B); musicVoice("sine",hz(n+12),t,0.18,0.035,B); }   // toy piano: a soft body and a bright tinkle
    if(e===0||e===4) musicVoice("sine",hz(root-12),t,0.34,0.2,B);                                         // bass on the beat...
    if(e===6) musicVoice("sine",hz(root-5),t,0.16,0.12,B);                                                // ...and a hop up to the fifth
    if(e===0||e===4){ const o=C.createOscillator(), g=C.createGain(); o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(48,t+0.12);   // soft kick
      g.gain.setValueAtTime(0.22,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.16); o.connect(g); g.connect(B); o.start(t); o.stop(t+0.2); }
    if(e&1 && snd.buf){ const s=C.createBufferSource(), f=C.createBiquadFilter(), g=C.createGain(); s.buffer=snd.buf; f.type="highpass"; f.frequency.value=7000;   // shaker
      g.gain.setValueAtTime(0.035,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.05); s.connect(f); f.connect(g); g.connect(B); s.start(t,Math.random()); s.stop(t+0.06); }
    if(e===0) [0,4,7].forEach((k,j)=>musicVoice("sine",hz(root+24+k),t+j*0.06,0.5,0.018,B));               // a tiny chime at each bar
  }
  function musicApply(){ if(!music.bus) return; music.bus.gain.setTargetAtTime(settings.music?MUSIC_LEVEL:0,snd.ctx.currentTime,0.25); }
  setInterval(()=>{   // schedules a little ahead, so the beat stays steady even when a frame is slow
    if(!snd.ctx || snd.ctx.state!=="running" || document.hidden) return;
    if(!music.bus){ music.bus=snd.ctx.createGain(); music.bus.gain.value=0; music.bus.connect(snd.master); musicApply(); }
    if(!settings.music) return;
    const now=snd.ctx.currentTime; if(music.next<now) music.next=now+0.08;   // first start, or back from a hidden tab: pick up the beat
    while(music.next<now+0.3){ musicStep(music.step++,music.next); music.next+=EIGHTH; } },60);

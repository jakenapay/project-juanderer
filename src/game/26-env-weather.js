  const _sf=new THREE.Vector3(), _sr=new THREE.Vector3(), _su=new THREE.Vector3(), _wup=new THREE.Vector3(0,1,0);   // shadow snapping (below)
  // =========================== TIME OF DAY + WEATHER ===========================
  // one in-game day = 12 real minutes; weather rotates every 2–4 game hours and blends smoothly
  const DAY_SEC=720, WX={clear:{cloud:0,rain:0,fog:0}, cloudy:{cloud:0.75,rain:0,fog:0.15}, rain:{cloud:1,rain:1,fog:0.35}, fog:{cloud:0.5,rain:0,fog:1}};
  const WX_NAME={clear:"Clear",cloudy:"Cloudy",rain:"Rain",fog:"Fog"};
  let gameHour=8.5, weather="clear", wxLeft=3, lightsOut=false, nightF=0, wasDark=false;
  const wx={cloud:0,rain:0,fog:0};
  const C_DAY=new THREE.Color(SKY), C_NIGHT=new THREE.Color(0x101a36), C_DUSK=new THREE.Color(0xf1b07e), C_GREY=new THREE.Color(0xaeb4bd), C_NGREY=new THREE.Color(0x191c24), C_FOG=new THREE.Color(0xc9ced4);
  const SUN_DAY=new THREE.Color(0xfff4e0), SUN_DUSK=new THREE.Color(0xffa860), MOON=new THREE.Color(0x9fb4ff), HEMI_N=new THREE.Color(0x4a5a8c), G_DAY=new THREE.Color(GROUND), G_N=new THREE.Color(0x1d2130);
  const _c=new THREE.Color(), _c2=new THREE.Color();
  function pickWeather(){ const opts=[["clear",40],["cloudy",25],["rain",20],["fog",15]].filter(o=>o[0]!==weather); let t=Math.random()*opts.reduce((a,o)=>a+o[1],0);
    for(const o of opts){ if((t-=o[1])<=0) return o[0]; } return "clear"; }
  // rain: streaks falling in a box that follows the car
  const RAIN_N=1400, rainPos=new Float32Array(RAIN_N*6), rainGeo=new THREE.BufferGeometry();
  for(let i=0;i<RAIN_N;i++){ const x=(Math.random()-0.5)*70, y=Math.random()*26, z=(Math.random()-0.5)*70; rainPos.set([x,y,z,x+0.12,y+0.75,z+0.05],i*6); }
  rainGeo.setAttribute("position",new THREE.BufferAttribute(rainPos,3));
  const rainMat=new THREE.LineBasicMaterial({color:0xb4c0d6,transparent:true,opacity:0,depthWrite:false}), rain=new THREE.LineSegments(rainGeo,rainMat);
  rain.frustumCulled=false; rain.visible=false; scene.add(rain);
  // street-lamp ground glow (shared material → one opacity knob for every lamp)
  const LAMP_GLOW_MAT=new THREE.MeshBasicMaterial({map:(()=>{ const c=document.createElement("canvas"); c.width=c.height=128; const x=c.getContext("2d"), g=x.createRadialGradient(64,64,4,64,64,62);
      g.addColorStop(0,"rgba(255,226,160,0.85)"); g.addColorStop(0.5,"rgba(255,214,140,0.3)"); g.addColorStop(1,"rgba(255,210,130,0)"); x.fillStyle=g; x.fillRect(0,0,128,128); const t=new THREE.CanvasTexture(c); return t; })(),
    transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  const LAMP_GLOW_GEO=new THREE.PlaneGeometry(8,8); LAMP_GLOW_GEO.rotateX(-Math.PI/2);
  const clkTime=document.getElementById("clkTime"), wxName=document.getElementById("wxName"), wxIcon=document.getElementById("wxIcon");
  const WX_ICONS={
    sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
    moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    cloud:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.6 4.2 4.2 0 0 0 7 18z"/></svg>',
    rain:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 5.6 4.2 4.2 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>',
    fog:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h16M3 13h14M6 17h14M8 5h9"/></svg>'};
  let wxIconKey="";
  function updateEnv(dt){
    gameHour=(gameHour+dt*24/DAY_SEC)%24;
    wxLeft-=dt*24/DAY_SEC; if(wxLeft<=0){ weather=pickWeather(); wxLeft=2+Math.random()*2; }
    const T=WX[weather], k=Math.min(1,dt*0.12); for(const key in wx) wx[key]+=(T[key]-wx[key])*k;      // ~10 s blend between weathers
    const a=(gameHour-6)/24*Math.PI*2, e=Math.sin(a);                     // sun elevation: 0 at 6:00/18:00, 1 at noon
    const dayF=THREE.MathUtils.smoothstep(e,-0.16,0.2), duskF=Math.exp(-(((e-0.06)/0.14)**2))*(1-wx.cloud*0.7);
    nightF=1-dayF;
    // sky + fog colour
    _c.copy(C_NIGHT).lerp(C_DAY,dayF).lerp(C_DUSK,duskF*0.55);
    _c2.copy(C_NGREY).lerp(C_GREY,dayF); _c.lerp(_c2,wx.cloud*0.65);
    _c2.copy(C_NGREY).lerp(C_FOG,dayF); _c.lerp(_c2,wx.fog*0.45);
    scene.background.copy(_c); scene.fog.color.copy(_c);
    scene.fog.near=(62-30*wx.fog-10*wx.rain)*fogMul; scene.fog.far=(138-60*wx.fog-24*wx.rain)*fogMul;   // fog thins the view but you can still see
    // sun by day, moon by night (same light, swung to the other side of the sky)
    const up=e>=0?1:-1, R=60, sx=Math.cos(a)*R*up, sy=Math.max(10,Math.abs(e)*R), sz=18;
    // AI-CONTEXT(shadow-shimmer): the shadow box follows the bike in whole shadow-map texels (measured across the light's view),
    // so shadow edges stay put on the ground instead of crawling and flickering while you ride
    _sf.set(sx,sy,sz).normalize(); _sr.crossVectors(_sf,_wup).normalize(); _su.crossVectors(_sr,_sf);
    const tx=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x, ca=pos.x*_sr.x+pos.z*_sr.z, cb=pos.x*_su.x+pos.z*_su.z;
    const da=Math.round(ca/tx)*tx-ca, db=Math.round(cb/tx)*tx-cb, cx=pos.x+_sr.x*da+_su.x*db, cy=_sr.y*da+_su.y*db, cz=pos.z+_sr.z*da+_su.z*db;
    sun.position.set(cx+sx,cy+sy,cz+sz); sun.target.position.set(cx,cy,cz);
    _c.copy(MOON).lerp(SUN_DAY,dayF).lerp(SUN_DUSK,duskF*0.7); sun.color.copy(_c);
    sun.intensity=(dayF*1.05+(1-dayF)*0.2)*(1-0.6*wx.cloud);
    hemi.intensity=0.24+0.52*dayF-0.08*wx.rain; hemi.color.copy(HEMI_N).lerp(_c2.set(0xffffff),dayF).lerp(SUN_DUSK,duskF*0.35); hemi.groundColor.copy(G_N).lerp(G_DAY,dayF);
    // night lighting: windows glow, street lamps on, headlights come on (unless the driver chose otherwise)
    const dark = nightF>0.45 || wx.fog>0.65 || wx.rain>0.7;
    lightsOut = nightF>0.4 || wx.fog>0.65 || wx.rain>0.7;
    if(dark!==wasDark){ wasDark=dark; headUser=null; }
    headOn = headUser!==null ? headUser : dark;
    if(headGroup) headGroup.visible=headOn;
    headSpot.intensity = headOn ? 0.6+3.4*nightF : 0;
    if(headBeam){ const L=headBeamLen*(1+2.6*nightF); headBeam.scale.y=L/headBeamLen; headBeam.position.z=CAR_HL+L/2; headBeam.material.opacity=0.55+0.4*nightF; }
    tWin.emissiveIntensity=nightF*0.85;
    const lampOn=Math.max(THREE.MathUtils.smoothstep(nightF,0.3,0.6), wx.fog>0.65||wx.rain>0.7?0.25:0);
    LAMP_GLOW_MAT.opacity=lampOn*0.9; tLampHead.color.setHex(lampOn>0.3?0xfff1c0:0xd9dde3);
    // rain
    rain.visible=wx.rain>0.02; rainMat.opacity=wx.rain*0.55;
    if(rain.visible){ const P=rainPos, fall=24*dt;
      for(let i=0;i<RAIN_N;i++){ const o=i*6; P[o+1]-=fall; P[o+4]-=fall;
        if(P[o+1]<0){ const x=pos.x+(Math.random()-0.5)*70, z=pos.z+(Math.random()-0.5)*70, y=22+Math.random()*4; P[o]=x; P[o+1]=y; P[o+2]=z; P[o+3]=x+0.12; P[o+4]=y+0.75; P[o+5]=z+0.05; }
        else if(Math.abs(P[o]-pos.x)>36||Math.abs(P[o+2]-pos.z)>36){ const dx=Math.round((pos.x-P[o])/70)*70, dz=Math.round((pos.z-P[o+2])/70)*70; P[o]+=dx; P[o+3]+=dx; P[o+2]+=dz; P[o+5]+=dz; } }
      rainGeo.attributes.position.needsUpdate=true; }
    // HUD chip
    const hh=Math.floor(gameHour), mm=Math.floor((gameHour-hh)*60/5)*5, ts=String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0");
    if(clkTime.textContent!==ts) clkTime.textContent=ts;
    const ik = wx.rain>0.5?"rain":(wx.fog>0.55?"fog":(wx.cloud>0.5?"cloud":(dayF>0.5?"sun":"moon")));
    if(ik!==wxIconKey){ wxIconKey=ik; wxIcon.innerHTML=WX_ICONS[ik]; }
    const wn=WX_NAME[weather]; if(wxName.textContent!==wn) wxName.textContent=wn;
  }


  // ---- the player's motorcycle and rider, in the brand's colours (bike body through bodyMat; updateDamage dims it as the bike gets hurt) ----
  const BIKE_COLOR=brandColor(BRAND.colors.bike), bodyMat=new THREE.MeshLambertMaterial({color:BIKE_COLOR});
  const RIDER_SHIRT=new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.shirt)}), RIDER_HELMET=new THREE.MeshPhongMaterial({color:brandColor(BRAND.colors.helmet),shininess:70,specular:0x8a8f99});
  const darkMat=new THREE.MeshLambertMaterial({color:0x2b2f3a});
  const glassMat=new THREE.MeshLambertMaterial({color:0x3a4256});
  const lightMat=new THREE.MeshLambertMaterial({color:CREAM});

  const BOX_MAT=new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.box)}), BOX_BAND=BRAND.colors.box===BRAND.colors.secondary?BRAND.colors.primary:BRAND.colors.secondary, BOX_TRIM=new THREE.MeshLambertMaterial({color:brandColor(BOX_BAND)});
  const BOX_TEX=(()=>{ const c=document.createElement("canvas"); c.width=c.height=256; const x=c.getContext("2d"), C=BRAND.colors, N=BRAND.name.toUpperCase();   // the brand's name on the delivery box
    x.fillStyle=C.box; x.fillRect(0,0,256,256); x.fillStyle=BOX_BAND; x.fillRect(0,206,256,50); x.fillStyle=C.onBox; x.textAlign="center"; x.textBaseline="middle";
    const words=N.split(/\s+/).slice(0,3); let s=84; const fnt=z=>'800 '+z+'px "Nunito Sans",Arial,sans-serif'; for(;s>18;s-=2){ x.font=fnt(s); if(words.every(w=>x.measureText(w).width<=232) && words.length*s*1.05<=190) break; }
    words.forEach((w,i)=>x.fillText(w,128,(206-(words.length-1)*s*1.05)/2+i*s*1.05+2)); const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=4; return t; })();
  const BOX_LABEL=new THREE.MeshBasicMaterial({map:BOX_TEX});
  let bikeBox=null, beeWings=null;   // the bee rider's wings flutter a little as you ride (42-frame.js)
  function buildCar(){
    const g=new THREE.Group(), W=motoBody(g,bodyMat);
    if(BRAND.rider==="bee") beeWings=riderBee(g,{top:RIDER_SHIRT,helmet:RIDER_HELMET,gloves:RIDER_SHIRT}).wings;
    else riderFig(g,{top:RIDER_SHIRT,pants:0x2e3442,skin:0xe2b48c,helmet:RIDER_HELMET},false);
    { const b=new THREE.Group(), W2=0.31, H=0.54, D=0.3, Y=1.3, Z=-0.82, lb=(w,h,x,y,z,ry,rx)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),BOX_LABEL); m.position.set(x,y,z); m.rotation.set(rx||0,ry||0,0); b.add(m); };   // top box on the rear rack, label on every face you can see
      box(b,W2*2,H,D*2,0,Y,Z,BOX_MAT); box(b,W2*2+0.04,0.06,D*2+0.04,0,Y+H/2-0.1,Z,BOX_TRIM); box(b,0.34,0.04,0.34,0,Y-H/2-0.02,Z,SEATM);
      lb(W2*2-0.06,H-0.16,0,Y-0.05,Z-D-0.006,Math.PI); lb(D*2-0.06,H-0.16,W2+0.006,Y-0.05,Z,Math.PI/2); lb(D*2-0.06,H-0.16,-W2-0.006,Y-0.05,Z,-Math.PI/2); { const top=new THREE.Mesh(new THREE.PlaneGeometry(W2*2-0.06,D*2-0.06),BOX_LABEL); top.position.set(0,Y+H/2+0.006,Z); top.rotation.set(-Math.PI/2,0,Math.PI); b.add(top); }   /* reads from behind, where the camera sits */
      b.visible=false; g.add(b); bikeBox=b; }
    return {group:g,wheels:[{mesh:W.fw.w,pivot:W.fw.pv,front:true},{mesh:W.rw.w,pivot:W.rw.pv,front:false}]};
  }

  // collision footprint: [half-width across, half-length along heading]
  const CAR_SIZE=[0.42,1.05];
  // indicator placement: outer x, then front/rear height & z (mirrored for left/right)
  const CAR_LIGHTS={x:0.17,yF:0.98,zF:0.66,yR:0.9,zR:-0.97};
  const GLOW_TEX=(()=>{ const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d");
    const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,"rgba(255,212,120,1)"); g.addColorStop(0.45,"rgba(255,170,40,0.55)"); g.addColorStop(1,"rgba(255,150,0,0)");
    x.fillStyle=g; x.fillRect(0,0,64,64); const t=new THREE.Texture(c); t.needsUpdate=true; return t; })();
  const GLOW_W=(()=>{ const c=document.createElement("canvas"); c.width=c.height=64; const x=c.getContext("2d");
    const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(0.4,"rgba(255,255,255,0.5)"); g.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=g; x.fillRect(0,0,64,64); const t=new THREE.Texture(c); t.needsUpdate=true; return t; })();
  // a glowing lamp: bright core + soft additive halo, hidden until switched on
  function glowLamp(parent,x,y,z,core,glow,w,h,size){ const grp=new THREE.Group();
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,0.1),new THREE.MeshBasicMaterial({color:core})));
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW_W,color:glow,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    spr.scale.set(size,size,1); spr.position.z=-0.18; grp.add(spr);                 // halo just behind the car
    grp.position.set(x,y,z); grp.visible=false; parent.add(grp); return grp; }
  const BEAM_TEX=(()=>{ const c=document.createElement("canvas"); c.width=64; c.height=128; const x=c.getContext("2d");   // bright at the bumper, fading ahead + soft sides
    const g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,"rgba(255,246,214,0.95)");   /* top of texture = bumper end */ g.addColorStop(0.55,"rgba(255,240,200,0.45)"); g.addColorStop(1,"rgba(255,236,190,0)"); x.fillStyle=g; x.fillRect(0,0,64,128);
    x.globalCompositeOperation="destination-in"; const s=x.createLinearGradient(0,0,64,0); s.addColorStop(0,"rgba(0,0,0,0)"); s.addColorStop(0.2,"rgba(0,0,0,1)"); s.addColorStop(0.8,"rgba(0,0,0,1)"); s.addColorStop(1,"rgba(0,0,0,0)"); x.fillStyle=s; x.fillRect(0,0,64,128);
    const t=new THREE.Texture(c); t.needsUpdate=true; return t; })();
  let headOn=false;
  NPC_BEAM_GEO=new THREE.PlaneGeometry(2.2,5.2); NPC_BEAM_MAT=new THREE.MeshBasicMaterial({map:BEAM_TEX,color:0xfff1c4,transparent:true,opacity:0.6,depthWrite:false});
  let headUser=null, headBeam=null, headBeamLen=2;   // headUser: null = automatic (on at night / in bad weather), else the driver's C choice
  const headSpot=new THREE.SpotLight(0xfff0d0,0,38,0.6,0.55,1.1);   // real light from the car (only bright at night)
  let lastHeadMoto=null, motoLean=0; const BUS_YEL=new THREE.MeshLambertMaterial({color:0xf2b705}), BUS_GLASS=new THREE.MeshLambertMaterial({color:0x2c3446,transparent:true,opacity:0.45,depthWrite:false});
  const BUS_SIGN=(()=>{ const c=document.createElement("canvas"); c.width=256; c.height=48; const x=c.getContext("2d"); x.fillStyle="#1f2229"; x.fillRect(0,0,256,48); x.fillStyle="#f2b705"; x.font="800 30px Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("SCHOOL BUS",128,25); return new THREE.CanvasTexture(c); })();
  let car, wheels, currentCar="moto", CAR_HW=CAR_SIZE[0], CAR_HL=CAR_SIZE[1], signalLeft=[], signalRight=[], brakeLights=[], revLights=[], headGroup=null;
  function setCar(){   // builds the bike (once, at boot: whatever a save says, you are on the motorcycle)
    const built=buildCar(); car=built.group; wheels=built.wheels;
    const amber=new THREE.MeshBasicMaterial({color:0xffc23a});       // indicators (+X=left, -X=right), per car type
    const L=CAR_LIGHTS;
    const mk=(x,y,z)=>{ const grp=new THREE.Group();
      grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.1,0.07,0.1),amber));                            // bright lamp core
      const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW_TEX,color:0xffb43a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})); spr.scale.set(0.7,0.7,1); grp.add(spr); // soft gradient glow
      grp.position.set(x,y,z); grp.visible=false; car.add(grp); return grp; };
    signalLeft=[mk(L.x,L.yF,L.zF), mk(L.x,L.yR,L.zR)];
    signalRight=[mk(-L.x,L.yF,L.zF), mk(-L.x,L.yR,L.zR)];
    // rear cluster, outside → in: signal (above), brake (red), reverse (white)
    brakeLights=[1,-1].map(sd=>glowLamp(car,sd*0.05,L.yR,L.zR+0.02,0xff2a1a,0xff3018,0.1,0.08,0.5));   // bike-sized: a car's lamp would hide the rider in its glow
    revLights  =[1,-1].map(sd=>glowLamp(car,sd*(L.x-0.58),L.yR,L.zR+0.02,0xf4f6ff,0xfff6e8,0.2,0.14,1.0));
    revLights.forEach(l=>l.scale.setScalar(0));                                            // no reversing lamps on a motorcycle
    // headlights (C): lamps on the front face + a beam on the road reaching half a car length past the bumper
    buildDamage(L);
    headGroup=new THREE.Group(); car.add(headGroup);
    for(const sd of [1,-1]){ const lamp=glowLamp(headGroup,sd*0.03,L.yF,L.zF+0.04,0xfffbea,0xfff3cf,0.12,0.12,0.9); lamp.children[1].position.z=0.2; lamp.visible=true; }
    const beamLen=CAR_HL, beam=new THREE.Mesh(new THREE.PlaneGeometry(CAR_HW*2.3,beamLen),new THREE.MeshBasicMaterial({map:BEAM_TEX,color:0xfff1c4,transparent:true,opacity:0.85,depthWrite:false}));
    beam.rotation.x=-Math.PI/2; beam.position.set(0,0.07,CAR_HL+beamLen/2); headGroup.add(beam); headBeam=beam; headBeamLen=beamLen;
    car.add(headSpot); car.add(headSpot.target); headSpot.position.set(0,1.0,CAR_HL+0.1); headSpot.target.position.set(0,0,CAR_HL+14);
    headGroup.visible=headOn;
    car.rotation.y=heading; scene.add(car);
  }


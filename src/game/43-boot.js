  function start(data){
    if(SAVED && !(data&&typeof data.px==="number")) data=Object.assign({px:SAVED.x,pz:SAVED.z,heading:SAVED.h,fuel:SAVED.fuel,health:SAVED.health,hunger:SAVED.hunger,hour:SAVED.hour,weather:SAVED.weather},data||{});
    if(SAVED && typeof SAVED.money==="number") money=Math.max(DEBT_MAX,SAVED.money); if(SAVED && SAVED.stats) Object.assign(stats,SAVED.stats);
    settings.fines=false;   // AI-CONTEXT(simplified): no police or traffic fines, whatever an old save says
    applySettings(true); renderSettings();
    // restore saved prefs
    let savedOpen="controls"; try{const v=localStorage.getItem(BK("hud_open")); if(v!==null) savedOpen=v;}catch(e){}
    openPanel(tut.step||savedOpen==="env"||!Object.hasOwn(PANELS,savedOpen)?null:savedOpen);   // controls shown by default; remembers if you closed it
    let sg="grass", sr="asphalt";
    try{sg=localStorage.getItem(BK("ground_type"))||sg;}catch(e){}
    try{sr=localStorage.getItem(BK("road_type"))||sr;}catch(e){}
    if(data&&data.ground) sg=data.ground; if(data&&data.road) sr=data.road;
    fuel=1; health=1; hunger=1;   // AI-CONTEXT(simplified): no fuel, damage or hunger, whatever an old save says
    if(data&&typeof data.hour==="number") gameHour=data.hour; if(data&&WX[data.weather]) weather=data.weather;
    if(data&&Number.isFinite(data.px)&&Number.isFinite(data.pz)){pos.x=data.px;pos.z=data.pz;heading=Number.isFinite(data.heading)?data.heading:0;camYaw=data.camYaw||camYaw;camDist=data.camDist||camDist;}
    setCar(); updateChunks(pos.x,pos.z,true);   // always the motorcycle, whatever an old save says; ground & streets come from each district
    rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2);
    resize(); frame();
    { const sp=document.getElementById("splash"); if(sp){ setTimeout(()=>sp.classList.add("out"),900); setTimeout(()=>{ sp.hidden=true; },1300); } }   // the splash has had its moment
  }
  // what the tests (and anyone embedding the game) can read; no test-only code in the game beyond this
  const liveBillboards=()=>{ const out=[]; for(const [,rec] of chunks) if(rec.billboards) out.push(...rec.billboards); return out; };
  function livePlaces(){ const P={pumps:[],food:[],shops:[],gas:[],homes:[]}, near=(a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z);
    for(const [,rec] of chunks){ for(const p of rec.pumps) P.pumps.push({x:p.x,z:p.z}); for(const t of rec.tows) P.gas.push({x:t.x,z:t.z,yaw:t.yaw});
      for(const f of rec.food){ const [x,z]=worldFromLocal(f.cx,f.cz,f.yaw,0,(f.z0+f.z1)/2); P.food.push({x,z,h:f.yaw,kind:f.kind}); }
      for(const s of rec.shops) P.shops.push({x:s.spawn.x,z:s.spawn.z,h:s.spawn.h}); }
    for(const k in P) P[k]=P[k].sort(near).slice(0,6); return P; }
  function liveHouses(){ const out={themed:[],other:0,all:[]}; for(const [,rec] of chunks) for(const h of rec.houses||[]){ out.all.push(h.pos); if(h.themed) out.themed.push(h.pos); else out.other++; } return out; }   // written down when the block was baked (07-world-bake.js)
  function boot(){
    window.__gameTest?.snapshot?.(full=>({music:{on:settings.music,notes:music.notes},px:pos.x,pz:pos.z,heading,map:{half:MAP_HALF,edge:MAP_EDGE,seed:SEED},camYaw,camDist,color:"#"+bodyMat.color.getHexString(),shirt:"#"+RIDER_SHIRT.color.getHexString(),helmet:"#"+RIDER_HELMET.color.getHexString(),car:currentCar,hw:CAR_HW,hl:CAR_HL,ground:currentGround,road:currentRoad,fuel,health,hunger,hour:gameHour,weather,money,points:stats.earned,jobsDone:stats.jobs,speed,seed:SEED,towing,
      brand:BRAND,saveKey:SAVE_KEY,offers:offers.map(o=>o.type),job:job?{type:job.type,stage:job.stage,label:job.label,P:{x:job.P.x,z:job.P.z},D:{x:job.D.x,z:job.D.z},S:job.S?{x:job.S.x,z:job.S.z}:null,marker:job.marker?(job.marker.userData.wave?"person":"parcel"):null}:null,pillion:!!pillion,box:!!(bikeBox&&bikeBox.visible),store:storeSign.visible?{x:storeSign.position.x,z:storeSign.position.z}:null,arrow:guideArrow.visible?{x:guideArrow.position.x,z:guideArrow.position.z,yaw:guideArrow.rotation.y}:null,round:roundSnap(),tutorial:tutSnap(),
      sig:{left:sigLeft,right:sigRight,hazard},head:headOn,sound:snd.on,panels:Object.keys(PANELS).filter(k=>!PANELS[k][0].hidden),
      billboards:liveBillboards(),...(full?{places:livePlaces(),houses:liveHouses()}:{}),ads:bbAds.map(a=>a&&a.state),gpu:{tex:renderer.info.memory.textures,geo:renderer.info.memory.geometries,calls:renderer.info.render.calls},chunks:chunks.size,fps:perf.fps,
      gfx:{...GFX,live:{chunkR:CHUNK_R,shadows:renderer.shadowMap.enabled,shadowSoft:renderer.shadowMap.type===THREE.PCFSoftShadowMap,shadowSize:sun.shadow.mapSize.x,castShadow:sun.castShadow,tier:perf.tier,fps:perf.fps,scale:perf.scale,aa:!!(renderer.getContext().getContextAttributes()||{}).antialias,pedMax:PED_MAX,dogMax:DOG_MAX,npcMax:NPC_MAX},saved:Object.keys(settings)}}));
    // test harness only: exists when a test defines window.__gameTest.goTo before load. No key or button reaches it
    window.__gameTest?.goTo?.((x,z,h)=>{ pos.x=x; pos.z=z; if(Number.isFinite(h)) heading=h; speed=0; vLat=0; updateChunks(pos.x,pos.z,true);
      rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2); });
    start({});
  }
  // a tick's grace first, so the browser can paint the splash (and every part has loaded) before the world is built
  setTimeout(()=>{ try{ boot(); }catch(e){ console.error(e); } },30);

  // ---- infinite streamed world (chunks) ----
  const CHUNK=40, ROAD_W=6; let CHUNK_R=3, UNLOAD_R=4, fogMul=1;   // block size; load/unload radius in chunks; road width
  // a save can be old, damaged or edited by hand, and some of it reaches the page as HTML. Only values the game could have written get through; anything else falls back to its default
  function cleanSave(s){ if(!s||typeof s!=="object"||Array.isArray(s)) return null;
    const num=(v,lo,hi)=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi?v:undefined, whole=(v,lo,hi)=>Number.isInteger(v)?num(v,lo,hi):undefined, out={};
    const CHOICES={showFps:[true,false],fines:[true,false],controls:["buttons","joystick"]};   // graphics and world density are fixed (40-settings-save.js), so an old save's values for them are dropped
    out.seed=num(s.seed,1,4294967295); out.money=num(s.money,-1e12,1e12); out.x=num(s.x,-1e7,1e7); out.z=num(s.z,-1e7,1e7); out.h=num(s.h,-1e6,1e6);
    out.fuel=num(s.fuel,0,1); out.health=num(s.health,0,1); out.hunger=num(s.hunger,0,1); out.hour=num(s.hour,0,24);
    if(["clear","cloudy","rain","fog"].includes(s.weather)) out.weather=s.weather; if(typeof s.home==="string") out.home=s.home;
    if(s.stats&&typeof s.stats==="object") out.stats={jobs:whole(s.stats.jobs,0,1e9)??0,earned:num(s.stats.earned,0,1e12)??0,fines:num(s.stats.fines,0,1e12)??0};
    const S=s.settings; if(S&&typeof S==="object"){ const st={}; for(const k in CHOICES) if(CHOICES[k].includes(S[k])) st[k]=S[k];
      if(num(S.volume,0,100)!==undefined) st.volume=S.volume;
      if(S.cam&&num(S.cam.d,0.1,1000)!==undefined) st.cam={d:S.cam.d,t:num(S.cam.t,-10,10)??1,o:num(S.cam.o,-100,100)??0};
      if(Object.keys(st).length) out.settings=st; }
    return out; }
  let SAVED=null; try{ SAVED=cleanSave(JSON.parse(localStorage.getItem(SAVE_KEY)||"null")); }catch(e){}
  let ownedHome=(SAVED&&typeof SAVED.home==="string"&&/^-?\d+,-?\d+$/.test(SAVED.home))?SAVED.home:null;   // "cx,cz" of the home you bought
  // AI-CONTEXT(fixed-map): one fixed city for every player and every game, with an edge: MAP_HALF metres each way from the start
  // (32 × 32 blocks, about 1.3 km across, a 1–2 minute ride). A save from an older, random world can't be placed in this one, so
  // its position is dropped and the ride starts at the usual spot. The wall at the edge is 47-map-border.js.
  const MAP_SEED=12345, MAP_HALF=16*CHUNK, MAP_EDGE=MAP_HALF+ROAD_W/2+1.5;   // the edge road stays rideable; the wall stands just past it
  const inMap=(x,z,m=0)=>Math.abs(x)<=MAP_EDGE-m && Math.abs(z)<=MAP_EDGE-m;
  if(SAVED && (SAVED.seed>>>0)!==MAP_SEED){ delete SAVED.x; delete SAVED.z; delete SAVED.h; }
  if(SAVED && typeof SAVED.x==="number" && !inMap(SAVED.x,SAVED.z||0,3)){ delete SAVED.x; delete SAVED.z; delete SAVED.h; }
  const SEED=MAP_SEED;   // a saved game keeps its world            // world seed — fresh each load, deterministic per chunk after
  const chunks=new Map();                            // "cx,cz" -> {group,circles,boxes,obbs,pumps,tows,placed}
  let TARGET=scene;                                  // builders add their meshes here (a chunk group during generation)
  const _rnd=Math.random;
  function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  function hash2(x,y){ let h=(x*374761393+y*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return (h^(h>>>16))>>>0; }
  // Three.js makes every object's uuid with Math.random, so anything cached across blocks must be created outside the seeded stream:
  // otherwise a block's trees depend on which shared materials already exist, i.e. on the order blocks happen to load in
  function outsideSeed(fn){ const r=Math.random; Math.random=_rnd; try{ return fn(); } finally{ Math.random=r; } }
  function withSeed(seed,fn){ Math.random=mulberry32(seed>>>0); try{ fn(); } finally{ Math.random=_rnd; } }  // deterministic chunk gen
  const groundMat=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x8fb06f});   // shared → ground recolours instantly
  const ROAD_STYLES={asphalt:{surf:0x45484e,dash:0xe7c64c},dirt:{surf:0x9c7b4f},cobble:{surf:0x8d9094,edge:0x6c6f73},none:null};
  let ROAD_CFG=ROAD_STYLES.asphalt;
  // ---- one mixed world: districts (~5×5 blocks) each with their own ground and street surface ----
  const DISTRICTS={suburb:{ground:"grass",road:"asphalt"},city:{ground:"urban",road:"asphalt"},oldtown:{ground:"urban",road:"cobble"},village:{ground:"grass",road:"cobble"},country:{ground:"trail",road:"dirt"},highland:{ground:"rocky",road:"dirt"}};
  function districtOf(cx,cz){ const rx=Math.floor((cx+2)/5), rz=Math.floor((cz+2)/5); if(rx===0&&rz===0) return "suburb";
    const h=((hash2(rx*91+17,rz*83+29)^SEED)>>>0)%100; return h<34?"suburb":h<54?"city":h<63?"oldtown":h<72?"village":h<89?"country":"highland"; }
  const GROUND_MATS={}; for(const [k,c] of Object.entries({grass:0x8fb06f, rocky:0x9a938a, trail:0xc8a97a, urban:0xb8bbbe})) GROUND_MATS[k]=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:c});


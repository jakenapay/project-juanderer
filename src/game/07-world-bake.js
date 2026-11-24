  // ---- baking: many small shapes become one mesh, so the graphics card gets one draw call instead of dozens ----
  // A building, parked car, street lamp or NPC vehicle is built from many boxes, cones and cylinders, and each shape is a draw call
  // (two with shadows). Once something is built, bakeTree merges every shape that never moves or changes again, the way the trees
  // already were (02-world-builders.js). It keeps the parts the game still holds on to ("live" objects):
  //  - a live mesh (a traffic-light lamp, the ground, water) stays exactly as it is
  //  - a live group (a wheel, a rail barrier, a car body that leans, the home's roof) stays, and its own fixed shapes merge into it,
  //    so they still turn, lean or hide with it
  //  - transparent or textured materials (lamp glow, billboard faces, signs) and anything with a draw order are never merged
  // Blocks also share colours: plain Lambert/Phong shapes keep their colour in the mesh (vertex colours), so a whole block's walls,
  // roofs, cars and poles of every colour become one mesh. Shapes in BAKE_LIVE_MATS keep that very material, because the game changes
  // it (window glow at night, lamp heads). Vehicles keep all their own materials: taxis, police and wrecks swap or fade them later.
  const BAKE_LIVE_MATS=new Set([tWin,tLampHead]);
  const BAKE_MATS=new Map();   // look without the colour → one shared vertex-colour material, kept for the whole game (blocks reuse them)
  const _bakeInv=new THREE.Matrix4(), _bakeM=new THREE.Matrix4();

  // every Object3D a record can reach (rec.lights[i].lamps.red, rec.home.roof, model.wheels[0], ...): the game changes those later
  function liveObjects(record,skip){ const keep=new Set(), seen=new Set();
    const walk=(v,depth)=>{ if(!v || typeof v!=="object" || depth>4 || seen.has(v)) return; seen.add(v);
      if(v.isObject3D){ keep.add(v); return; }
      if(v.isMaterial || v.isTexture || v.isBufferGeometry) return;
      for(const k of Object.keys(v)) walk(v[k],depth+1); };
    for(const k of Object.keys(record)) if(k!==skip) walk(record[k],0);
    return keep; }

  function bakeable(o){ const m=o.material;
    return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.renderOrder===0 && !o.morphTargetInfluences && !o.children.length
      && m && !Array.isArray(m) && !m.transparent && !m.map && !m.vertexColors
      && o.geometry && o.geometry.isBufferGeometry && o.geometry.attributes.position && o.geometry.attributes.normal; }

  // where a shape goes. With shared colours, a plain Lambert/Phong material → the shared vertex-colour material for its look (the
  // colour travels with the triangles). Otherwise, or for a live material, it keeps its own material and joins shapes with that same one
  function bakeTarget(m,sharedColours){
    if(!sharedColours || BAKE_LIVE_MATS.has(m) || !(m.type==="MeshLambertMaterial" || m.type==="MeshPhongMaterial")) return {mat:m,color:null};
    const key=[m.type,m.emissive.getHex(),m.emissiveIntensity,m.side,m.flatShading,m.fog,m.wireframe,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits,m.depthWrite,
      m.type==="MeshPhongMaterial"?m.shininess+"/"+m.specular.getHex():""].join("|");
    let s=BAKE_MATS.get(key); if(!s){ s=m.clone(); s.color.setHex(0xffffff); s.vertexColors=true; BAKE_MATS.set(key,s); }
    return {mat:s,color:m.color}; }

  // the shapes to merge, each with its anchor: the nearest live object above it (or the root), which the merged mesh will hang from
  function bakeCandidates(root,keep){ const out=[];
    const visit=(o,anchor)=>{ if(!o.visible) return;
      if(o!==root && keep.has(o)){ if(!o.isMesh) for(const c of o.children) visit(c,o); return; }
      if(o!==root && bakeable(o)){ out.push({o,anchor}); return; }
      for(const c of o.children) visit(c,anchor); };
    visit(root,root); return out; }

  // one shape's triangles in its anchor's space: non-indexed, so many shapes can be joined end to end
  function bakedGeometry(o,anchor){ let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    for(const name of Object.keys(g.attributes)) if(name!=="position" && name!=="normal") g.deleteAttribute(name);
    _bakeInv.copy(anchor.matrixWorld).invert(); _bakeM.multiplyMatrices(_bakeInv,o.matrixWorld); g.applyMatrix4(_bakeM);
    if(_bakeM.determinant()<0) flipWinding(g);   // a mirrored shape would otherwise show its inside
    return g; }
  function flipWinding(g){ for(const name of ["position","normal"]){ const a=g.attributes[name].array;
      for(let i=0;i+8<a.length;i+=9) for(let k=0;k<3;k++){ const t=a[i+3+k]; a[i+3+k]=a[i+6+k]; a[i+6+k]=t; } } }

  // parts: [{g, color}] → one geometry. With vertex colours, every vertex of a part gets that part's colour
  function joinGeometries(parts,vertexColors){ let n=0; for(const p of parts) n+=p.g.attributes.position.count;
    const P=new Float32Array(n*3), N=new Float32Array(n*3), C=vertexColors?new Float32Array(n*3):null; let o=0;
    for(const {g,color} of parts){ const c=g.attributes.position.count;
      P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3);
      if(C) for(let i=o*3,end=(o+c)*3;i<end;i+=3){ C[i]=color.r; C[i+1]=color.g; C[i+2]=color.b; }
      o+=c; g.dispose(); }
    const G=new THREE.BufferGeometry(); G.setAttribute("position",new THREE.BufferAttribute(P,3)); G.setAttribute("normal",new THREE.BufferAttribute(N,3));
    if(C) G.setAttribute("color",new THREE.BufferAttribute(C,3));
    G.computeBoundingSphere(); return G; }

  // empty groups left behind: removed, so a frame walks fewer objects
  function pruneEmpty(o,keep,root){ for(const c of o.children.slice()) pruneEmpty(c,keep,root);
    if(o!==root && !keep.has(o) && o.parent && o.type==="Group" && !o.children.length) o.parent.remove(o); }

  // root: the group to bake · keep: its live objects · sharedColours: merge across colours (blocks) · onShape(o): sees each shape before it goes
  function bakeTree(root,keep,sharedColours,onShape){ const buckets=new Map();
    root.updateMatrixWorld(true);
    for(const {o,anchor} of bakeCandidates(root,keep)){
      if(onShape) onShape(o);
      const {mat,color}=bakeTarget(o.material,sharedColours), key=anchor.uuid+"|"+mat.uuid+"|"+o.castShadow+"|"+o.receiveShadow;
      let b=buckets.get(key); if(!b){ b={anchor,mat,cast:o.castShadow,recv:o.receiveShadow,parts:[]}; buckets.set(key,b); }
      b.parts.push({g:bakedGeometry(o,anchor),color});
      o.parent.remove(o); if(!o.geometry.userData.shared) o.geometry.dispose(); }
    for(const b of buckets.values()){ const m=new THREE.Mesh(joinGeometries(b.parts,!!b.mat.vertexColors),b.mat);
      m.castShadow=b.cast; m.receiveShadow=b.recv; m.matrixAutoUpdate=false; b.anchor.add(m); }
    pruneEmpty(root,keep,root); }

  // a house's walls lose their own mesh in the bake, so where they stood is written down first (the tests' snapshot reads it: 43-boot.js)
  function noteHouse(rec,o){ const themed=o.material===HOUSE_WALL_B; if(!themed && !HOUSE_WALLS.includes(o.material)) return;
    const p=o.geometry.parameters; if(!p || p.height!==2.6) return;
    rec.houses.push({themed,pos:o.getWorldPosition(new THREE.Vector3()).toArray()}); }

  // a finished block (buildChunk)
  function bakeChunk(rec){ if(!rec.group) return; rec.houses=[];
    bakeTree(rec.group,liveObjects(rec,"group"),true,o=>noteHouse(rec,o)); }

  // a finished NPC vehicle, after any taxi, delivery or police dressing (spawnNPC). Its wheels, body, lamps and signals stay live
  function bakeModel(m){ if(!m || !m.g) return; bakeTree(m.g,liveObjects(m,"g"),false); }

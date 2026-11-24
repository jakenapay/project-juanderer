  // ---- world builders & collision shapes (arrays are repointed at the current chunk during generation) ----
  let obstacles=[], boxObs=[], obbObs=[], pumps=[], towPoints=[], placed=[], slots=[], shops=[], food=[], schoolsT=[]; // circle / aabb / obb / pumps / tows / keep-outs / parking bays
  // a parking bay: centre, the heading a car faces when parked, size, kind, whether taken, and (parallel) which way the aisle is
  function addBay(x,z,h,len,wid,kind,occ,an,lot){ slots.push({x,z,h,len,wid,kind,occ,an:an||null,lot:lot||null}); }
  const rand=(a,b)=>a+Math.random()*(b-a), pick=a=>a[(Math.random()*a.length)|0];
  function mesh(geo,color,flat){const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color}));m.castShadow=true;m.receiveShadow=true;return m;}

  const BARK=[0x8a6a4a,0x9c7a53,0x7d5d3f];
  const LEAF=[0x6fae72,0x5f9d68,0x82bd79,0x4f8f5e];
  const STONE=[0x9aa0a4,0x8b9195,0xa7adb0,0x7f868a];

  // while a chunk is built, its trees and rocks are merged (one mesh per colour) instead of a mesh each: far fewer draw calls
  let NATURE=null;   // Map: target group -> Merger
  function part(g,geo,c,x,y,z,rx,ry,rz,sx,sy,sz){
    if(NATURE){ let m=NATURE.get(TARGET); if(!m){ m=new Merger(); NATURE.set(TARGET,m); } m.geo(geo,c,g.position.x+x,y,g.position.z+z,rx,ry,rz,sx,sy,sz); return; }
    const o=mesh(geo,c,true); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); o.scale.set(sx||1,sy||1,sz||1); g.add(o); }
  function natureFlush(){ if(NATURE) for(const [t,m] of NATURE) m.build(t); NATURE=null; }
  function tree(x,z){
    const g=new THREE.Group(); g.position.set(x,0,z);
    const th=rand(1.4,2.4), tr=rand(0.22,0.34);
    part(g,new THREE.CylinderGeometry(tr*0.8,tr,th,7),pick(BARK),0,th/2,0);
    if(Math.random()<0.55){ // pine: stacked cones
      const tiers=2+(Math.random()<0.5?1:0), leaf=pick(LEAF);
      let base=th-0.25, cr=rand(1.1,1.6), ch=rand(1.3,1.8);
      for(let t=0;t<tiers;t++){ part(g,new THREE.ConeGeometry(cr*(1-t*0.22),ch,8),leaf,0,base+ch/2,0); base+=ch*0.55; }
    } else { // round canopy
      const r=rand(1.3,1.9), col=pick(LEAF);
      part(g,new THREE.IcosahedronGeometry(r,0),col,0,th+r*0.5,0,0,rand(0,6),0,1,0.92,1);
    }
    if(!NATURE) TARGET.add(g); obstacles.push({x,z,r:0.95});
  }
  function rock(x,z){
    const g=new THREE.Group(); g.position.set(x,0,z);
    const n=1+(Math.random()<0.5?1:0); let maxr=0;
    for(let i=0;i<n;i++){
      const r=rand(0.7,1.5), col=pick(STONE);
      const ox=rand(-0.6,0.6)*i, oz=rand(-0.6,0.6)*i;
      const rx=rand(0,6), ry=rand(0,6), rz=rand(0,6), sy=rand(0.62,0.85);
      part(g,new THREE.DodecahedronGeometry(r,0),col,ox,r*0.55,oz,rx,ry,rz,1,sy,1); maxr=Math.max(maxr,r+Math.hypot(ox,oz));
    }
    if(!NATURE) TARGET.add(g); obstacles.push({x,z,r:maxr*0.78});
  }
  // roundabout centre island (ring road is drawn separately in the current surface)
  function roundaboutAt(x,z,R){
    const rin=R-3.6;
    const isl=new THREE.Mesh(new THREE.CylinderGeometry(rin,rin,0.5,28),new THREE.MeshLambertMaterial({color:0x8fb06f})); isl.position.set(x,0.2,z); isl.receiveShadow=true; isl.castShadow=true; TARGET.add(isl);
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.36,1.7,7),new THREE.MeshLambertMaterial({color:0x8a6a4a})); trunk.position.set(x,1.05,z); trunk.castShadow=true; TARGET.add(trunk);
    const can=new THREE.Mesh(new THREE.ConeGeometry(2.1,3.6,8),new THREE.MeshLambertMaterial({color:0x5f9d68})); can.position.set(x,3.0,z); can.castShadow=true; TARGET.add(can);
    obstacles.push({x,z,r:rin}); placed.push({cx:x,cz:z,hx:R+3,hz:R+3});
  }
  const tGlass=new THREE.MeshLambertMaterial({color:0x3a4256});
  const tWin=new THREE.MeshLambertMaterial({color:0x3a4256,emissive:0xffcf7a,emissiveIntensity:0});   // building windows: light up at night
  const tLampHead=new THREE.MeshBasicMaterial({color:0xd9dde3});
  const tDark=new THREE.MeshLambertMaterial({color:0x2b2f3a});
  const tLight=new THREE.MeshLambertMaterial({color:0xf4efe6});
  const tRoofRed=new THREE.MeshLambertMaterial({color:0x9c5a4a});
  const tRoofGray=new THREE.MeshLambertMaterial({color:0x8d9094});
  // merge many small static parts into one mesh per material → lots of detail, few draw calls
  const MATC=new Map(); const matOf=c=>c&&c.isMaterial?c:(MATC.get(c)||(MATC.set(c,outsideSeed(()=>new THREE.MeshLambertMaterial({color:c}))),MATC.get(c)));
  const _q=new THREE.Quaternion(), _e=new THREE.Euler(), _v=new THREE.Vector3(), _s=new THREE.Vector3(), _m=new THREE.Matrix4();
  function Merger(){ this.b=new Map(); }
  Merger.prototype.geo=function(geo,c,x,y,z,rx,ry,rz,sx,sy,sz){ const g=geo.index?geo.toNonIndexed():geo; if(g!==geo) geo.dispose();
    _m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(rx||0,ry||0,rz||0)),_s.set(sx||1,sy||1,sz||1)); g.applyMatrix4(_m);
    const mat=matOf(c); let a=this.b.get(mat); if(!a){ a=[]; this.b.set(mat,a); } a.push(g); return this; };
  Merger.prototype.box=function(w,h,d,x,y,z,c,rx,ry,rz){ return this.geo(new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz); };
  Merger.prototype.cyl=function(rt,rb,h,seg,x,y,z,c,rx,ry,rz,sx,sy,sz){ return this.geo(new THREE.CylinderGeometry(rt,rb,h,seg),c,x,y,z,rx,ry,rz,sx,sy,sz); };
  Merger.prototype.build=function(parent){ for(const [mat,gs] of this.b){ let n=0; for(const g of gs) n+=g.attributes.position.count;
      const P=new Float32Array(n*3), N=new Float32Array(n*3); let o=0; for(const g of gs){ P.set(g.attributes.position.array,o*3); N.set(g.attributes.normal.array,o*3); o+=g.attributes.position.count; g.dispose(); }
      const G=new THREE.BufferGeometry(); G.setAttribute("position",new THREE.BufferAttribute(P,3)); G.setAttribute("normal",new THREE.BufferAttribute(N,3)); G.computeBoundingSphere();
      const m=new THREE.Mesh(G,mat); m.castShadow=true; m.receiveShadow=true; parent.add(m); } this.b.clear(); return parent; };
  function box(g,w,h,d,x,y,z,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),(c&&c.isMaterial)?c:new THREE.MeshLambertMaterial({color:c!=null?c:0xe8e4d8}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
  function hipRoof(g,w,d,h,y,mat){const r=Math.max(w,d)*0.72,c=new THREE.Mesh(new THREE.ConeGeometry(r,h,4),mat);c.rotation.y=Math.PI/4;c.scale.set(w/(r*1.414),1,d/(r*1.414));c.position.y=y+h/2;c.castShadow=true;g.add(c);return c;}

  function bConvenience(g){
    const wall=new THREE.MeshLambertMaterial({color:0xe8e4d8});
    box(g,12,3.6,5,0,1.8,0,wall); box(g,13,0.35,6,0,3.75,0,tRoofGray);
    box(g,10,2,0.12,0,1.25,2.52,tWin); box(g,1.6,2.2,0.16,-2.5,1.1,2.54,tDark);
    [0xe08a3c,0x3f7d55,0xd94f45].forEach((col,i)=>box(g,12,0.18,0.1,0,3.0-i*0.22,2.55,col));
  }
  function bRestaurant(g){   // diner: warm walls, big lit windows, striped awning, rooftop sign
    const wall=new THREE.MeshLambertMaterial({color:0xf1e0c2});
    box(g,11,3.4,7,0,1.7,0,wall); box(g,11.6,0.45,7.6,0,3.6,0,0xb8433a);
    box(g,7.6,1.7,0.1,1.2,1.55,3.52,tWin); box(g,1.4,2.3,0.14,-4.1,1.15,3.56,tDark);
    for(let i=0;i<11;i++){ const m=box(g,1,0.1,1.3,-5+i,2.85,4.05,i%2?0xf4efe6:0xd94f45); m.rotation.x=0.38; m.castShadow=false; }
    box(g,4.6,1.2,0.25,0,4.55,2.4,0xf2c23e); box(g,0.25,0.9,0.2,-2.2,4.0,2.4,tDark); box(g,0.25,0.9,0.2,2.2,4.0,2.4,tDark);
    const plate=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.06,18),new THREE.MeshLambertMaterial({color:0xffffff})); plate.rotation.x=Math.PI/2; plate.position.set(0,4.55,2.56); g.add(plate);
    box(g,0.07,0.75,0.06,-0.62,4.55,2.58,tDark); box(g,0.09,0.75,0.06,0.62,4.55,2.58,tDark);
    box(g,0.8,1.6,0.8,-4,4.4,-2,0x8b5e4a);
    for(const x of [-2.6,0.2,3]) box(g,0.9,0.08,0.9,x,0.78,-3.95,0x8a5a3c);   // back-door crates
  }
  function bSchool(g){
    const wall=new THREE.MeshLambertMaterial({color:0xdcae7c});
    box(g,16,5,7,0,2.5,0,wall); box(g,17,0.35,7.6,0,5.1,0,tRoofGray);
    for(let r=0;r<2;r++) for(let i=-3;i<=3;i++) box(g,1.2,1.0,0.1,i*2.1,1.7+r*1.9,3.52,tWin);
    box(g,2.2,2.6,0.2,0,1.3,3.55,tDark); box(g,6,0.6,0.12,0,4.4,3.55,0x3f6fd1);
    box(g,0.14,4,0.14,8.6,2,3,tLight); box(g,1.2,0.8,0.08,9.25,3.5,3,0xd94f45);
  }
  function bChurch(g){
    const wall=new THREE.MeshLambertMaterial({color:0xeae6dc});
    box(g,7,4,11,0,2,0,wall); hipRoof(g,7.6,11.6,2.4,4,tRoofRed);
    box(g,2.4,7.5,2.4,0,3.75,4.6,wall);
    const spire=new THREE.Mesh(new THREE.ConeGeometry(1.9,3,4),tRoofRed); spire.rotation.y=Math.PI/4; spire.position.set(0,9,4.6); spire.castShadow=true; g.add(spire);
    box(g,0.16,1.1,0.16,0,11,4.6,tLight); box(g,0.7,0.16,0.16,0,10.9,4.6,tLight);
    box(g,1.6,2.6,0.2,0,1.3,5.55,tDark);
    for(const zz of [-3,0,3]){ box(g,0.1,1.8,0.7,3.52,2.2,zz,tWin); box(g,0.1,1.8,0.7,-3.52,2.2,zz,tWin); }
  }
  const HOUSE_WALLS=[0xcf7f6b,0x7fa6c9,0x9fc08a,0xd9b36a,0xb79ad0,0xe0a76a].map(c=>new THREE.MeshLambertMaterial({color:c})), HOUSE_WALL_B=new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.houseWall)}), HOUSE_ROOF_B=new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.houseRoof)});
  function bHouse(g){
    const own=pick(HOUSE_WALLS), themed=Math.random()<BRAND.houseShare, wall=themed?HOUSE_WALL_B:own;   // the brand's share of the houses; the same rolls whatever the brand, so the layout stays put
    box(g,5,2.6,6,0,1.3,0,wall); hipRoof(g,5.6,6.6,1.8,2.6,themed?HOUSE_ROOF_B:tRoofRed);
    box(g,1,1.8,0.12,-1,0.9,3.02,tDark); box(g,1.2,1,0.1,1.1,1.5,3.02,tWin);
    box(g,0.6,1.2,0.6,1.5,3.4,-1,wall);
  }
  function bApartment(g){
    const wall=new THREE.MeshLambertMaterial({color:0xcfc6ba});
    box(g,8,10,8,0,5,0,wall); box(g,8.4,0.4,8.4,0,10.2,0,tRoofGray);
    for(let r=0;r<4;r++) for(let i=-1;i<=1;i++) box(g,1.3,1.4,0.1,i*2.4,2+r*2.3,4.02,tWin);
    box(g,2,2.4,0.2,0,1.2,4.04,tDark);
  }
  // a parked NPC car WITH wheels — its own group, origin at centre, nose toward local +z
  const PARKCOLS=[0xd94f45,0xeceee9,0x3f6fd1,0x2b2f3a,0xe08a3c,0x9c7a4d,0x3f7d55,0xb8bcc4];
  function makeParked(){ // same footprint as the player's car (~2 wide, ~4 long)
    const g=new THREE.Group(), bm=new THREE.MeshLambertMaterial({color:pick(PARKCOLS)});
    box(g,2.0,0.6,3.8,0,0.75,0,bm); box(g,1.9,0.6,1.7,0,1.35,0.4,bm); box(g,1.94,0.36,1.74,0,1.4,0.4,tGlass);
    const wg=new THREE.CylinderGeometry(0.46,0.46,0.42,14); wg.rotateZ(Math.PI/2);
    for(const [wx,wz] of [[0.95,1.25],[-0.95,1.25],[0.95,-1.25],[-0.95,-1.25]]){const w=new THREE.Mesh(wg,tDark);w.position.set(wx,0.46,wz);w.castShadow=true;g.add(w);}
    return g;
  }
  function worldFromLocal(cx,cz,yaw,lx,lz){ const c=Math.cos(yaw),s=Math.sin(yaw); return [cx+lx*c+lz*s, cz-lx*s+lz*c]; }

  // a parking lot in front (+z) of a building; style = 'front' (head-in) | 'angled' | 'parallel'
  function addLot(g,hzB,style,cx,cz,yaw){
    const lineMat=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0xeef0ee}), padMat=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x6d7074});
    const depth=style==="parallel"?3.6:9, w=style==="parallel"?24:(style==="angled"?20:14.5), lz=hzB+1+depth/2;
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(w,depth),padMat); pad.rotation.x=-Math.PI/2; pad.position.set(0,0.04,lz); pad.receiveShadow=true; g.add(pad);
    const apron=new THREE.Mesh(new THREE.PlaneGeometry(w,1.8),padMat); apron.rotation.x=-Math.PI/2; apron.position.set(0,0.038,lz+depth/2+0.85); apron.receiveShadow=true; g.add(apron);
    function car(lx,ry,dz){ dz=dz||0; const c=makeParked(); c.position.set(lx,0,lz+dz); c.rotation.y=ry; g.add(c);
      const [wx,wz]=worldFromLocal(cx,cz,yaw,lx,lz+dz), wy=yaw+ry;     // tight oriented box matching the actual car
      obbObs.push({x:wx,z:wz,c:Math.cos(wy),s:Math.sin(wy),hx:1.05,hz:2.0}); }
    const towardRoad=[Math.sin(yaw),Math.cos(yaw)];                    // lot sits between building and road (local +z)
    function bay(lx,ry,len,wid,kind,pTaken){ const occ=Math.random()<pTaken; if(occ) car(lx,ry);
      const [wx,wz]=worldFromLocal(cx,cz,yaw,lx,lz); addBay(wx,wz,yaw+ry,len,wid,kind,occ,kind==="parallel"?towardRoad:null); }
    if(style==="parallel"){                 // cars lie along the kerb, bays divided by short lines
      for(const bx2 of [-12,-6,0,6,12]){const l=new THREE.Mesh(new THREE.PlaneGeometry(0.14,depth-0.6),lineMat);l.rotation.x=-Math.PI/2;l.position.set(bx2,0.06,lz);g.add(l);}
      for(const mx of [-9,-3,3,9]) bay(mx,Math.PI/2,6,depth-0.6,"parallel",0.5);   // 6 m bays, cars centred
    } else if(style==="angled"){            // 30° bays: tilted lines, each car centred between two of them
      const th=Math.PI/6;
      for(const lx of [-8,-4,0,4,8]){ const geo=new THREE.PlaneGeometry(0.14,depth-1.6); geo.rotateX(-Math.PI/2); const l=new THREE.Mesh(geo,lineMat); l.position.set(lx,0.06,lz); l.rotation.y=th; g.add(l); }
      for(const mx of [-6,-2,2,6]) bay(mx,Math.PI+th,depth-1.6,3.2,"angled",0.6);
    } else {                                // front / head-in, painted bays
      [-7,-4.2,-1.4,1.4,4.2,7].forEach(lx=>{const l=new THREE.Mesh(new THREE.PlaneGeometry(0.14,depth-1.2),lineMat);l.rotation.x=-Math.PI/2;l.position.set(lx,0.06,lz);g.add(l);});
      for(const mx of [-5.6,-2.8,0,2.8,5.6]) bay(mx,Math.PI,depth-1.2,2.8,"head",0.6);
    }
    return {cz:lz, hw:w/2, hd:depth/2};
  }

  // place a building set back from a road, facing it, with a parking lot between it and the road
  function placeFacing(cx,cz,yaw,hxB,hzB,builder,style){
    const g=new THREE.Group(); g.position.set(cx,0,cz); g.rotation.y=yaw; TARGET.add(g);
    builder(g);
    const lot=addLot(g,hzB,style,cx,cz,yaw);
    if(builder===bSchool) schoolsT.push({cx,cz,yaw});                                   // school-run drop-offs
    if(builder===bConvenience||builder===bRestaurant) food.push({kind:builder===bRestaurant?"restaurant":"store",cx,cz,yaw,hw:Math.max(lot.hw,hxB)+0.5,z0:hzB-0.5,z1:lot.cz+lot.hd+2.2});   // park here to eat
    const sw=Math.abs(Math.sin(yaw))>0.5, fhx=sw?hzB:hxB, fhz=sw?hxB:hzB;
    boxObs.push({minX:cx-fhx,maxX:cx+fhx,minZ:cz-fhz,maxZ:cz+fhz});
    placed.push({cx,cz,hx:fhx,hz:fhz});
    const [px,pz]=worldFromLocal(cx,cz,yaw,0,lot.cz);
    placed.push({cx:px,cz:pz,hx:sw?lot.hd:lot.hw,hz:sw?lot.hw:lot.hd});
  }

  // a standalone parking lot filling a block: two rows of bays facing a central drive aisle.
  // bay lines sit BETWEEN cars, and every car is centred in its bay, aligned to the bay's angle.
  function bParkingBlock(bxw,bzw){
    const g=new THREE.Group(); g.position.set(bxw,0,bzw); TARGET.add(g);
    const padMat=new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x7a7d80});
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(30,24),padMat); pad.rotation.x=-Math.PI/2; pad.position.y=0.03; pad.receiveShadow=true; g.add(pad);
    // driveways: a paved strip from each side road into the aisle (the way cars get in and out)
    const lot={drives:[]};
    for(const sx of [1,-1]){ const dw=new THREE.Mesh(new THREE.PlaneGeometry(2.6,7),padMat); dw.rotation.x=-Math.PI/2; dw.position.set(sx*16.1,0.032,0); dw.receiveShadow=true; g.add(dw);
      const hin=sx>0?-Math.PI/2:Math.PI/2;
      lot.drives.push({axis:"z",line:bxw+sx*CHUNK/2,along:bzw,D1:{x:bxw+sx*11,z:bzw,h:hin}}); }
    const lm=new THREE.MeshLambertMaterial({color:0xeef0ee}), style=pick(["head","head","angled","parallel"]);
    const line=(x,z,len,ry,wid)=>{ const geo=new THREE.PlaneGeometry(wid||0.14,len); geo.rotateX(-Math.PI/2); const l=new THREE.Mesh(geo,lm); l.position.set(x,0.05,z); l.rotation.y=ry||0; g.add(l); };
    const car=(lx,lz,ry)=>{ const c=makeParked(); c.position.set(lx,0,lz); c.rotation.y=ry; g.add(c); obbObs.push({x:bxw+lx,z:bzw+lz,c:Math.cos(ry),s:Math.sin(ry),hx:1.05,hz:2.0}); };
    for(const side of [-1,1]){                    // side -1 = south row, +1 = north row; aisle runs between them
      if(style==="parallel"){                     // cars end-to-end along the outer kerb
        const rz=side*9.6, BL=6.0;                                             // 6 m bays = 1.5 × car length
        line(0,rz-side*1.35,0.14,0,BL*5);   // inner edge line (aisle side)
        for(let k=0;k<=5;k++) line(-BL*2.5+k*BL,rz,3.0);                       // bay dividers
        for(let k=0;k<5;k++){ const lx=-BL*2+k*BL, occ=Math.random()<0.45; if(occ) car(lx,rz,Math.PI/2); addBay(bxw+lx,bzw+rz,Math.PI/2,BL,3.0,"parallel",occ,[0,-side],lot); }
      } else if(style==="angled"){                // 30° herringbone bays, lines tilted with the cars
        const th=Math.PI/6, rz=side*7.2, P=3.4;
        for(let k=0;k<=8;k++) line(-P*4+k*P,rz,5.2,side*th);
        for(let k=0;k<8;k++){ const lx=-P*3.5+k*P, ry=(side<0?Math.PI:0)+side*th, occ=Math.random()<0.55; if(occ) car(lx,rz,ry); addBay(bxw+lx,bzw+rz,ry,5.2,2.9,"angled",occ,null,lot); }
      } else {                                    // head-in (perpendicular) bays
        const rz=side*7.2, P=3.0;
        for(let k=0;k<=9;k++) line(-P*4.5+k*P,rz,5.0);
        line(0,rz-side*2.5,0.14,0,P*9);         // bay mouth line facing the aisle
        for(let k=0;k<9;k++){ const lx=-P*4+k*P, ry=side<0?Math.PI:0, occ=Math.random()<0.55; if(occ) car(lx,rz,ry); addBay(bxw+lx,bzw+rz,ry,5.0,3.0,"head",occ,null,lot); }
      }
    }
    placed.push({cx:bxw,cz:bzw,hx:15,hz:12});
  }

  // a fenced-off yard that fills a block — solid on all four sides, so you must drive around it on the roads
  function buildFence(cx,cz,hs){
    const g=new THREE.Group(); g.position.set(cx,0,cz); TARGET.add(g);
    const rail=new THREE.MeshLambertMaterial({color:0xb98a63}), post=new THREE.MeshLambertMaterial({color:0x9c7450});
    for(const [ox,oz,horiz] of [[0,hs,true],[0,-hs,true],[hs,0,false],[-hs,0,false]]){
      const w=horiz?hs*2:0.12, d=horiz?0.12:hs*2;
      box(g,w,0.08,d,ox,0.5,oz,rail); box(g,w,0.08,d,ox,0.9,oz,rail);
    }
    for(let t=-hs;t<=hs;t+=4){
      box(g,0.16,1.1,0.16,t,0.55,hs,post); box(g,0.16,1.1,0.16,t,0.55,-hs,post);
      box(g,0.16,1.1,0.16,hs,0.55,t,post); box(g,0.16,1.1,0.16,-hs,0.55,t,post);
    }
    boxObs.push({minX:cx-hs,maxX:cx+hs,minZ:cz+hs-0.25,maxZ:cz+hs+0.25});
    boxObs.push({minX:cx-hs,maxX:cx+hs,minZ:cz-hs-0.25,maxZ:cz-hs+0.25});
    boxObs.push({minX:cx+hs-0.25,maxX:cx+hs+0.25,minZ:cz-hs,maxZ:cz+hs});
    boxObs.push({minX:cx-hs-0.25,maxX:cx-hs+0.25,minZ:cz-hs,maxZ:cz+hs});
    placed.push({cx,cz,hx:hs,hz:hs});
  }

  // gas station: shop at the back, a pump canopy on the forecourt facing the road, and a free lot beside it
  function placeGasStation(bx,bz,edge){
    const e=edge!=null?edge:(Math.floor(Math.random()*4)), back=15;
    let cx,cz,yaw;
    if(e===0){ cx=bx; cz=bz-20+back; yaw=Math.PI; }
    else if(e===1){ cx=bx; cz=bz+20-back; yaw=0; }
    else if(e===2){ cx=bx+20-back; cz=bz; yaw=Math.PI/2; }
    else { cx=bx-20+back; cz=bz; yaw=-Math.PI/2; }
    const g=new THREE.Group(); g.position.set(cx,0,cz); g.rotation.y=yaw; TARGET.add(g);
    const wall=new THREE.MeshLambertMaterial({color:0xe4e7ea});
    box(g,6,3.2,5,0,1.6,-1,wall); box(g,6.4,0.3,5.4,0,3.35,-1,tRoofGray);
    box(g,4.4,1.5,0.12,0,1.55,1.55,tWin); box(g,1.3,2,0.14,-2,1.0,1.57,tDark);
    const roofCol=pick([0x3f6fd1,0xd94f45,0xf2c23e]);           // blue / red / yellow — random per station
    box(g,6,0.7,0.1,0,3.95,1.0,roofCol);                        // shop sign band
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(11,8),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x8a8d90})); pad.rotation.x=-Math.PI/2; pad.position.set(0,0.04,6); pad.receiveShadow=true; g.add(pad);
    box(g,11,0.5,6.5,0,4.35,6,roofCol);                         // coloured canopy roof
    box(g,11.2,0.14,6.7,0,4.06,6,0xeceef0);                     // white fascia band under the edge
    box(g,0.35,8,0.35,-5,4,10,tDark);                           // pylon pole
    box(g,2.6,2.2,0.4,-5,8.7,10,roofCol);                       // tall sign panel
    box(g,2.1,1.5,0.5,-5,8.7,10.05,0xf4efe6);                   // white face
    box(g,0.55,0.95,0.14,-5.25,8.7,10.34,tDark);                // pump-body glyph
    box(g,0.3,0.22,0.14,-4.78,9.0,10.34,tDark);                 // pump-nozzle glyph
    { const [psx,psz]=worldFromLocal(cx,cz,yaw,-5,10); obstacles.push({x:psx,z:psz,r:0.5}); }
    const pillars=[[-5,3.2],[5,3.2],[-5,8.8],[5,8.8]];
    for(const [px2,pz2] of pillars){ box(g,0.3,4.3,0.3,px2,2.15,pz2,tDark); const [wx,wz]=worldFromLocal(cx,cz,yaw,px2,pz2); obstacles.push({x:wx,z:wz,r:0.45}); }
    for(const px2 of [-2.3,2.3]){                                // pump islands
      box(g,0.9,0.25,2.4,px2,0.13,6,0x6c6f73); box(g,0.7,1.5,0.8,px2,0.9,6,tDark); box(g,0.52,0.5,0.12,px2,1.25,6.46,0x3f7d55);
      const [wx,wz]=worldFromLocal(cx,cz,yaw,px2,6); pumps.push({x:wx,z:wz});
      obbObs.push({x:wx,z:wz,c:Math.cos(yaw),s:Math.sin(yaw),hx:0.6,hz:1.3});
    }
    const lp=new THREE.Mesh(new THREE.PlaneGeometry(6,9),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x6d7074})); lp.rotation.x=-Math.PI/2; lp.position.set(8,0.04,2); lp.receiveShadow=true; g.add(lp);
    const lm=new THREE.MeshLambertMaterial({color:0xeef0ee});
    for(const s of [-3,0,3]){ const l=new THREE.Mesh(new THREE.PlaneGeometry(5.4,0.14),lm); l.rotation.x=-Math.PI/2; l.position.set(8,0.06,s+2); g.add(l); }
    const sw=Math.abs(Math.sin(yaw))>0.5, [shx,shz]=worldFromLocal(cx,cz,yaw,0,-1);
    boxObs.push({minX:shx-(sw?2.5:3),maxX:shx+(sw?2.5:3),minZ:shz-(sw?3:2.5),maxZ:shz+(sw?3:2.5)});
    const [tx,tz]=worldFromLocal(cx,cz,yaw,0,9.2); towPoints.push({x:tx,z:tz,yaw}); // open forecourt spot, facing the road
    placed.push({cx,cz,hx:10,hz:12});
  }

  // mechanic shop: a roll-up-door warehouse garage facing the road, with a paved apron. Broken-down cars are towed inside.
  function shopFrame(bx,bz,e){ const back=13;
    if(e===0) return [bx,bz-20+back,Math.PI]; if(e===1) return [bx,bz+20-back,0];
    if(e===2) return [bx+20-back,bz,Math.PI/2]; return [bx-20+back,bz,-Math.PI/2]; }
  function placeMechanic(bx,bz,e){
    const [cx,cz,yaw]=shopFrame(bx,bz,e);
    const g=new THREE.Group(); g.position.set(cx,0,cz); g.rotation.y=yaw; TARGET.add(g);
    const wall=new THREE.MeshLambertMaterial({color:0x9fb0c0}), rib=new THREE.MeshLambertMaterial({color:0x8a9bab}), trim=new THREE.MeshLambertMaterial({color:0x5f6873}), orange=0xe0702a;
    const ob=(lx,lz,hx,hz)=>{ const [wx,wz]=worldFromLocal(cx,cz,yaw,lx,lz); obbObs.push({x:wx,z:wz,c:Math.cos(yaw),s:Math.sin(yaw),hx,hz}); };
    const H=4.2;
    // floor + apron out to the road
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(10.4,9.4),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0xa9adb2})); fl.rotation.x=-Math.PI/2; fl.position.set(0,0.035,0); fl.receiveShadow=true; g.add(fl);
    const apron=new THREE.Mesh(new THREE.PlaneGeometry(7,5.6),new THREE.MeshPhongMaterial({shininess:0,specular:0x000000,color:0x8a8d90})); apron.rotation.x=-Math.PI/2; apron.position.set(0,0.04,7.8); apron.receiveShadow=true; g.add(apron);
    const ym=new THREE.MeshLambertMaterial({color:0xf2c23e});                      // yellow bay outline on the floor
    for(const [w,d,x,z] of [[0.14,6,-1.6,-0.6],[0.14,6,1.6,-0.6]]){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),ym); m.rotation.x=-Math.PI/2; m.position.set(x,0.05,z); g.add(m); }
    // walls: back, sides, and the front either side of a wide open door
    box(g,11,H,0.3,0,H/2,-4.85,wall); ob(0,-4.85,5.5,0.15);
    for(const sx of [-1,1]){ box(g,0.3,H,10,sx*5.35,H/2,0,wall); ob(sx*5.35,0,0.15,5);
      box(g,2.9,H,0.3,sx*4.05,H/2,4.85,wall); ob(sx*4.05,4.85,1.45,0.15);
      box(g,0.22,H,0.4,sx*2.66,H/2,4.95,trim); }                                // door jambs
    box(g,5.2,1.0,0.3,0,H-0.5,4.85,wall);                                       // lintel over the door
    box(g,5.1,0.5,0.55,0,H-0.35,4.55,0x6f747b);                                 // rolled-up shutter drum
    box(g,4.6,0.75,0.12,0,H-0.5,5.05,orange);                                   // orange sign band…
    box(g,1.5,0.2,0.14,0,H-0.5,5.12,0xffffff); box(g,0.26,0.5,0.14,-0.75,H-0.5,5.12,0xffffff); box(g,0.26,0.5,0.14,0.75,H-0.5,5.12,0xffffff);   // …with a white wrench glyph
    for(let x=-4.5;x<=4.5;x+=1.5) box(g,0.14,H,0.08,x,H/2,-5.02,rib);           // corrugated wall ribs
    for(const sx of [-1,1]){ for(let z=-4.2;z<=4.2;z+=1.4) box(g,0.08,H,0.14,sx*5.52,H/2,z,rib); for(const x of [3.1,4.6]) box(g,0.14,H,0.08,sx*x,H/2,5.02,rib); }
    // roof (hidden while you're inside, so you can see your car)
    const roof=new THREE.Group(); g.add(roof);
    box(roof,11.6,0.3,10.6,0,H+0.15,0,0x7c8189);
    for(let x=-5;x<=5;x+=1.25) box(roof,0.12,0.12,10.6,x,H+0.36,0,0x6c7179); // corrugations
    // interior: workbench + tool board at the back, tyre stacks, a toolbox
    box(g,3.4,0.95,0.8,-3,0.48,-4.2,0x8a5a3c); box(g,3.4,1.3,0.06,-3,2.0,-4.66,0x5d6168); ob(-3,-4.2,1.7,0.4);
    for(const [tx,tz] of [[4.3,-3.9],[4.3,-2.6]]){ for(let k=0;k<4;k++){ const t=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.26,12),tDark); t.position.set(tx,0.13+k*0.27,tz); t.castShadow=true; g.add(t); }
      const [wx,wz]=worldFromLocal(cx,cz,yaw,tx,tz); obstacles.push({x:wx,z:wz,r:0.48}); }
    box(g,0.7,1.0,0.5,-4.5,0.5,-2.8,0xd94f45); ob(-4.5,-2.8,0.35,0.25);
    // roadside sign on a pole
    box(g,0.3,5.5,0.3,-4.6,2.75,9.4,tDark); box(g,2.2,1.4,0.35,-4.6,5.6,9.4,orange);
    box(g,1.2,0.22,0.4,-4.6,5.6,9.42,0xffffff); box(g,0.24,0.6,0.4,-5.2,5.6,9.42,0xffffff); box(g,0.24,0.6,0.4,-4.0,5.6,9.42,0xffffff);
    { const [wx,wz]=worldFromLocal(cx,cz,yaw,-4.6,9.4); obstacles.push({x:wx,z:wz,r:0.4}); }
    const [sx,sz]=worldFromLocal(cx,cz,yaw,0,-0.6);
    shops.push({cx,cz,yaw,roof,kind:"mechanic",spawn:{x:sx,z:sz,h:yaw}});
    placed.push({cx,cz,hx:9,hz:9});
  }


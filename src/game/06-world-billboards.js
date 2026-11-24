  // ---- roadside billboards: double-sided, set back from the kerb, facing along the road so traffic reads them from either direction ----
  // One geometry per part and one material + canvas texture per ad, shared by every billboard (chunk streaming never makes or frees any of them).
  // Placement has its own RNG, so changing the density never moves anything else in the world.
  const BB_W=9, BB_H=4.5, BB_Y=5.9, BB_POST=3.1, BB_TEX_W=1024, BB_TEX_H=512;   // board size (m), centre height, post offset; ad canvas size (2:1)
  let bbGeo=null, bbFrameMat=null; const bbAds=[];
  function bbParts(){ if(bbGeo) return bbGeo;
    const merged=fill=>{ const M=new Merger(), T=new THREE.Group(); fill(M); M.build(T); return T.children[0].geometry; };
    bbFrameMat=new THREE.MeshLambertMaterial({color:brandColor(BRAND.colors.secondary)});
    const posts=merged(M=>{ const top=BB_Y-BB_H/2+0.1; for(const sd of [1,-1]){ M.cyl(0.17,0.21,top,10,sd*BB_POST,top/2,0,tPole); M.cyl(0.32,0.38,0.5,10,sd*BB_POST,0.25,0,tPole); M.box(0.32,0.32,0.5,sd*BB_POST,top-0.2,0,tPole); }
      M.box(BB_W,0.08,0.7,0,BB_Y-BB_H/2-0.72,0,tPole); M.box(BB_W,0.05,0.05,0,BB_Y-BB_H/2-0.22,0.36,tPole); M.box(BB_W,0.05,0.05,0,BB_Y-BB_H/2-0.22,-0.36,tPole); });   // posts, feet, catwalk + its rails
    const frame=merged(M=>{ const fw=BB_W+0.3, fh=BB_H+0.3; M.box(fw,fh,0.22,0,BB_Y,0,bbFrameMat); });
    // the two ad faces in one geometry: each reads the right way round from its own side
    const fr=new THREE.PlaneGeometry(BB_W,BB_H).toNonIndexed(), bk=fr.clone(); fr.translate(0,BB_Y,0.125); bk.rotateY(Math.PI); bk.translate(0,BB_Y,-0.125);
    const face=new THREE.BufferGeometry(); for(const k of ["position","normal","uv"]){ const a=fr.attributes[k], b=bk.attributes[k], d=new Float32Array(a.array.length+b.array.length); d.set(a.array); d.set(b.array,a.array.length); face.setAttribute(k,new THREE.BufferAttribute(d,a.itemSize)); }
    face.computeBoundingSphere(); fr.dispose(); bk.dispose();
    for(const g of [posts,frame,face]) g.userData.shared=true;   // disposeChunk leaves these alone
    return bbGeo={posts,frame,face}; }
  // a text ad on brand colours: headline shrunk (and split over two lines) until it fits, small print under it, the brand's name on a band
  function bbDrawText(x,ad){ const W=BB_TEX_W, H=BB_TEX_H, C=BRAND.colors, bandH=H*0.17, FONT='"Fredoka","Nunito Sans",sans-serif';
    x.fillStyle=C.primary; x.fillRect(0,0,W,H); x.fillStyle=C.secondary; x.fillRect(0,H-bandH,W,bandH);
    x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=C.onPrimary;
    const room=W-96, sub=ad.sub||"", areaH=H-bandH-(sub?96:32), words=(ad.title||BRAND.name).split(/\s+/);
    const splits=[[words.join(" ")]]; if(words.length>1){ let best=null; for(let i=1;i<words.length;i++){ const a=words.slice(0,i).join(" "), b=words.slice(i).join(" "), d=Math.abs(a.length-b.length); if(!best||d<best.d) best={d,a,b}; } splits.push([best.a,best.b]); }
    let lines=splits[0], fs=24; for(const L of splits) for(let s=170;s>=24;s-=4){ x.font="600 "+s+"px "+FONT; if(L.every(t=>x.measureText(t).width<=room) && s*1.08*L.length<=areaH){ if(s>fs){ fs=s; lines=L; } break; } }
    x.font="600 "+fs+"px "+FONT; const top=(sub?20:16)+(areaH-fs*1.08*lines.length)/2+fs*0.54; lines.forEach((t,i)=>x.fillText(t,W/2,top+i*fs*1.08));
    if(sub){ let s=46; x.font="700 "+s+'px "Nunito Sans",sans-serif'; while(s>22 && x.measureText(sub).width>room){ s-=2; x.font="700 "+s+'px "Nunito Sans",sans-serif'; } x.fillText(sub,W/2,H-bandH-46); }
    x.fillStyle=C.onSecondary; let b=48; x.font="600 "+b+"px "+FONT; while(b>20 && x.measureText(BRAND.name).width>room){ b-=2; x.font="600 "+b+"px "+FONT; } x.fillText(BRAND.name,W/2,H-bandH/2+2); }
  // the (shared) material of ad i, made the first time a billboard needs it. An image ad shows the brand-name ad until it has loaded, and for good if it can't.
  function bbAd(i){ if(bbAds[i]) return bbAds[i]; const ad=BRAND.ads[i], c=document.createElement("canvas"); c.width=BB_TEX_W; c.height=BB_TEX_H; const x=c.getContext("2d"), brandAd={title:BRAND.name,sub:BRAND.tagline};
    const tex=new THREE.CanvasTexture(c); tex.encoding=THREE.sRGBEncoding; tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const rec=bbAds[i]={ad,mat:new THREE.MeshBasicMaterial({map:tex}),state:ad.kind==="image"?"loading":"text"};
    const text=()=>{ bbDrawText(x,ad.kind==="text"?ad:brandAd); tex.needsUpdate=true; }; text();
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(rec.state!=="image") text(); });   // the web font may only have arrived now
    if(ad.kind==="image"){ const img=new Image(), fail=why=>{ rec.state="fallback"; console.warn("[brand] billboard ad "+ad.src+" "+why+": showing the brand-name ad instead"); };
      img.crossOrigin="anonymous";                                                        // a server that doesn't allow it fails here (then the fallback) instead of tainting the canvas
      img.onload=()=>{ try{ const nw=img.naturalWidth, nh=img.naturalHeight; if(!(nw>0&&nh>0)) return fail("has no size");
          const t=document.createElement("canvas"); t.width=BB_TEX_W; t.height=BB_TEX_H; const tx=t.getContext("2d"), k=Math.max(BB_TEX_W/nw,BB_TEX_H/nh); tx.drawImage(img,(BB_TEX_W-nw*k)/2,(BB_TEX_H-nh*k)/2,nw*k,nh*k);
          tx.getImageData(0,0,1,1);                                                        // throws if the image would taint the texture
          x.drawImage(t,0,0); rec.state="image"; tex.needsUpdate=true; }catch(e){ fail("could not be drawn"); } };
      img.onerror=()=>fail("failed to load"); img.src=ad.src; }
    return rec; }
  // find a clear spot on this block's edge and build one. Runs last in buildChunk (after the avenue squeeze), so everything here is in world coordinates.
  function placeBillboard(cx,cz,base,rec){ const d=BRAND.billboardDensity; if(!(d>0)) return;
    if(rec.mtn||rec.river||rec.rails||specialRow(cz)||nearRAblk(cx,cz)) return;
    const R=mulberry32((hash2(cx*31+7,cz*37+11)^SEED)>>>0); if(!(cx===0&&cz===0) && R()>=d) return;   // the block you start next to always gets one (when there are any at all)
    const offRoad=(x,z)=>{ const X=Math.round(x/CHUNK)*CHUNK, Z=Math.round(z/CHUNK)*CHUNK; return Math.abs(x-X)>hwCol(X)+1.2 && Math.abs(z-Z)>hwRow(Z)+1.2; };
    const free=(x,z)=>{ if(!offRoad(x,z)||Math.abs(terrainH(x,z))>0.02) return false;
      if(rec.placed.some(p=>Math.abs(x-p.cx)<p.hx+3 && Math.abs(z-p.cz)<p.hz+3)) return false;                   // buildings, lots (+ their aprons), fences, the S-curve road
      if(rec.slots.some(s=>Math.hypot(s.x-x,s.z-z)<5)) return false;
      if(rec.circles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+0.7)) return false;                                     // trees, lamps, signs, rocks
      if(rec.boxes.some(b=>x>b.minX-1&&x<b.maxX+1&&z>b.minZ-1&&z<b.maxZ+1)) return false;
      if(rec.obbs.some(o=>{ const dx=x-o.x, dz=z-o.z, lx=dx*o.c-dz*o.s, lz=dx*o.s+dz*o.c; return Math.abs(lx)<o.hx+1 && Math.abs(lz)<o.hz+1; })) return false;
      return true; };
    const hw=hwCol(base.x), he=hwCol(base.x+CHUNK), hs=hwRow(base.z), hn=hwRow(base.z+CHUNK), gap=1.5+BB_W/2;   // kerb → near edge of the board 1.5 m
    const edges=[t=>[base.x+hw+gap,base.z+t,0],t=>[base.x+CHUNK-he-gap,base.z+t,0],t=>[base.x+t,base.z+hs+gap,Math.PI/2],t=>[base.x+t,base.z+CHUNK-hn-gap,Math.PI/2]];
    const e0=(R()*4)|0, ts=[20,14,26,11,29]; let spot=null;
    for(let k=0;k<4&&!spot;k++) for(const t of ts){ const [x,z,yaw]=edges[(e0+k)%4](t), ax=yaw?0:1, az=yaw?1:0; let ok=true;
      for(let u=-BB_W/2;u<=BB_W/2&&ok;u+=1) ok=free(x+ax*u,z+az*u);                                        // the whole width of the board, not just its posts
      if(ok){ spot={x,z,yaw,ax,az}; break; } }
    if(!spot) return;
    const G=bbParts(), n=BRAND.ads.length, ad=(((cx+cz*2)%n)+n)%n, A=bbAd(ad), {x,z,yaw,ax,az}=spot;
    const mk=(geo,mat,sh)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,0,z); m.rotation.y=yaw; m.castShadow=sh; m.matrixAutoUpdate=false; m.updateMatrix(); rec.group.add(m); };
    mk(G.posts,tPole,true); mk(G.frame,bbFrameMat,true); mk(G.face,A.mat,false);
    for(const sd of [1,-1]) rec.circles.push({x:x+ax*sd*BB_POST,z:z+az*sd*BB_POST,r:0.32});
    const ends=[[x-ax*BB_W/2,z-az*BB_W/2],[x+ax*BB_W/2,z+az*BB_W/2]], kerbGap=Math.min(...ends.map(([a,b])=>{ const X=Math.round(a/CHUNK)*CHUNK, Z=Math.round(b/CHUNK)*CHUNK; return Math.min(Math.abs(a-X)-hwCol(X),Math.abs(b-Z)-hwRow(Z)); }));
    rec.billboards=[{cx,cz,x,z,yaw,ad,ends,kerbGap,posts:[[x+ax*BB_POST,z+az*BB_POST],[x-ax*BB_POST,z-az*BB_POST]]}]; }


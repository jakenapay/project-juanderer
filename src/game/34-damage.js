  // =========================== VISIBLE DAMAGE ===========================
  let dmgGroup=null, dmgParts=[], dmgShown=-1, dents=[], dmgL=null, hitFront=0, lampBroken=null;
  const DENT_TEX=[0,1].map(v=>{ const c=document.createElement("canvas"); c.width=c.height=128; const x=c.getContext("2d");
    const g=x.createRadialGradient(64,64,4,64,64,60); g.addColorStop(0,"rgba(12,12,16,0.5)"); g.addColorStop(0.45,"rgba(12,12,16,0.3)"); g.addColorStop(0.75,"rgba(12,12,16,0.1)"); g.addColorStop(0.86,"rgba(255,255,255,0.07)"); g.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=g; x.beginPath(); x.ellipse(64,64,62,v?44:58,v?0.4:0,0,Math.PI*2); x.fill();
    x.strokeStyle="rgba(0,0,0,0.35)"; x.lineWidth=2; for(let k=0;k<3+v*2;k++){ x.beginPath(); const a=Math.random()*6.28; x.moveTo(64+Math.cos(a)*8,64+Math.sin(a)*8); x.lineTo(64+Math.cos(a)*(30+Math.random()*24),64+Math.sin(a)*(26+Math.random()*20)); x.stroke(); }
    x.strokeStyle="rgba(205,200,192,0.45)"; x.lineWidth=1.2; for(let k=0;k<3;k++){ x.beginPath(); const y=34+Math.random()*60; x.moveTo(14+Math.random()*20,y); x.lineTo(90+Math.random()*30,y+(Math.random()-0.5)*16); x.stroke(); }   // paint scrapes
    return new THREE.CanvasTexture(c); });
  function addDent(face,strength){ if(!dmgGroup || dents.length>=16) return;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:pick(DENT_TEX),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    const sz=0.38+Math.min(0.5,strength*0.04), y=0.5+Math.random()*0.42; m.scale.set(sz*(1.1+Math.random()*0.5),sz,1); m.rotation.z=(Math.random()-0.5)*0.8;
    const L=dmgL;
    if(face==="front"){ m.position.set((Math.random()-0.5)*CAR_HW*1.3,Math.min(y,L.yF+0.15),L.zF+0.05); }
    else if(face==="rear"){ m.position.set((Math.random()-0.5)*CAR_HW*1.3,Math.min(y,L.yR+0.15),L.zR-0.05); m.rotation.y=Math.PI; }
    else { const sd=face==="left"?1:-1; m.position.set(sd*(CAR_HW+0.03),y,(Math.random()-0.5)*CAR_HL*1.5); m.rotation.y=sd*Math.PI/2; }
    dmgGroup.add(m); dents.push(m);
    if(face==="front"){ hitFront++; if(hitFront>=2 && !lampBroken && headGroup){ const lamp=headGroup.children[Math.random()<0.5?0:1]; if(lamp){ lamp.children.forEach(c=>c.visible=false); lampBroken=lamp;
          const lens=new THREE.Mesh(new THREE.PlaneGeometry(0.4,0.24),new THREE.MeshBasicMaterial({map:CRACK_TEX,color:0x9aa0a8})); lens.position.copy(lamp.position); lens.position.z+=0.02; dmgGroup.add(lens); dents.push(lens); } } } }
  function clearDents(){ for(const m of dents){ dmgGroup&&dmgGroup.remove(m); m.geometry.dispose(); m.material.dispose(); } dents=[]; hitFront=0; if(lampBroken){ lampBroken.children.forEach(c=>c.visible=true); lampBroken=null; } }
  const CRACK_TEX=(()=>{ const c=document.createElement("canvas"); c.width=256; c.height=128; const x=c.getContext("2d"); x.strokeStyle="rgba(255,255,255,0.9)"; x.lineWidth=2.2; x.lineCap="round";
    const burst=(cx,cy)=>{ for(let k=0;k<9;k++){ let px=cx, py=cy, a=k/9*Math.PI*2+Math.random()*0.4; x.beginPath(); x.moveTo(px,py); for(let s=0;s<4;s++){ a+=(Math.random()-0.5)*0.7; const L=10+Math.random()*16; px+=Math.cos(a)*L; py+=Math.sin(a)*L; x.lineTo(px,py); } x.stroke(); } };
    burst(80,60); burst(178,74); const t=new THREE.CanvasTexture(c); return t; })();
  function buildDamage(L){ dents=[]; hitFront=0; lampBroken=null; dmgL=L; dmgGroup=new THREE.Group(); car.add(dmgGroup); dmgParts=[]; const dark=new THREE.MeshBasicMaterial({color:0x2a2620,transparent:true,opacity:0.55,depthWrite:false});
    const scr=new THREE.MeshBasicMaterial({color:0xd8d4cc,transparent:true,opacity:0.8,depthWrite:false});
    const add=(m,th)=>{ m.visible=false; dmgGroup.add(m); dmgParts.push([m,th]); };
    for(const [sd,z,y,len,rz,th] of [[1,0.6,0.72,0.8,0.12,0.8],[-1,-0.9,0.78,0.6,-0.18,0.7],[1,-1.2,0.66,0.5,0.25,0.55],[-1,1.1,0.7,0.7,0.08,0.5]]){
      const m=new THREE.Mesh(new THREE.PlaneGeometry(len,0.05),scr); m.rotation.y=sd>0?Math.PI/2:-Math.PI/2; m.rotation.z=rz; m.position.set(sd*(CAR_HW+0.02),y,z*CAR_HL/2); add(m,th); }
    for(const [sd,z,th] of [[1,0.8,0.5],[-1,-0.7,0.42],[1,-0.85,0.32]]){ const m=new THREE.Mesh(new THREE.CircleGeometry(0.28,10),dark); m.rotation.y=sd>0?Math.PI/2:-Math.PI/2; m.scale.set(1.5,0.8,1); m.position.set(sd*(CAR_HW+0.025),0.62,z*CAR_HL); add(m,th); }
    const crack=new THREE.Mesh(new THREE.PlaneGeometry(CAR_HW*1.6,0.62),new THREE.MeshBasicMaterial({map:CRACK_TEX,transparent:true,depthWrite:false})); crack.position.set(0,L.yF+0.05,L.zF+0.06); add(crack,0.45);
    const bump=new THREE.Mesh(new THREE.BoxGeometry(CAR_HW*1.7,0.16,0.12),tDark); bump.position.set(-CAR_HW*0.12,0.3,L.zF+0.12); bump.rotation.set(0.18,0,0.24); add(bump,0.28);
    const rb=new THREE.Mesh(new THREE.BoxGeometry(CAR_HW*1.6,0.15,0.12),tDark); rb.position.set(CAR_HW*0.15,0.28,L.zR-0.12); rb.rotation.set(-0.15,0,-0.2); add(rb,0.2);   // rear bumper hanging off
    dmgShown=-1; }
  function updateDamage(){ const h=Math.round(health*50)/50; if(h===dmgShown) return; dmgShown=h; if(health>=0.999 && dents.length) clearDents();
    for(const [m,th] of dmgParts) m.visible=health<th;
    bodyMat.color.copy(BIKE_COLOR).multiplyScalar(0.7+0.3*Math.max(0,health)); }


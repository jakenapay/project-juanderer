  // ---- NPC traffic: lightweight cars that drive the streets (varied types); lot cars are the parked ones ----
  const npcs=[]; let NPC_MAX=12; const NPC_DESPAWN_R=135, NPC_TYPES=["sedan","van","pickup","hatch"];
  const brMat=new THREE.MeshBasicMaterial({color:0xff2a1a});
  let NPC_BEAM_GEO=null, NPC_BEAM_MAT=null;   // created once the beam texture exists
  const VANBOX=new THREE.MeshLambertMaterial({color:0xe9ecef});   // aluminium closed-van box
  const RIDER_COLS=[0xd94f45,0x3f6fd1,0xf2c23e,0x3f7d55,0xe08a3c,0x7a5bd1,0xeceee9,0x2f9e9a];
  // ---------- two-wheelers: rounded parts, real wheels (tyre + rim + spokes), and riders built from limbs ----------
  const _UP=new THREE.Vector3(0,1,0), MC=c=>new THREE.MeshLambertMaterial({color:c});
  const CHROME=new THREE.MeshPhongMaterial({color:0xb4bac4,shininess:80,specular:0xf4f6ff}), VISOR=new THREE.MeshPhongMaterial({color:0x252a36,shininess:120,specular:0x9fb4d8,side:THREE.DoubleSide}), FIN=MC(0x6b707a), ENGINE=MC(0x3e434c), TYRE=MC(0x1f2229), SEATM=MC(0x23262d);
  function limb(g,a,b,rA,rB,mat,joint){ const A=new THREE.Vector3(a[0],a[1],a[2]), B=new THREE.Vector3(b[0],b[1],b[2]), d=B.clone().sub(A), L=d.length();
    const m=new THREE.Mesh(new THREE.CylinderGeometry(rB,rA,L,9),mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(_UP,d.normalize()); m.castShadow=true; g.add(m);
    if(joint){ const j=new THREE.Mesh(new THREE.SphereGeometry(rB,9,7),mat); j.position.copy(B); g.add(j); } return m; }
  function ball(g,r,x,y,z,mat,sx=1,sy=1,sz=1){ const m=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow=true; g.add(m); return m; }
  function arc(g,R,tube,y,z,mat,from,len){ const m=new THREE.Mesh(new THREE.TorusGeometry(R,tube,6,16,len),mat); m.rotation.set(0,Math.PI/2,0); m.rotateZ(from); m.position.set(0,y,z); m.castShadow=true; g.add(m); return m; }
  function motoWheel(parent,r,z,bike){ const pv=new THREE.Group(); pv.position.set(0,r,z); parent.add(pv); const w=new THREE.Group(); pv.add(w);
    const tube=bike?0.03:0.075, ty=new THREE.Mesh(new THREE.TorusGeometry(r-tube,tube,8,24),TYRE); ty.rotation.y=Math.PI/2; ty.castShadow=true; w.add(ty);
    const rr=r-tube*2, rim=new THREE.Mesh(new THREE.TorusGeometry(rr,bike?0.012:0.022,6,24),CHROME); rim.rotation.y=Math.PI/2; w.add(rim);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(bike?0.03:0.06,bike?0.03:0.06,bike?0.09:0.16,10),bike?CHROME:ENGINE); hub.rotation.z=Math.PI/2; w.add(hub);
    const ns=bike?9:5; for(let i=0;i<ns;i++){ const sp=new THREE.Mesh(new THREE.BoxGeometry(bike?0.008:0.03,rr*2,bike?0.008:0.05),bike?CHROME:ENGINE); sp.rotation.x=i*Math.PI/ns; w.add(sp); }
    if(!bike){ const disc=new THREE.Mesh(new THREE.CylinderGeometry(r*0.42,r*0.42,0.012,16),CHROME); disc.rotation.z=Math.PI/2; disc.position.x=0.07; w.add(disc); }
    return {pv,w}; }
  // a rider: c={top,pants,skin,helmet(material),gloves}; bike=true → bicycle pose
  function riderFig(g,c,bike){ const sh=c.top.isMaterial?c.top:MC(c.top), pa=MC(c.pants), sk=MC(c.skin), gl=MC(c.gloves||0x23262d), bt=MC(0x2a2522);
    const hipZ=bike?-0.3:-0.3, hipY=bike?0.98:1.0, sZ=bike?0.02:-0.1, sY=bike?1.38:1.45, gripZ=bike?0.36:0.5, gripY=bike?1.05:1.12, gripX=bike?0.25:0.33;
    ball(g,0.15,0,hipY+0.02,hipZ,pa,1.1,0.7,1.0);                                                                       // seat / hips
    for(const sd of [1,-1]){
      const hip=[sd*0.11,hipY,hipZ], knee=bike?[sd*0.16,0.78,0.06]:[sd*0.2,0.88,0.12], foot=bike?[sd*0.15,0.4,-0.02]:[sd*0.21,0.46,-0.03];
      limb(g,hip,knee,0.08,0.068,pa,true); limb(g,knee,foot,0.064,0.052,pa,false);
      const boot=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.09,0.21),bt); boot.position.set(foot[0],foot[1]-0.03,foot[2]+0.05); boot.castShadow=true; g.add(boot);
      const sho=[sd*0.19,sY,sZ], elb=bike?[sd*0.25,1.2,0.16]:[sd*0.29,1.26,0.2], hand=[sd*gripX,gripY,gripZ];
      limb(g,sho,elb,0.058,0.052,sh,true); limb(g,elb,hand,0.05,0.045,sh,false); ball(g,0.048,hand[0],hand[1],hand[2],gl); }
    const t=limb(g,[0,hipY+0.04,hipZ+0.02],[0,sY+0.03,sZ],0.15,0.17,sh,false); t.scale.x=1.18;                                 // torso, leaning forward
    ball(g,0.13,0,sY,sZ,sh,1.55,0.6,0.95);                                                                                 // shoulders
    limb(g,[0,sY+0.02,sZ],[0,sY+0.13,sZ+0.03],0.05,0.05,sk,false);                                                         // neck
    const hz=sZ+0.05, hy=sY+0.27;
    if(bike){ ball(g,0.13,0,hy-0.01,hz,sk); const hm=ball(g,0.15,0,hy+0.03,hz-0.01,c.helmet,1,0.72,1.2); hm.position.y+=0.03; }   // face + vented bike helmet
    else { ball(g,0.172,0,hy,hz,c.helmet,1,1.03,1.12);
      const vs=new THREE.Mesh(new THREE.SphereGeometry(0.178,16,8,Math.PI/2-0.95,1.9,1.22,0.62),VISOR); vs.position.set(0,hy,hz); vs.scale.set(1,1.03,1.12); g.add(vs); }   // full-face helmet + wrap-around visor
  }
  // an original cartoon bee courier (theme.rider "bee"): round yellow head under the brand's helmet with tinted goggles, a plump
  // yellow-and-brown striped body under a courier vest in the brand's shirt colour, clear wings, dark bee arms and legs, brand gloves.
  // Same pose and hand/foot points as riderFig on the bike, so it sits on the seat and holds the bars. Returns its wings, to flutter.
  const BEE_Y=0xf4c534, BEE_B=0x3b2a1e, BEE_WING=new THREE.MeshLambertMaterial({color:0xe8f4ff,transparent:true,opacity:0.55,depthWrite:false,side:THREE.DoubleSide});
  function riderBee(g,c){ const vest=c.top.isMaterial?c.top:MC(c.top), yel=MC(BEE_Y), brn=MC(BEE_B), gl=MC(c.gloves||0xffffff), bt=MC(0x2a2522), lens=MC(0x1d2a3a), band=MC(0xdfe3e8);
    const hipZ=-0.3, hipY=1.0, sZ=-0.08, sY=1.4, gripZ=0.5, gripY=1.12, gripX=0.33;
    for(const sd of [1,-1]){   // thin dark bee legs and arms, chunky boots and gloves
      const hip=[sd*0.16,hipY,hipZ], knee=[sd*0.24,0.88,0.12], foot=[sd*0.21,0.46,-0.03];
      limb(g,hip,knee,0.05,0.045,brn,true); limb(g,knee,foot,0.045,0.04,brn,false);
      const boot=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.1,0.22),bt); boot.position.set(foot[0],foot[1]-0.03,foot[2]+0.05); boot.castShadow=true; g.add(boot);
      const sho=[sd*0.27,sY,sZ], elb=[sd*0.36,1.26,0.2], hand=[sd*gripX,gripY,gripZ];
      limb(g,sho,elb,0.042,0.04,brn,true); limb(g,elb,hand,0.04,0.038,brn,false); ball(g,0.062,hand[0],hand[1],hand[2],gl); }
    // the plump striped body, leaning forward a little; the vest covers the chest and leaves the stripes showing below
    const body=new THREE.Group(); body.position.set(0,1.18,-0.2); body.rotation.x=0.22; g.add(body);
    // chubby: a wide round body with a big belly pushed out in front (the vest stops above it, so the stripes go round the belly)
    ball(body,0.31,0,0,0,yel,1.1,1.0,1.0); ball(body,0.27,0,-0.07,0.1,yel,1.12,0.95,1.05);   // body + belly
    for(const [y,s,z] of [[-0.16,0.86,0.06],[-0.04,1.0,0.08],[0.08,0.98,0.05]]){ const r=new THREE.Mesh(new THREE.CylinderGeometry(0.314*s,0.314*s,0.055,24),brn); r.position.set(0,y,z); r.scale.set(1.1,1,1.08); body.add(r); }
    const v=new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.32,0.17,24,1,true),vest); v.material.side=THREE.DoubleSide; v.position.y=0.17; v.scale.set(1.1,1,1); v.castShadow=true; body.add(v);
    const rb=new THREE.Mesh(new THREE.CylinderGeometry(0.31,0.318,0.03,24,1,true),band); rb.position.y=0.14; rb.scale.set(1.11,1,1.01); body.add(rb);   // reflective strip
    ball(body,0.07,0,-0.31,-0.04,brn,1,0.8,1);   // the little tail point
    const wings=[]; for(const sd of [1,-1]){ const w=new THREE.Mesh(new THREE.SphereGeometry(0.2,12,8),BEE_WING); w.scale.set(1.25,0.75,0.12); w.position.set(sd*0.24,0.22,-0.3); w.rotation.set(0.35,sd*0.5,sd*0.5); body.add(w); wings.push(w); }
    // head: big and round, yellow, with goggles and a smile, under the brand's helmet
    const hz=-0.02, hy=1.68; ball(g,0.05,0,hy-0.2,hz-0.04,brn);   // neck
    const head=ball(g,0.21,0,hy,hz,yel,1.05,0.97,1);   // round, chubby cheeks
    for(const sd of [1,-1]){ const r=new THREE.Mesh(new THREE.TorusGeometry(0.06,0.018,8,16),band); r.position.set(sd*0.075,hy+0.03,hz+0.17); g.add(r);
      const l=new THREE.Mesh(new THREE.CircleGeometry(0.058,16),lens); l.position.set(sd*0.075,hy+0.03,hz+0.178); g.add(l); }
    const strap=new THREE.Mesh(new THREE.TorusGeometry(0.198,0.014,6,24),brn); strap.position.set(0,hy+0.03,hz); strap.rotation.x=Math.PI/2; g.add(strap);
    const smile=new THREE.Mesh(new THREE.TorusGeometry(0.05,0.012,6,12,Math.PI),brn); smile.position.set(0,hy-0.08,hz+0.185); smile.rotation.z=Math.PI; g.add(smile);
    const hm=ball(g,0.215,0,hy+0.07,hz-0.02,c.helmet,1,0.7,1.08); hm.position.y+=0.03;   // open-face helmet
    for(const sd of [1,-1]){ limb(g,[sd*0.07,hy+0.2,hz+0.02],[sd*0.15,hy+0.38,hz+0.1],0.014,0.012,brn,false); ball(g,0.035,sd*0.15,hy+0.39,hz+0.1,yel); }   // antennae through the helmet
    void head; return {wings}; }
  // motorcycle body (shared by your bike and NPC bikes); paint = tank/covers/fenders
  function motoBody(g,paint){
    const F=0.72, R=-0.72, r=0.32;
    const eng=new THREE.Mesh(new THREE.BoxGeometry(0.28,0.28,0.36),ENGINE); eng.position.set(0,0.46,-0.02); eng.castShadow=true; g.add(eng);
    for(let k=0;k<3;k++){ const f=new THREE.Mesh(new THREE.BoxGeometry(0.31,0.022,0.28),FIN); f.position.set(0,0.52+k*0.06,0.06); g.add(f); }
    limb(g,[0,0.5,-0.42],[0,0.99,0.52],0.04,0.04,SEATM);                                                                   // frame spine
    ball(g,0.2,0,0.94,0.2,paint,1.05,0.72,1.55); ball(g,0.07,0,1.07,0.2,CHROME);                                          // tank + cap
    const seat=new THREE.Mesh(new THREE.BoxGeometry(0.29,0.09,0.66),SEATM); seat.position.set(0,0.95,-0.36); seat.castShadow=true; g.add(seat); ball(g,0.145,0,0.95,-0.69,SEATM,1,0.32,0.4);
    const cov=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.2,0.34),paint); cov.position.set(0,0.78,-0.38); cov.castShadow=true; g.add(cov);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.11,0.34),paint); tail.position.set(0,0.9,-0.78); tail.rotation.x=-0.22; tail.castShadow=true; g.add(tail);
    arc(g,r+0.05,0.035,r,R,paint,-0.15,1.9); arc(g,r+0.05,0.03,r,F,paint,0.9,1.5);                                       // fenders
    for(const sd of [1,-1]){ limb(g,[sd*0.1,0.44,-0.08],[sd*0.1,r,R],0.03,0.025,SEATM); limb(g,[sd*0.12,r+0.02,R+0.06],[sd*0.12,0.84,-0.52],0.025,0.025,CHROME);   // swingarm + shocks
      limb(g,[sd*0.09,r,F],[sd*0.09,1.02,0.5],0.03,0.03,CHROME); limb(g,[sd*0.2,0.43,-0.05],[sd*0.27,0.43,-0.05],0.018,0.018,CHROME); }                      // fork + pegs
    limb(g,[0.12,0.36,0.14],[0.18,0.36,-0.25],0.035,0.035,CHROME); limb(g,[0.18,0.36,-0.25],[0.2,0.5,-0.88],0.055,0.065,CHROME);                         // exhaust
    const hl=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.085,0.12,14),SEATM); hl.rotation.x=Math.PI/2; hl.position.set(0,0.98,0.66); g.add(hl);
    const lens=new THREE.Mesh(new THREE.CircleGeometry(0.085,16),MC(0xfffbe8)); lens.position.set(0,0.98,0.725); g.add(lens);
    limb(g,[-0.35,1.12,0.5],[0.35,1.12,0.5],0.016,0.016,SEATM);                                                            // handlebar
    for(const sd of [1,-1]){ limb(g,[sd*0.22,1.12,0.5],[sd*0.27,1.25,0.48],0.008,0.008,SEATM); ball(g,0.04,sd*0.28,1.27,0.48,SEATM,1.25,0.7,0.35); }   // mirrors
    const plate=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.12,0.01),MC(0xf2f2ea)); plate.position.set(0,0.74,-1.04); plate.rotation.x=-0.3; g.add(plate);
    const fw=motoWheel(g,r,F,false), rw=motoWheel(g,r,R,false); return {fw,rw}; }
  function bicycleBody(g,paint){ const r=0.35, F=0.55, R=-0.55;
    const P={ra:[0,r,R],bb:[0,0.36,-0.05],st:[0,0.92,-0.25],ht:[0,0.98,0.38],hb:[0,0.76,0.44],fa:[0,r,F]};
    limb(g,P.bb,P.st,0.022,0.022,paint); limb(g,P.st,P.ht,0.02,0.02,paint); limb(g,P.bb,P.hb,0.024,0.024,paint); limb(g,P.ht,P.hb,0.026,0.026,paint);
    for(const sd of [1,-1]){ limb(g,[sd*0.04,r,R],[sd*0.02,0.36,-0.05],0.012,0.012,paint); limb(g,[sd*0.04,r,R],[sd*0.02,0.9,-0.23],0.012,0.012,paint); limb(g,[sd*0.04,r,F],[sd*0.02,0.77,0.44],0.014,0.014,CHROME); }
    limb(g,P.ht,[0,1.05,0.36],0.015,0.015,CHROME); limb(g,[-0.26,1.05,0.36],[0.26,1.05,0.36],0.013,0.013,SEATM);
    const sad=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.05,0.26),SEATM); sad.position.set(0,0.96,-0.27); g.add(sad);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.09,0.012,6,16),CHROME); ring.rotation.y=Math.PI/2; ring.position.set(0.05,0.36,-0.05); g.add(ring);
    const fw=motoWheel(g,r,F,true), rw=motoWheel(g,r,R,true); return {fw,rw}; }
  function twoWheeler(type){ // NPC motorcycle or bicycle: everything (wheels too) leans with the body (g)
    const B=type==="bike", root=new THREE.Group(), g=new THREE.Group(); root.add(g);
    const brake=[], rev=[], sigL=[], sigR=[], head=new THREE.Group(); g.add(head);
    const paint=MC(pick(PARKCOLS)), W=B?bicycleBody(g,paint):motoBody(g,paint);
    if(B) brake.push(glowLamp(g,0,0.72,-0.8,0xff2a1a,0xff3018,0.07,0.05,0.45));                                          // rear light
    else { brake.push(glowLamp(g,0,0.9,-0.98,0xff2a1a,0xff3018,0.15,0.07,0.9));
      const l=glowLamp(head,0,0.98,0.74,0xfffbea,0xfff3cf,0.12,0.12,1.0); l.children[1].position.z=0.2; l.visible=true;
      for(const [sd,arr] of [[1,sigL],[-1,sigR]]){ const f=glowLamp(g,sd*0.17,0.98,0.62,0xffc23a,0xffb43a,0.06,0.05,0.55); f.children[1].position.z=0.12; arr.push(f); arr.push(glowLamp(g,sd*0.15,0.88,-0.98,0xffc23a,0xffb43a,0.06,0.05,0.55)); } }
    head.visible=false;
    riderFig(g,{top:pick(RIDER_COLS),pants:pick(PANTS),skin:pick(SKIN),helmet:MC(pick([0x2b2f3a,0xeceee9,0xd94f45,0x3f6fd1,0xf2c23e]))},B);
    return {g:root,body:g,wheels:[W.fw.w,W.rw.w],brake,steer:[W.fw.pv],rev,head,sigL,sigR,two:true}; }
  const TAXI_TEX=(()=>{ const c=document.createElement("canvas"); c.width=128; c.height=40; const x=c.getContext("2d"); x.fillStyle="#1f2229"; x.fillRect(0,0,128,40); x.fillStyle="#ffd23e"; x.font="800 28px Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText("TAXI",64,21); return new THREE.CanvasTexture(c); })();
  function busNPC(){ const root=new THREE.Group(), g=new THREE.Group(); root.add(g); const Y=BUS_YEL, GL=BUS_GLASS;
    box(g,2.5,1.35,8.0,0,1.27,-0.6,Y); box(g,2.5,0.3,8.0,0,2.8,-0.6,Y); box(g,2.3,1.05,1.3,0,1.15,4.05,Y); box(g,2.36,0.3,9.35,0,0.55,-0.05,tDark); box(g,2.4,0.7,0.06,0,2.3,3.39,GL); box(g,2.4,0.7,0.06,0,2.3,-4.59,GL);
    for(const sd of [1,-1]){ for(let i=0;i<8;i++) box(g,0.04,0.7,0.8,sd*1.24,2.3,2.6-i*0.95,GL); for(let i=0;i<9;i++) box(g,0.1,0.7,0.15,sd*1.2,2.3,3.08-i*0.95,Y); box(g,0.06,0.08,8.0,sd*1.27,1.78,-0.6,tDark); }
    for(let i=0;i<8;i++) box(g,1.9,0.5,0.12,0,1.75,2.4-i*0.95,0x8a3b2e);
    for(let i=0;i<8;i++) if(Math.random()<0.7) for(const sd of [1,-1]) if(Math.random()<0.6){ const h=new THREE.Mesh(new THREE.SphereGeometry(0.17,8,6),MC(pick(SKIN))); h.position.set(sd*0.85,2.25,2.6-i*0.95); g.add(h); }   // kids on board
    { const m=new THREE.Mesh(new THREE.PlaneGeometry(2.0,0.38),new THREE.MeshBasicMaterial({map:BUS_SIGN})); m.position.set(0,2.8,3.41); g.add(m); const m2=m.clone(); m2.position.set(0,2.8,-4.61); m2.rotation.y=Math.PI; g.add(m2); }
    const wg=new THREE.CylinderGeometry(0.56,0.56,0.45,14); wg.rotateZ(Math.PI/2); const wheels=[], steer=[];
    for(const [wx,wz] of [[1.06,3.6],[-1.06,3.6],[1.06,-3.0],[-1.06,-3.0]]){ const pv=new THREE.Group(); pv.position.set(wx,0.56,wz); root.add(pv); const w=new THREE.Mesh(wg,tDark); w.castShadow=true; pv.add(w); wheels.push(w); if(wz>0) steer.push(pv); }
    const brake=[], rev=[], sigL=[], sigR=[]; for(const sd of [1,-1]){ brake.push(glowLamp(g,sd*0.72,1.0,-4.68,0xff2a1a,0xff3018,0.3,0.18,1.2)); rev.push(glowLamp(g,sd*0.4,1.0,-4.68,0xf4f6ff,0xfff6e8,0.18,0.14,1.0)); }
    const head=new THREE.Group(); g.add(head); for(const sd of [1,-1]){ const l=glowLamp(head,sd*0.8,1.15,4.74,0xfffbea,0xfff3cf,0.3,0.18,1.3); l.children[1].position.z=0.2; l.visible=true; }
    const bm2=new THREE.Mesh(NPC_BEAM_GEO,NPC_BEAM_MAT); bm2.rotation.x=-Math.PI/2; bm2.position.set(0,0.065,7.4); head.add(bm2); head.visible=false;
    for(const [sd,arr] of [[1,sigL],[-1,sigR]]){ const f=glowLamp(g,sd*1.05,1.15,4.72,0xffc23a,0xffb43a,0.2,0.13,1.05); f.children[1].position.z=0.2; arr.push(f); arr.push(glowLamp(g,sd*1.05,1.0,-4.68,0xffc23a,0xffb43a,0.2,0.13,1.05)); }
    return {g:root,body:g,wheels,brake,steer,rev,head,sigL,sigR}; }
  // ---- jeepney: chrome hood with horse ornaments, big chrome bumper & grille, painted body with stripes, open sides,
  //      long flat roof with the route board, open back with a step, benches facing each other, mirrors & antennas ----
  const JCHROME=new THREE.MeshPhongMaterial({color:0xd8dde4,shininess:110,specular:0xffffff}), JSEAT=new THREE.MeshLambertMaterial({color:0x7a2e2a});
  function routeTex(a,b){ const c=document.createElement("canvas"); c.width=256; c.height=48; const x=c.getContext("2d"); x.fillStyle="#fdf4dc"; x.fillRect(0,0,256,48); x.strokeStyle="#d23b31"; x.lineWidth=4; x.strokeRect(3,3,250,42);
    x.fillStyle="#1f2229"; x.font="800 24px Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText((a+" · "+b).toUpperCase(),128,26); const t=new THREE.CanvasTexture(c); t.ownedByNpc=true; return t; }
  function jeepBody(g,paint,route){ const P=paint, RD=0xd23b31, YL=0xf2c23e, BL=0x2f6bd1;
    box(g,1.9,0.3,6.6,0,0.62,0,tDark);                                                                   // chassis
    box(g,1.65,0.72,1.45,0,1.12,2.62,JCHROME); box(g,1.5,0.06,1.3,0,1.5,2.62,JCHROME);                    // stainless hood
    for(const sd of [1,-1]){ box(g,0.34,0.55,1.25,sd*0.95,0.98,2.55,P); box(g,0.36,0.08,1.3,sd*0.95,1.27,2.55,JCHROME); }   // fenders
    box(g,1.45,0.62,0.08,0,1.12,3.35,JCHROME); for(let i=-3;i<=3;i++) box(g,0.05,0.5,0.03,i*0.18,1.12,3.4,tDark);           // grille + slats
    box(g,2.15,0.26,0.26,0,0.66,3.5,JCHROME); for(const sd of [1,-1]) box(g,0.08,0.55,0.08,sd*0.75,0.95,3.55,JCHROME);      // bumper + bull bar
    for(const sd of [1,-1]){ const hz=new THREE.Group(); hz.position.set(sd*0.32,1.55,3.05); g.add(hz);                  // the chrome horses
      box(hz,0.1,0.16,0.34,0,0.08,0,JCHROME); const nk=box(hz,0.08,0.22,0.1,0,0.24,0.13,JCHROME); nk.rotation.x=-0.35; box(hz,0.08,0.09,0.18,0,0.36,0.22,JCHROME);
      for(const z of [-0.12,0.12]) box(hz,0.05,0.14,0.05,0,-0.06,z,JCHROME); }
    for(const sd of [1,-1]) for(const k of [0.5,0.78]){ const l=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.06,14),MC(0xfffbe8)); l.rotation.x=Math.PI/2; l.position.set(sd*k,1.2,3.4); g.add(l); }
    box(g,1.85,0.62,0.06,0,1.92,1.86,tGlass); box(g,0.06,0.62,0.08,0,1.92,1.87,JCHROME);                 // split windshield
    box(g,2.0,0.72,5.1,0,1.1,-0.73,P);                                                                    // passenger body
    for(const [y,c] of [[0.92,RD],[1.04,YL],[1.16,BL],[1.3,RD]]) for(const sd of [1,-1]) box(g,0.03,0.07,5.0,sd*1.012,y,-0.73,c);   // stripes
    for(const sd of [1,-1]){ box(g,0.04,0.06,6.6,sd*1.02,1.47,-0.45,JCHROME);                           // window sill
      for(let i=0;i<7;i++) box(g,0.06,0.72,0.06,sd*0.98,1.83,1.75-i*0.82,JCHROME);                        // open-window pillars
      const mi=box(g,0.04,0.5,0.04,sd*1.18,1.75,2.05,JCHROME); mi.rotation.z=sd*0.4; box(g,0.08,0.22,0.16,sd*1.3,1.98,2.05,tDark);   // mirrors
      const an=box(g,0.025,1.3,0.025,sd*0.95,2.95,1.9,JCHROME); an.rotation.x=0.18; box(g,0.04,0.12,0.22,sd*0.95,3.55,1.75,sd>0?RD:YL); }   // antennas + flags
    box(g,2.16,0.12,6.75,0,2.26,-0.42,P); box(g,2.2,0.05,6.8,0,2.33,-0.42,JCHROME);                      // long roof
    for(const sd of [1,-1]) box(g,0.04,0.08,6.4,sd*0.9,2.42,-0.45,JCHROME);                               // roof rails
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,0.3),new THREE.MeshBasicMaterial({map:routeTex(route[0],route[1])})); sign.position.set(0,2.08,2.98); g.add(sign);   // route board under the visor
    box(g,1.8,0.06,0.4,0,2.24,2.85,P);
    for(const sd of [1,-1]){ box(g,0.55,0.72,0.06,sd*0.73,1.1,-3.28,P); box(g,0.04,0.95,0.04,sd*0.45,1.75,-3.3,JCHROME); }   // open back + grab bars
    box(g,1.0,0.07,0.45,0,0.48,-3.5,JCHROME); box(g,1.98,0.08,0.06,0,1.47,-3.3,JCHROME);                // step + rear rail
    for(const sd of [1,-1]){ box(g,0.42,0.12,4.7,sd*0.72,1.28,-0.8,JSEAT); box(g,0.08,0.38,4.7,sd*0.95,1.55,-0.8,JSEAT); }   // facing benches
    return {sign}; }
  function jeepNPC(){ const root=new THREE.Group(), g=new THREE.Group(); root.add(g);
    const paint=MC(pick([0xd23b31,0x2f6bd1,0x3f7d55,0xe0702a,0x7a5bd1,0xeceee9,0xf2c23e])), names=[pick(STATIONS_PH),pick(STATIONS_PH)];
    jeepBody(g,paint,names);
    for(let i=0;i<10;i++) for(const sd of [1,-1]) if(Math.random()<0.5){ const b=new THREE.Group(); b.position.set(sd*0.66,1.34,1.25-i*0.44); g.add(b); box(b,0.3,0.42,0.22,0,0.21,0,pick(SHIRT)); const h=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,6),MC(pick(SKIN))); h.position.y=0.55; b.add(h); }   // riders
    const wg=new THREE.CylinderGeometry(0.46,0.46,0.36,14); wg.rotateZ(Math.PI/2); const wheels=[], steer=[];
    for(const [wx,wz] of [[0.88,2.45],[-0.88,2.45],[0.88,-2.2],[-0.88,-2.2]]){ const pv=new THREE.Group(); pv.position.set(wx,0.46,wz); root.add(pv); const w=new THREE.Mesh(wg,tDark); w.castShadow=true; pv.add(w); wheels.push(w); if(wz>0) steer.push(pv); }
    const brake=[], rev=[], sigL=[], sigR=[]; for(const sd of [1,-1]){ brake.push(glowLamp(g,sd*0.85,1.0,-3.34,0xff2a1a,0xff3018,0.24,0.14,1.1)); rev.push(glowLamp(g,sd*0.6,1.0,-3.34,0xf4f6ff,0xfff6e8,0.16,0.12,0.9)); }
    const head=new THREE.Group(); g.add(head); for(const sd of [1,-1]){ const l=glowLamp(head,sd*0.64,1.2,3.44,0xfffbea,0xfff3cf,0.3,0.15,1.3); l.children[1].position.z=0.2; l.visible=true; }
    const bm2=new THREE.Mesh(NPC_BEAM_GEO,NPC_BEAM_MAT); bm2.rotation.x=-Math.PI/2; bm2.position.set(0,0.065,6.1); head.add(bm2); head.visible=false;
    for(const [sd,arr] of [[1,sigL],[-1,sigR]]){ const f=glowLamp(g,sd*0.98,1.0,3.3,0xffc23a,0xffb43a,0.16,0.12,1.0); f.children[1].position.z=0.2; arr.push(f); arr.push(glowLamp(g,sd*0.95,1.2,-3.34,0xffc23a,0xffb43a,0.16,0.12,1.0)); }
    return {g:root,body:g,wheels,brake,steer,rev,head,sigL,sigR}; }
  const STATIONS_PH=["Cubao","Quiapo","Divisoria","Monumento","Baclaran","Lawton","Recto","España","Kalentong","Pasay","Alabang","Fairview","Marikina","Pateros","Taft","Sta. Mesa","Novaliches","Crossing"];
  function npcModel(type){
    if(type==="moto"||type==="bike") return twoWheeler(type);
    if(type==="jeep") return jeepNPC();
    if(type==="bus") return busNPC();
    const root=new THREE.Group(), g=new THREE.Group(), bm=new THREE.MeshLambertMaterial({color:pick(PARKCOLS)}), wheels=[], brake=[], steer=[];
    root.add(g);                                                         // g = body (tilts); wheels stay on root
    const wg=new THREE.CylinderGeometry(0.44,0.44,0.4,12); wg.rotateZ(Math.PI/2);
    const addW=(hl,hr=hl)=>{ for(const [wx,wz] of [[0.92,hl],[-0.92,hl],[0.92,-hr],[-0.92,-hr]]){
      const pv=new THREE.Group(); pv.position.set(wx,0.44,wz); root.add(pv);
      const w=new THREE.Mesh(wg,tDark); w.castShadow=true; pv.add(w); wheels.push(w); if(wz>0) steer.push(pv); } };
    const rev=[];
    const addBrake=(rz,y)=>{ for(const sd of [1,-1]){
      brake.push(glowLamp(g,sd*0.72,y,rz,0xff2a1a,0xff3018,0.36,0.18,1.15));
      rev.push(glowLamp(g,sd*0.36,y,rz,0xf4f6ff,0xfff6e8,0.22,0.15,1.0)); } };
    // detailed little cars: shaped body, raked glass, bumpers, grille, lamp housings, mirrors, door seams, plates, hubcaps
    const M=new Merger(), DK=0x23262d, CH=0xb9bec6, PL=0xf2f2ea, TL=0x9a2a22, HLc=0xe9ecef, wR={van:0.42,pickup:0.44}[type]||0.38;
    if(type!=="truck"){ wg.dispose(); }
    const wgT=new THREE.CylinderGeometry(wR,wR,0.34,14); wgT.rotateZ(Math.PI/2); const wgH=new THREE.CylinderGeometry(wR*0.58,wR*0.58,0.36,12); wgH.rotateZ(Math.PI/2);
    const addW2=(hl,hr=hl,tw=0.9)=>{ for(const [wx,wz] of [[tw,hl],[-tw,hl],[tw,-hr],[-tw,-hr]]){ const pv=new THREE.Group(); pv.position.set(wx,wR,wz); root.add(pv);
        const w=new THREE.Group(); const t=new THREE.Mesh(wgT,tDark); t.castShadow=true; w.add(t); const hb=new THREE.Mesh(wgH,matOf(CH)); w.add(hb);
        pv.add(w); wheels.push(w); if(wz>0) steer.push(pv); } };
    const common=(L,W,yB,fzz,rzz,yH)=>{ // bumpers, grille, plates, lamp housings, mirrors, door seams, arches
      M.box(W+0.04,0.24,0.22,0,yB,fzz,DK).box(W+0.04,0.24,0.22,0,yB,rzz,DK).box(W*0.5,0.16,0.04,0,yH-0.06,fzz+0.02,DK);
      M.box(0.42,0.12,0.02,0,yB,fzz+0.12,PL).box(0.42,0.12,0.02,0,yB+0.02,rzz-0.12,PL);
      for(const sd of [1,-1]){ M.box(0.36,0.17,0.06,sd*W*0.33,yH,fzz-0.08,HLc).box(0.34,0.16,0.06,sd*W*0.37,yH,rzz+0.08,TL);
        M.box(0.03,0.5,0.03,sd*(W/2+0.005),yB+0.32,0.15,DK).box(0.03,0.04,L*0.62,sd*(W/2+0.005),yB+0.12,0,DK); } };
    if(type==="van"){ const L=4.4, W=2.0;
      M.box(W,1.15,L,0,0.95,0,bm).box(W-0.04,0.75,L-0.5,0,1.9,-0.2,bm).box(W-0.1,0.6,0.5,0,1.65,1.97,bm,-0.45);                 // body, upper, sloped nose
      M.box(W-0.16,0.62,0.06,0,1.72,2.14,tGlass,-0.45); for(const sd of [1,-1]){ M.box(0.06,0.55,2.9,sd*(W/2+0.01),1.82,-0.35,tGlass).box(0.07,0.6,0.08,sd*(W/2+0.02),1.82,0.6,bm).box(0.07,0.6,0.08,sd*(W/2+0.02),1.82,-1.2,bm);
        M.box(0.2,0.12,0.14,sd*1.12,1.5,1.7,DK).box(0.02,0.9,0.02,sd*(W/2+0.012),1.25,-0.2,DK); }
      M.box(W-0.3,0.55,0.06,0,1.8,-2.22,tGlass).box(1.4,0.06,2.2,0,2.3,-0.4,DK);                                                  // rear window, roof rack
      common(L,W,0.5,2.2,-2.2,0.85); M.build(g); addW2(1.5,1.5,0.9); addBrake(-2.22,0.7); }
    else if(type==="pickup"){ const W=2.0;
      M.box(W,0.6,4.0,0,0.78,-0.05,bm).box(W-0.06,0.7,1.6,0,1.42,0.55,bm).box(W-0.1,0.12,1.2,0,1.12,1.5,bm,0.05);                // body, cab, hood
      M.box(W-0.16,0.55,0.06,0,1.45,1.36,tGlass,-0.42).box(W-0.2,0.45,0.06,0,1.45,-0.26,tGlass); for(const sd of [1,-1]) M.box(0.06,0.45,1.15,sd*(W/2-0.02),1.45,0.6,tGlass).box(0.2,0.12,0.14,sd*1.1,1.2,1.25,DK);
      M.box(W-0.2,0.08,1.95,0,1.1,-1.15,DK); for(const sd of [1,-1]) M.box(0.1,0.45,2.0,sd*(W/2-0.05),1.3,-1.15,bm); M.box(W-0.1,0.45,0.1,0,1.3,-2.08,bm);   // the bed
      common(4.0,W,0.5,1.97,-2.07,0.9); M.build(g); addW2(1.3,1.3,0.9); addBrake(-2.05,0.62); }
    else if(type==="hatch"){ const W=1.85;
      M.box(W,0.55,3.6,0,0.66,0,bm).box(W-0.1,0.12,0.9,0,0.95,1.25,bm,0.08).box(W-0.12,0.08,1.45,0,1.48,-0.2,bm);
      M.box(W-0.14,0.5,0.06,0,1.2,0.7,tGlass,-0.6).box(W-0.18,0.5,0.06,0,1.18,-1.05,tGlass,0.35); for(const sd of [1,-1]) M.box(0.06,0.42,1.5,sd*(W/2-0.05),1.2,-0.18,tGlass).box(0.07,0.46,0.08,sd*(W/2-0.04),1.2,-0.2,bm).box(0.18,0.1,0.12,sd*1.0,1.02,0.62,DK);
      common(3.6,W,0.46,1.82,-1.82,0.75); M.build(g); addW2(1.2,1.2,0.84); addBrake(-1.82,0.6); }
    else if(type==="sedan"||!["van","pickup","hatch","truck"].includes(type)){ const W=1.95;
      M.box(W,0.55,4.0,0,0.66,0,bm).box(W-0.1,0.12,1.1,0,0.96,1.4,bm,0.07).box(W-0.1,0.12,0.85,0,0.98,-1.55,bm,-0.05).box(W-0.16,0.08,1.55,0,1.52,-0.05,bm);
      M.box(W-0.18,0.52,0.06,0,1.24,0.9,tGlass,-0.62).box(W-0.2,0.48,0.06,0,1.24,-1.0,tGlass,0.55); for(const sd of [1,-1]) M.box(0.06,0.42,1.6,sd*(W/2-0.06),1.24,-0.05,tGlass).box(0.07,0.46,0.08,sd*(W/2-0.05),1.24,-0.05,bm).box(0.18,0.1,0.12,sd*1.05,1.05,0.78,DK);
      common(4.0,W,0.48,2.02,-2.02,0.76); M.build(g); addW2(1.3,1.3,0.9); addBrake(-2.02,0.6); }
    if(type==="truck"){ // closed-van truck: cab-over cab up front, tall aluminium box behind
      box(g,1.8,0.28,5.4,0,0.72,0,tDark); box(g,2.1,1.85,1.4,0,1.62,2.05,bm); box(g,1.9,0.72,0.1,0,2.02,2.76,tGlass);
      box(g,0.1,0.6,0.75,1.06,2.02,2.25,tGlass); box(g,0.1,0.6,0.75,-1.06,2.02,2.25,tGlass); box(g,1.6,0.3,0.08,0,1.05,2.76,tDark); box(g,2.12,0.22,0.2,0,0.68,2.8,tDark);
      box(g,2.2,2.45,4.05,0,2.0,-0.75,VANBOX); box(g,2.24,0.14,4.09,0,0.82,-0.75,tDark); box(g,0.05,2.3,0.05,0,2.0,-2.79,tDark); box(g,2.0,0.2,0.15,0,0.62,-2.85,tDark);
      addW(1.95,1.5); addBrake(-2.8,0.72); }

    const fz={van:2.24,pickup:1.87,hatch:1.82,truck:2.8}[type]||2.02, fy={van:0.75,truck:1.05}[type]||0.68, head=new THREE.Group(); g.add(head);
    for(const sd of [1,-1]){ const l=glowLamp(head,sd*0.64,fy,fz,0xfffbea,0xfff3cf,0.3,0.15,1.3); l.children[1].position.z=0.2; l.visible=true; }
    const bm2=new THREE.Mesh(NPC_BEAM_GEO,NPC_BEAM_MAT); bm2.rotation.x=-Math.PI/2; bm2.position.set(0,0.065,fz+2.6); head.add(bm2); head.visible=false;
    const rzB={van:-2.22,pickup:-2.05,hatch:-1.82,truck:-2.82}[type]||-2.02, yB={van:0.82,truck:0.9}[type]||0.74, sigL=[], sigR=[];
    for(const [sd,arr] of [[1,sigL],[-1,sigR]]){ const fl=glowLamp(g,sd*0.88,fy,fz-0.02,0xffc23a,0xffb43a,0.2,0.13,1.05); fl.children[1].position.z=0.2; arr.push(fl);
      arr.push(glowLamp(g,sd*0.88,yB,rzB,0xffc23a,0xffb43a,0.2,0.13,1.05)); }
    return {g:root,body:g,wheels,brake,steer,rev,head,sigL,sigR};
  }
  // grid-driving AI: cars keep to the right lane, turn at junctions, and circulate roundabouts
  const LANE=1.5, LEAD=7, STOPGAP=1.4; let npcSeq=0;

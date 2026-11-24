  // ---- path planner (unit-tested): Dubins approach + final move into the bay ----
  const TAU=Math.PI*2, mod2pi=a=>{ a%=TAU; return a<0?a+TAU:a; };
  function dubins(a,b,R){ // shortest forward paths a→b with turning radius R; segments [curv(+1 L,-1 R,0 S), metres]
    const du=b.z-a.z, dv=b.x-a.x, d=Math.hypot(du,dv)/R, th=mod2pi(Math.atan2(dv,du));
    const al=mod2pi(a.h-th), be=mod2pi(b.h-th), sa=Math.sin(al), sb=Math.sin(be), ca=Math.cos(al), cb=Math.cos(be), cab=Math.cos(al-be);
    const out=[]; const push=(w,t,p,q)=>{ if([t,p,q].every(isFinite)) out.push({segs:[[w[0],t*R],[w[1],p*R],[w[2],q*R]],len:(t+p+q)*R}); };
    let p2,tmp,t,p;
    p2=2+d*d-2*cab+2*d*(sa-sb); if(p2>=0){ tmp=Math.atan2(cb-ca,d+sa-sb); push([1,0,1],mod2pi(-al+tmp),Math.sqrt(p2),mod2pi(be-tmp)); }
    p2=2+d*d-2*cab+2*d*(sb-sa); if(p2>=0){ tmp=Math.atan2(ca-cb,d-sa+sb); push([-1,0,-1],mod2pi(al-tmp),Math.sqrt(p2),mod2pi(-be+tmp)); }
    p2=-2+d*d+2*cab+2*d*(sa+sb); if(p2>=0){ p=Math.sqrt(p2); tmp=Math.atan2(-ca-cb,d+sa+sb)-Math.atan2(-2,p); push([1,0,-1],mod2pi(-al+tmp),p,mod2pi(-mod2pi(be)+tmp)); }
    p2=d*d-2+2*cab-2*d*(sa+sb); if(p2>=0){ p=Math.sqrt(p2); tmp=Math.atan2(ca+cb,d-sa-sb)-Math.atan2(2,p); push([-1,0,1],mod2pi(al-tmp),p,mod2pi(be-tmp)); }
    tmp=(6-d*d+2*cab+2*d*(sa-sb))/8; if(Math.abs(tmp)<=1){ p=mod2pi(TAU-Math.acos(tmp)); t=mod2pi(al-Math.atan2(ca-cb,d-sa+sb)+mod2pi(p/2)); push([-1,1,-1],t,p,mod2pi(al-be-t+mod2pi(p))); }
    tmp=(6-d*d+2*cab+2*d*(-sa+sb))/8; if(Math.abs(tmp)<=1){ p=mod2pi(TAU-Math.acos(tmp)); t=mod2pi(-al-Math.atan2(ca-cb,d+sa-sb)+p/2); push([1,-1,1],t,p,mod2pi(mod2pi(be)-al-t+mod2pi(p))); }
    return out.sort((x,y)=>x.len-y.len);
  }
  function sampleSegs(start,segs,R,dir,ds,out){ // samples {x,z,h,dir,k}; k = change of heading per metre travelled
    let x=start.x, z=start.z, th=dir>0?start.h:start.h+Math.PI;
    out=out||[]; out.push({x,z,h:dir>0?th:th-Math.PI,dir,k:0});
    for(const [c,L] of segs){ if(L<1e-4) continue;
      const n=Math.max(1,Math.ceil(L/ds)), st=L/n, k=c/R;
      for(let i=0;i<n;i++){
        if(c===0){ x+=Math.sin(th)*st; z+=Math.cos(th)*st; }
        else { const th2=th+k*st, r=1/k; x+=r*(Math.cos(th)-Math.cos(th2)); z+=r*(Math.sin(th2)-Math.sin(th)); th=th2; }
        out.push({x,z,h:dir>0?th:th-Math.PI,dir,k:c===0?0:k});
      }
    }
    return out;
  }
  function parallelPlan(C,an,R,d){ // pull up alongside & ahead of the bay, then reverse in along an S of two arcs
    const phi=Math.acos(1-d/(2*R)), L=2*R*Math.sin(phi), fx=Math.sin(C.h), fz=Math.cos(C.h);
    const S={x:C.x+fx*L+an[0]*d, z:C.z+fz*L+an[1]*d, h:C.h}, thT=C.h+Math.PI, leftT=[Math.cos(thT),-Math.sin(thT)];
    const s1=Math.sign(leftT[0]*(-an[0])+leftT[1]*(-an[1]))||1;
    return {S, segs:[[s1,phi*R],[-s1,phi*R]], len:2*phi*R};
  }

  // ---- collision checks for a planned pose (the player's box vs nearby circles / boxes / parked cars) ----
  function obbOverlap(ax,az,a1x,a1z,a2x,a2z,ahx,ahz, bx,bz,b1x,b1z,b2x,b2z,bhx,bhz){
    const dx=bx-ax, dz=bz-az;
    for(const [nx,nz] of [[a1x,a1z],[a2x,a2z],[b1x,b1z],[b2x,b2z]]){
      const pa=ahx*Math.abs(nx*a1x+nz*a1z)+ahz*Math.abs(nx*a2x+nz*a2z), pb=bhx*Math.abs(nx*b1x+nz*b1z)+bhz*Math.abs(nx*b2x+nz*b2z);
      if(Math.abs(dx*nx+dz*nz)>=pa+pb) return false;
    }
    return true;
  }
  let apPedObs=false;
  function gatherObs(x0,z0,x1,z1){ const o={circ:[],box:[],obb:[]};
    if(apPedObs) for(const q of peds) if(q.x>x0-6&&q.x<x1+6&&q.z>z0-6&&q.z<z1+6) o.circ.push({x:q.x,z:q.z,r:0.8});   // replanning round people
    for(let cx=Math.floor((x0-6)/CHUNK);cx<=Math.floor((x1+6)/CHUNK);cx++) for(let cz=Math.floor((z0-6)/CHUNK);cz<=Math.floor((z1+6)/CHUNK);cz++){
      const r=chunks.get(cx+","+cz); if(!r) continue; o.circ.push(...r.circles); o.box.push(...r.boxes); o.obb.push(...r.obbs); }
    return o; }
  function poseHit(x,z,h,obs){
    const hw=CAR_HW-0.08, hl=CAR_HL-0.08, a1x=Math.cos(h), a1z=-Math.sin(h), a2x=Math.sin(h), a2z=Math.cos(h);
    for(const o of obs.circ){ const dx=o.x-x, dz=o.z-z, lx=dx*a1x+dz*a1z, lz=dx*a2x+dz*a2z, qx=lx-clamp(lx,-hw,hw), qz=lz-clamp(lz,-hl,hl); if(qx*qx+qz*qz<o.r*o.r) return true; }
    for(const b of obs.box) if(obbOverlap(x,z,a1x,a1z,a2x,a2z,hw,hl,(b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2,1,0,0,1,(b.maxX-b.minX)/2,(b.maxZ-b.minZ)/2)) return true;
    for(const o of obs.obb) if(obbOverlap(x,z,a1x,a1z,a2x,a2z,hw,hl,o.x,o.z,o.c,-o.s,o.s,o.c,o.hx,o.hz)) return true;
    return false;
  }

  // ---- plan a route into a bay ----
  // finishing moves for each parking mode: "nose" (drive in), "reverse" (back in), "parallel" (S-reverse then centre)
  let AP_R=4.6; const AP_DS=0.1;
  function withPlayerR(fn){ const o=AP_R; AP_R=currentCar==="moto"?2.1:currentCar==="bus"?7.5:currentCar==="jeep"||currentCar==="garbage"?6:4.6; try{ return fn(); } finally{ AP_R=o; } }   // a motorcycle turns on a dime
  function buildFins(slot,mode){
    const C={x:slot.x,z:slot.z,h:slot.h}, fins=[];
    if(mode==="parallel"){
      for(const flip of [0,1]) for(const back of [0,0.8,1.1,1.4]) for(const [R,d] of [[4.6,3.2],[5.2,3.0],[4.6,2.7],[6,2.9],[4.6,3.7],[5.6,3.5],[4.6,2.4]]){
        const h=C.h+flip*Math.PI, Cb={x:C.x-Math.sin(h)*back, z:C.z-Math.cos(h)*back, h}, P=parallelPlan(Cb,slot.an,R,d);
        const parts=[{from:P.S,segs:P.segs,R,dir:-1}]; if(back) parts.push({from:Cb,segs:[[0,back]],R,dir:1});
        fins.push({S:P.S,parts,len:P.len+back*2}); }
    } else {
      const fx=Math.sin(C.h), fz=Math.cos(C.h);
      // a) swing in from the aisle: nose-in = turn from the aisle straight into the bay;
      //    reverse-in = drive just past the bay, then back in along a curve (how people actually do it)
      for(const phi of [Math.PI/2, Math.PI/3, 2*Math.PI/3]) for(const side of [1,-1]) for(const Ls2 of [2,3.2]) for(const R of [4.6,5.6]){
        const out = mode==="nose"
          ? sampleSegs({x:C.x,z:C.z,h:C.h},[[0,Ls2],[side,R*phi]],R,-1,AP_DS)          // reversing out of the bay…
          : sampleSegs({x:C.x,z:C.z,h:C.h+Math.PI},[[0,Ls2],[side,R*phi]],R,1,AP_DS);  // …or driving out nose-first
        const pts=out.reverse().map(q=>({x:q.x,z:q.z,h:q.h,dir:mode==="nose"?1:-1,k:-q.k}));   // …played backwards = the way in
        fins.push({S:{x:pts[0].x,z:pts[0].z,h:pts[0].h},parts:[{pts}],len:Ls2+R*phi+(mode==="nose"?0:2)}); }
      // b) straight in from directly in front of the bay
      for(const Ls of (slot.kind==="angled"?[6.5,5,8]:[5.5,4.5,7])){
        const S={x:C.x-fx*Ls, z:C.z-fz*Ls, h: mode==="nose"?C.h:C.h+Math.PI};
        fins.push({S,parts:[{from:S,segs:[[0,Ls]],R:AP_R,dir:mode==="nose"?1:-1}],len:Ls+4}); }
    }
    return fins;
  }
  function partPts(pt,out){ if(pt.pts){ out.push(...pt.pts); return out; } return sampleSegs(pt.from,pt.segs,pt.R,pt.dir,AP_DS,out); }
  function longestReverse(P){ let best=0, run=0; for(let i=1;i<P.length;i++){ if(P[i].dir<0){ run+=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z); best=Math.max(best,run); } else run=0; } return best; }
  const MAX_REVERSE=15;
  function pathClear(pts,obs,skip){ let run=0; for(let i=0;i<pts.length;i+=2){ if(i) run+=Math.hypot(pts[i].x-pts[i-2].x,pts[i].z-pts[i-2].z); if(run<skip) continue; if(poseHit(pts[i].x,pts[i].z,pts[i].h,obs)) return false; } return true; }
  function reversedDubins(from,to,segs){ // drive BACKWARDS from 'from' to 'to' along the time-reverse of a forward path to→from
    const f=sampleSegs(to,segs,AP_R,1,AP_DS); return f.reverse().map(q=>({x:q.x,z:q.z,h:q.h,dir:-1,k:-q.k})); }
  // tiny binary heap for the search
  function Heap(){ this.a=[]; }
  Heap.prototype.push=function(v,f){ const a=this.a; a.push([f,v]); let i=a.length-1; while(i>0){ const p=(i-1)>>1; if(a[p][0]<=a[i][0]) break; [a[p],a[i]]=[a[i],a[p]]; i=p; } };
  Heap.prototype.pop=function(){ const a=this.a, top=a[0], last=a.pop(); if(a.length){ a[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i; if(l<a.length&&a[l][0]<a[m][0]) m=l; if(r<a.length&&a[r][0]<a[m][0]) m=r; if(m===i) break; [a[m],a[i]]=[a[i],a[m]]; i=m; } } return top[1]; };
  // forward+reverse search (hybrid A*): short arcs at 5 steering angles, both gears; regularly tries to connect straight to a finishing move
  function searchPlan(start,fins,obs,budget,shuffle){
    const STEP=1.4, SUB=4, CELL=0.5, HB=24, prims=[];
    for(const dir of [1,-1]) for(const c of [-1,-0.5,0,0.5,1]) prims.push({dir,c});
    const key=(x,z,h)=>Math.floor(x/CELL)+","+Math.floor(z/CELL)+","+(Math.round(mod2pi(h)/(TAU/HB))%HB);
    const hEst=(x,z)=>{ let m=1e9; for(const f of fins) m=Math.min(m,Math.hypot(f.S.x-x,f.S.z-z)); return m; };
    const hDrive=(x,z,h)=>{ let bf=null, m=1e9; for(const f of fins){ const d=Math.hypot(f.S.x-x,f.S.z-z); if(d<m){ m=d; bf=f; } }   // forward-driving distance to the nearest finish
      const c=dubins({x,z,h},bf.S,AP_R)[0]; return c?c.len:m; };
    const connect=(n)=>{ const near=fins.map(f=>({f,d:Math.hypot(f.S.x-n.x,f.S.z-n.z)})).filter(o=>o.d<26).sort((a,b)=>a.d-b.d).slice(0,6);
      for(const {f} of near){
        for(const c of dubins(n,f.S,AP_R).slice(0,2)){ const pts=sampleSegs(n,c.segs,AP_R,1,AP_DS); if(pathClear(pts,obs,0)) return {pts,f}; }
        if(n.d<9) for(const c of dubins(f.S,n,AP_R).slice(0,2)){ if(c.len>6) continue; const pts=reversedDubins(n,f.S,c.segs); if(pathClear(pts,obs,0)) return {pts,f}; } }   // only a short back-up
      return null; };
    const open=new Heap(), closed=new Set(), root={x:start.x,z:start.z,h:start.h,g:0,d:0,parent:null,dir:0,c:0,seg:null};
    open.push(root,hDrive(root.x,root.z,root.h));
    const t0=performance.now();
    for(let it=0; open.a.length && it<5000; ){
      if((it&15)===0 && performance.now()-t0>(budget||250)) break;                 // never stall the game: give up after ~¼ s
      const n=open.pop(), k=key(n.x,n.z,n.h); if(closed.has(k)) continue; closed.add(k); it++;
      if(it%4===1 || (hEst(n.x,n.z)<10 && it%2===0)){ const r=connect(n); if(r){              // stitch: start → moves → connection → finish
        const chain=[]; for(let q=n;q&&q.seg;q=q.parent) chain.unshift(q.seg);
        const firstDir=chain.length?chain[0][0].dir:r.pts[0].dir, out=[{x:start.x,z:start.z,h:start.h,dir:firstDir,k:0}];
        for(const sg of chain) out.push(...sg); out.push(...r.pts);
        for(const pt of r.f.parts) partPts(pt,out); if(longestReverse(out)<=MAX_REVERSE){ out.fin=r.f; return out; } } }   // no long backwards stretches
      const mayReverse = shuffle ? n.d<10 : (n.d<9 && !(n.dir>0 && n.d>2));   // reverse only while getting out / turning round at the start
      for(const pr of prims){
        if(pr.dir<0 && !mayReverse) continue;
        let x=n.x, z=n.z, th=pr.dir>0?n.h:n.h+Math.PI; const kc=pr.c/AP_R, seg=[];
        for(let i=1;i<=SUB;i++){ const st=STEP/SUB; if(kc===0){ x+=Math.sin(th)*st; z+=Math.cos(th)*st; } else { const th2=th+kc*st, r=1/kc; x+=r*(Math.cos(th)-Math.cos(th2)); z+=r*(Math.sin(th2)-Math.sin(th)); th=th2; }
          seg.push({x,z,h:pr.dir>0?th:th-Math.PI,dir:pr.dir,k:kc}); }
        const e=seg[SUB-1];
        if(n.g>0.9 && (poseHit(seg[1].x,seg[1].z,seg[1].h,obs) || poseHit(e.x,e.z,e.h,obs))) continue;   // (the first metre may brush what you're parked beside)
        if(closed.has(key(e.x,e.z,e.h))) continue;
        const g=n.g+STEP*(pr.dir<0?2.5:1)+(n.dir&&pr.dir!==n.dir?4:0)+Math.abs(pr.c-n.c)*0.7;
        open.push({x:e.x,z:e.z,h:e.h,g,d:n.d+STEP,parent:n,dir:pr.dir,c:pr.c,seg}, g+hDrive(e.x,e.z,e.h)*1.2);
      }
    }
    return null;
  }

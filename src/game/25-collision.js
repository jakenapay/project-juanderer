  // ---- loop ----
  const Y=new THREE.Vector3(0,1,0), clock=new THREE.Clock();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
  addEventListener("resize",resize);

  // --- the player car is a real oriented rectangle; these push it out of each obstacle shape exactly ---
  // player local axes (ax = across the car, az = along heading)
  function pAxes(){ return [Math.cos(heading),-Math.sin(heading), Math.sin(heading),Math.cos(heading)]; }
  function resolveOBB(bx,bz,bxx,bxz,bzx,bzz,bhx,bhz){ // separating-axis push of the player box out of box B
    const [axx,axz,azx,azz]=pAxes();
    const dcx=bx-pos.x, dcz=bz-pos.z, axes=[[axx,axz],[azx,azz],[bxx,bxz],[bzx,bzz]];
    let minO=1e9, nX=0,nZ=0;
    for(const [nx,nz] of axes){
      const pa=CAR_HW*Math.abs(nx*axx+nz*axz)+CAR_HL*Math.abs(nx*azx+nz*azz);
      const pb=bhx*Math.abs(nx*bxx+nz*bxz)+bhz*Math.abs(nx*bzx+nz*bzz);
      const d=dcx*nx+dcz*nz, o=pa+pb-Math.abs(d);
      if(o<=0) return false;                                  // a gap on this axis → no collision
      if(o<minO){ minO=o; nX=d>0?-nx:nx; nZ=d>0?-nz:nz; }      // push along least-overlap axis, away from B
    }
    pos.x+=nX*minO; pos.z+=nZ*minO; return true;
  }
  function resolveCircle(cx,cz,r){ // push the player box out of a circle (tree/rock)
    const [axx,axz,azx,azz]=pAxes();
    const dcx=cx-pos.x, dcz=cz-pos.z, lx=dcx*axx+dcz*axz, lz=dcx*azx+dcz*azz; // circle centre in car-local
    const clx=clamp(lx,-CAR_HW,CAR_HW), clz=clamp(lz,-CAR_HL,CAR_HL), dlx=lx-clx, dlz=lz-clz, dist=Math.hypot(dlx,dlz);
    if(dist>r) return false;
    if(dist>1e-4){ const pen=r-dist, nx=dlx/dist, nz=dlz/dist;
      pos.x-=pen*(nx*axx+nz*azx); pos.z-=pen*(nx*axz+nz*azz);
    } else { const penX=CAR_HW-Math.abs(lx)+r, penZ=CAR_HL-Math.abs(lz)+r;
      if(penX<penZ){ const s=Math.sign(lx)||1; pos.x-=s*penX*axx; pos.z-=s*penX*axz; }
      else { const s=Math.sign(lz)||1; pos.x-=s*penZ*azx; pos.z-=s*penZ*azz; }
    }
    return true;
  }


  // =========================== PHOTO MODE ===========================
  const photo={on:false,tx:0,ty:1,tz:0,yaw:0,pitch:0.6,dist:22};
  if(TOUCH) document.getElementById("phTxt").textContent="Photo mode · drag to look around";   // no keys or scroll wheel on a phone
  function startPhoto(){ if(photo.on) return; photo.on=true; speed=0; vLat=0; Object.assign(photo,{tx:pos.x,ty:pos.y+1,tz:pos.z,yaw:camYaw,pitch:Math.atan2(camHeight,camDistEff),dist:Math.hypot(camHeight,camDistEff)});
    document.body.classList.add("photo"); document.getElementById("photoHint").hidden=false; }
  function endPhoto(){ if(!photo.on) return; photo.on=false; document.body.classList.remove("photo"); document.getElementById("photoHint").hidden=true; manualTimer=AUTO_DELAY; }
  // saving a picture: a plain download
  function savePicture(){ try{ renderer.render(scene,camera); const name=BRAND.id+"-"+Date.now()+".png";
      renderer.domElement.toBlob(blob=>{ if(!blob){ toast("Couldn't save the picture here"); return; }
        const url=URL.createObjectURL(blob), a=document.createElement("a"); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000); toast("Picture saved"); },"image/png");
    }catch(e){ toast("Couldn't save the picture here"); } }
  document.getElementById("phExit").addEventListener("click",endPhoto); document.getElementById("phShot").addEventListener("click",savePicture);
  addEventListener("keydown",e=>{ if(photo.on && e.code==="Enter") savePicture(); });
  let phLastY=0; addEventListener("pointerdown",e=>{ phLastY=e.clientY; });
  addEventListener("pointermove",e=>{ if(photo.on && dragging){ photo.yaw-=(e.movementX||0)*0.006; photo.pitch=Math.max(0.04,Math.min(1.48,photo.pitch+(e.clientY-phLastY)*0.005)); phLastY=e.clientY; } });
  dom.addEventListener("wheel",e=>{ if(photo.on) photo.dist=Math.max(3,Math.min(110,photo.dist*(1+e.deltaY*0.0012))); },{passive:true});
  function updatePhoto(dt){ const sp=(keys.ShiftLeft||keys.ShiftRight?24:9)*dt, fx=-Math.sin(photo.yaw), fz=-Math.cos(photo.yaw), rX=Math.cos(photo.yaw), rZ=-Math.sin(photo.yaw);
    const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0), r=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
    photo.tx+=(fx*f+rX*r)*sp; photo.tz+=(fz*f+rZ*r)*sp; photo.ty=Math.max(0.3,photo.ty+((keys.KeyR?1:0)-(keys.KeyF?1:0))*sp);
    if(keys.BracketLeft) photo.yaw+=1.2*dt; if(keys.BracketRight) photo.yaw-=1.2*dt;
    const cp=Math.cos(photo.pitch); camera.position.set(photo.tx+Math.sin(photo.yaw)*cp*photo.dist, photo.ty+Math.sin(photo.pitch)*photo.dist, photo.tz+Math.cos(photo.yaw)*cp*photo.dist);
    camera.lookAt(photo.tx,photo.ty,photo.tz); updateChunks(photo.tx,photo.tz); }


  // ---- pop-up messages ----
  const apToast=document.getElementById("apToast"); let toastT=0;
  function toast(msg){ apToast.textContent=msg; apToast.hidden=false; toastT=2.6; }
  function updateToast(dt){ if(toastT>0){ toastT-=dt; if(toastT<=0) apToast.hidden=true; } }

  // ---- bays near a point (NPC parking picks from these) ----
  function slotsNear(x,z,r){ const out=[]; for(let cx=Math.floor((x-r)/CHUNK);cx<=Math.floor((x+r)/CHUNK);cx++) for(let cz=Math.floor((z-r)/CHUNK);cz<=Math.floor((z+r)/CHUNK);cz++){ const rec=chunks.get(cx+","+cz); if(rec) out.push(...rec.slots); } return out; }

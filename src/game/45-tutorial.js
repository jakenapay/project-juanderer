  // ---- tutorial: on the first visit the first delivery is a guided one. A banner says what to do, the round clock waits,
  // and the bike is kept on track until it's done (or skipped). Then "Start!" begins the real 3:00 round ----
  const TUT_KEY=BK("tutorial_done");
  const tutBar=document.getElementById("tutBar"), tutMsg=document.getElementById("tutMsg"), tutSub=document.getElementById("tutSub"),
    tutSkip=document.getElementById("tutSkip"), tutGo=document.getElementById("tutGo");
  // AI-CONTEXT(tutorial-leash): an invisible leash rather than a scripted route. The allowed area is a circle round the current target
  // whose radius is the closest you have come so far plus TUT_LEASH metres, so it only ever shrinks as you get closer. City blocks are
  // a grid, so the road route never needs to head that far away. Past the edge the bike is put back where it last was inside and
  // stopped, and the banner says "This way!" (the guide arrow already points back). Nothing is scripted, so traffic can't make it stuck
  const TUT_LEASH=60, TUT_WARN=2.5;
  const tut={step:null,tgt:null,best:Infinity,safe:null,pulls:0,warnT:0,shown:""};
  let tutSeen=false; try{ tutSeen=!!localStorage.getItem(TUT_KEY); }catch(e){}
  const tutPax=()=>(job?job.type:BRAND.service==="passenger"?"taxi":"parcel")==="taxi";
  function tutText(){
    if(tut.warnT>0) return ["This way!","Turn around and follow the arrow."];
    const skip="Or press Skip tutorial to play right away.";
    if(tut.step==="pickup") return [tutPax()?"Ride to the passenger and pick them up.":"Go to "+BRAND.name+" and pick up the food.","Follow the arrow and stop at the glowing spot. "+skip];
    if(tut.step==="drop") return [tutPax()?"Now drop your passenger off.":"Now deliver it to the customer.","Follow the arrow and stop at the house. "+skip];
    return ["The faster you deliver, the more points you get (up to "+SCORE_MAX+").","You have "+fmtClock(ROUND_LEN)+" to score as many points as you can."];
  }
  function tutRender(){ const [m,s]=tutText(), key=tut.step+"|"+m; if(key===tut.shown) return; tut.shown=key;
    tutMsg.textContent=m; tutSub.textContent=s; tutBar.classList.toggle("warn",tut.warnT>0);
    const end=tut.step==="explain"; tutSkip.hidden=end; tutGo.hidden=!end; tutBar.hidden=false; if(end) tutGo.focus(); }
  function tutStep(s){ tut.step=s; tut.warnT=0; tut.shown=""; tutRender(); }
  // Skip and Start! both end it for good; the round clock (46-round.js) then starts on the next frame, with the score and the job log reset
  function tutFinish(){ tut.step=null; tut.tgt=null; tutBar.hidden=true; try{ localStorage.setItem(TUT_KEY,"1"); }catch(e){} }
  tutSkip.addEventListener("click",tutFinish); tutGo.addEventListener("click",tutFinish);
  // called from the main frame, after the bike has moved and the job has been updated
  function updateTutorial(dt){
    if(!tut.step) return;
    if(tut.step==="pickup" && job && job.stage==="drop") tutStep("drop");
    else if(tut.step==="drop" && (!job || job.stage==="pickup")){ autoT=Infinity; tutStep("explain"); }   // delivered: no next job until Start!
    const T=tut.step==="explain"?null:jobTarget();
    if(T!==tut.tgt){ tut.tgt=T; tut.best=T?Math.hypot(pos.x-T.x,pos.z-T.z):Infinity; tut.safe={x:pos.x,z:pos.z}; }
    if(T){ const d=Math.hypot(pos.x-T.x,pos.z-T.z);
      if(d<=tut.best+TUT_LEASH){ tut.best=Math.min(tut.best,d); tut.safe.x=pos.x; tut.safe.z=pos.z; }
      else { pos.x=tut.safe.x; pos.z=tut.safe.z; rx=pos.x-Math.sin(heading)*(WHEELBASE/2); rz=pos.z-Math.cos(heading)*(WHEELBASE/2);
        speed=0; vLat=0; gas=0; tut.pulls++; tut.warnT=TUT_WARN; } }
    if(tut.warnT>0) tut.warnT=Math.max(0,tut.warnT-dt);
    tutRender();
  }
  const tutSnap=()=>({step:tut.step,pulls:tut.pulls,limit:tut.tgt?Math.round((tut.best+TUT_LEASH)*10)/10:null,warn:tut.warnT>0,text:tutBar.hidden?"":tutMsg.textContent+" "+tutSub.textContent});
  if(!tutSeen) tutStep("pickup");

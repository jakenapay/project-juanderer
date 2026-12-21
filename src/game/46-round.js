  // ---- the round: 3:00 to score as many points as you can, then a "Time's up!" card with the best score ----
  // AI-CONTEXT(round): ?round=<seconds> (5..600) shortens the round, so the tests don't wait three minutes. Anything else is ignored
  const ROUND_LEN=(()=>{ const v=new URLSearchParams(location.search).get("round"); if(!v||!/^\d{1,3}$/.test(v)) return 180; const n=parseInt(v,10); return n>=5&&n<=600?n:180; })();
  const ROUND_KEY=BK("round_best");
  const rnd={on:false,over:false,free:false,left:ROUND_LEN,shown:""};
  const rtEl=document.getElementById("roundTimer"), reEl=document.getElementById("roundEnd"), reAgain=document.getElementById("reAgain"),
    reNo=document.getElementById("reNo"), rpEl=document.getElementById("roundPill");
  const fmtClock=s=>{ const t=Math.max(0,Math.ceil(s)); return Math.floor(t/60)+":"+String(t%60).padStart(2,"0"); };
  rtEl.textContent=fmtClock(ROUND_LEN);
  function roundBest(){ let b=0; try{ b=parseInt(localStorage.getItem(ROUND_KEY)||"0",10)||0; }catch(e){} return Math.max(0,b); }
  // a fresh round: the HUD points are the round's score, so they start from 0 again
  // the round log: one entry per delivery attempt, for the "Details" breakdown on the Time's up card. Times are on the round's own play clock,
  // so the splash and the guided first delivery don't count
  const rlog=[];
  function roundNow(){ return ROUND_LEN-Math.max(0,rnd.left); }
  function roundLog(j,sc){ rlog.push({n:rlog.length+1,label:String(j.label||j.name||"Delivery"),ok:!!sc,pts:sc?sc.pts:0,tier:sc?sc.label:"Not finished",
    took:Math.max(0,Math.round(roundNow()-(j.t0||0)))}); }
  const reDetBtn=document.getElementById("reDetBtn"), reDet=document.getElementById("reDet");
  function showDetails(open){ reDetBtn.setAttribute("aria-expanded",String(open)); reDet.hidden=!open; }
  reDetBtn.addEventListener("click",()=>showDetails(reDetBtn.getAttribute("aria-expanded")!=="true"));
  function renderLog(){ const tb=document.getElementById("reLog"); tb.textContent="";
    for(const e of rlog){ const tr=document.createElement("tr"); if(!e.ok||e.tier===SCORE.lateLabel) tr.className="miss";
      const td=t=>{ const c=document.createElement("td"); c.textContent=t; tr.appendChild(c); return c; };
      td(String(e.n)); td(e.ok?"✓":"✗").title=e.ok?"Delivered":"Not delivered";
      const d=td(e.label), sm=document.createElement("small"); sm.textContent=e.tier; d.appendChild(sm);
      td(fmtClock(e.took)); td(e.ok?"+"+e.pts:"0"); tb.appendChild(tr); }
    document.getElementById("reNone").hidden=rlog.length>0; showDetails(false); }
  function roundStart(){ rlog.length=0; rnd.on=true; rnd.over=false; rnd.free=false; rnd.left=ROUND_LEN; rnd.shown=""; reEl.hidden=true; rpEl.hidden=true; rtEl.hidden=false; stats.earned=0; stats.jobs=0; autoT=0.5; saveGame(); }
  function roundEnd(){ rnd.over=true; rnd.left=0; if(job) roundLog(job,null);   // the job the clock cut off
    endJob(); autoT=Infinity;   // no new delivery until Play again
    for(const k in keys) keys[k]=false; joy.on=false; joy.steer=joy.thr=0; speed=0; vLat=0; gas=0;
    const pts=Math.round(stats.earned), best=roundBest(), isBest=pts>best;
    try{ localStorage.setItem(ROUND_KEY,String(Math.max(pts,best))); }catch(e){}
    document.getElementById("reJobs").textContent=String(stats.jobs); document.getElementById("rePts").textContent=fmtPts(pts);
    document.getElementById("reBest").textContent=fmtPts(Math.max(pts,best));
    document.getElementById("reMsg").textContent=isBest&&pts>0?"New best score!":"Thanks for riding with "+BRAND.name+".";
    renderLog(); saveGame(); reEl.hidden=false; reAgain.focus(); }
  // AI-CONTEXT(round): called from the main frame only. It waits for the splash and for the guided first delivery (45-tutorial.js)
  // to end; the menu doesn't pause the game, so it doesn't pause the clock
  function updateRound(dt){
    if(rnd.free){ if(job) endJob(); return; }   // "No": free-ride until the Play again pill, with no jobs
    if(rnd.over){ speed=0; vLat=0; gas=0; return; }
    if(tut.step || !document.getElementById("splash").hidden) return;
    if(!rnd.on) roundStart();
    rnd.left-=dt; if(rnd.left<=0) roundEnd();
    const txt=fmtClock(rnd.left); if(txt!==rnd.shown){ rnd.shown=txt; rtEl.textContent=txt; rtEl.classList.toggle("low",rnd.left<=30); }
  }
  reAgain.addEventListener("click",roundStart); rpEl.addEventListener("click",roundStart);
  // "No": the card closes and the bike rides free, with no clock and no deliveries; the pill in the clock's place starts a new round
  reNo.addEventListener("click",()=>{ rnd.free=true; reEl.hidden=true; rtEl.hidden=true; rpEl.hidden=false; });
  // while the card is up, keys drive the card, not the bike
  addEventListener("keydown",e=>{ if(reEl.hidden) return; if(e.key==="Tab") return; 
    if(e.key==="Escape") reNo.click(); else if(e.key==="Enter"||e.key===" "){ if(e.target instanceof HTMLButtonElement) return; reAgain.click(); }
    e.preventDefault(); e.stopImmediatePropagation(); },true);
  const roundSnap=()=>({left:Math.max(0,Math.round(rnd.left*10)/10),over:rnd.over,free:rnd.free,jobs:stats.jobs,points:Math.round(stats.earned),log:rlog.map(e=>({...e}))});

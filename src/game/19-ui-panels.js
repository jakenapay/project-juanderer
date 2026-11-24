  // ---- UI: dock panels, each pops up above its button, one open at a time ----
  const PANELS={
    controls:[document.getElementById("controls"), document.getElementById("kbdBtn")],
    env:[document.getElementById("envMenu"), document.getElementById("roadBtn")],
  };
  let openPanel=function(name){ // open `name` (or null for none), close the rest
    for(const k in PANELS){ const [p,b]=PANELS[k], on=(k===name); p.hidden=!on; b.setAttribute("aria-pressed",on?"true":"false"); }
    try{localStorage.setItem(BK("hud_open"), name||"");}catch(e){}
  }
  function togglePanel(name){ openPanel(PANELS[name][0].hidden ? name : null); }
  PANELS.controls[1].addEventListener("click",()=>togglePanel("controls"));
  // ---- hamburger: one button opens a menu; every old button is an item in it ----
  const menuBtn=document.getElementById("menuBtn"), mainMenu=document.getElementById("mainMenu"), _d=()=>document.createElement("span");
  PANELS.main=[mainMenu,_d()]; PANELS.settings=[document.getElementById("settingsMenu"),_d()]; PANELS.jobs=[document.getElementById("jobsMenu"),_d()];
  const scrim=document.getElementById("scrim");
  const TOUCH_MODALS=new Set(["main","settings","jobs","controls"]);   // on phones the long menus are centred pop-ups too (the road picker stays by the dock so you can see the bike)
  scrim.addEventListener("click",()=>openPanel(null));
  addEventListener("keydown",e=>{ if(e.key==="Escape" && !scrim.hidden) openPanel(null); });
  const _openPanel=openPanel; openPanel=function(name){ _openPanel(name); menuBtn.setAttribute("aria-pressed",name?"true":"false"); scrim.hidden=!(TOUCH_MODALS.has(name) && document.body.classList.contains("touch")); if(name==="main") refreshMenu(); if(name==="jobs" && typeof renderJobs==="function") renderJobs(); };
  menuBtn.addEventListener("click",()=>{ const any=Object.keys(PANELS).some(k=>!PANELS[k][0].hidden); openPanel(any?null:"main"); });
  const ICO=id=>{ const b=document.getElementById(id); return b?b.querySelector("svg").outerHTML:""; };
  const MM=[["controls","Controls",ICO("kbdBtn"),""],
    ["jobs","Jobs",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/></svg>',"J"],
    ["cruise","AFK cruise",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5v6.5M5 15.5l5.3-2.4M19 15.5l-5.3-2.4"/></svg>',"K"],
    ["photo","Photo mode",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h3l1.5-2.5h7L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.2"/></svg>',"P"],
    ["sound","Sound",ICO("sndBtn"),""],
    ["radio","Radio",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="8" width="17" height="11" rx="2"/><path d="M7 8l9-4"/><circle cx="15.5" cy="13.5" r="2.4"/><path d="M6.5 11.5h4M6.5 14.5h4"/></svg>',"R"],
    ["tutorial","Tutorial",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 16.8v.1"/></svg>',""],
    ["settings","Settings",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',""]];
  { const h=document.createElement("div"); h.className="mm-brand"; if(BRAND.logo){ const im=document.createElement("img"); im.alt=""; im.src=BRAND.logo; im.onerror=()=>im.remove(); h.appendChild(im); }   // whose game this is
    const tx=document.createElement("div"), n=document.createElement("b"), s=document.createElement("small"); n.textContent=BRAND.name; s.textContent=BRAND.tagline; tx.append(n,s); h.appendChild(tx); mainMenu.appendChild(h); }
  for(const [k,label,ico,key] of MM){ const b=document.createElement("button"); b.className="mm-item"; b.type="button"; b.dataset.k=k;
    b.innerHTML=ico+"<span>"+label+"</span><span class=\"mm-r\">"+key+"</span>"; mainMenu.appendChild(b);
    b.addEventListener("click",()=>{ if(k==="sound"){ setSound(!snd.on); refreshMenu(); return; } if(k==="radio"){ radioCycle(); return; } if(k==="cruise"){ openPanel(null); cruise.on?cruiseStop("AFK cruise off"):cruiseStart(); return; } if(k==="photo"){ openPanel(null); startPhoto(); return; } if(k==="tutorial"){ showTutorial(); return; } openPanel(k); }); }
  if(BRAND.credit){ const a=document.createElement(BRAND.credit.url?"a":"div"); a.className="mm-item mm-dev"; if(BRAND.credit.url){ a.href=BRAND.credit.url; a.target="_blank"; a.rel="noopener"; }
    a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/></svg><span>Made by: <b></b></span>'; a.querySelector("b").textContent=BRAND.credit.label;
    mainMenu.appendChild(a); }
  function refreshMenu(){ const r=mainMenu.querySelector('[data-k="sound"] .mm-r'); if(r && typeof snd!=="undefined") r.textContent=snd.on?"On":"Off";
    const rr=mainMenu.querySelector('[data-k="radio"] .mm-r'); if(rr && typeof radio!=="undefined") rr.textContent=radio.on?STATIONS[radio.st].name.replace(/ [0-9.]+$/,""):"Off"; }
  for(const k of ["controls","env","settings","jobs"]){ const p=PANELS[k][0], bk=document.createElement("button"); bk.className="menu-back"; bk.type="button"; bk.innerHTML="&lsaquo; Menu";
    bk.addEventListener("click",()=>openPanel("main")); p.insertBefore(bk,p.firstChild); }
  addEventListener("keydown",e=>{ if(e.repeat) return; if(e.code==="KeyJ") openPanel(PANELS.jobs[0].hidden?"jobs":null); if(e.code==="KeyP") (photo.on?endPhoto:startPhoto)(); if(e.code==="Escape" && photo.on) endPhoto(); });

  // ---- UI: ground + road dropdown (road-icon button) ----
  PANELS.env[1].addEventListener("click",()=>togglePanel("env"));
  const GROUNDS=[["grass","Grassy"],["rocky","Rocky"],["trail","Trail"],["urban","Urban"]];
  const ROADS=[["asphalt","Asphalt"],["dirt","Dirt"],["cobble","Cobble"],["none","None"]];
  const groundEls=[], roadEls=[];
  function envChip(parent,name,id,on,store){const b=document.createElement("button");b.className="env-chip";b.textContent=name;b.dataset.type=id;b.setAttribute("aria-pressed","false");b.addEventListener("click",on);parent.appendChild(b);store.push(b);}
  GROUNDS.forEach(([id,name])=>envChip(document.getElementById("groundChips"),name,id,()=>setGround(id),groundEls));
  ROADS.forEach(([id,name])=>envChip(document.getElementById("roadChips"),name,id,()=>setRoad(id),roadEls));
  function envMark(group,type){ (group==="ground"?groundEls:roadEls).forEach(el=>el.setAttribute("aria-pressed", el.dataset.type===type?"true":"false")); }


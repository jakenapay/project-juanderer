  // ---- tutorial: a short step-by-step card on first launch (Skip / Back / Next); replay it from the menu ----
  const TUT_KEY=BK("tutorial_done");
  const tutEl=document.getElementById("tut"), tutTitle=document.getElementById("tutTitle"), tutBody=document.getElementById("tutBody"),
    tutIco=document.getElementById("tutIco"), tutStepEl=document.getElementById("tutStep"), tutDots=document.getElementById("tutDots"),
    tutBack=document.getElementById("tutBack"), tutNext=document.getElementById("tutNext"), tutSkip=document.getElementById("tutSkip");
  const TI=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const K=s=>"<kbd>"+s+"</kbd>";
  const TUT_WORK=BRAND.service==="delivery"?"deliver parcels":BRAND.service==="passenger"?"pick up passengers":"deliver parcels and pick up passengers";
  const TUT_ESC=s=>s.replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");   // the brand's tagline is client text: never markup
  const TUT_STEPS=[
    {t:"Welcome to "+BRAND.name,i:TI('<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-7h5l3 7M11 10L9.5 7H7M15 10l1.2-3H19"/>'),
      b:"<p><b>"+TUT_ESC(BRAND.tagline)+"</b></p><p>Ride around town, "+TUT_WORK+" to earn money, and keep your bike (and yourself) going.</p><p>This quick tour shows the basics. You can skip it any time.</p>"},
    {t:"Riding",i:TI('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5v6.5M5 15.5l5.3-2.4M19 15.5l-5.3-2.4"/>'),
      b:()=>TOUCH
        ? (settings.controls==="joystick"
            ? "<ul><li>Push the <b>joystick</b> up to go, down to brake or reverse, and sideways to steer.</li>"
            : "<ul><li>Steer with the <b>‹ ›</b> buttons on the left.</li><li>Hold <b>Gas</b> to go, <b>Brake</b> to slow down or reverse.</li>")
          +"<li><b>Drift</b> pulls the handbrake, <b>Horn</b> honks.</li><li>The row next to the menu button: <b>turn signals</b>, <b>hazards</b> and <b>headlights</b>.</li><li>Prefer a joystick (or buttons)? Change it in <b>Settings → Controls</b>.</li></ul>"
        : "<ul><li>"+K("W")+K("A")+K("S")+K("D")+" ride and steer.</li><li>"+K("Space")+" drift, "+K("Shift")+" boost.</li><li>"+K("Q")+" "+K("E")+" turn signals, "+K("Z")+" horn.</li></ul>"},
    {t:"Looking around",i:TI('<circle cx="12" cy="12" r="3"/><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/>'),
      b:()=>TOUCH
        ? "<p>Swipe on the screen to turn the camera around your bike, and up or down to tilt it. Pinch to zoom in or out.</p><p>Your view stays while you ride. The <b>⟲</b> button puts it back.</p><p>The minimap is in the top-left corner.</p>"
        : "<p>Drag to orbit the camera and scroll to zoom. "+K("[")+" "+K("]")+" rotate it too.</p><p>The minimap is in the top-left corner.</p>"},
    {t:"Fuel, repairs & food",i:TI('<rect x="4" y="3.5" width="9" height="17" rx="1.5"/><line x1="4" y1="9" x2="13" y2="9"/><path d="M13 7h3a2 2 0 0 1 2 2v7a1.5 1.5 0 0 0 3 0V10l-2.2-2.2"/>'),
      b:()=>"<p>Keep an eye on the <b>hunger</b>, <b>bike condition</b> and <b>fuel</b> bars.</p><p>The buttons under the minimap give you GPS to the nearest gas station, mechanic, food and more. Stop there and press "+(TOUCH?"<b>G</b>":K("G"))+" to refuel, repair or eat.</p><p>Stuck? "+(TOUCH?"<b>Tow</b>":K("T"))+" calls a tow truck.</p>"},
    {t:"Earn money",i:TI('<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17"/>'),
      b:()=>"<p>Open <b>Jobs</b> from the menu"+(TOUCH?"":" (or press "+K("J")+")")+" to "+TUT_WORK+". Your cash is shown next to the clock.</p><p>Spend it on fuel, food, repairs and even a home.</p>"},
    {t:"Park & relax",i:TI('<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M10 16.5v-9h3a2.6 2.6 0 0 1 0 5.2h-3"/>'),
      b:()=>"<p><b>Auto-park:</b> let the bike park itself.</p><ul>"
        +"<li>Ride close to an empty parking slot"+(TOUCH?"":" (free slots light up when you hover them)")+".</li>"
        +"<li>"+(TOUCH?"Tap":"Click")+" the slot, then pick <b>Nose in</b>, <b>Reverse in</b> or <b>Parallel park</b>. Each option shows how far it is and how many moves it takes.</li>"
        +"<li>The bike follows the route by itself. "+(TOUCH?"Press <b>Gas</b>, <b>Brake</b> or steer":"Ride or press "+K("Esc"))+" to take back control.</li></ul>"
        +"<p><b>AFK cruise</b> in the menu"+(TOUCH?"":" ("+K("K")+")")+" lets the bike ride around town and work jobs on its own.</p>"},
    {t:"Everything else is in the menu",i:TI('<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>'),
      b:"<p>The <b>☰</b> button in the bottom-left has controls, jobs, sound, radio, photo mode and settings.</p><p>You can watch this tour again from there under <b>Tutorial</b>. Have fun!</p>"}
  ];
  let tutI=0;
  function tutRender(){
    const s=TUT_STEPS[tutI], last=tutI===TUT_STEPS.length-1;
    tutIco.innerHTML=s.i; tutTitle.textContent=s.t; tutBody.innerHTML=typeof s.b==="function"?s.b():s.b; tutBody.scrollTop=0;
    tutStepEl.textContent=(tutI+1)+" / "+TUT_STEPS.length;
    tutDots.innerHTML=TUT_STEPS.map((_,j)=>'<span'+(j===tutI?' class="on"':'')+'></span>').join("");
    tutBack.hidden=tutI===0; tutSkip.hidden=last; tutNext.textContent=last?"Let's ride!":"Next";
  }
  function showTutorial(){ openPanel(null); tutI=0; tutRender(); tutEl.hidden=false; tutNext.focus(); }
  function closeTutorial(){ tutEl.hidden=true; try{ localStorage.setItem(TUT_KEY,"1"); }catch(e){} }
  tutNext.addEventListener("click",()=>{ if(tutI<TUT_STEPS.length-1){ tutI++; tutRender(); } else closeTutorial(); });
  tutBack.addEventListener("click",()=>{ if(tutI>0){ tutI--; tutRender(); } });
  tutSkip.addEventListener("click",closeTutorial);
  // while the card is up, keys drive the card, not the bike
  addEventListener("keydown",e=>{ if(tutEl.hidden) return;
    if(e.key==="Escape") closeTutorial(); else if(e.key==="ArrowRight") tutNext.click(); else if(e.key==="ArrowLeft") tutBack.click();
    else if(e.key==="Enter"||e.key===" "){ if(!(e.target instanceof HTMLButtonElement)) tutNext.click(); else return; }
    else if(e.key==="Tab") return;
    e.preventDefault(); e.stopImmediatePropagation();
  },true);
  let tutSeen=false; try{ tutSeen=!!localStorage.getItem(TUT_KEY); }catch(e){}
  if(!tutSeen) showTutorial();

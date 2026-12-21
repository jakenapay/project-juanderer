  // ---- brand: the single source of truth for everything a client can rebrand ----
  // The settings come from brand.json, which src/main.ts puts in window.__BRAND_CONFIG__ before the game starts (see the README). This part is the only code that reads them.
  // Bad values fall back to a default with a console.warn, never a crash. The settings are public: nothing secret belongs in them.
  function parseBrand(C,baseUrl){
    const warn=(k,v,why)=>console.warn("[brand] "+k+": "+JSON.stringify(v)+" "+why);   // k is the setting's place in brand.json: theme.houseWall
    const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v), missing=v=>v===undefined||v===null;
    // the settings are nested ({theme:{primary}}); E holds the same settings by full name (E["theme.primary"]). A misspelled key would otherwise do nothing, silently
    const SECTIONS={brand:["id","name","tagline","logo","credit"],gameplay:["service"],
      theme:["primary","secondary","accent","shirt","helmet","bike","box","houseWall","houseRoof","houseShare","rider"],billboards:["density","ads"]}, E={};
    if(missing(C)) C={}; if(!isObj(C)){ warn("settings",C,"is not an object {...}, using the defaults"); C={}; }
    for(const s of Object.keys(C)){ if(!Object.prototype.hasOwnProperty.call(SECTIONS,s)){ warn(s,C[s],"is not a setting, ignoring it (check the spelling)"); continue; }
      if(!isObj(C[s])){ warn(s,C[s],"should be an object {...}, ignoring it"); continue; }
      for(const k of Object.keys(C[s])){ if(SECTIONS[s].includes(k)) E[s+"."+k]=C[s][k]; else warn(s+"."+k,C[s][k],"is not a setting, ignoring it (check the spelling)"); } }
    const txt=(k,d,max)=>{ const raw=E[k]; if(missing(raw)) return d; if(typeof raw!=="string"){ warn(k,raw,"is not text, using the default"); return d; } const v=raw.trim(); return v?v.slice(0,max||60):d; };
    const color=(k,d)=>{ const raw=E[k]; if(missing(raw)) return d; if(typeof raw!=="string"){ warn(k,raw,"is not a hex colour in quotes (\"#ff6600\"), using the default"); return d; } const v=raw.trim(); if(!v) return d;   // "" = use the default
      const m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v); if(!m){ warn(k,raw,"is not a hex colour (#rgb or #rrggbb), using the default"); return d; }
      const h=m[1].toLowerCase(); return "#"+(h.length===3?h.replace(/./g,"$&$&"):h); };
    const num=(k,d,lo,hi)=>{ const raw=E[k]; if(missing(raw)||raw==="") return d; const n=typeof raw==="number"||(typeof raw==="string"&&raw.trim())?Number(raw):NaN;
      if(!Number.isFinite(n)){ warn(k,raw,"is not a number, using the default ("+d+")"); return d; }
      if(n<lo||n>hi){ const c=Math.max(lo,Math.min(hi,n)); warn(k,raw,"is outside "+lo+"–"+hi+", using "+c); return c; } return n; };
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    const mix=(a,b,t)=>{ const A=rgb(a), B=rgb(b); return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join(""); };
    const lum=h=>{ const [r,g,b]=rgb(h).map(v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*r+0.7152*g+0.0722*b; };
    const contrast=(a,b)=>{ const x=lum(a), y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
    const textOn=h=>contrast(h,"#ffffff")>=contrast(h,"#1b1e2e")?"#ffffff":"#1b1e2e";   // whichever reads better on that colour
    const inkOf=h=>{ let c=h; for(let t=0.05;contrast(c,"#ffffff")<4.5 && t<=1;t+=0.05) c=mix(h,"#000000",t); return c; };   // the colour darkened until it reads as text on the light panels
    const base=(baseUrl||"/").replace(/\/$/,""), local=s=>s[0]==="/"?base+s:s;
    const BAD_URL=/^(?:javascript|vbscript|file|blob|ftp|data(?!:image\/)):/i, IMG=/^(?:data:image\/|https?:\/\/|\.{0,2}\/)|\.(?:png|jpe?g|webp|gif|svg|avif)(?:[?#].*)?$/i, HTTP=/^https?:\/\//i;
    const str=v=>typeof v==="string"?v.trim():"";

    let id=txt("brand.id","rider",40); const idClean=id.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"")||"rider";
    if(idClean!==id){ warn("brand.id",id,'should be lowercase letters, digits, - or _; using "'+idClean+'"'); id=idClean; }
    const name=txt("brand.name","City Rider",40), tagline=txt("brand.tagline","Keep the city moving",70);
    let logo=txt("brand.logo","",1000); if(logo && (BAD_URL.test(logo)||!IMG.test(logo))){ warn("brand.logo",logo,"is not an image path or URL, showing no logo"); logo=""; }
    let credit=null; { const c=E["brand.credit"]; if(!missing(c)){ if(!isObj(c)) warn("brand.credit",c,'should be {"name":...,"url":...}, showing no credit'); else {
        for(const k of Object.keys(c)) if(k!=="name"&&k!=="url") warn("brand.credit."+k,c[k],"is not a setting, ignoring it (check the spelling)");
        const label=str(c.name).slice(0,200), url=str(c.url); if(url && !HTTP.test(url)) warn("brand.credit.url",url,"is not http(s), showing the name only");
        if(label) credit={label,url:HTTP.test(url)?url:""}; } } }

    const MODES={delivery:["parcel"],passenger:["taxi"],both:["taxi","parcel"]}; let service=txt("gameplay.service","both",20).toLowerCase();
    if(!Object.prototype.hasOwnProperty.call(MODES,service)){ warn("gameplay.service",E["gameplay.service"],'is not delivery, passenger or both, using "both"'); service="both"; }

    const RIDERS=["person","bee"]; let rider=txt("theme.rider","person",20).toLowerCase();   // who rides the bike: a person, or an original cartoon bee courier
    if(!RIDERS.includes(rider)){ warn("theme.rider",E["theme.rider"],'is not "person" or "bee", using "person"'); rider="person"; }
    const primary=color("theme.primary","#f6c900"), secondary=color("theme.secondary","#0a0a0a"), accent=color("theme.accent",primary);
    const colors={primary,secondary,accent, shirt:color("theme.shirt",primary), helmet:color("theme.helmet",secondary), bike:color("theme.bike",primary), box:color("theme.box",secondary),
      houseWall:color("theme.houseWall",mix(primary,"#f4efe6",0.68)), houseRoof:color("theme.houseRoof",mix(secondary,primary,0.25)),
      onPrimary:textOn(primary), onSecondary:textOn(secondary), onAccent:textOn(accent), accentInk:inkOf(accent), gauge:contrast(accent,"#ffffff")>=1.6?accent:inkOf(accent)};   // a pale accent would vanish as a gauge fill
    colors.onBox=textOn(colors.box);

    // ads: a list of {"image":path or URL} and {"title":...,"subtitle":...}. No "ads" at all = a brand-name ad and a for-rent ad; an empty list = the brand-name ad alone
    const rawAds=E["billboards.ads"], ads=[]; if(!missing(rawAds)&&!Array.isArray(rawAds)) warn("billboards.ads",rawAds,"should be a list [...], ignoring it");
    for(const a of Array.isArray(rawAds)?rawAds:[]){
      if(!isObj(a)){ warn("billboards.ads",a,'should be {"image":...} or {"title":...,"subtitle":...}, skipping it'); continue; }
      for(const k of Object.keys(a)) if(!["image","title","subtitle"].includes(k)) warn("billboards.ads."+k,a[k],"is not a setting, ignoring it (check the spelling)");
      const img=str(a.image), title=str(a.title), sub=str(a.subtitle);
      if(img){ if(BAD_URL.test(img)) warn("billboards.ads.image",img,"is not a safe image URL, skipping it"); else ads.push(Object.freeze({kind:"image",src:local(img)})); continue; }
      if(!title&&!sub){ warn("billboards.ads",a,"has no image, title or subtitle, skipping it"); continue; }
      ads.push(Object.freeze({kind:"text",title:(title||name).slice(0,48),sub:sub.slice(0,70)})); }
    if(!ads.length){ ads.push(Object.freeze({kind:"text",title:name,sub:tagline})); if(missing(rawAds)) ads.push(Object.freeze({kind:"text",title:"Your ad here",sub:"This space is for rent"})); }

    return Object.freeze({id,name,tagline,logo:logo?local(logo):"",credit:credit&&Object.freeze(credit),service,jobTypes:Object.freeze(MODES[service].slice()),colors:Object.freeze(colors),
      houseShare:num("theme.houseShare",0.5,0,1),rider,ads:Object.freeze(ads),billboardDensity:num("billboards.density",0.35,0,1),
      storage:"wl_"+id+"_"}); }
  const BRAND=parseBrand(window.__BRAND_CONFIG__,import.meta.env.BASE_URL);
  const BK=k=>BRAND.storage+k, SAVE_KEY=BK("save_v1");   // everything in localStorage is namespaced, so two brands on one domain keep separate saves

  // page identity + theme: CSS variables (style.css), title, favicon and the loading splash
  (function(){ const C=BRAND.colors, R=document.documentElement.style;
    for(const [k,v] of [["--primary",C.primary],["--secondary",C.secondary],["--accent",C.accent],["--on-accent",C.onAccent],["--accent-ink",C.accentInk]]) R.setProperty(k,v);
    document.title=BRAND.name; const tc=document.querySelector('meta[name="theme-color"]'); if(tc) tc.content=C.primary;
    const esc=s=>s.replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"), ini=(BRAND.name.match(/\p{L}|\p{N}/u)||["R"])[0].toUpperCase();
    const ico=document.querySelector('link[rel="icon"]'); if(ico){ ico.removeAttribute("type"); ico.href=BRAND.logo||"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="'+C.primary+'"/><text x="32" y="46" font-family="sans-serif" font-size="40" font-weight="700" text-anchor="middle" fill="'+C.onPrimary+'">'+esc(ini)+"</text></svg>"); }
    const sp=document.getElementById("splash"); if(sp){ sp.querySelector("#spName").textContent=BRAND.name; sp.querySelector("#spTag").textContent=BRAND.tagline; sp.style.background=C.primary; sp.style.color=C.onPrimary;
      if(BRAND.logo){ const im=sp.querySelector("#spLogo"); im.onerror=()=>{ im.hidden=true; console.warn("[brand] brand.logo "+BRAND.logo+" could not be loaded, showing no logo"); }; im.src=BRAND.logo; im.hidden=false; } } })();


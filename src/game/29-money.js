  // =========================== MONEY ===========================
  // running costs differ by vehicle: a motorcycle's tank and repairs are cheap, a bus or a jeepney's are not
  const FUEL_MUL={moto:0.4,buggy:0.6,civic:0.8,sports:1.3,hilux:1.0,fortuner:1.2,hiace:1.25,jeep:1.45,truck:1.6,bus:2.0,taho:0.5,icecream:1.2,garbage:1.8}, REPAIR_MUL={moto:0.5,buggy:0.6,civic:0.8,sports:1.8,hilux:1.0,fortuner:1.3,hiace:1.2,jeep:1.3,truck:1.6,bus:2.2,taho:0.6,icecream:1.2,garbage:1.8};
  const fuelPrice=t=>Math.round(90*(FUEL_MUL[t]||1)), repairPrice=t=>Math.round(140*(REPAIR_MUL[t]||1));
  const PRICE={get fuel(){ return fuelPrice(currentCar); },food:35,get repair(){ return repairPrice(currentCar); },get tow(){ return Math.round(60*Math.max(0.7,REPAIR_MUL[currentCar]||1)); }};   // $ for a full tank / full meal / full repair; tow call-out
  const cashEl=document.getElementById("cash"); let cashShown=null;
  const DEBT_MAX=-100;   // you can never owe more than $100
  function pay(amt){ money=Math.max(DEBT_MAX, money-amt); }
  function earn(amt){ money+=amt; cashEl.classList.add("pop"); setTimeout(()=>cashEl.classList.remove("pop"),180); }
  function updateCash(){ const v=Math.round(money); if(v!==cashShown){ cashShown=v; cashEl.textContent=(v<0?"−$":"$")+Math.abs(v).toLocaleString(); cashEl.classList.toggle("neg",v<0); } }

  // ---- floating money text over the car ("−$80" red for tickets, "+$120" green for pay): rises and fades ----
  const floats=[];
  function floatMoney(text,color){ const c=document.createElement("canvas"); c.width=256; c.height=96; const x=c.getContext("2d");
    x.font="800 62px Fredoka, Nunito Sans, sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillStyle=color; x.fillText(text,128,50);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false,depthWrite:false,fog:false})); sp.renderOrder=30; sp.scale.set(3.0,1.13,1);
    sp.position.set(pos.x,pos.y+3.2,pos.z); scene.add(sp); floats.push({sp,t:0}); }
  function updateFloats(dt){ for(let i=floats.length-1;i>=0;i--){ const f=floats[i]; f.t+=dt; const u=f.t/2.2;
      f.sp.position.set(pos.x,pos.y+3.2+u*2.2,pos.z); f.sp.material.opacity=u<0.25?1:Math.max(0,1-(u-0.25)/0.75);
      if(u>=1){ scene.remove(f.sp); f.sp.material.map.dispose(); f.sp.material.dispose(); floats.splice(i,1); } } }


window.GL = {
  R: ["South Asia","Southeast Asia","East Asia & Pacific","Middle East & Africa","Europe","Americas"],
  P: ["Personal Loan","Auto Loan","Credit Card","SME Loan","Mortgage"],
  STAGES: [["disbursed_m","Growth · disbursed"],["aum_m","Book · live AUM"],["conversion_pct","Efficiency · conversion %"],["dpd30_pct","Risk · 30+ DPD %"]],
  CH: 45000, LOOP: 180000,
  rcol(r){ const i=GL.R.indexOf(r); return dash.colors[(i<0?0:i)%dash.colors.length]; },
  pcol(p){ const i=GL.P.indexOf(p); return dash.colors[(i<0?0:i)%dash.colors.length]; },
  played: {}, subs: new Set(),
  motionOK(){ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: no-preference)").matches); },
  mlab(m){ const [y,mo]=m.split("-"); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+mo-1]+" "+y.slice(2); },
  mlong(m){ const [y,mo]=m.split("-"); return ["January","February","March","April","May","June","July","August","September","October","November","December"][+mo-1]+" "+y; },
  f0: d3.format(",.0f"), f1: d3.format(",.1f"), f2: d3.format(",.2f"),
  num(v){ const a=Math.abs(v); return a>=100?GL.f0(v):a>=10?GL.f1(v):GL.f2(v); },
  cur(){ const fx=dash.data("fx"); const c=dash.params().currency||"USD"; const r=(fx.status==="ok"&&fx.data?fx.data:[]).find(x=>x.currency===c); return r?{symbol:r.symbol,unit:r.unit,code:r.currency}:{symbol:"$",unit:"M",code:"USD"}; },
  money(v){ const c=GL.cur(); return c.symbol+GL.num(v)+(c.unit==="M"?"M":" "+c.unit); },
  parts(v){ const c=GL.cur(); return [c.symbol, GL.num(v), c.unit==="M"?"M":" "+c.unit]; },
  moneyEl(v, src, field, where){ const [a,n,b]=GL.parts(v); const sp=document.createElement("span"); sp.textContent=n; sp.setAttribute("data-source",src); sp.setAttribute("data-field",field); sp.setAttribute("data-where",where); return [document.createTextNode(a), sp, document.createTextNode(b)]; },
  curName(){ const fx=dash.data("fx"); const c=dash.params().currency||"USD"; const r=(fx.status==="ok"&&fx.data?fx.data:[]).find(x=>x.currency===c); if(!r) return "US dollars, millions"; return r.name+" ("+r.currency+"), "+(r.unit==="Cr"?"crore":r.unit==="bn"?"billions":"millions"); },
  /* the 3-minute show clock */
  t0: performance.now(), off: 0, holdAt: null, manualI: 23, manualS: 0,
  el(){ const now=GL.holdAt!=null?GL.holdAt:performance.now(); return ((now-GL.t0+GL.off)%GL.LOOP+GL.LOOP)%GL.LOOP; },
  stage(){ return GL.motionOK()?Math.floor(GL.el()/GL.CH):GL.manualS; },
  idx(n){ if(!GL.motionOK()) return Math.min(n-1,GL.manualI); const e=GL.el()%GL.CH; return Math.min(n-1,Math.floor(e/GL.CH*n)); },
  stepMs(n){ return GL.CH/n; },
  jump(s){ if(!GL.motionOK()){ GL.manualS=s; GL.fire(); return; } const cur=GL.el(); GL.off+= s*GL.CH - cur; GL.fire(); },
  hold(on){ if(on&&GL.holdAt==null) GL.holdAt=performance.now(); else if(!on&&GL.holdAt!=null){ GL.off-=performance.now()-GL.holdAt; GL.holdAt=null; } },
  fire(){ GL.subs.forEach(f=>{ try{ f(); }catch(e){} }); },
  tip(el){ const t=document.createElement("div"); t.className="tip"; el.appendChild(t); return {
    show(lines,x,y){ t.replaceChildren(); lines.forEach((l,i)=>{ const d=document.createElement("div"); if(i===0){ const b=document.createElement("b"); b.textContent=l; d.appendChild(b);} else d.textContent=l; t.appendChild(d); });
      const W=el.clientWidth, tw=t.offsetWidth||150; let left=x+14; if(left+tw>W) left=x-tw-14; if(left<0) left=0; t.style.left=left+"px"; t.style.top=Math.max(0,y-10)+"px"; t.style.opacity=1; },
    hide(){ t.style.opacity=0; } }; },
  wait(el,s,what){ if(s.status==="ok"&&s.data) return true; el.replaceChildren(); el.textContent=s.status==="error"?"Could not load "+what+".":"—"; return false; },
  pick(id){ const cur=dash.params().country||""; dash.setParams({country: cur===id?"":id}); }
};
setInterval(()=>GL.fire(), 120);

const GLF=[["f-currency","currency"],["f-region","region"],["f-product","product"],["f-segment","segment"]];
GLF.forEach(([id,k])=>document.querySelectorAll("#"+id).forEach(s=>s.addEventListener("change",()=>dash.setParams({[k]:s.value}))));
document.querySelectorAll("#f-reset").forEach(b=>b.addEventListener("click",()=>{ const c=dash.params().currency||"USD"; dash.resetParams(); dash.setParams({currency:c}); }));
dash.onData(()=>{ const p=dash.params(); GLF.forEach(([id,k])=>document.querySelectorAll("#"+id).forEach(s=>{ if(document.activeElement!==s) s.value=p[k]||(k==="currency"?"USD":""); })); });
document.querySelectorAll(".gl .sw[data-ri]").forEach(s=>{ s.style.background=GL.rcol(GL.R[+s.dataset.ri]); });
document.querySelectorAll(".gl .sw[data-pi]").forEach(s=>{ s.style.background=GL.pcol(GL.P[+s.dataset.pi]); });
document.querySelectorAll(".gl .sw[data-ci]").forEach(s=>{ s.style.background=dash.colors[+s.dataset.ci % dash.colors.length]; });
document.querySelectorAll("#rm-month").forEach(r=>r.addEventListener("input",()=>{ GL.manualI=+r.value; GL.fire(); }));
document.querySelectorAll(".gl .card").forEach(c=>{ c.addEventListener("pointerenter",(e)=>{ if(e.pointerType==="mouse") GL.hold(true); }); c.addEventListener("pointerleave",(e)=>{ if(e.pointerType==="mouse") GL.hold(false); }); });

/* ---------- tabs ---------- */
GL.TABS=["command","apps","portfolio","collections","teams","solutions"];
GL.openTab=(id, push)=>{ if(!GL.TABS.includes(id)) id="command";
  document.querySelectorAll(".gl section.tab").forEach(s=>{ s.hidden = s.id!=="tab-"+id; });
  document.querySelectorAll(".gl .tabs button").forEach(b=>{ const on=b.dataset.tab===id; b.classList.toggle("on",on); b.setAttribute("aria-selected", on?"true":"false"); });
  document.querySelectorAll(".gl .seqwrap").forEach(w=>{ w.hidden = id!=="command"; });
  GL.tab=id; if(push!==false) dash.setLink("tab-"+id); if(dash.rerun) dash.rerun(); };
document.querySelectorAll(".gl .tabs button").forEach(b=>b.addEventListener("click",()=>GL.openTab(b.dataset.tab)));
(function(){ const h=(location.hash||"").replace("#",""); const t=h.startsWith("tab-")?h.slice(4):null; GL.openTab(t&&GL.TABS.includes(t)?t:"command", false); })();

/* ---------- files stored as one list of columns plus rows of values ---------- */
dash.loader("cube", {description:"The file stores the column names once and each row as a list of values in that order; this names each value by its column.",
  fn:({answer})=>{ const c=answer.columns; return {columns:c, rows:answer.rows.map(a=>{ const o={}; c.forEach((k,i)=>{ o[k]=a[i]; }); return o; })}; }});
dash.loader("channels", {description:"The file stores the column names once and each row as a list of values in that order; this names each value by its column.",
  fn:({answer})=>{ const c=answer.columns; return {columns:c, rows:answer.rows.map(a=>{ const o={}; c.forEach((k,i)=>{ o[k]=a[i]; }); return o; })}; }});
dash.loader("collections", {description:"The file stores the column names once and each row as a list of values in that order; this names each value by its column.",
  fn:({answer})=>{ const c=answer.columns; return {columns:c, rows:answer.rows.map(a=>{ const o={}; c.forEach((k,i)=>{ o[k]=a[i]; }); return o; })}; }});

function glFx(fxr){ const c=dash.params().currency||"USD"; const r=fxr.find(x=>x.currency===c)||fxr.find(x=>x.currency==="USD")||{per_usd:1,unit_size:1e6}; return Number(r.per_usd)*1e6/Number(r.unit_size); }
function glR(v){ const a=Math.abs(v); return a>=100?Math.round(v):a>=10?Math.round(v*10)/10:Math.round(v*100)/100; }
window.glFx=glFx; window.glR=glR;

dash.calc("kseries", {inputs:["cube","countries","fx"], title:"Monthly totals for the selection", description:"Per month, after every filter, amounts in the chosen currency (millions; crore for INR, billions for JPY).",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  cube.forEach(r=>{ if((p.region&&reg.get(r.country_id)!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)||(p.country&&r.country_id!==p.country)) return;
    let o=acc.get(r.month); if(!o){ o={month:r.month,a:0,d:0,dm:0,aum:0,d30:0,npa:0}; acc.set(r.month,o); }
    o.a+=Number(r.applications); o.d+=Number(r.disbursed); o.dm+=Number(r.disbursed_usd_m); o.aum+=Number(r.aum_usd_m); o.d30+=Number(r.dpd30_usd_m); o.npa+=Number(r.npa_usd_m); });
  return [...acc.values()].sort((a,b)=>a.month<b.month?-1:1).map(o=>({month:o.month, applications:o.a, conversion_pct:o.a?Math.round(o.d/o.a*10000)/100:0,
    disbursed_m:glR(o.dm*k), aum_m:glR(o.aum*k), dpd30_pct:o.aum?Math.round(o.d30/o.aum*10000)/100:0, npa_pct:o.aum?Math.round(o.npa/o.aum*10000)/100:0}));
}});

dash.calc("kpis", {inputs:["kseries"], title:"Headline KPIs, latest vs previous month", description:"From the monthly totals; change is % for counts and amounts, percentage points for rates.",
fn:(kseries)=>{
  if(kseries.length<2) return [];
  const a=kseries[kseries.length-1], b=kseries[kseries.length-2];
  return ["applications","conversion_pct","disbursed_m","aum_m","dpd30_pct","npa_pct"].map(k=>{ const rate=k.endsWith("_pct");
    return {metric:k, month:a.month, value:a[k], prev:b[k], change: rate?Math.round((a[k]-b[k])*100)/100:(b[k]?Math.round((a[k]/b[k]-1)*1000)/10:0), unit: rate?"pp":"%"}; });
}});

dash.calc("geo", {inputs:["cube","countries","fx"], title:"Market by month", description:"Per market and month, after the region, product and segment filters (not the country filter); amounts in the chosen currency.",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const cm=new Map(countries.map(c=>[c.country_id,c])); const acc=new Map();
  cube.forEach(r=>{ const c=cm.get(r.country_id); if(!c||(p.region&&c.region!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)) return;
    const key=r.country_id+"|"+r.month; let o=acc.get(key);
    if(!o){ o={country_id:r.country_id,country:c.country,region:c.region,month:r.month,a:0,d:0,dm:0,aum:0,d30:0}; acc.set(key,o); }
    o.a+=Number(r.applications); o.d+=Number(r.disbursed); o.dm+=Number(r.disbursed_usd_m); o.aum+=Number(r.aum_usd_m); o.d30+=Number(r.dpd30_usd_m); });
  return [...acc.values()].map(o=>({country_id:o.country_id,country:o.country,region:o.region,month:o.month,applications:o.a,disbursed:o.d,
    disbursed_m:glR(o.dm*k), aum_m:glR(o.aum*k), conversion_pct:o.a?Math.round(o.d/o.a*1000)/10:0, dpd30_pct:o.aum?Math.round(o.d30/o.aum*10000)/100:0}))
    .sort((a,b)=>a.month<b.month?-1:a.month>b.month?1:0);
}});

dash.calc("mix", {inputs:["cube","countries","fx"], title:"Disbursals by product and month", description:"After every filter; amounts in the chosen currency.",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  cube.forEach(r=>{ if((p.region&&reg.get(r.country_id)!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)||(p.country&&r.country_id!==p.country)) return;
    const key=r.month+"|"+r.product; acc.set(key,(acc.get(key)||0)+Number(r.disbursed_usd_m)); });
  return [...acc.entries()].map(([key,v])=>{ const [month,product]=key.split("|"); return {month,product,disbursed_m:glR(v*k)}; }).sort((a,b)=>a.month<b.month?-1:1);
}});

dash.calc("sankey", {inputs:["cube","countries"], title:"Application flow, last 12 months", description:"Applications from region to product, and from product to outcome, after all filters.",
fn:(cube, countries)=>{
  const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region]));
  const months=[...new Set(cube.map(r=>r.month))].sort().slice(-12);
  const ln=new Map(); const add=(s,t,v)=>{ const k=s+"→"+t; ln.set(k,(ln.get(k)||0)+v); };
  cube.forEach(r=>{ const rg=reg.get(r.country_id);
    if(!months.includes(r.month)||(p.region&&rg!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)||(p.country&&r.country_id!==p.country)) return;
    add(rg,r.product,Number(r.applications)); add(r.product,"Disbursed",Number(r.disbursed)); add(r.product,"Fraud declined",Number(r.fraud_declined)); add(r.product,"Credit declined",Number(r.credit_declined)); add(r.product,"KYC dropped",Number(r.kyc_lost)); add(r.product,"Offer declined",Number(r.offer_declined)); });
  return [...ln.entries()].filter(([k,v])=>v>0).map(([k,v])=>{ const [source,target]=k.split("→"); return {source,target,applications:v}; });
}});

dash.calc("sunburst", {inputs:["cube","countries","fx"], title:"Live book by region, market and product", description:"Latest month AUM in the chosen currency, after the region, product and segment filters.",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const cm=new Map(countries.map(c=>[c.country_id,c]));
  const months=[...new Set(cube.map(r=>r.month))].sort(); const L=months[months.length-1]; const acc=new Map();
  cube.forEach(r=>{ const c=cm.get(r.country_id); if(r.month!==L||!c||(p.region&&c.region!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)) return;
    const key=c.region+"|"+c.country+"|"+r.product; acc.set(key,(acc.get(key)||0)+Number(r.aum_usd_m)); });
  return [...acc.entries()].map(([key,v])=>{ const [region,country,product]=key.split("|"); return {region,country,product,aum_m:glR(v*k)}; }).filter(r=>r.aum_m>0);
}});

dash.calc("stream", {inputs:["cube","countries","fx"], title:"Monthly disbursals by region", description:"Per month and region, after all filters; amounts in the chosen currency.",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  cube.forEach(r=>{ const rg=reg.get(r.country_id); if((p.region&&rg!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)||(p.country&&r.country_id!==p.country)) return;
    const key=r.month+"|"+rg; acc.set(key,(acc.get(key)||0)+Number(r.disbursed_usd_m)); });
  return [...acc.entries()].map(([key,v])=>{ const [month,region]=key.split("|"); return {month,region,disbursed_m:glR(v*k)}; }).sort((a,b)=>a.month<b.month?-1:1);
}});

dash.calc("watch", {inputs:["geo"], title:"Market watchlist", description:"Per market: last-12-month disbursals (chosen currency) and growth vs the 12 months before, latest 30+ DPD and its six-month change, with a rule-based signal.",
fn:(geo)=>{
  const months=[...new Set(geo.map(r=>r.month))].sort(); const n=months.length; const L=months[n-1], M6=months[n-7];
  const by=new Map(); geo.forEach(r=>{ if(!by.has(r.country)) by.set(r.country,[]); by.get(r.country).push(r); });
  return [...by.entries()].map(([country,rs])=>{
    const s=(ms)=>rs.filter(r=>ms.includes(r.month)).reduce((a,r)=>a+r.disbursed_m,0);
    const d12=s(months.slice(n-12)), p12=s(months.slice(0,n-12));
    const now=(rs.find(r=>r.month===L)||{}).dpd30_pct||0, then=(rs.find(r=>r.month===M6)||{}).dpd30_pct||0;
    const growth=p12?(d12/p12-1)*100:0, chg=now-then;
    const signal=(now>=2||chg>=0.4)?"Red – CRO review":(growth>=25&&now<1.2)?"Scale – CEO":(chg>=0.15)?"Watch":"Steady";
    const a=Math.abs(d12); const d12r=a>=100?Math.round(d12):a>=10?Math.round(d12*10)/10:Math.round(d12*100)/100;
    return {country, country_id:rs[0].country_id, region:rs[0].region, disb_12m:d12r, growth_pct:Math.round(growth*10)/10, dpd30_pct:Math.round(now*100)/100, dpd30_chg_pp:Math.round(chg*100)/100, signal};
  }).sort((a,b)=>b.dpd30_pct-a.dpd30_pct);
}});

dash.calc("regions", {inputs:["geo"], title:"Region scorecard", description:"Per region: last-12-month disbursals (chosen currency), growth vs the 12 months before, latest 30+ DPD and its six-month change, with a red/amber/green status.",
fn:(geo)=>{
  const months=[...new Set(geo.map(r=>r.month))].sort(); const n=months.length; const L=months[n-1], M6=months[n-7];
  const regs=["South Asia","Southeast Asia","East Asia & Pacific","Middle East & Africa","Europe","Americas"];
  return regs.map(rg=>{ const rs=geo.filter(r=>r.region===rg); if(!rs.length) return null;
    const sum=(ms,f)=>rs.filter(r=>ms.includes(r.month)).reduce((a,r)=>a+f(r),0);
    const d12=sum(months.slice(n-12),r=>r.disbursed_m), p12=sum(months.slice(0,n-12),r=>r.disbursed_m);
    const risk=(m)=>{ const a=sum([m],r=>r.aum_m); return a?sum([m],r=>r.aum_m*r.dpd30_pct)/a:0; };
    const now=risk(L), chg=now-risk(M6); const g=p12?(d12/p12-1)*100:0;
    const status=(now>=1.0||chg>=0.1)?"Red":(now>=0.8||chg>=0.03)?"Amber":"Green";
    const a=Math.abs(d12);
    return {region:rg, disb_12m:a>=100?Math.round(d12):a>=10?Math.round(d12*10)/10:Math.round(d12*100)/100, growth_pct:Math.round(g*10)/10, dpd30_pct:Math.round(now*100)/100, dpd30_chg_pp:Math.round(chg*100)/100, status,
      markets:new Set(rs.map(r=>r.country)).size};
  }).filter(Boolean);
}});

/* ---------- organisation health (pulse ring) ---------- */
dash.calc("health", {inputs:["cube","countries","appetite"], title:"Organisation health against risk appetite", description:"Eight measures after every filter, each scored 0–100 against its good and warn limits: at or past 'good' scores 100, at 'warn' 50, and twice as far off as 'warn' scores 0.",
fn:(cube, countries, appetite)=>{
  const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region]));
  const rows=cube.filter(r=>(!p.region||reg.get(r.country_id)===p.region)&&(!p.product||r.product===p.product)&&(!p.segment||r.segment===p.segment)&&(!p.country||r.country_id===p.country));
  const months=[...new Set(cube.map(r=>r.month))].sort(); const n=months.length;
  const S=(ms,k)=>rows.filter(r=>ms.includes(r.month)).reduce((a,r)=>a+Number(r[k]),0);
  const l12=months.slice(n-12), p12=months.slice(0,n-12), l3=months.slice(n-3), L=[months[n-1]];
  const avgAum=S(l12,"aum_usd_m")/12;
  const v={ growth_pct: S(p12,"disbursed_usd_m")?(S(l12,"disbursed_usd_m")/S(p12,"disbursed_usd_m")-1)*100:0,
    conversion_pct: S(l3,"applications")?S(l3,"disbursed")/S(l3,"applications")*100:0,
    sla_pct: S(l3,"disbursed")?S(l3,"sla_met")/S(l3,"disbursed")*100:0,
    fraud_catch_pct: S(l3,"fraud_attempts")?S(l3,"fraud_caught")/S(l3,"fraud_attempts")*100:0,
    fraud_loss_bps: S(l12,"disbursed_usd_m")?S(l12,"fraud_written_off_usd_m")/S(l12,"disbursed_usd_m")*10000:0,
    dpd30_pct: S(L,"aum_usd_m")?S(L,"dpd30_usd_m")/S(L,"aum_usd_m")*100:0,
    ce_pct: S(l3,"due_usd_m")?S(l3,"collected_usd_m")/S(l3,"due_usd_m")*100:0,
    cor_pct: avgAum?S(l12,"written_off_usd_m")/avgAum*100:0 };
  return appetite.filter(a=>a.type==="limit").map(a=>{ const x=v[a.key], g=Number(a.good), w=Number(a.warn), hi=a.better==="higher";
    const bad = hi ? w-(g-w) : w+(w-g);
    const sc = hi ? (x>=g?100:x>=w?50+50*(x-w)/(g-w):Math.max(0,50*(x-bad)/(w-bad))) : (x<=g?100:x<=w?50+50*(w-x)/(w-g):Math.max(0,50*(bad-x)/(bad-w)));
    const status = hi ? (x>=g?"Green":x>=w?"Amber":"Red") : (x<=g?"Green":x<=w?"Amber":"Red");
    return {key:a.key, label:a.label, value:Math.round(x*100)/100, good:g, warn:w, better:a.better, unit:a.unit, score:Math.round(sc), status}; });
}});
dash.calc("healthscore", {inputs:["health"], title:"Organisation health score", description:"Average of the eight measure scores, 0–100.",
  fn:(health)=>health.length?Math.round(health.reduce((a,r)=>a+r.score,0)/health.length):0});

/* ---------- applications and decisions ---------- */
window.GL_OF=["applications","kyc_lost","fraud_declined","credit_declined","offer_declined","disbursed","credit_assessed","sanctioned","auto_approved","auto_declined","manual","deviations","tat_kyc_h","tat_credit_h","tat_ops_h","tat_total_h","sla_met","first_time_right","fraud_attempts","fraud_caught","fraud_missed","referred","false_positive","caught_doc","caught_bureau","caught_device","caught_manual"];
dash.calc("orig", {inputs:["cube","countries"], title:"Origination by month", description:"Application stages, decisions, turnaround hours and fraud screening per month, after every filter.",
fn:(cube, countries)=>{
  const F=["applications","kyc_lost","fraud_declined","credit_declined","offer_declined","disbursed","credit_assessed","sanctioned","auto_approved","auto_declined","manual","deviations","tat_kyc_h","tat_credit_h","tat_ops_h","tat_total_h","sla_met","first_time_right","fraud_attempts","fraud_caught","fraud_missed","referred","false_positive","caught_doc","caught_bureau","caught_device","caught_manual"];
  const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  cube.forEach(r=>{ if((p.region&&reg.get(r.country_id)!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)||(p.country&&r.country_id!==p.country)) return;
    let o=acc.get(r.month); if(!o){ o={month:r.month}; F.forEach(k=>o[k]=0); acc.set(r.month,o); } F.forEach(k=>{ o[k]+=Number(r[k]); }); });
  return [...acc.values()].sort((a,b)=>a.month<b.month?-1:1).map(o=>{ F.filter(k=>k.startsWith("tat")).forEach(k=>o[k]=Math.round(o[k])); return o; });
}});
dash.calc("appkpi", {inputs:["orig"], title:"Decision and fraud KPIs, latest vs previous month", description:"Rates from the monthly origination totals; change is in percentage points, or % for hours.",
fn:(orig)=>{
  if(orig.length<2) return [];
  const f=(o)=>({approval_pct:o.credit_assessed?o.sanctioned/o.credit_assessed*100:0, auto_pct:o.credit_assessed?(o.auto_approved+o.auto_declined)/o.credit_assessed*100:0,
    deviation_pct:o.disbursed?o.deviations/o.disbursed*100:0, tat_h:o.disbursed?o.tat_total_h/o.disbursed:0, sla_pct:o.disbursed?o.sla_met/o.disbursed*100:0,
    ftr_pct:o.disbursed?o.first_time_right/o.disbursed*100:0, fraud_catch_pct:o.fraud_attempts?o.fraud_caught/o.fraud_attempts*100:0, fp_pct:o.referred?o.false_positive/o.referred*100:0});
  const a=f(orig[orig.length-1]), b=f(orig[orig.length-2]);
  return Object.keys(a).map(k=>({metric:k, month:orig[orig.length-1].month, value:Math.round(a[k]*10)/10, change: k==="tat_h"?(b[k]?Math.round((a[k]/b[k]-1)*1000)/10:0):Math.round((a[k]-b[k])*10)/10, unit:k==="tat_h"?"%":"pp"}));
}});
dash.calc("fraudmap", {inputs:["cube","countries"], title:"Fraud attempts by market and type, last 12 months", description:"Attempts, caught before disbursal and the share missed, per market and fraud type, after the region, product and segment filters.",
fn:(cube, countries)=>{
  const p=dash.params(); const cm=new Map(countries.map(c=>[c.country_id,c])); const months=[...new Set(cube.map(r=>r.month))].sort().slice(-12);
  const T=[["doc","doc_fraud","Forged document"],["income","income_fraud","Inflated income"],["identity","identity_fraud","Identity / synthetic"],["firstparty","firstparty_fraud","First-party"]];
  const acc=new Map();
  cube.forEach(r=>{ const c=cm.get(r.country_id); if(!c||!months.includes(r.month)||(p.region&&c.region!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)) return;
    T.forEach(([a,b,lab])=>{ const k=r.country_id+"|"+lab; let o=acc.get(k); if(!o){ o={country_id:r.country_id,country:c.country,region:c.region,type:lab,attempts:0,caught:0}; acc.set(k,o); } o.attempts+=Number(r["fraud_"+a]); o.caught+=Number(r["caught_"+b]); }); });
  return [...acc.values()].filter(o=>o.attempts>0).map(o=>({...o, missed_pct:Math.round((1-o.caught/o.attempts)*1000)/10}));
}});
dash.calc("tatprod", {inputs:["cube","countries","appetite"], title:"Turnaround by product, last 3 months", description:"Average hours in each step (KYC and credit over applications assessed, operations and total over disbursed loans) against each product's target.",
fn:(cube, countries, appetite)=>{
  const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const months=[...new Set(cube.map(r=>r.month))].sort().slice(-3);
  const prods=["Personal Loan","Auto Loan","Credit Card","SME Loan","Mortgage"];
  return prods.map(pr=>{ const rs=cube.filter(r=>r.product===pr&&months.includes(r.month)&&(!p.region||reg.get(r.country_id)===p.region)&&(!p.product||r.product===p.product)&&(!p.segment||r.segment===p.segment)&&(!p.country||r.country_id===p.country));
    const s=(k)=>rs.reduce((a,r)=>a+Number(r[k]),0); const sla=appetite.find(a=>a.type==="sla"&&a.key===pr); const ca=s("credit_assessed"), d=s("disbursed");
    if(!d) return null;
    return {product:pr, kyc_h:Math.round(s("tat_kyc_h")/ca*10)/10, credit_h:Math.round(s("tat_credit_h")/ca*10)/10, ops_h:Math.round(s("tat_ops_h")/d*10)/10, total_h:Math.round(s("tat_total_h")/d*10)/10,
      target_h:sla?Number(sla.good):null, sla_pct:Math.round(s("sla_met")/d*1000)/10, ftr_pct:Math.round(s("first_time_right")/d*1000)/10, manual_pct:Math.round(s("manual")/ca*1000)/10};
  }).filter(Boolean);
}});
dash.calc("chan", {inputs:["channels","countries"], title:"Sales channels by month", description:"Per channel and month after the region and market filters (product and segment do not split channels): conversion, fraud attempt rate and turnaround.",
fn:(channels, countries)=>{
  const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  channels.forEach(r=>{ if((p.region&&reg.get(r.country_id)!==p.region)||(p.country&&r.country_id!==p.country)) return;
    const k=r.channel+"|"+r.month; let o=acc.get(k); if(!o){ o={channel:r.channel,month:r.month,applications:0,disbursed:0,tat:0,sla:0,att:0,caught:0,missed:0}; acc.set(k,o); }
    o.applications+=Number(r.applications); o.disbursed+=Number(r.disbursed); o.tat+=Number(r.tat_total_h); o.sla+=Number(r.sla_met); o.att+=Number(r.fraud_attempts); o.caught+=Number(r.fraud_caught); o.missed+=Number(r.fraud_missed); });
  return [...acc.values()].map(o=>({channel:o.channel, month:o.month, applications:o.applications, conversion_pct:o.applications?Math.round(o.disbursed/o.applications*1000)/10:0,
    fraud_rate_pct:o.applications?Math.round(o.att/o.applications*1000)/10:0, fraud_missed:o.missed, tat_h:o.disbursed?Math.round(o.tat/o.disbursed*10)/10:0, sla_pct:o.disbursed?Math.round(o.sla/o.disbursed*1000)/10:0}))
    .sort((a,b)=>a.month<b.month?-1:1);
}});
dash.calc("control", {inputs:["orig"], title:"Which control caught fraud, last 12 months", description:"Fraud attempts caught before disbursal, by the first control that flagged them, and attempts that got through.",
fn:(orig)=>{ const r=orig.slice(-12); const s=(k)=>r.reduce((a,o)=>a+o[k],0); const att=s("fraud_attempts");
  return [["AI document check","caught_doc"],["Bureau mismatch","caught_bureau"],["Device & identity","caught_device"],["Manual review","caught_manual"]].map(([l,k])=>({control:l, caught:s(k), share_pct:att?Math.round(s(k)/att*1000)/10:0}))
    .concat([{control:"Not caught", caught:att-s("fraud_caught"), share_pct:att?Math.round((att-s("fraud_caught"))/att*1000)/10:0}]); }});
dash.calc("aiimpact", {inputs:["cube","countries"], title:"AI document check: before and after", description:"Operations hours per disbursed loan and first-time-right rate, Jan–Jun 2026 vs Jul–Nov 2026, for markets where the check went live in July 2026 and for the rest; after the region, product and segment filters.",
fn:(cube, countries)=>{
  const p=dash.params(); const cm=new Map(countries.map(c=>[c.country_id,c])); const acc={};
  cube.forEach(r=>{ const c=cm.get(r.country_id); if(!c||r.month<"2026-01"||(p.region&&c.region!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)) return;
    const g=(c.ai_document_check_live_from?"AI document check markets":"Other markets")+"|"+(r.month>="2026-07"?"after":"before");
    const o=acc[g]||(acc[g]={ops:0,d:0,ftr:0}); o.ops+=Number(r.tat_ops_h); o.d+=Number(r.disbursed); o.ftr+=Number(r.first_time_right); });
  return ["AI document check markets","Other markets"].map(gr=>{ const b=acc[gr+"|before"]||{ops:0,d:0,ftr:0}, a=acc[gr+"|after"]||{ops:0,d:0,ftr:0};
    return {group:gr, ops_h_before:b.d?Math.round(b.ops/b.d*10)/10:0, ops_h_after:a.d?Math.round(a.ops/a.d*10)/10:0, ftr_before_pct:b.d?Math.round(b.ftr/b.d*1000)/10:0, ftr_after_pct:a.d?Math.round(a.ftr/a.d*1000)/10:0}; });
}});
dash.calc("appactions", {inputs:["appkpi","chan","aiimpact","tatprod","fraudmap"], title:"Suggested actions for applications and fraud", description:"Rule-based cards: each names the signal, who decides, who brings the fix and which tool helps.",
fn:(appkpi, chan, aiimpact, tatprod, fraudmap)=>{
  const out=[]; const k=(m)=>(appkpi.find(x=>x.metric===m)||{}).value;
  const months=[...new Set(chan.map(r=>r.month))].sort().slice(-3); const byc={};
  chan.filter(r=>months.includes(r.month)).forEach(r=>{ const o=byc[r.channel]||(byc[r.channel]={a:0,f:0,m:0}); o.a+=r.applications; o.f+=r.applications*r.fraud_rate_pct/100; o.m+=r.fraud_missed; });
  const chs=Object.entries(byc).map(([c,o])=>({c,rate:o.a?o.f/o.a*100:0,missed:o.m})).sort((a,b)=>b.rate-a.rate);
  const catchp=k("fraud_catch_pct"), fp=k("fp_pct");
  if(catchp!=null && catchp<70) out.push({area:"Fraud control", priority:"High", decides:"CRO", owner:"Head of fraud control",
    signal:"Only "+catchp.toFixed(1)+"% of fraud attempts were caught before disbursal last month, and "+(fp!=null?fp.toFixed(1):"—")+"% of referrals were genuine customers held up.",
    action:"Give investigators the AI investigator data assistant so a case that took days of data pulls takes minutes, and re-tune rules with the Fraud Alert Tuner to cut false referrals.", tools:"AI investigator data assistant · Fraud Alert Tuner"});
  if(chs.length>1 && chs[0].rate>chs[chs.length-1].rate*1.3) out.push({area:"Sales channel", priority:"High", decides:"CEO / CRO", owner:"Head of distribution",
    signal:chs[0].c+" shows a fraud attempt rate of "+chs[0].rate.toFixed(1)+"% over the last 3 months, against "+chs[chs.length-1].rate.toFixed(1)+"% for "+chs[chs.length-1].c+".",
    action:"Audit the agents behind the riskiest applications, link shared phones, devices and bank accounts to find rings, and tie agent pay to 6-month loan performance.", tools:"Mule Network Explorer · Early-Warning Studio"});
  const ai=aiimpact.find(a=>a.group==="AI document check markets"), ot=aiimpact.find(a=>a.group==="Other markets");
  if(ai&&ot&&ai.ops_h_after<ai.ops_h_before) out.push({area:"Operations", priority:"Medium", decides:"COO", owner:"Head of operations",
    signal:"Where the AI document check went live in July, operations time fell from "+ai.ops_h_before.toFixed(1)+" to "+ai.ops_h_after.toFixed(1)+" hours a loan and first-time-right rose to "+ai.ftr_after_pct.toFixed(1)+"%. Other markets stayed at about "+ot.ops_h_after.toFixed(1)+" hours.",
    action:"Roll the AI document check out to the remaining markets, starting with those that have the longest operations time, and track first-time-right weekly.", tools:"AI document verifier"});
  const late=[...tatprod].sort((a,b)=>a.sla_pct-b.sla_pct)[0];
  if(late && late.sla_pct<92) out.push({area:"Credit decisions", priority:"Medium", decides:"COO / CRO", owner:"Head of credit",
    signal:late.product+" meets its "+late.target_h+"-hour target for only "+late.sla_pct.toFixed(1)+"% of loans; "+late.manual_pct.toFixed(0)+"% of its applications go to manual review.",
    action:"Use a test of auto-decision cut-offs to move the clearest low-risk applications to straight-through approval, and add underwriters in festive months.", tools:"Cut-off Studio · Cash-Flow Underwriting Lab"});
  return out;
}});

document.querySelectorAll("#watch-all").forEach(b=>b.addEventListener("click",()=>{ GL.watchAll=!GL.watchAll; b.textContent=GL.watchAll?"Show the top 10":"Show all 30 markets"; b.setAttribute("aria-expanded",GL.watchAll?"true":"false"); dash.draw("watch"); }));

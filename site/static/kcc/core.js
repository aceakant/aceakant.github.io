/* Kestriva Bank: shared helpers for every tab. Formats, filters, tabs, the show clock and the plan layer. */
(function(){ if(!document.getElementById("kcc")) return;
const K=window.K={
  C:["var(--accent)","var(--amber)","#8E7CF8","#5AA9FF","#FF8FB1"],                       // one colour per region
  STAGES:[["revenue","Revenue"],["customers","Customers"],["roe","Return on equity"],["past_due_30","Loans 30+ days late"]],
  CH:45000, LOOP:180000, played:{}, subs:new Set(),
  el(tag,cls,text){ const e=document.createElement(tag); if(cls) e.className=cls; if(text!=null) e.textContent=text; return e; },
  motionOK(){ return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: no-preference)").matches); },
  sh(){ const s=dash.data("shared"); return s.status==="ok"?s.data:null; },
  MS:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  ML:["January","February","March","April","May","June","July","August","September","October","November","December"],
  mlab(m){ const [y,mo]=m.split("-"); return K.MS[+mo-1]+" "+y.slice(2); }, mlong(m){ const [y,mo]=m.split("-"); return K.ML[+mo-1]+" "+y; },
  addM(m,k){ const [y,mo]=m.split("-").map(Number); const d=new Date(Date.UTC(y,mo-1+k,1)); return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"); },
  f0:d3.format(",.0f"), f1:d3.format(",.1f"), f2:d3.format(",.2f"),
  n3(v){ const a=Math.abs(v); return a>=100?K.f0(v):a>=10?K.f1(v):K.f2(v); },
  big(v){ const a=Math.abs(v); return a>=1e6?K.f2(v/1e6)+"M":K.f0(v); },
  fx(){ const f=dash.data("fx"); const c=dash.params().currency||"USD"; return (f.status==="ok"&&f.data?f.data:[]).find(x=>x.currency===c)||{currency:"USD",symbol:"$",per_usd:1,unit:"M",unit_size:1e6,name:"US dollar"}; },
  money(v){ const f=K.fx(); let x=v*f.per_usd/f.unit_size, u=f.unit; const a=Math.abs(x);
    if(u==="M"&&a>=1000){ x/=1000; u="bn"; } else if(u==="Cr"&&a>=100000){ x/=100000; u=" lakh Cr"; } else if(u==="Cr") u=" Cr"; else if(u==="bn"&&a>=1000){ x/=1000; u="tn"; }
    else if(u==="M"&&a<.1&&a>0){ x*=1000; u="K"; } else if(u==="bn"&&a<.1&&a>0){ x*=1000; u="M"; }
    return (x<0?"−":"")+f.symbol+K.n3(Math.abs(x))+u; },
  /* a small amount per head, in the chosen currency */
  unitMoney(v){ const f=K.fx(); return f.symbol+K.n3(v*f.per_usd); },
  D(k){ const s=K.sh(); return s?s.defs[k]:null; },
  fmt(k,v){ if(v==null||!isFinite(v)) return "n/a"; const d=K.D(k)||{unit:""};
    return d.unit==="$"?K.money(v):d.unit==="%"?K.minus(v,K.dp(k))+"%":d.unit==="bps"?K.minus(v,k==="fraud_loss_bps"?1:0)+" bps":d.unit==="pts"?K.minus(v,1)+" pts":d.unit==="h"?K.f1(v)+" h":d.unit==="$u"?K.unitMoney(v):v<100?K.f2(v):K.big(v); },
  dp(k){ const d=K.D(k)||{}; return d.unit==="bps"?(k==="fraud_loss_bps"?1:0):k==="lcr"?0:["nim","uptime","past_due_30","reserve_cover","deposit_margin","card_loss","complaints"].includes(k)?2:1; },
  minus(v,n){ return (v<0&&Math.abs(v)>=.5*10**-n?"−":"")+Math.abs(v).toFixed(n); },
  /* gap between a figure and its plan: per cent for amounts, points for rates */
  gap(k,a,p){ const d=K.D(k); if(p==null||a==null) return null; if(["$","n","$u","h"].includes(d.unit)){ const g=(a-p)/Math.abs(p||1)*100; return {v:g, t:(g>=0?"+":"−")+Math.abs(g).toFixed(1)+"%"}; }
    const n=K.dp(k), g=+(+a.toFixed(n)-+p.toFixed(n)).toFixed(n); return {v:g, t:(g>=0?"+":"−")+Math.abs(g).toFixed(n)+(d.unit==="bps"?" bps":" pts")}; },
  ahead(k,a,p){ const d=K.D(k); return d.better==="lower"?a<=p:a>=p; },
  lim(k){ const d=K.D(k); return d.good==null?null:(d.better==="lower"?"at most ":"at least ")+K.fmt(k,d.good); },
  SC:{green:"var(--safe)",amber:"var(--amber)",red:"var(--risk)"}, SW:{green:"On track",amber:"Watch",red:"Act"}, SCL:{green:"good",amber:"warnc",red:"badc"},
  score(k,x){ const a=K.D(k), g=a.good, w=a.warn; if(g==null) return 100; const hi=a.better==="higher", bad=hi?w-(g-w):w+(w-g);
    return Math.round(hi?(x>=g?100:x>=w?50+50*(x-w)/(g-w):Math.max(0,50*(x-bad)/(w-bad))):(x<=g?100:x<=w?50+50*(w-x)/(w-g):Math.max(0,50*(bad-x)/(bad-w)))); },
  limStatus(k,x){ const a=K.D(k); if(a.good==null) return "green"; return a.better==="higher"?(x>=a.good?"green":x>=a.warn?"amber":"red"):(x<=a.good?"green":x<=a.warn?"amber":"red"); },
  /* where we are: the key of the chosen slice, falling back to a wider one when a figure is not split that finely */
  scope(o){ const p=Object.assign({},dash.params(),o||{}); const pl=p.market!==""?"m"+p.market:p.region!==""?"r"+p.region:""; return p.line!==""?"l"+p.line+pl:(pl||"b"); },
  at(T,k,o){ const p=Object.assign({},dash.params(),o||{}), S=T.series[k]; const tryK=[K.scope(p),K.scope(Object.assign({},p,{line:""})),K.scope(Object.assign({},p,{line:"",market:""})),"b"]; const key=tryK.find(x=>S[x]);
    return {key,a:S[key][0],p:S[key][1],now:S[key][0][S[key][0].length-1],plan:S[key][1][S[key][1].length-1],ly:S[key][0].length>12?S[key][0][S[key][0].length-13]:null,st:T.status[k][key],fc:(T.forecast[k]||{})[key]||null}; },
  place(p){ p=p||dash.params(); const s=K.sh(); if(!s) return ""; return p.market!==""?s.markets[+p.market][1]:p.region!==""?s.regions[+p.region]:""; },
  scopeName(key){ const s=K.sh(); if(key==="b") return "Whole bank"; const m=key.match(/^(?:l(\d+))?(?:([rm])(\d+))?$/); const a=[]; if(m[1]!=null) a.push(s.lines[+m[1]]); if(m[2]) a.push(m[2]==="r"?s.regions[+m[3]]:s.markets[+m[3]][1]); return a.join(", "); },
  /* the 3-minute show clock */
  t0:performance.now(), off:0, holdAt:null, manualI:23, manualS:0,
  now(){ const n=K.holdAt!=null?K.holdAt:performance.now(); return ((n-K.t0+K.off)%K.LOOP+K.LOOP)%K.LOOP; },
  stage(){ return K.motionOK()?Math.floor(K.now()/K.CH):K.manualS; },
  idx(n){ if(!K.motionOK()) return Math.min(n-1,K.manualI); return Math.min(n-1,Math.floor((K.now()%K.CH)/K.CH*n)); },
  stepMs(n){ return K.CH/n; },
  jump(s){ if(!K.motionOK()) K.manualS=s; else K.off+=s*K.CH-K.now(); K.fire(); },
  hold(on){ if(on&&K.holdAt==null) K.holdAt=performance.now(); else if(!on&&K.holdAt!=null){ K.off-=performance.now()-K.holdAt; K.holdAt=null; } },
  fire(){ K.subs.forEach(f=>{ try{ f(); }catch(e){} }); },
  tip(el){ const t=K.el("div","tip"); el.appendChild(t); return {
    show(lines,x,y){ t.replaceChildren(); lines.forEach((l,i)=>{ const d=document.createElement("div"); if(i===0) d.appendChild(K.el("b",null,l)); else d.textContent=l; t.appendChild(d); });
      const W=el.clientWidth, tw=t.offsetWidth||150; let left=x+14; if(left+tw>W) left=x-tw-14; if(left<0) left=Math.max(0,(W-tw)/2); t.style.left=left+"px"; t.style.top=Math.max(0,y-10)+"px"; t.style.opacity=1; },
    hide(){ t.style.opacity=0; } }; },
  wait(el,...ss){ if(ss.every(s=>s.status==="ok"&&s.data)&&K.sh()) return true; const bad=ss.some(s=>s.status==="error")||dash.data("shared").status==="error"; el.replaceChildren(K.el("p","sub",bad?"This part could not load. Check your connection and reload the page.":"Loading…")); return false; },
  pick(i){ const p=dash.params(), s=K.sh(), o={market:p.market===String(i)?"":i}; if(o.market!==""&&p.region!==""&&+p.region!==s.markets[i][2]) o.region=""; dash.setParams(o); },
  /* ---- shared pieces for the tabs ---- */
  S:["var(--s1)","var(--s2)","var(--s3)","var(--s4)","var(--s5)","var(--s6)"],              // categories: checked for colour-blind readers, dark and light
  svg(e,W,H,label){ return d3.select(e).append("svg").attr("width",W).attr("height",H).attr("viewBox",`0 0 ${W} ${H}`).attr("role","img").attr("aria-label",label); },
  inSel(i,p){ p=p||dash.params(); const m=K.sh().markets[i]; return p.market!==""?+p.market===i:p.region===""||+p.region===m[2]; },
  mk(p){ return d3.range(K.sh().markets.length).filter(i=>K.inSel(i,p)); },
  pct(v,n){ return v==null||!isFinite(v)?"n/a":K.minus(v,n==null?1:n)+"%"; },
  sgn(v,n,u){ return v==null||!isFinite(v)?"n/a":(v>=0?"+":"−")+Math.abs(v).toFixed(n==null?1:n)+(u==null?"%":u); },
  chg(v,n){ return v==null||!isFinite(v)?"n/a":(v>=0?"up ":"down ")+Math.abs(v).toFixed(n==null?1:n)+"%"; },
  /* a y scale with round ticks in the currency on screen; t = the tick values */
  yscale(dm,range,money,n){ const r=money?K.fx().per_usd:1, s=d3.scaleLinear().domain(dm.map(v=>v*r)).nice(n), y=d3.scaleLinear(s.domain().map(v=>v/r),range); y.t=s.ticks(n).map(v=>v/r); return y; },
  peersOf(){ const p=dash.params(), g=p.market!==""?K.sh().markets[+p.market][2]:+p.region; return K.mk({market:"",region:String(g)}); },
  kn(v){ const a=Math.abs(v); return a>=1e6?K.f2(v/1e6)+"M":a>=1e4?K.f1(v/1000)+"K":K.f0(v); },
  many(a,n){ const t=a.slice(); if(!t.length) return ""; return t.length===1?t[0]:t.slice(0,-1).join(", ")+" and "+t[t.length-1]; },
  /* a row of choice buttons: <div class="seg" id=..><button data-v=..> */
  seg(id,start,fn){ const bs=document.querySelectorAll("#"+id+" button"), o={v:start}; bs.forEach(x=>{ x.type="button"; x.classList.add("btn"); const set=()=>bs.forEach(z=>{ const on=z.dataset.v===o.v; z.classList.toggle("on",on); z.setAttribute("aria-pressed",on); }); x.addEventListener("click",()=>{ o.v=x.dataset.v; set(); fn(); }); set(); }); return o; },
  factGrid(e,list){ const g=K.el("div","kc-facts"); list.forEach(([a,v,c])=>{ const d=K.el("div"); d.append(K.el("small",null,a),K.el("b",null,v)); if(c) d.append(K.el("em",null,c)); g.appendChild(d); }); e.appendChild(g); return g; },
  key(e,list,lead){ const lg=K.el("p","kc-key"); if(lead) lg.append(K.el("b",null,lead)); list.forEach(([n,c,dash])=>{ const q=K.el("span"), i=K.el("i",dash?"ln":"sw"); i.style[dash?"borderColor":"background"]=c; q.append(i,document.createTextNode(n)); lg.appendChild(q); }); e.appendChild(lg); return lg; },
  table(e,heads,rows,o){ o=o||{}; const w=K.el("div","tablewrap"), t=K.el("table","wt kc-t"+(o.cls?" "+o.cls:"")), h=K.el("thead"), hr=K.el("tr"), tb=K.el("tbody"); heads.forEach(x=>hr.appendChild(K.el("th",null,x))); h.appendChild(hr);
    rows.forEach(r=>{ const tr=K.el("tr",r.on?"on":null); r.c.forEach((c,j)=>{ const td=K.el("td"); if(c&&c.nodeType) td.appendChild(c); else if(c&&typeof c==="object"){ td.textContent=c.t; if(c.cls) td.className=c.cls; if(c.bg) td.style.background=c.bg; } else td.textContent=c; tr.appendChild(td); }); if(r.dim) tr.style.opacity=.4; if(r.go){ tr.style.cursor="pointer"; tr.addEventListener("click",r.go); } else tr.style.cursor="default"; tb.appendChild(tr); }); t.append(h,tb); w.appendChild(t); e.appendChild(w); return t; },
  mname(i){ const c=K.el("span"), sw=K.el("i","sw"), m=K.sh().markets[i], bt=K.el("button","kc-link",m[1]); bt.type="button"; sw.style.background=K.C[m[2]]; c.append(sw,bt); return c; },
  /* lines (or stacked bars) over the months, with a crosshair. series: [{n,v,c,dash}] */
  lines(e,o){ const M=o.M||K.sh().months, n=M.length, W=Math.max(270,e.clientWidth), H=o.H||230, bars=o.kind==="stack", f=o.fmt, ax=(v)=>v===0&&!/%/.test(f(0))?"0":f(v), sers=o.series; const tot=M.map((_,i)=>d3.sum(sers,s=>Math.max(0,s.v[i]))), low=M.map((_,i)=>d3.sum(sers,s=>Math.min(0,s.v[i]))); let dm=bars?[Math.min(0,d3.min(low)),d3.max(tot)]:d3.extent(sers.flatMap(s=>s.v).filter(v=>v!=null)); if(o.zero) dm=[Math.min(0,dm[0]),Math.max(0,dm[1])]; if(o.dom) dm=o.dom;
    const y=K.yscale(dm,[H-26,10],o.money||f===K.money,4), L=13+7.5*d3.max(y.t,v=>ax(v).length), x=bars?d3.scaleBand(d3.range(n),[L,W-6]).paddingInner(.22):d3.scaleLinear([0,n-1],[L+4,W-12]), cx=(i)=>bars?x(i)+x.bandwidth()/2:x(i), s=K.svg(e,W,H,o.label); s.append("g").attr("class","grid").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).tickValues(y.t).tickSize(-(W-L-6)).tickFormat("")); s.append("g").attr("class","axis").attr("transform",`translate(${L},0)`).call(d3.axisLeft(y).tickValues(y.t).tickFormat(ax)).select(".domain").remove();
    const st=(W-L)/n*3<46?6:3; M.forEach((m,i)=>{ if(i%(o.step||st)===0&&cx(i)<W-18) s.append("text").attr("x",cx(i)).attr("y",H-6).attr("text-anchor","middle").text(o.xl?o.xl(m,i):K.mlab(m)); });
    if(y.domain()[0]<0) s.append("line").attr("x1",L).attr("x2",W-6).attr("y1",y(0)).attr("y2",y(0)).style("stroke","var(--cds-chart-reference)");
    if(bars){ const up=M.map(()=>0), dn=M.map(()=>0); sers.forEach((q,j)=>{ s.append("g").selectAll("rect").data(q.v).join("rect").attr("x",(d,i)=>x(i)).attr("width",x.bandwidth()).attr("rx",j===sers.length-1||sers.length===1?2:0).attr("y",(d,i)=>{ if(d>=0){ up[i]+=d; return y(up[i])+(j?0:0); } const t=y(dn[i]); dn[i]+=d; return t; }).attr("height",d=>Math.max(0,Math.abs(y(d)-y(0))-(sers.length>1?1.5:0))).style("fill",(d)=>typeof q.c==="function"?q.c(d):q.c); }); }
    else sers.forEach(q=>{ s.append("path").attr("d",d3.line().defined(d=>d!=null).x((d,i)=>cx(i)).y(d=>y(d))(q.v)).attr("fill","none").style("stroke",q.c).attr("stroke-width",q.w||2).attr("stroke-linejoin","round").attr("stroke-dasharray",q.dash?"4 3":null); });
    if(o.after) o.after(s,cx,y,W,H); const hair=s.append("line").attr("y1",10).attr("y2",H-26).style("stroke","var(--cds-chart-reference)").attr("opacity",0), t=K.tip(e); s.append("rect").attr("x",L).attr("y",0).attr("width",W-L).attr("height",H).attr("fill","transparent").on("pointermove",ev=>{ const [px,py]=d3.pointer(ev,e); let i=0, best=1e9; for(let k=0;k<n;k++){ const d=Math.abs(cx(k)-px); if(d<best){ best=d; i=k; } } hair.attr("x1",cx(i)).attr("x2",cx(i)).attr("opacity",1); t.show([o.xt?o.xt(M[i],i):K.mlab(M[i])].concat(sers.filter(q=>q.v[i]!=null).map(q=>q.n+" "+(q.f||f)(q.v[i])),o.extra?o.extra(i):[]),px,py-30); }).on("pointerleave",()=>{ t.hide(); hair.attr("opacity",0); });
    if(sers.length>1&&!o.nokey) K.key(e,sers.map(q=>[q.n,q.c,q.dash||!bars])); return s; },
  /* an AI note box on a tab: mounted once, the first time the tab opens */
  note(tab,id,facts){ dash.onData(()=>{ const h=document.getElementById(id); if(K.tab!==tab||!h||h.childElementCount||!window.AkNote||!K.noteRoles) return; window.AkNote.mount(h,{tool:"bank-command-centre",sub:K.noteSub,roles:K.noteRoles,facts}); }); },
  /* facts every tab's note starts from: its own headline figures, then the reader's own figures for the whole bank */
  tabFacts(role,T,keys){ const S=K.sh(), o={report_month:K.mlong(S.months[23]),selection:K.scopeName(K.scope()),currency:K.fx().name,actions_due_by:"15 "+K.mlong(K.addM(S.months[23],2))}; keys.forEach(k=>{ const r=K.at(T,k); o[S.defs[k].label]=K.say(k,{a:r.now,p:r.plan,y:r.ly,f:r.fc?r.fc[0][11]:null,st:r.st},r.key===K.scope()?"":K.scopeName(r.key)); });
    K.ROLE_KEYS[role].filter(k=>!keys.includes(k)).slice(0,5).forEach(k=>{ const h=S.headlines.find(x=>x.key===k); o[S.defs[k].label]=K.say(k,{a:h.actual,p:h.plan,y:h.last_year,f:h.forecast,st:h.status},"Whole bank"); }); return o; },
  TOOLS:{"Early-Warning Studio":["early-warning-studio.html","2026-11-22"],"Cut-off Studio":["cut-off-studio.html","2026-11-05"],"Risk Appetite Builder":["risk-appetite-builder.html","2026-12-09"],"Portfolio Monte Carlo":["portfolio-monte-carlo.html","2026-12-01"],
    "Fraud ROI Calculator":["fraud-roi.html","2026-11-05"],"Analyst on Call":["analyst.html","2026-11-05"],"Model Risk Check":["model-risk.html","2026-11-05"],"Cash-Flow Underwriting Lab":["cash-flow-underwriting.html","2026-12-16"],
    "Data Quality Scorecard":["data-quality-scorecard.html","2026-12-23"],"Model Drift Monitor":["model-drift-monitor.html","2026-12-30"],"AI Document Checker":["doc-checker.html","2027-01-06"],"KRI Matrix Builder":["kri-matrix.html","2027-01-13"],
    "Unified Risk Scorecard":["unified-risk-scorecard.html","2027-01-20"],"Boardroom Risk Pack":["boardroom-pack.html","2027-01-27"]},
  toolEls(str){ const out=[], today=new Date().toISOString().slice(0,10); str.split(" · ").forEach((n,i)=>{ if(i) out.push(document.createTextNode(" · ")); const t=K.TOOLS[n];
    if(t&&today>=t[1]){ const a=K.el("a",null,n); a.href=t[0]; out.push(a); } else out.push(K.el("span",null,n+(t?" (coming soon)":""))); }); return out; },
  cards(el,data,empty){ el.replaceChildren(); if(!data.length){ el.appendChild(K.el("p","sub",empty)); return; }
    data.forEach(a=>{ const c=K.el("div","card act"); c.appendChild(K.el("h3",null,a.area)); const m=K.el("div","meta"); m.append(K.el("span","pill "+(a.priority==="High"?"badc":a.priority==="Opportunity"?"good":"warnc"),a.priority));
      const ac=K.el("p"); ac.append(K.el("b",null,"Action: "),document.createTextNode(a.action)); const w=K.el("p","kc-who"); w.append(K.el("b",null,"Owner: "),document.createTextNode(a.owner+". "),K.el("b",null,"Decides: "),document.createTextNode(a.decides+", by "+a.by+"."));
      const t=K.el("p","glc-tools"); t.append(K.el("b",null,"Tools: "),...K.toolEls(a.tools)); c.append(m,K.el("p","sig",a.signal),ac,w,t); el.appendChild(c); }); }
};
setInterval(()=>K.fire(),120);

/* ---------- tabs: four groups, thirteen tabs ---------- */
K.GROUPS=["Customers and deposits","Credit journeys","Risk and performance","People and results"];
K.TABS=[
 ["glance",1,"Bank at a glance",0,true],["customers",2,"Customers and channels",0,true,"Who joins and how: the joining funnel, electronic identity checks, active app and web users, branches and what they sell, main-bank share, value by joining group, complaints and customer score."],
 ["accounts",3,"Accounts, payments and FX",0,true,"Balances by account type, deposit margin, money in motion kept, payments and currency exchange, and how steady the deposits are, with a live stream of transactions and an hour-by-day heat clock."],
 ["wealth",4,"Premium, wealth and cross-sell",0,true,"Upgrades to premium, client investment assets and inflows, first-time investors, and every offer measured against a control group."],
 ["cardjourney",5,"Card acquisition journey",1,false,"Ten gates from application to first spend, by channel and partner, with volume, pass rate, time and automatic share at each gate."],
 ["loanjourney",6,"Loan journeys",1,false,"Home, auto, personal and small-business loans from application to payout, by channel."],
 ["cards",7,"Cards and connected commerce",1,false,"The card book, spend, rewards, travel and offers, instalment plans, and the case for a new card with its break-even point."],
 ["scorecards",8,"Scorecards and cut-offs",1,false,"Six scorecards, how well each separates good from bad, the two-score matrix, cut-off lines and fairness by age band and region."],
 ["portfolio",9,"Portfolio and credit cost",2,false,"Arrears, roll rates, loan vintages, expected-loss stages and credit cost against plan."],
 ["collections",10,"Collections and recoveries",2,false,"Contact, promises, accounts brought up to date, recoveries and hardship plans."],
 ["fraud",11,"Fraud, crime and compliance",2,false,"Application and transaction fraud, scams, mule accounts, money-laundering alerts, sanctions checks and audit findings."],
 ["teams",12,"Teams, technology and process",3,false,"Branches, support, operations, uptime and incidents, and what each AI tool saves."],
 ["results",13,"Quarterly results",3,false,"Profit and loss, returns, capital, the business-line scorecard, a stress test and a board pack."]];
const $$=(q)=>document.querySelectorAll("#kcc "+q);
K.headTable=(keys)=>{ const s=K.sh(); const w=K.el("div","tablewrap"), t=K.el("table","wt kc-heads"); const hr=K.el("tr"); ["Figure","Status","Actual","Plan","In 12 months","Target"].forEach(x=>hr.appendChild(K.el("th",null,x))); const th=K.el("thead"); th.appendChild(hr); const tb=K.el("tbody");
  s.headlines.filter(h=>keys(h)).forEach(h=>{ const tr=K.el("tr"); const c1=K.el("td"), c=K.el("td"); c1.append(K.el("b",null,s.defs[h.key].label)); c.appendChild(K.el("span","pill "+K.SCL[h.status],K.SW[h.status])); tr.append(c1,c,K.el("td",null,K.fmt(h.key,h.actual)),K.el("td",null,K.fmt(h.key,h.plan)),K.el("td",null,K.fmt(h.key,h.forecast)),K.el("td",null,h.basis==="plan"?"the plan":K.lim(h.key))); tb.appendChild(tr); }); t.append(th,tb); w.appendChild(t); return w; };
dash.draw("soon",(el)=>{ if(!K.sh()) return; const t=K.TABS.find(x=>x[0]===K.tab); if(!t) return; el.replaceChildren(); const c=K.el("div","card"); c.append(K.el("p","eyebrow","Tab "+t[1]+" · being built"),K.el("h2",null,t[2]),K.el("p","sub",t[5])); const mine=h=>K.D(h.key).tab===t[1]; if(K.sh().headlines.some(mine)) c.append(K.el("p","sub","Its headline figures are ready now, for the whole bank in "+K.mlong(K.sh().months[23])+":"),K.headTable(mine)); el.appendChild(c); });
K.openTab=(id,push)=>{ let t=K.TABS.find(x=>x[0]===id)||K.TABS[0]; K.tab=t[0]; K.group=t[3];
  $$("section.tab").forEach(s=>{ s.hidden=s.id!=="tab-"+(t[4]?t[0]:"soon"); }); K.nav(); if(push!==false) dash.setLink("tab-"+t[0]); dash.rerun(); };
K.nav=()=>{ const g=document.querySelector("#kc-groups"), b=document.querySelector("#kc-tabs"); g.replaceChildren(); b.replaceChildren();
  K.GROUPS.forEach((n,i)=>{ const x=K.el("button",i===K.group?"on":null,n); x.type="button"; x.setAttribute("aria-pressed",i===K.group); x.addEventListener("click",()=>K.openTab(K.TABS.find(t=>t[3]===i)[0])); g.appendChild(x); });
  K.TABS.filter(t=>t[3]===K.group).forEach(t=>{ const on=t[0]===K.tab, x=K.el("button",(on?"on":"")+(t[4]?"":" soon"),t[1]+" · "+t[2]); x.type="button"; x.setAttribute("role","tab"); x.setAttribute("aria-selected",on); x.addEventListener("click",()=>K.openTab(t[0])); b.appendChild(x); });
  [g,b].forEach(r=>{ const on=r.querySelector(".on"); if(on) r.scrollLeft=Math.max(0,on.offsetLeft-r.offsetLeft-12); }); };
(function(){ const h=(location.hash||"").replace("#tab-",""); K.openTab(K.TABS.some(t=>t[0]===h)?h:"glance",false); })();
window.addEventListener("hashchange",()=>{ const h=(location.hash||"").replace("#tab-",""); if(K.TABS.some(t=>t[0]===h)&&h!==K.tab) K.openTab(h,false); });

/* ---------- filters ---------- */
const FL=[["f-currency","currency"],["f-region","region"],["f-market","market"],["f-line","line"],["f-segment","segment"],["f-channel","channel"]]; const FN={region:"region",market:"market",line:"business line",segment:"segment",channel:"channel"};
FL.forEach(([id,k])=>{ const s=document.getElementById(id); s.addEventListener("change",()=>{ const o={[k]:s.value}; if(k==="region") o.market=""; dash.setParams(o); }); });
document.getElementById("f-reset").addEventListener("click",()=>dash.resetParams());
const ft=document.getElementById("f-toggle"), fp=document.getElementById("filters"); const setF=(o)=>{ fp.hidden=!o; ft.setAttribute("aria-expanded",o); }; setF(window.innerWidth>760); ft.addEventListener("click",()=>setF(fp.hidden));
let filled=false;
dash.onData(()=>{ const s=K.sh(); if(!s) return; const p=dash.params(); const opt=(id,list)=>{ const e=document.getElementById(id); list.forEach(([v,t])=>{ const o=K.el("option",null,t); o.value=v; e.appendChild(o); }); };
  if(!filled){ filled=true; opt("f-region",s.regions.map((r,i)=>[i,r])); opt("f-line",s.lines.map((r,i)=>[i,r])); opt("f-segment",s.segments.map((r,i)=>[i,r])); opt("f-channel",s.channels.map((r,i)=>[i,r])); }
  const m=document.getElementById("f-market"); if(m.dataset.r!==p.region){ m.dataset.r=p.region; m.replaceChildren(m.options[0]); s.markets.map((x,i)=>[i,x[1],x[2]]).filter(x=>p.region===""||+p.region===x[2]).sort((a,b)=>a[1]<b[1]?-1:1).forEach(x=>{ const o=K.el("option",null,x[1]); o.value=x[0]; m.appendChild(o); }); }
  FL.forEach(([id,k])=>{ const e=document.getElementById(id); if(document.activeElement!==e||e.value!==p[k]) e.value=p[k]; });
  const n=Object.keys(FN).filter(k=>p[k]!=="").length; ft.textContent="Filters"+(n?" ("+n+")":""); ft.classList.toggle("on",n>0);
  /* every card says which chosen filters it cannot follow */
  $$("[data-follows]").forEach(c=>{ const f=c.dataset.follows.split(" "); const miss=Object.keys(FN).filter(k=>p[k]!==""&&!f.includes(k)); let e=c.querySelector(":scope > .kc-nofollow"); if(!miss.length){ if(e) e.remove(); return; }
    if(!e){ e=K.el("p","kc-nofollow"); const h=c.querySelector(":scope > h2"); if(h) h.after(e); else c.prepend(e); } e.textContent="Not split by "+miss.map(k=>FN[k]).join(" or ")+", so that choice does not change this card."; }); });
$$(".card").forEach(c=>{ c.addEventListener("pointerenter",e=>{ if(e.pointerType==="mouse"&&c.id==="globe-card") K.hold(true); }); c.addEventListener("pointerleave",e=>{ if(e.pointerType==="mouse") K.hold(false); }); });
})();

/* Stage 2: Portfolio performance and Collections tabs. */

/* ---------- Workbench tools: link only the ones that are live today ---------- */
GL.TOOLS={"Early-Warning Studio":["early-warning-studio.html","2026-11-22"],"Cut-off Studio":["cut-off-studio.html","2026-11-05"],"Risk Appetite Builder":["risk-appetite-builder.html","2026-12-09"],
  "Portfolio Monte Carlo":["portfolio-monte-carlo.html","2026-12-01"],"Fraud ROI Calculator":["fraud-roi.html","2026-11-05"],"Analyst on Call":["analyst.html","2026-11-05"],"Model Risk Check":["model-risk.html","2026-11-05"],
  "Cash-Flow Underwriting Lab":["cash-flow-underwriting.html","2026-12-16"],"Data Quality Scorecard":["data-quality-scorecard.html","2026-12-23"],"Model Drift Monitor":["model-drift-monitor.html","2026-12-30"],
  "AI Document Checker":["doc-checker.html","2027-01-06"],"KRI Matrix Builder":["kri-matrix.html","2027-01-13"],"Unified Risk Scorecard":["unified-risk-scorecard.html","2027-01-20"],"Boardroom Risk Pack":["boardroom-pack.html","2027-01-27"]};
GL.toolEls=(str)=>{ const out=[]; const today=new Date().toISOString().slice(0,10); const root=(document.getElementById("glc").getAttribute("data-base")||"").replace(/static\/glc\/data\/$/,"");
  str.split(" · ").forEach((name,i)=>{ if(i) out.push(document.createTextNode(" · ")); const t=GL.TOOLS[name];
    if(t&&today>=t[1]){ const a=document.createElement("a"); a.href=root+t[0]; a.textContent=name; out.push(a); }
    else { const s=document.createElement("span"); s.textContent=name+(t||/Tuner|Explorer|Prioritiser|Finder|Explainer/.test(name)?" (coming soon)":""); out.push(s); } }); return out; };
GL.cards=(el,data,empty)=>{ el.replaceChildren(); if(!data.length){ el.textContent=empty; return; }
  data.forEach(a=>{ const c=document.createElement("div"); c.className="card act";
    const h=document.createElement("h3"); h.textContent=a.area;
    const m=document.createElement("div"); m.className="meta"; const p=document.createElement("span"); p.className="pill "+(a.priority==="High"?"badc":a.priority==="Opportunity"?"good":"warnc"); p.textContent=a.priority; m.append(p, document.createTextNode("  Decides: "+a.decides+" · Brings the fix: "+a.owner));
    const s=document.createElement("p"); s.className="sig"; s.textContent=a.signal;
    const ac=document.createElement("p"); const b=document.createElement("b"); b.textContent="Action: "; ac.append(b, document.createTextNode(a.action));
    const t=document.createElement("p"); t.className="glc-tools"; const tb=document.createElement("b"); tb.textContent="Tools: "; t.append(tb, ...GL.toolEls(a.tools));
    c.append(h,m,s,ac,t); el.appendChild(c); }); };
dash.draw("appactions",(el)=>{ const A=dash.data("appactions"); if(!GL.wait(el,A,"the suggested actions")) return; GL.cards(el,A.data,"No action needed on these filters: every rule is within its limit."); });

dash.loader("vintage", {description:"Column names once, rows as lists of values in that order.", fn:({answer})=>{ const c=answer.columns; return {columns:c, rows:answer.rows.map(a=>{ const o={}; c.forEach((k,i)=>{ o[k]=a[i]; }); return o; })}; }});
const GLF2=(r,p,reg)=>(!p.region||reg.get(r.country_id)===p.region)&&(!p.product||r.product===p.product)&&(!p.segment||r.segment===p.segment)&&(!p.country||r.country_id===p.country);

/* ================= PORTFOLIO ================= */
dash.calc("book", {inputs:["cube","countries","fx"], title:"Live book by month", description:"Outstanding by DPD bucket, roll counts, write-offs and collections per month, after every filter; amounts in the chosen currency.",
fn:(cube, countries, fx)=>{
  const p=dash.params(); const k=glFx(fx); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  const F=["aum_usd_m","current_usd_m","b1_usd_m","b2_usd_m","b3_usd_m","npa_usd_m","dpd30_usd_m","written_off_usd_m","fraud_written_off_usd_m","due_usd_m","collected_usd_m","disbursed_usd_m"];
  const C=["roll_c_b1","roll_b1_c","roll_b1_b2","roll_b2_c","roll_b2_b3","roll_b3_c","roll_b3_npa","roll_npa_c","live_accounts"];
  cube.forEach(r=>{ if(!GLF2(r,p,reg)) return; let o=acc.get(r.month); if(!o){ o={month:r.month}; F.concat(C).forEach(f=>o[f]=0); acc.set(r.month,o); } F.concat(C).forEach(f=>{ o[f]+=Number(r[f]); }); });
  return [...acc.values()].sort((a,b)=>a.month<b.month?-1:1).map(o=>{ const q={month:o.month}; F.forEach(f=>{ q[f.replace("_usd_m","_m")]=Math.round(o[f]*k*100)/100; }); C.forEach(f=>q[f]=o[f]); return q; });
}});
dash.calc("pkpi", {inputs:["book"], title:"Portfolio KPIs, latest vs previous month", description:"Book size, delinquency, roll rates and losses from the monthly book; change is % for amounts, percentage points for rates.",
fn:(book)=>{
  if(book.length<13) return [];
  const n=book.length, L=book[n-1], P=book[n-2];
  const f=(o,i)=>{ const yr=book.slice(Math.max(0,i-11),i+1); const avg=d3.mean(yr,r=>r.aum_m)||1;
    return {aum_m:o.aum_m, dpd30_pct:o.aum_m?o.dpd30_m/o.aum_m*100:0, npa_pct:o.aum_m?o.npa_m/o.aum_m*100:0,
      roll_fwd_pct:(o.roll_b1_c+o.roll_b1_b2)?o.roll_b1_b2/(o.roll_b1_c+o.roll_b1_b2)*100:0, npa_roll_pct:(o.roll_b3_c+o.roll_b3_npa)?o.roll_b3_npa/(o.roll_b3_c+o.roll_b3_npa)*100:0,
      cor_pct:d3.sum(yr,r=>r.written_off_m)/avg*100, fraud_wo_pct:d3.sum(yr,r=>r.written_off_m)?d3.sum(yr,r=>r.fraud_written_off_m)/d3.sum(yr,r=>r.written_off_m)*100:0}; };
  const a=f(L,n-1), b=f(P,n-2);
  return Object.keys(a).map(key=>{ const rate=key.endsWith("_pct"); const v=key==="aum_m"?glR(a[key]):Math.round(a[key]*100)/100;
    return {metric:key, month:L.month, value:v, change: rate?Math.round((a[key]-b[key])*100)/100:(b[key]?Math.round((a[key]/b[key]-1)*1000)/10:0), unit:rate?"pp":"%"}; });
}});
const PKF={aum_m:(v)=>GL.money(v), dpd30_pct:(v)=>v.toFixed(2)+"%", npa_pct:(v)=>v.toFixed(2)+"%", roll_fwd_pct:(v)=>v.toFixed(1)+"%", npa_roll_pct:(v)=>v.toFixed(1)+"%", cor_pct:(v)=>v.toFixed(2)+"%", fraud_wo_pct:(v)=>v.toFixed(1)+"%"};
const PUP={aum_m:true, dpd30_pct:false, npa_pct:false, roll_fwd_pct:false, npa_roll_pct:false, cor_pct:false, fraud_wo_pct:false};
dash.draw("pkpi-v",(el)=>{ const k=dash.data("pkpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
  if(r.metric==="aum_m") el.replaceChildren(...GL.moneyEl(r.value,"pkpi","value","metric=aum_m")); else el.textContent=PKF[r.metric](r.value); });
dash.draw("pkpi-d",(el)=>{ const k=dash.data("pkpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
  const good=(r.change>=0)===PUP[r.metric]; el.className="d "+(Math.abs(r.change)<0.005?"":(good?"good":"badc"));
  el.textContent=(r.change>0?"▲ +":r.change<0?"▼ ":"")+(r.unit==="pp"?r.change.toFixed(2)+" pp":r.change.toFixed(1)+"%")+" vs "+GL.mlab(glPrev(r.month)); });

/* Roll-rate cascade: accounts tumbling down the DPD staircase or curing back to current */
dash.draw("cascade",{
  mount(el){ const box=document.createElement("div"); box.className="chart"; box.style.minHeight="380px"; el.replaceChildren(box); const st={box,li:-1,raf:null};
    st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const B=dash.data("book"), box=st.box; if(B.status!=="ok"||!B.data||!B.data.length){ st.render=null; box.replaceChildren(); box.textContent=B.status==="error"?"Could not load the book.":"—"; return; }
    const rows=B.data; st.n=rows.length; const W=Math.max(300,box.clientWidth), nar=W<560, H=nar?460:380;
    const N=[["Current","current_m","var(--safe)"],["1–30 DPD","b1_m","var(--amber)"],["31–60 DPD","b2_m","#FFA45C"],["61–90 DPD","b3_m","#FF8A6E"],["90+ NPA","npa_m","var(--risk)"]];
    const NW=nar?80:100, nx=(i)=>(nar?4:18)+(W-NW-(nar?8:30))*i/4, ny=(i)=>(nar?150:120)+i*(nar?62:46);
    const FL=[["roll_c_b1",0,1,"fwd"],["roll_b1_b2",1,2,"fwd"],["roll_b2_b3",2,3,"fwd"],["roll_b3_npa",3,4,"fwd"],["roll_b1_c",1,0,"cure"],["roll_b2_c",2,0,"cure"],["roll_b3_c",3,0,"cure"],["roll_npa_c",4,0,"cure"]];
    const mx=d3.max(rows,r=>d3.max(FL,f=>r[f[0]]))||1; const wsc=d3.scaleSqrt().domain([0,mx]).range([1,nar?16:22]);
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Roll-rate cascade: accounts moving each month between current and the DPD buckets, forward into arrears or back to current");
    const linkPath=(f)=>{ const [k,a,b,kind]=f; const x0=nx(a)+NW/2, y0=ny(a)+12, x1=nx(b)+NW/2, y1=ny(b)+12;
      if(kind==="fwd") return nar?`M${x0},${y0+13}C${x0},${y0+40} ${x1},${y1-40} ${x1},${y1-13}`:`M${x0+NW/2-4},${y0}C${x0+NW/2+30},${y0} ${x1-NW/2-20},${y1} ${x1-NW/2},${y1}`;
      const lift=40+a*(nar?26:30); return `M${x0},${y0-14}C${x0},${y0-lift-60} ${x1+NW*.6},${y1-lift} ${x1+NW/2},${y1-14}`; };
    const lg=svg.append("g").attr("fill","none");
    const links=lg.selectAll("path").data(FL).join("path").attr("d",linkPath).style("stroke",d=>d[3]==="fwd"?"var(--risk)":"var(--safe)").attr("stroke-opacity",d=>d[3]==="fwd"?.42:.32).attr("stroke-linecap","round");
    const ng=svg.append("g").selectAll("g").data(N).join("g").attr("transform",(d,i)=>`translate(${nx(i)},${ny(i)})`);
    ng.append("rect").attr("width",NW).attr("height",26).attr("rx",13).style("fill","var(--solid)").style("stroke",d=>d[2]).attr("stroke-width",1.6);
    ng.append("text").attr("class","strong").attr("x",NW/2).attr("y",17).attr("text-anchor","middle").style("font-size",nar?"11px":"12px").text(d=>d[0]);
    const share=ng.append("text").attr("x",nar?-6:NW/2).attr("y",nar?17:42).attr("text-anchor",nar?"end":"middle").style("font-size","11px");
    const flab=svg.append("g").selectAll("text").data(FL).join("text").style("font-size",nar?"9.5px":"10.5px").style("paint-order","stroke").style("stroke","var(--bg)").style("stroke-width","3px").style("fill",d=>d[3]==="fwd"?"var(--risk)":"var(--safe)");
    const tip=GL.tip(box);
    const pg=svg.append("g").attr("pointer-events","none"); let parts=[];
    st.render=(init)=>{ const i=GL.idx(rows.length); st.li=i; const r=rows[i]; const dur=GL.motionOK()&&!init?GL.stepMs(rows.length)*.8:0;
      links.transition().duration(dur).attr("stroke-width",d=>wsc(r[d[0]]));
      share.text((d,j)=>nar&&j>=3?"":(r.aum_m?(r[d[1]]/r.aum_m*100):0).toFixed(d[1]==="current_m"?1:2)+(nar?"%":"% of book"));
      const lp=links.nodes();
      flab.each(function(d,j){ const p=lp[j]; const L=p.getTotalLength(); const pt=p.getPointAtLength(L*(d[3]==="fwd"?.5:.5)); const from=d[1];
        const base=d[0]==="roll_c_b1"?null:(from===1?r.roll_b1_c+r.roll_b1_b2:from===2?r.roll_b2_c+r.roll_b2_b3:from===3?r.roll_b3_c+r.roll_b3_npa:null);
        d3.select(this).attr("x",pt.x+(d[3]==="fwd"?6:0)).attr("x",pt.x+(d[3]==="fwd"?(nar?-6:6):0)).attr("y",pt.y+(d[3]==="fwd"?(nar?4:24):-4)).attr("text-anchor",d[3]==="fwd"?(nar?"end":"start"):"middle")
          .text(GL.f0(r[d[0]])+(base?" · "+(r[d[0]]/base*100).toFixed(0)+"%":"")); });
      links.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,box); tip.show([GL.mlab(r.month)+" · "+N[d[1]][0]+" → "+N[d[2]][0], GL.f0(r[d[0]])+" accounts", d[3]==="fwd"?"rolled further into arrears":"paid up and went back to current"], px, py); }).on("pointerleave",()=>tip.hide());
      parts=[]; FL.forEach((f,j)=>{ const n=Math.max(1,Math.round(wsc(r[f[0]])/3)); for(let q=0;q<n;q++) parts.push({j,t:Math.random(),sp:(f[3]==="fwd"?.22:.16)+Math.random()*.08,c:f[3]==="fwd"?"var(--risk)":"var(--safe)"}); });
      pg.selectAll("circle").data(parts).join("circle").attr("r",2.2).style("fill",d=>d.c).attr("opacity",.9);
      st.lp=lp; };
    st.render(true);
    if(!GL.motionOK()) return;
    let last=performance.now();
    const loop=(now)=>{ if(st.dead) return; const dt=Math.min(.05,(now-last)/1000); last=now;
      if(GL.holdAt==null&&st.lp){ pg.selectAll("circle").each(function(d){ d.t=(d.t+d.sp*dt)%1; const p=st.lp[d.j]; const pt=p.getPointAtLength(d.t*p.getTotalLength()); this.setAttribute("cx",pt.x); this.setAttribute("cy",pt.y); }); }
      st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; GL.subs.delete(st.tick); if(st.raf) cancelAnimationFrame(st.raf); } }
});

/* Vintage ridgeline */
GL.vprod=null;
document.querySelectorAll("#ridge-seg button").forEach(b=>b.addEventListener("click",()=>{ GL.vprod=b.dataset.p; document.querySelectorAll("#ridge-seg button").forEach(x=>x.classList.toggle("on",x===b)); dash.draw("ridge"); }));
dash.calc("vint", {inputs:["vintage"], title:"Vintage curves", description:"Share of each half-year disbursal cohort ever 30+ DPD by months on book, loan-weighted across the regions in the filter.",
fn:(vintage)=>{ const p=dash.params(); const acc=new Map();
  vintage.forEach(r=>{ if(p.region&&r.region!==p.region) return; const k=r.product+"|"+r.cohort+"|"+r.mob; const o=acc.get(k)||{product:r.product,cohort:r.cohort,mob:r.mob,loans:0,bad:0}; o.loans+=r.loans; o.bad+=r.loans*r.ever30_pct/100; acc.set(k,o); });
  return [...acc.values()].map(o=>({product:o.product,cohort:o.cohort,mob:o.mob,loans:o.loans,ever30_pct:Math.round(o.bad/o.loans*10000)/100})); }});
dash.draw("ridge",(el)=>{
  const V=dash.data("vint"); if(!GL.wait(el,V,"vintages")) return; const pf=dash.params().product; const prod=pf||GL.vprod||"Personal Loan";
  document.querySelectorAll("#ridge-seg button").forEach(x=>{ x.classList.toggle("on",x.dataset.p===prod); x.disabled=!!pf&&x.dataset.p!==pf; });
  const C=["H1 2024","H2 2024","H1 2025","H2 2025","H1 2026"]; const rows=V.data.filter(r=>r.product===prod);
  const W=Math.max(300,el.clientWidth), band=50, mg={t:70,r:18,b:30,l:74}, H=mg.t+mg.b+band*(C.length-1)+20;
  const x=d3.scaleLinear().domain([1,24]).range([mg.l,W-mg.r]); const vmax=d3.max(rows,r=>r.ever30_pct)||1; const y=d3.scaleLinear().domain([0,vmax]).range([0,band*1.25]);
  el.replaceChildren();
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Vintage ridgeline: one wave per disbursal half-year showing the share ever 30+ days past due by months on book, for "+prod);
  svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(Math.min(8,Math.floor(W/70))).tickFormat(d=>"M"+d));
  svg.append("text").attr("x",W-mg.r).attr("y",H-2).attr("text-anchor","end").style("font-size","11px").text("months on book");
  const first=!GL.played.ridge&&GL.motionOK(); GL.played.ridge=true; const tip=GL.tip(el);
  C.forEach((c,i)=>{ const base=mg.t+band*i+20; const pts=rows.filter(r=>r.cohort===c).sort((a,b)=>a.mob-b.mob); if(!pts.length) return; const newest=i===C.length-1;
    const col=newest?"var(--risk)":"var(--accent)"; const op=newest?.55:.16+i*.08;
    svg.append("line").attr("x1",mg.l).attr("x2",W-mg.r).attr("y1",base).attr("y2",base).style("stroke","var(--line)");
    svg.append("text").attr("class","strong").attr("x",mg.l-8).attr("y",base-4).attr("text-anchor","end").style("font-size","12px").style("fill",newest?"var(--risk)":null).text(c);
    const ar=d3.area().x(d=>x(d.mob)).y0(base).y1(d=>base-y(d.ever30_pct)).curve(d3.curveMonotoneX);
    const flat=d3.area().x(d=>x(d.mob)).y0(base).y1(base).curve(d3.curveMonotoneX);
    const pa=svg.append("path").datum(pts).style("fill",col).attr("fill-opacity",op).style("stroke",col).attr("stroke-width",newest?2.2:1.4).attr("d",first?flat(pts):ar(pts));
    if(first) pa.transition().duration(900).delay(i*160).ease(d3.easeCubicOut).attr("d",ar(pts));
    const last=pts[pts.length-1]; svg.append("text").attr("x",Math.min(W-mg.r-2,x(last.mob)+6)).attr("y",base-y(last.ever30_pct)).attr("text-anchor",x(last.mob)+60>W?"end":"start").style("font-size","11px").style("fill",col).text(last.ever30_pct.toFixed(1)+"% by M"+last.mob);
    svg.append("rect").attr("x",mg.l).attr("y",base-band*1.2).attr("width",W-mg.l-mg.r).attr("height",band*1.2).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); const m=Math.max(1,Math.min(24,Math.round(x.invert(px))));
      const r=pts.find(z=>z.mob===m); const same=C.map(cc=>{ const z=rows.find(q=>q.cohort===cc&&q.mob===m); return cc+": "+(z?z.ever30_pct.toFixed(2)+"%":"not yet seasoned"); });
      tip.show([prod+" · month "+m+" on book", ...same], px, py); }).on("pointerleave",()=>tip.hide()); });
});

/* Segment impact bridge: was the change in 30+ DPD from lending mix or from each group getting worse? */
GL.bdim="product";
document.querySelectorAll("#bridge-seg button").forEach(b=>b.addEventListener("click",()=>{ GL.bdim=b.dataset.d; document.querySelectorAll("#bridge-seg button").forEach(x=>x.classList.toggle("on",x===b)); dash.draw("bridge"); }));
dash.calc("bridgedata", {inputs:["cube","countries"], title:"30+ DPD change, mix and rate effects", description:"Change in the book's 30+ DPD share over six months, split by product, segment and region into a mix effect (book share moving) and a rate effect (the group's own 30+ DPD moving); the parts add up exactly.",
fn:(cube, countries)=>{ const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const months=[...new Set(cube.map(r=>r.month))].sort(); const L=months[months.length-1], T=months[months.length-7];
  const out=[]; ["product","segment","region"].forEach(dim=>{ const acc=new Map();
    cube.forEach(r=>{ if((r.month!==L&&r.month!==T)||!GLF2(r,p,reg)) return; const g=dim==="region"?reg.get(r.country_id):r[dim]; const o=acc.get(g)||{a0:0,d0:0,a1:0,d1:0}; if(r.month===T){ o.a0+=Number(r.aum_usd_m); o.d0+=Number(r.dpd30_usd_m); } else { o.a1+=Number(r.aum_usd_m); o.d1+=Number(r.dpd30_usd_m); } acc.set(g,o); });
    const A0=d3.sum([...acc.values()],o=>o.a0), A1=d3.sum([...acc.values()],o=>o.a1); if(!A0||!A1) return;
    acc.forEach((o,g)=>{ const w0=o.a0/A0, w1=o.a1/A1, r0=o.a0?o.d0/o.a0*100:0, r1=o.a1?o.d1/o.a1*100:0;
      out.push({dim, group:g, from:T, to:L, mix_pp:Math.round((w1-w0)*r0*10000)/10000, rate_pp:Math.round(w1*(r1-r0)*10000)/10000, rate_then:Math.round(r0*100)/100, rate_now:Math.round(r1*100)/100, share_now:Math.round(w1*1000)/10}); }); });
  return out; }});
dash.draw("bridge",(el)=>{
  const D=dash.data("bridgedata"), B=dash.data("book"); if(!GL.wait(el,D,"the segment bridge")||B.status!=="ok"||!B.data.length) return;
  const rows=D.data.filter(r=>r.dim===GL.bdim).map(r=>({...r,tot:r.mix_pp+r.rate_pp})).sort((a,b)=>Math.abs(b.tot)-Math.abs(a.tot));
  if(!rows.length){ el.textContent="Not enough book for these filters."; return; }
  const bk=B.data, L=bk[bk.length-1], T=bk[bk.length-7]; const start=T.aum_m?T.dpd30_m/T.aum_m*100:0, end=L.aum_m?L.dpd30_m/L.aum_m*100:0;
  const steps=[{label:"6 months ago",kind:"total",v0:0,v1:start}]; let run=start;
  rows.forEach(r=>{ steps.push({label:r.group,kind:"step",v0:run,v1:run+r.tot,mix:r.mix_pp,rate:r.rate_pp,r}); run+=r.tot; });
  steps.push({label:"Now",kind:"total",v0:0,v1:end});
  const W=Math.max(300,el.clientWidth), nar=W<560, H=nar?300:320, mg={t:30,r:12,b:nar?70:56,l:50};
  const x=d3.scaleBand().domain(steps.map((s,i)=>i)).range([mg.l,W-mg.r]).padding(.28);
  const inner=steps.filter(s=>s.kind!=="total"); const lo=d3.min(inner.concat([{v0:start,v1:end}]),s=>Math.min(s.v0,s.v1)), hi=d3.max(inner.concat([{v0:start,v1:end}]),s=>Math.max(s.v0,s.v1));
  const pad=Math.max((hi-lo)*0.6,.01); const yl=Math.max(0,lo-pad);
  const y=d3.scaleLinear().domain([yl,hi+pad*.6]).range([H-mg.b,mg.t]);
  el.replaceChildren();
  const mixT=d3.sum(rows,r=>r.mix_pp), rateT=d3.sum(rows,r=>r.rate_pp), top=rows[0];
  const p=document.createElement("p"); p.className="glc-bridge-sum";
  p.textContent="30+ DPD moved from "+start.toFixed(2)+"% to "+end.toFixed(2)+"% ("+(end-start>=0?"+":"")+(end-start).toFixed(2)+" pp). Lending mix contributed "+(mixT>=0?"+":"")+mixT.toFixed(2)+" pp and changes in each group's own performance "+(rateT>=0?"+":"")+rateT.toFixed(2)+" pp. Biggest driver: "+top.group+" ("+(top.tot>=0?"+":"")+top.tot.toFixed(2)+" pp, mostly "+(Math.abs(top.rate_pp)>=Math.abs(top.mix_pp)?"its own performance":"its growing share of the book")+").";
  el.appendChild(p);
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Waterfall bridge of the change in 30+ DPD over six months by "+GL.bdim+", split into mix and rate effects");
  svg.append("g").attr("class","grid").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W-mg.l-mg.r)).tickFormat(""));
  svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d=>d.toFixed(2)+"%"));
  svg.append("text").attr("x",W-mg.r).attr("y",mg.t-14).attr("text-anchor","end").style("font-size","10px").text("axis starts at "+yl.toFixed(2)+"%");
  const xa=svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickFormat(i=>{ const s=steps[i].label; return s.length>12?s.split(" ")[0]:s; }));
  if(nar) xa.selectAll("text").attr("transform","rotate(-35)").attr("text-anchor","end").attr("dx","-4").attr("dy","6");
  const first=!GL.played.bridge&&GL.motionOK(); GL.played.bridge=true; const tip=GL.tip(el);
  steps.forEach((s,i)=>{ const bx=x(i), bw=x.bandwidth(); const d=first?600:0, dl=first?i*140:0;
    if(s.kind==="total"){ svg.append("rect").attr("x",bx).attr("width",bw).attr("rx",4).style("fill","var(--accent)").attr("fill-opacity",.8).attr("y",first?y(yl):y(s.v1)).attr("height",first?0:y(yl)-y(s.v1))
        .transition().duration(d).delay(dl).attr("y",y(s.v1)).attr("height",y(yl)-y(s.v1));
      svg.append("text").attr("x",bx+bw/2).attr("y",y(s.v1)-6).attr("text-anchor","middle").attr("class","strong").style("font-size","11px").text(s.v1.toFixed(2)+"%"); }
    else { const a=s.v0, m=s.v0+s.mix, b=s.v1;
      [[a,m,"var(--amber)","Mix: book share moved",s.mix],[m,b,s.rate>0?"var(--risk)":"var(--safe)","Rate: own 30+ DPD moved",s.rate]].forEach(([u,v,c,l,val],j)=>{ const top=Math.min(y(u),y(v)), h=Math.max(1,Math.abs(y(u)-y(v)));
        svg.append("rect").attr("x",bx+(j?bw*.5:0)).attr("width",bw*.5).attr("rx",2).style("fill",c).attr("y",first?y(u):top).attr("height",first?0:h).transition().duration(d).delay(dl+j*120).attr("y",top).attr("height",h); });
      if(i<steps.length-1) svg.append("line").attr("x1",bx-x.step()*x.padding()).attr("x2",bx).attr("y1",y(s.v0)).attr("y2",y(s.v0)).style("stroke","var(--cds-chart-reference)").attr("stroke-dasharray","2 2");
      svg.append("text").attr("x",bx+bw/2).attr("y",Math.min(y(s.v0),y(s.v1))-6).attr("text-anchor","middle").style("font-size","10.5px").style("fill",s.v1>s.v0?"var(--risk)":"var(--safe)").text((s.v1-s.v0>=0?"+":"")+(s.v1-s.v0).toFixed(3)); }
    svg.append("rect").attr("x",bx).attr("y",mg.t).attr("width",bw).attr("height",H-mg.t-mg.b).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el);
      tip.show(s.kind==="total"?[s.label, "30+ DPD "+s.v1.toFixed(2)+"%"]:[s.label+" · "+(s.r.share_now)+"% of book now", "Own 30+ DPD: "+s.r.rate_then.toFixed(2)+"% → "+s.r.rate_now.toFixed(2)+"%", "Mix effect "+(s.mix>=0?"+":"")+s.mix.toFixed(3)+" pp", "Rate effect "+(s.rate>=0?"+":"")+s.rate.toFixed(3)+" pp"], px, py); }).on("pointerleave",()=>tip.hide()); });
});

/* Credit and fraud write-offs by product against appetite */
dash.calc("losses", {inputs:["cube","countries","appetite"], title:"Write-offs by product, last 12 months", description:"Credit and fraud write-offs over the last 12 months as a % of each product's average live book, against the cost-of-risk limit.",
fn:(cube, countries, appetite)=>{ const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const months=[...new Set(cube.map(r=>r.month))].sort().slice(-12); const lim=appetite.find(a=>a.key==="cor_pct");
  return ["Personal Loan","Auto Loan","Credit Card","SME Loan","Mortgage"].map(pr=>{ const rs=cube.filter(r=>r.product===pr&&months.includes(r.month)&&GLF2(r,p,reg)); const avg=d3.sum(rs,r=>Number(r.aum_usd_m))/12;
    if(!avg) return null; const wo=d3.sum(rs,r=>Number(r.written_off_usd_m)), fr=d3.sum(rs,r=>Number(r.fraud_written_off_usd_m));
    return {product:pr, credit_pct:Math.round((wo-fr)/avg*10000)/100, fraud_pct:Math.round(fr/avg*10000)/100, total_pct:Math.round(wo/avg*10000)/100, good:lim?Number(lim.good):null, warn:lim?Number(lim.warn):null}; }).filter(Boolean); }});
dash.draw("losses",(el)=>{ const L=dash.data("losses"); if(!GL.wait(el,L,"write-offs")) return; if(!L.data.length){ el.textContent="No live book for these filters."; return; }
  const W=Math.max(300,el.clientWidth), rh=40, mg={t:22,r:70,b:26,l:Math.min(120,W*.3)}, H=mg.t+mg.b+rh*L.data.length;
  const x=d3.scaleLinear().domain([0,Math.max(d3.max(L.data,d=>d.total_pct),L.data[0].warn||0)*1.1]).range([mg.l,W-mg.r]);
  el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Credit and fraud write-offs by product as a share of each product's book, against the cost-of-risk limits");
  svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d=>d+"%"));
  [["good","var(--safe)","good"],["warn","var(--amber)","warn"]].forEach(([k,c,l])=>{ const v=L.data[0][k]; if(v==null) return; svg.append("line").attr("x1",x(v)).attr("x2",x(v)).attr("y1",mg.t-6).attr("y2",H-mg.b).style("stroke",c).attr("stroke-dasharray","4 3");
    svg.append("text").attr("x",x(v)).attr("y",mg.t-10).attr("text-anchor","middle").style("font-size","10px").style("fill",c).text(l+" "+v+"%"); });
  const first=!GL.played.loss&&GL.motionOK(); GL.played.loss=true; const tip=GL.tip(el);
  L.data.forEach((d,i)=>{ const y=mg.t+i*rh+8; svg.append("text").attr("class","strong").attr("x",mg.l-8).attr("y",y+11).attr("text-anchor","end").style("font-size","12px").text(d.product);
    [[0,d.credit_pct,"var(--accent)","Credit write-offs"],[d.credit_pct,d.total_pct,"var(--risk)","Fraud write-offs"]].forEach(([a,b,c,l],j)=>{ const rr=svg.append("rect").attr("y",y).attr("height",22).attr("rx",3).style("fill",c).attr("x",x(a)).attr("width",first?0:Math.max(0,x(b)-x(a)));
      if(first) rr.transition().duration(700).delay(i*110+j*250).attr("width",Math.max(0,x(b)-x(a)));
      rr.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.product+" · "+l, (b-a).toFixed(2)+"% of average book", "Total "+d.total_pct.toFixed(2)+"%"], px, py); }).on("pointerleave",()=>tip.hide()); });
    svg.append("text").attr("x",x(d.total_pct)+6).attr("y",y+15).style("font-size","11px").style("fill",d.total_pct>d.warn?"var(--risk)":d.total_pct>d.good?"var(--amber)":"var(--safe)").text(d.total_pct.toFixed(2)+"%"); });
});

dash.calc("portactions", {inputs:["pkpi","bridgedata","losses","vint"], title:"Suggested actions for the portfolio", description:"Rule-based cards from roll rates, the segment bridge, write-offs and vintages.",
fn:(pkpi, bridge, losses, vint)=>{ const out=[]; const k=(m)=>(pkpi.find(x=>x.metric===m)||{});
  const prod=bridge.filter(r=>r.dim==="product").map(r=>({...r,tot:r.mix_pp+r.rate_pp})).sort((a,b)=>b.tot-a.tot)[0];
  const seg=bridge.filter(r=>r.dim==="segment").map(r=>({...r,tot:r.mix_pp+r.rate_pp})).sort((a,b)=>b.tot-a.tot)[0];
  if(prod&&prod.tot>0) out.push({area:"Credit risk · "+prod.group, priority:prod.tot>.03?"High":"Medium", decides:"CRO", owner:"Head of "+prod.group,
    signal:prod.group+" added "+prod.tot.toFixed(3)+" pp to the book's 30+ DPD in six months: its own 30+ DPD went from "+prod.rate_then.toFixed(2)+"% to "+prod.rate_now.toFixed(2)+"%"+(prod.mix_pp>0?", and it now carries "+prod.share_now+"% of the book":"")+".",
    action:"Set early-warning triggers on the accounts behind the rise, and test tighter cut-offs on new lending before the next review.", tools:"Early-Warning Studio · Cut-off Studio"});
  const rf=k("roll_fwd_pct"); if(rf.value!=null) out.push({area:"Early arrears", priority:rf.change>0?"High":"Medium", decides:"CRO / COO", owner:"Head of collections",
    signal:rf.value.toFixed(1)+"% of accounts in 1–30 DPD rolled on to 31–60 last month ("+(rf.change>=0?"+":"")+rf.change.toFixed(2)+" pp vs the month before). Every point saved here keeps balances out of NPA.",
    action:"Work 1–30 DPD accounts in the first week with digital reminders and calls, and stress the book for a worse roll rate before setting next quarter's provisions.", tools:"Early-Warning Studio · Portfolio Monte Carlo"});
  const lf=[...losses].sort((a,b)=>b.fraud_pct-a.fraud_pct)[0]; if(lf&&lf.fraud_pct>0) out.push({area:"Fraud losses · "+lf.product, priority:lf.fraud_pct>lf.credit_pct*.3?"High":"Medium", decides:"CRO", owner:"Head of fraud control",
    signal:"Fraud write-offs in "+lf.product+" ran at "+lf.fraud_pct.toFixed(2)+"% of its book over 12 months, "+(lf.total_pct?Math.round(lf.fraud_pct/lf.total_pct*100):0)+"% of all its write-offs.",
    action:"Quantify what a better fraud catch is worth, then re-tune fraud rules and check documents automatically at onboarding.", tools:"Fraud ROI Calculator · Fraud Alert Tuner · AI Document Checker"});
  if(seg&&seg.tot>0) out.push({area:"Risk appetite · "+seg.group, priority:"Medium", decides:"CEO / CRO", owner:"Head of risk policy",
    signal:"The "+seg.group+" segment added "+seg.tot.toFixed(3)+" pp to 30+ DPD over six months ("+(Math.abs(seg.rate_pp)>=Math.abs(seg.mix_pp)?"mostly its own performance":"mostly its growing share")+").",
    action:"Agree how much of the book this segment may take and at what loss rate, and write it into the risk appetite statement.", tools:"Risk Appetite Builder"});
  return out; }});
dash.draw("portactions",(el)=>{ const A=dash.data("portactions"); if(!GL.wait(el,A,"the suggested actions")) return; GL.cards(el,A.data,"No action needed on these filters."); });

/* ================= COLLECTIONS ================= */
dash.calc("coll", {inputs:["collections","countries"], title:"Collections activity by bucket and month", description:"Overdue accounts worked, contacted, promised, kept and cured, with cost, per DPD bucket and month; follows the region and market filters (product and segment do not split collections activity).",
fn:(collections, countries)=>{ const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const acc=new Map();
  collections.forEach(r=>{ if((p.region&&reg.get(r.country_id)!==p.region)||(p.country&&r.country_id!==p.country)) return; const k=r.bucket+"|"+r.month;
    const o=acc.get(k)||{bucket:r.bucket,channel:r.channel,month:r.month,accounts:0,contacted:0,promised:0,kept:0,cured:0,cost:0};
    o.accounts+=Number(r.accounts); o.contacted+=Number(r.contacted); o.promised+=Number(r.promised); o.kept+=Number(r.kept); o.cured+=Number(r.cured); o.cost+=Number(r.cost_usd_k); acc.set(k,o); });
  return [...acc.values()].map(o=>({bucket:o.bucket,channel:o.channel,month:o.month,accounts:o.accounts,contacted:o.contacted,promised:o.promised,kept:o.kept,cured:o.cured,cost_usd_k:Math.round(o.cost*100)/100,
    cure_pct:o.accounts?Math.round(o.cured/o.accounts*1000)/10:0})).sort((a,b)=>a.month<b.month?-1:a.month>b.month?1:0); }});
dash.calc("ckpi", {inputs:["coll","cube","countries","fx"], title:"Collections KPIs, latest vs previous month", description:"Collection efficiency from amounts due and collected (all filters); contact, promise, kept and cure rates and cost per 1,000 collected from collections activity (region and market filters).",
fn:(coll, cube, countries, fx)=>{ const p=dash.params(); const reg=new Map(countries.map(c=>[c.country_id,c.region])); const months=[...new Set(coll.map(r=>r.month))].sort(); const n=months.length; if(n<2) return [];
  const f=(mo)=>{ const rs=coll.filter(r=>r.month===mo); const s=(k)=>d3.sum(rs,r=>r[k]);
    const cu=cube.filter(r=>r.month===mo&&GLF2(r,p,reg)); const due=d3.sum(cu,r=>Number(r.due_usd_m)), col=d3.sum(cu,r=>Number(r.collected_usd_m));
    const cr=cube.filter(r=>r.month===mo&&(!p.region||reg.get(r.country_id)===p.region)&&(!p.country||r.country_id===p.country)); const colR=d3.sum(cr,r=>Number(r.collected_usd_m));
    return {ce_pct:due?col/due*100:0, contact_pct:s("accounts")?s("contacted")/s("accounts")*100:0, promise_pct:s("contacted")?s("promised")/s("contacted")*100:0, kept_pct:s("promised")?s("kept")/s("promised")*100:0,
      cure_pct:s("accounts")?s("cured")/s("accounts")*100:0, cost_per1000:colR?s("cost_usd_k")/colR:0}; };
  const a=f(months[n-1]), b=f(months[n-2]);
  return Object.keys(a).map(k=>({metric:k, month:months[n-1], value:Math.round(a[k]*100)/100, change:Math.round((a[k]-b[k])*100)/100, unit:"pp"})); }});
const CKF={ce_pct:(v)=>v.toFixed(2)+"%", contact_pct:(v)=>v.toFixed(1)+"%", promise_pct:(v)=>v.toFixed(1)+"%", kept_pct:(v)=>v.toFixed(1)+"%", cure_pct:(v)=>v.toFixed(1)+"%", cost_per1000:(v)=>"$"+v.toFixed(2)};
const CUP={ce_pct:true, contact_pct:true, promise_pct:true, kept_pct:true, cure_pct:true, cost_per1000:false};
dash.draw("ckpi-v",(el)=>{ const k=dash.data("ckpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); el.textContent=r?CKF[r.metric](r.value):"—"; });
dash.draw("ckpi-d",(el)=>{ const k=dash.data("ckpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
  const good=(r.change>=0)===CUP[r.metric]; el.className="d "+(Math.abs(r.change)<0.005?"":(good?"good":"badc"));
  el.textContent=(r.change>0?"▲ +":r.change<0?"▼ ":"")+(r.metric==="cost_per1000"?"$"+Math.abs(r.change).toFixed(2):r.change.toFixed(2)+" pp")+" vs "+GL.mlab(glPrev(r.month)); });

/* Cure clock: a radial calendar of cure rates, one ring per bucket, with a hand that follows the show */
dash.draw("cureclock",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const C=dash.data("coll"); if(!GL.wait(el,C,"the cure clock")){ st.move=null; return; }
    const BK=["1–30 DPD","31–60 DPD","61–90 DPD","90+ DPD"]; const months=[...new Set(C.data.map(r=>r.month))].sort(); st.n=months.length; if(!months.length){ st.move=null; return; }
    const Wd=Math.max(280,el.clientWidth), S=Math.min(Wd,460), R=S/2-(Wd<440?42:30), r0=R*.3, ring=(R-r0)/4;
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",Wd).attr("height",S).attr("viewBox",[-Wd/2,-S/2,Wd,S]).attr("role","img").attr("aria-label","Cure clock: cure rate by DPD bucket (rings, 1–30 innermost) and month (around the dial)");
    const step=2*Math.PI/months.length; const ext=BK.map(b=>d3.extent(C.data.filter(r=>r.bucket===b),r=>r.cure_pct)); const sh=(d)=>{ const [a,b]=ext[d.j]; return .12+.88*(b>a?(d.cure_pct-a)/(b-a):.5); };
    const arc=d3.arc().padAngle(.01).cornerRadius(2);
    const cells=[]; months.forEach((m,i)=>BK.forEach((b,j)=>{ const r=C.data.find(z=>z.month===m&&z.bucket===b); if(r) cells.push({...r,i,j}); }));
    const first=!GL.played.clock&&GL.motionOK(); GL.played.clock=true; const tip=GL.tip(el);
    const cs=svg.append("g").selectAll("path").data(cells).join("path").attr("d",d=>arc({innerRadius:r0+d.j*ring+1,outerRadius:r0+(d.j+1)*ring-1,startAngle:d.i*step,endAngle:(d.i+1)*step}))
      .style("fill",d=>sh(d)>.8?"var(--safe)":"var(--accent)").attr("fill-opacity",d=>first?0:sh(d)).style("cursor","pointer");
    if(first) cs.transition().duration(500).delay(d=>d.i*40+d.j*80).attr("fill-opacity",d=>sh(d));
    cs.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.bucket+" · "+GL.mlab(d.month), d.cure_pct.toFixed(1)+"% of accounts cured", GL.f0(d.cured)+" of "+GL.f0(d.accounts)+" worked", "Channel: "+d.channel], px, py); }).on("pointerleave",()=>tip.hide());
    BK.forEach((b,j)=>svg.append("text").attr("x",3).attr("y",-(r0+(j+.5)*ring)).attr("dy","0.35em").style("font-size","10px").attr("class","strong").style("pointer-events","none").text(b.replace(" DPD","")));
    [0,6,12,18].forEach(i=>{ if(i>=months.length) return; const a=i*step-Math.PI/2; svg.append("text").attr("x",Math.cos(a)*(R+16)).attr("y",Math.sin(a)*(R+16)).attr("dy","0.35em").attr("text-anchor","middle").style("font-size","10.5px").text(GL.mlab(months[i])); });
    const hand=svg.append("line").attr("x1",0).attr("y1",0).style("stroke","var(--ink)").attr("stroke-width",2).attr("stroke-linecap","round");
    const hl=svg.append("path").attr("fill","none").style("stroke","var(--ink)").attr("stroke-width",1.5);
    const c1=svg.append("text").attr("text-anchor","middle").attr("dy","-0.1em").style("font-family","var(--display)").style("font-weight","800").style("font-size",Math.round(r0*.42)+"px").style("fill","var(--ink)");
    const c2=svg.append("text").attr("text-anchor","middle").attr("dy","1.3em").style("font-size","10px");
    st.move=(i)=>{ st.li=i; const a=(i+.5)*step; const m=months[i]; const rs=C.data.filter(r=>r.month===m); const tot=d3.sum(rs,r=>r.cured)/Math.max(1,d3.sum(rs,r=>r.accounts))*100;
      hand.transition().duration(GL.motionOK()?GL.stepMs(months.length)*.8:0).attr("x2",Math.sin(a)*(R+4)).attr("y2",-Math.cos(a)*(R+4));
      hl.attr("d",arc({innerRadius:r0,outerRadius:R,startAngle:i*step,endAngle:(i+1)*step})); c1.text(tot.toFixed(0)+"%"); c2.text("cured · "+GL.mlab(m)); };
    st.move(GL.idx(months.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Promise-to-pay funnels, one per bucket */
dash.draw("ptp",(el)=>{
  const C=dash.data("coll"); if(!GL.wait(el,C,"promises to pay")) return; const months=[...new Set(C.data.map(r=>r.month))].sort().slice(-3);
  const BK=["1–30 DPD","31–60 DPD","61–90 DPD","90+ DPD"]; const ST=[["accounts","Worked"],["contacted","Contacted"],["promised","Promised"],["kept","Kept"]];
  el.replaceChildren(); const W=Math.max(300,el.clientWidth), nar=W<560, rh=nar?78:62, mg={t:24,l:nar?0:96,r:nar?62:92}, H=mg.t+rh*BK.length;
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Promise-to-pay funnels: for each DPD bucket, accounts worked, contacted, promised, kept and cured over the last three months");
  const cw=(W-mg.l-mg.r)/ST.length; ST.forEach(([k,l],i)=>svg.append("text").attr("x",mg.l+cw*i+cw/2).attr("y",12).attr("text-anchor","middle").style("font-size","11px").text(l));
  const first=!GL.played.ptp&&GL.motionOK(); GL.played.ptp=true; const tip=GL.tip(el);
  BK.forEach((b,j)=>{ const rs=C.data.filter(r=>r.bucket===b&&months.includes(r.month)); const v=ST.map(([k])=>d3.sum(rs,r=>r[k])); const top=v[0]||1; const cured=d3.sum(rs,r=>r.cured);
    const y0=mg.t+j*rh+(nar?18:6), hmax=rh-(nar?28:16), cy=y0+hmax/2; const h=(x)=>Math.max(2,hmax*x/top);
    if(nar) svg.append("text").attr("class","strong").attr("x",0).attr("y",y0-4).style("font-size","12px").text(b+" · "+(rs[0]?rs[0].channel:""));
    else { svg.append("text").attr("class","strong").attr("x",mg.l-8).attr("y",cy-4).attr("text-anchor","end").style("font-size","12px").text(b); svg.append("text").attr("x",mg.l-8).attr("y",cy+11).attr("text-anchor","end").style("font-size","10px").text(rs[0]?rs[0].channel:""); }
    const pts=[]; v.forEach((val,i)=>{ const xa=mg.l+cw*i+6, xb=mg.l+cw*(i+1)-6; pts.push([xa,h(val)],[xb,h(val)]); });
    const ar=d3.area().x(d=>d[0]).y0(d=>cy+d[1]/2).y1(d=>cy-d[1]/2).curve(d3.curveMonotoneX);
    const flat=d3.area().x(d=>d[0]).y0(cy).y1(cy).curve(d3.curveMonotoneX);
    const pa=svg.append("path").datum(pts).style("fill",j<2?"var(--accent)":j===2?"var(--amber)":"var(--risk)").attr("fill-opacity",.55).attr("d",first?flat(pts):ar(pts));
    if(first) pa.transition().duration(900).delay(j*150).ease(d3.easeCubicOut).attr("d",ar(pts));
    v.forEach((val,i)=>{ svg.append("text").attr("x",mg.l+cw*i+cw/2).attr("y",cy+4).attr("text-anchor","middle").attr("class","strong").style("font-size","11px").style("paint-order","stroke").style("stroke","var(--bg)").style("stroke-width","3px").text(i?Math.round(val/top*100)+"%":GL.f0(val)); });
    svg.append("text").attr("x",W-2).attr("y",cy-2).attr("text-anchor","end").attr("class","strong").style("font-size","13px").style("fill","var(--safe)").text((cured/top*100).toFixed(0)+"% cured");
    svg.append("text").attr("x",W-2).attr("y",cy+12).attr("text-anchor","end").style("font-size","9.5px").text("incl. self-cure");
    svg.append("rect").attr("x",mg.l).attr("y",y0).attr("width",W-mg.l-mg.r).attr("height",hmax).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el);
      tip.show([b+" · last 3 months", ...ST.map(([k,l],i)=>l+": "+GL.f0(v[i])+(i?" ("+(v[i]/top*100).toFixed(1)+"%)":"")), "Kept of promised: "+(v[2]?(v[3]/v[2]*100).toFixed(1):0)+"%", "Cured, including self-cure: "+GL.f0(cured)+" ("+(cured/top*100).toFixed(1)+"%)"], px, py); }).on("pointerleave",()=>tip.hide()); });
});

/* Collection efficiency against target */
dash.draw("cetrend",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const B=dash.data("book"), AP=dash.data("appetite"); if(!GL.wait(el,B,"collection efficiency")||AP.status!=="ok"){ st.move=null; return; }
    const lim=AP.data.find(a=>a.key==="ce_pct"); const rows=B.data.map(r=>({month:r.month, ce:r.due_m?r.collected_m/r.due_m*100:0, due:r.due_m, col:r.collected_m})); st.n=rows.length;
    const W=Math.max(300,el.clientWidth), H=260, mg={t:22,r:16,b:26,l:50};
    const x=d3.scalePoint().domain(rows.map(r=>r.month)).range([mg.l,W-mg.r]); const lo=Math.min(d3.min(rows,r=>r.ce),lim?lim.warn:100)-.4, hi=Math.max(d3.max(rows,r=>r.ce),lim?lim.good:0)+.3;
    const y=d3.scaleLinear().domain([lo,hi]).range([H-mg.b,mg.t]);
    el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Collection efficiency by month against its good and warn limits");
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d=>d.toFixed(1)+"%"));
    const step=W<520?6:4; svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(rows.map(r=>r.month).filter((m,i)=>i%step===0)).tickFormat(GL.mlab));
    if(lim){ svg.append("rect").attr("x",mg.l).attr("width",W-mg.l-mg.r).attr("y",y(hi)).attr("height",Math.max(0,y(lim.good)-y(hi))).style("fill","var(--safe)").attr("fill-opacity",.08);
      svg.append("rect").attr("x",mg.l).attr("width",W-mg.l-mg.r).attr("y",y(lim.warn)).attr("height",Math.max(0,y(lo)-y(lim.warn))).style("fill","var(--risk)").attr("fill-opacity",.08);
      [["good",lim.good,"var(--safe)"],["warn",lim.warn,"var(--amber)"]].forEach(([l,v,c])=>{ svg.append("line").attr("x1",mg.l).attr("x2",W-mg.r).attr("y1",y(v)).attr("y2",y(v)).style("stroke",c).attr("stroke-dasharray","4 3");
        svg.append("text").attr("x",W-mg.r).attr("y",y(v)-4).attr("text-anchor","end").style("font-size","10px").style("fill",c).text(l+" "+v+"%"); }); }
    const ln=svg.append("path").datum(rows).attr("fill","none").style("stroke","var(--accent)").attr("stroke-width",2.2).attr("d",d3.line().x(d=>x(d.month)).y(d=>y(d.ce)));
    if(!GL.played.ce&&GL.motionOK()){ GL.played.ce=true; const L=ln.node().getTotalLength(); ln.attr("stroke-dasharray",L+" "+L).attr("stroke-dashoffset",L).transition().duration(1300).attr("stroke-dashoffset",0); }
    svg.append("g").selectAll("circle").data(rows).join("circle").attr("cx",d=>x(d.month)).attr("cy",d=>y(d.ce)).attr("r",3).style("fill",d=>lim&&d.ce<lim.warn?"var(--risk)":lim&&d.ce<lim.good?"var(--amber)":"var(--safe)");
    const cur=svg.append("circle").attr("r",7).style("fill","none").style("stroke","var(--ink)").attr("stroke-width",2); const cl=svg.append("text").attr("class","strong").attr("y",14).attr("text-anchor","middle");
    st.move=(i)=>{ st.li=i; const d=rows[i]; cur.transition().duration(GL.motionOK()?GL.stepMs(rows.length):0).attr("cx",x(d.month)).attr("cy",y(d.ce)); cl.text(GL.mlab(d.month)+": "+d.ce.toFixed(2)+"%"); const w=cl.node().getComputedTextLength()||100; cl.attr("x",Math.min(W-w/2-4,Math.max(w/2+4,x(d.month)))); };
    const tip=GL.tip(el); svg.append("rect").attr("x",mg.l).attr("y",mg.t).attr("width",W-mg.l-mg.r).attr("height",H-mg.t-mg.b).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el);
      const i=Math.max(0,Math.min(rows.length-1,Math.round((px-mg.l)/((W-mg.l-mg.r)/(rows.length-1))))); const d=rows[i]; tip.show([GL.mlab(d.month), "Collection efficiency "+d.ce.toFixed(2)+"%", "Due "+GL.money(d.due)+" · collected "+GL.money(d.col)], px, py); }).on("pointerleave",()=>tip.hide());
    st.move(GL.idx(rows.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Channel economics: cure rate against cost per account worked */
dash.draw("collecon",(el)=>{ const C=dash.data("coll"); if(!GL.wait(el,C,"collections channels")) return; const months=[...new Set(C.data.map(r=>r.month))].sort().slice(-3);
  const g=["1–30 DPD","31–60 DPD","61–90 DPD","90+ DPD"].map(b=>{ const rs=C.data.filter(r=>r.bucket===b&&months.includes(r.month)); const a=d3.sum(rs,r=>r.accounts);
    return {bucket:b, channel:rs[0]?rs[0].channel:"", accounts:a, cure:a?d3.sum(rs,r=>r.cured)/a*100:0, cost:a?d3.sum(rs,r=>r.cost_usd_k)*1000/a:0, per_cure:d3.sum(rs,r=>r.cured)?d3.sum(rs,r=>r.cost_usd_k)*1000/d3.sum(rs,r=>r.cured):0}; }).filter(d=>d.accounts);
  const W=Math.max(300,el.clientWidth), H=290, mg={t:18,r:20,b:40,l:56};
  const x=d3.scaleLinear().domain([0,d3.max(g,d=>d.cure)*1.15]).range([mg.l,W-mg.r]); const y=d3.scaleLog().domain([d3.min(g,d=>d.cost)*.6,d3.max(g,d=>d.cost)*1.8]).range([H-mg.b,mg.t]);
  const r=d3.scaleSqrt().domain([0,d3.max(g,d=>d.accounts)]).range([8,Math.min(42,W/12)]);
  el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Collections channels: cure rate against cost per account worked, sized by accounts");
  svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d=>d+"%"));
  svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).tickValues([.25,.5,1,2,5,10,20,50,100].filter(v=>v>=y.domain()[0]&&v<=y.domain()[1])).tickFormat(d=>"$"+d));
  svg.append("text").attr("x",W-mg.r).attr("y",H-6).attr("text-anchor","end").style("font-size","11px").text("Cure rate →");
  svg.append("text").attr("transform",`translate(12,${mg.t}) rotate(90)`).style("font-size","11px").text("Cost per account worked (log) →");
  const first=!GL.played.ce2&&GL.motionOK(); GL.played.ce2=true; const tip=GL.tip(el); const cols=["var(--safe)","var(--accent)","var(--amber)","var(--risk)"];
  g.forEach((d,i)=>{ const c=svg.append("circle").attr("cx",x(d.cure)).attr("cy",y(d.cost)).attr("r",first?0:r(d.accounts)).style("fill",cols[i]).attr("fill-opacity",.75).style("stroke","var(--bg)");
    if(first) c.transition().duration(800).delay(i*150).ease(d3.easeBackOut).attr("r",r(d.accounts));
    c.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.bucket+" · "+d.channel, GL.f0(d.accounts)+" accounts worked (3 months)", "Cured "+d.cure.toFixed(1)+"%", "$"+d.cost.toFixed(2)+" per account · $"+d.per_cure.toFixed(2)+" per cure"], px, py); }).on("pointerleave",()=>tip.hide());
    svg.append("text").attr("class","strong").attr("x",x(d.cure)+r(d.accounts)+5).attr("y",y(d.cost)+4).style("font-size","11px").text(d.channel); });
});

/* Market collections league */
dash.calc("cmarkets", {inputs:["cube","collections","countries"], title:"Collections by market, last 3 months", description:"Collection efficiency (all filters but market) with cure rate and cost per 1,000 collected from collections activity (region filter), per market.",
fn:(cube, collections, countries)=>{ const p=dash.params(); const cm=new Map(countries.map(c=>[c.country_id,c])); const months=[...new Set(cube.map(r=>r.month))].sort().slice(-3); const acc=new Map();
  cube.forEach(r=>{ const c=cm.get(r.country_id); if(!c||!months.includes(r.month)||(p.region&&c.region!==p.region)||(p.product&&r.product!==p.product)||(p.segment&&r.segment!==p.segment)) return;
    const o=acc.get(r.country_id)||{country_id:r.country_id,country:c.country,region:c.region,due:0,col:0,colAll:0,acc:0,cur:0,cost:0}; o.due+=Number(r.due_usd_m); o.col+=Number(r.collected_usd_m); acc.set(r.country_id,o); });
  cube.forEach(r=>{ const o=acc.get(r.country_id); if(o&&months.includes(r.month)) o.colAll+=Number(r.collected_usd_m); });
  collections.forEach(r=>{ const o=acc.get(r.country_id); if(!o||!months.includes(r.month)) return; o.acc+=Number(r.accounts); o.cur+=Number(r.cured); o.cost+=Number(r.cost_usd_k); });
  return [...acc.values()].filter(o=>o.due).map(o=>{ const ce=o.col/o.due*100; return {country:o.country, country_id:o.country_id, region:o.region, ce_pct:Math.round(ce*100)/100, cure_pct:o.acc?Math.round(o.cur/o.acc*1000)/10:0, cost_per1000:o.colAll?Math.round(o.cost/o.colAll*100)/100:0,
    signal:ce<97?"Below warn – review":ce<98.5?"Watch":"On track"}; }).sort((a,b)=>a.ce_pct-b.ce_pct); }});
dash.draw("cmarkets",(tb)=>{ const M=dash.data("cmarkets"); tb.replaceChildren(); if(M.status!=="ok"||!M.data) return; const sel=dash.params().country||"";
  M.data.slice(0,10).forEach(r=>{ const tr=document.createElement("tr"); tr.setAttribute("data-key",r.country); if(r.country_id===sel) tr.style.outline="2px solid var(--ink)";
    [r.country,r.region,r.ce_pct.toFixed(2),r.cure_pct.toFixed(1),"$"+r.cost_per1000.toFixed(2),r.signal].forEach((v,i)=>{ const td=document.createElement("td");
      if(i===0){ const sw=document.createElement("i"); sw.className="sw"; sw.style.background=GL.rcol(r.region); td.append(sw,document.createTextNode(v)); }
      else if(i===5){ const sp=document.createElement("span"); sp.className="pill "+(v.startsWith("Below")?"badc":v==="Watch"?"warnc":"good"); sp.textContent=v; td.appendChild(sp); } else td.textContent=v; tr.appendChild(td); });
    tr.addEventListener("click",()=>GL.pick(r.country_id)); tb.appendChild(tr); }); });

dash.calc("collactions", {inputs:["ckpi","coll","cmarkets"], title:"Suggested actions for collections", description:"Rule-based cards from collections KPIs, bucket funnels and market efficiency.",
fn:(ckpi, coll, cmarkets)=>{ const out=[]; const k=(m)=>(ckpi.find(x=>x.metric===m)||{}).value; const months=[...new Set(coll.map(r=>r.month))].sort().slice(-3);
  const bk=["1–30 DPD","31–60 DPD","61–90 DPD","90+ DPD"].map(b=>{ const rs=coll.filter(r=>r.bucket===b&&months.includes(r.month)); return {b, ch:rs[0]?rs[0].channel:"", kept:d3.sum(rs,r=>r.promised)?d3.sum(rs,r=>r.kept)/d3.sum(rs,r=>r.promised)*100:0, cost:d3.sum(rs,r=>r.cured)?d3.sum(rs,r=>r.cost_usd_k)*1000/d3.sum(rs,r=>r.cured):0}; });
  const weak=[...bk].sort((a,b)=>a.kept-b.kept)[0];
  out.push({area:"Promises to pay · "+weak.b, priority:weak.kept<45?"High":"Medium", decides:"COO", owner:"Head of collections",
    signal:"Only "+weak.kept.toFixed(1)+"% of promises to pay in "+weak.b+" ("+weak.ch.toLowerCase()+") were kept over the last 3 months.",
    action:"Rank accounts by likelihood to pay and reach the best ones first, confirm each promise with a reminder the day before it falls due, and escalate broken promises within 48 hours.", tools:"Collections Prioritiser · Early-Warning Studio"});
  const dear=[...bk].sort((a,b)=>b.cost-a.cost)[0]; out.push({area:"Cost to collect", priority:"Medium", decides:"COO / CFO", owner:"Head of collections",
    signal:"Each cure in "+dear.b+" costs about $"+dear.cost.toFixed(0)+" through "+dear.ch.toLowerCase()+", against $"+bk[0].cost.toFixed(2)+" in 1–30 DPD.",
    action:"Catch accounts earlier, where a cure is cheapest: move effort to the first 30 days and use field and agency only where the balance justifies it.", tools:"Early-Warning Studio · Portfolio Monte Carlo"});
  const low=cmarkets.filter(m=>m.ce_pct<97).slice(0,3); if(low.length) out.push({area:"Markets below target", priority:"High", decides:"COO", owner:"Regional collections heads",
    signal:low.map(m=>m.country+" "+m.ce_pct.toFixed(2)+"%").join(", ")+" collected less than 97% of what was due over the last 3 months.",
    action:"Run a 30-day recovery plan per market: daily bucket review, extra call capacity in 1–30 DPD, and a weekly report to the COO.", tools:"Analyst on Call"});
  return out; }});
dash.draw("collactions",(el)=>{ const A=dash.data("collactions"); if(!GL.wait(el,A,"the suggested actions")) return; GL.cards(el,A.data,"No action needed on these filters."); });

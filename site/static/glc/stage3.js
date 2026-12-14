/* Stage 3: Teams & process, and Solutions & tools (proposal portfolio plus three working tools). */
/* tools that work on this page link to their panel */
GL.ONPAGE={"Collections Prioritiser":"tool-prioritiser","Turnaround Bottleneck Finder":"tool-bottleneck","Segment Impact Explainer":"tool-explainer"};
(function(){ const base=GL.toolEls; GL.toolEls=(str)=>{ const out=[]; str.split(" · ").forEach((name,i)=>{ if(i) out.push(document.createTextNode(" · ")); const id=GL.ONPAGE[name];
  if(id){ const a=document.createElement("a"); a.href="#"+id; a.textContent=name; a.addEventListener("click",(e)=>{ e.preventDefault(); GL.openTab("solutions"); setTimeout(()=>{ const t=document.getElementById(id); if(t) t.scrollIntoView({behavior:GL.motionOK()?"smooth":"auto"}); },120); }); out.push(a); }
  else out.push(...base(name)); }); return out; }; })();
const glCols=({answer})=>{ const c=answer.columns; return {columns:c, rows:answer.rows.map(a=>{ const o={}; c.forEach((k,i)=>{ o[k]=a[i]; }); return o; })}; };
dash.loader("teams", {description:"Column names once, rows as lists of values in that order.", fn:glCols});
dash.loader("teamnorms", {description:"The team standards stored beside the staffing rows.", fn:({answer})=>answer.norms});
const GLHPM=140;
GL.sc=(v,t,better)=>{ const hi=better==="higher"; const warn=hi?t*.85:t*1.25, bad=hi?warn-(t-warn):warn+(warn-t);
  return Math.round(hi?(v>=t?100:v>=warn?50+50*(v-warn)/(t-warn):Math.max(0,50*(v-bad)/(warn-bad))):(v<=t?100:v<=warn?50+50*(warn-v)/(warn-t):Math.max(0,50*(bad-v)/(bad-warn)))); };
GL.TEAMC={"Sales":"var(--accent)","Credit":"var(--amber)","Operations":"#8E7CF8","Fraud control":"var(--risk)","Collections":"#5AA9FF"};

/* ================= TEAMS ================= */
dash.calc("teamm", {inputs:["teams","teamnorms","orig","coll","countries"], title:"Teams by month", description:"Staffing, workload and capacity used per team and month (region filter; a picked market uses its region), with each team's speed and quality measure (from origination, every filter, and collections, region and market filters).",
fn:(teams, teamnorms, orig, coll, countries)=>{ const p=dash.params(); const reg=p.region||(p.country?(countries.find(c=>c.country_id===p.country)||{}).region:"");
  const acc=new Map(); teams.forEach(r=>{ if(reg&&r.region!==reg) return; const k=r.team+"|"+r.month; const o=acc.get(k)||{team:r.team,month:r.month,cases:0,work_hours:0,fte:0}; o.cases+=r.cases; o.work_hours+=r.work_hours; o.fte+=r.fte; acc.set(k,o); });
  const om=new Map(orig.map(o=>[o.month,o])); const cm=new Map(); coll.forEach(r=>{ const o=cm.get(r.month)||{accounts:0,contacted:0,cured:0}; o.accounts+=r.accounts; o.contacted+=r.contacted; o.cured+=r.cured; cm.set(r.month,o); });
  return [...acc.values()].map(o=>{ const n=teamnorms.find(t=>t.team===o.team)||{}; const g=om.get(o.month)||{}; const c=cm.get(o.month)||{}; let sp=null, q=null;
    if(o.team==="Sales"){ sp=g.credit_assessed?g.tat_kyc_h/g.credit_assessed:null; q=g.applications?g.fraud_attempts/g.applications*100:null; }
    if(o.team==="Credit"){ sp=g.credit_assessed?g.tat_credit_h/g.credit_assessed:null; q=g.disbursed?g.deviations/g.disbursed*100:null; }
    if(o.team==="Operations"){ sp=g.disbursed?g.tat_ops_h/g.disbursed:null; q=g.disbursed?g.first_time_right/g.disbursed*100:null; }
    if(o.team==="Fraud control"){ sp=g.referred?g.false_positive/g.referred*100:null; q=g.fraud_attempts?g.fraud_caught/g.fraud_attempts*100:null; }
    if(o.team==="Collections"){ sp=c.accounts?c.contacted/c.accounts*100:null; q=c.accounts?c.cured/c.accounts*100:null; }
    const r2=(v)=>v==null?null:Math.round(v*100)/100;
    return {team:o.team, month:o.month, cases:o.cases, work_hours:Math.round(o.work_hours), fte:o.fte, util_pct:o.fte?Math.round(o.work_hours/(o.fte*GLHPM)*1000)/10:0,
      per_fte:o.fte?Math.round(o.cases/o.fte):0, gap_fte:Math.round((o.work_hours/(GLHPM*(n.target_util||85)/100)-o.fte)*10)/10, speed:r2(sp), quality:r2(q)}; }).sort((a,b)=>a.month<b.month?-1:a.month>b.month?1:0); }});
dash.calc("teamscore", {inputs:["teamm","teamnorms"], title:"Team scorecard, latest month", description:"Each team's capacity used, speed and quality scored 0–100 against its standard (at the standard scores 100; 25% worse scores 50), averaged into one team score.",
fn:(teamm, teamnorms)=>{ const months=[...new Set(teamm.map(r=>r.month))].sort(); const L=months[months.length-1], P=months[months.length-2];
  return ["Sales","Credit","Operations","Fraud control","Collections"].map(t=>{ const r=teamm.find(x=>x.team===t&&x.month===L), pr=teamm.find(x=>x.team===t&&x.month===P), n=teamnorms.find(x=>x.team===t); if(!r||!n) return null;
    const su=r.util_pct<=n.target_util+5?100:r.util_pct<=100?100-50*(r.util_pct-n.target_util-5)/(100-n.target_util-5):Math.max(0,50-50*(r.util_pct-100)/20);
    const ss=r.speed==null?50:GL.sc(r.speed,n.speed_target,n.speed_better), sq=r.quality==null?50:GL.sc(r.quality,n.quality_target,n.quality_better);
    const score=Math.round((su+ss+sq)/3); const prev=pr?pr.util_pct:null;
    return {team:t, month:L, fte:r.fte, cases:r.cases, per_fte:r.per_fte, util_pct:r.util_pct, util_target:n.target_util, gap_fte:r.gap_fte, speed:r.speed, speed_label:n.speed, speed_target:n.speed_target, speed_better:n.speed_better,
      quality:r.quality, quality_label:n.quality, quality_target:n.quality_target, quality_better:n.quality_better, util_score:Math.round(su), speed_score:ss, quality_score:sq, score, status:score>=80?"Green":score>=55?"Amber":"Red", util_prev:prev}; }).filter(Boolean); }});

dash.draw("teamtable",(tb)=>{ const S=dash.data("teamscore"); tb.replaceChildren(); if(S.status!=="ok"||!S.data) return;
  const f=(v,lab)=>v==null?"—":(/%/.test(lab)?v.toFixed(1)+"%":v.toFixed(1)+" h");
  S.data.forEach(r=>{ const tr=document.createElement("tr"); tr.setAttribute("data-key",r.team);
    const cells=[r.team, GL.f0(r.fte), GL.f0(r.per_fte), r.util_pct.toFixed(0)+"%", (r.gap_fte>0?"short "+r.gap_fte.toFixed(0):"spare "+Math.abs(r.gap_fte).toFixed(0)), f(r.speed,r.speed_label)+" / "+(/%/.test(r.speed_label)?r.speed_target+"%":r.speed_target+" h"), f(r.quality,r.quality_label)+" / "+(/%/.test(r.quality_label)?r.quality_target+"%":r.quality_target+" h"), String(r.score), r.status];
    cells.forEach((v,i)=>{ const td=document.createElement("td");
      if(i===0){ const sw=document.createElement("i"); sw.className="sw"; sw.style.background=GL.TEAMC[r.team]; td.append(sw,document.createTextNode(v)); }
      else if(i===8){ const sp=document.createElement("span"); sp.className="pill "+(v==="Red"?"badc":v==="Amber"?"warnc":"good"); sp.textContent=v; td.appendChild(sp); }
      else if(i===4){ td.textContent=v; td.className=r.gap_fte>0?"badc":"good"; } else td.textContent=v; tr.appendChild(td); });
    tr.title=r.speed_label+" · "+r.quality_label; tb.appendChild(tr); }); });

/* Team orbit: every team circles the target; the further out, the bigger its gap */
dash.draw("orbit",{
  mount(el){ return {raf:null}; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const S=dash.data("teamscore"); if(!GL.wait(el,S,"the team orbit")) return; const rows=S.data; if(!rows.length){ el.textContent="—"; return; }
    const Wd=Math.max(280,el.clientWidth), size=Math.min(Wd,480), R=size/2-24, r0=R*.16;
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",Wd).attr("height",size).attr("viewBox",[-Wd/2,-size/2,Wd,size]).attr("role","img").attr("aria-label","Team orbit: each team circles the target, further out means a bigger gap to its standards; size is headcount");
    const dist=(s)=>r0+(R-r0-14)*(1-s/100)+14;
    [100,80,55,0].forEach((s,i)=>{ svg.append("circle").attr("r",dist(s)).attr("fill","none").style("stroke",i===1?"var(--safe)":i===2?"var(--amber)":"var(--line)").attr("stroke-dasharray",i?"3 5":null).attr("stroke-opacity",.7);
      if(s&&s<100) svg.append("text").attr("x",4).attr("y",-dist(s)-4).style("font-size","10px").style("fill",i===1?"var(--safe)":"var(--amber)").text("score "+s); });
    const sun=svg.append("circle").attr("r",r0).style("fill","var(--accent)").attr("fill-opacity",.18).style("stroke","var(--accent)");
    svg.append("text").attr("text-anchor","middle").attr("dy","-0.1em").attr("class","strong").style("font-size","12px").text("On target");
    const avg=Math.round(d3.mean(rows,r=>r.score)); svg.append("text").attr("text-anchor","middle").attr("dy","1.2em").style("font-size","10px").text("teams avg "+avg);
    const fr=d3.scaleSqrt().domain([0,d3.max(rows,r=>r.fte)]).range([7,Math.max(14,R/9)]);
    const col=(s)=>s==="Green"?"var(--safe)":s==="Amber"?"var(--amber)":"var(--risk)";
    const g=svg.append("g").selectAll("g").data(rows).join("g").style("cursor","pointer");
    g.append("circle").attr("class","orb").attr("r",d=>dist(d.score)).attr("fill","none").style("stroke",d=>GL.TEAMC[d.team]).attr("stroke-opacity",.25);
    const pl=g.append("g").attr("class","planet");
    pl.append("circle").attr("r",d=>fr(d.fte)).style("fill",d=>GL.TEAMC[d.team]).attr("fill-opacity",.9).style("stroke",d=>col(d.status)).attr("stroke-width",3);
    pl.append("text").attr("class","strong").attr("text-anchor","middle").attr("dy",d=>-fr(d.fte)-6).style("font-size","11.5px").style("paint-order","stroke").style("stroke","var(--bg)").style("stroke-width","3px").text(d=>d.team+" · "+d.score);
    const tip=GL.tip(el);
    pl.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.team+" · score "+d.score+" ("+d.status+")", GL.f0(d.fte)+" people · "+GL.f0(d.cases)+" cases this month", "Capacity used "+d.util_pct.toFixed(0)+"% (standard "+d.util_target+"%) · "+(d.gap_fte>0?"short of "+d.gap_fte.toFixed(0)+" people":"spare "+Math.abs(d.gap_fte).toFixed(0)), d.speed_label+": "+(d.speed==null?"—":d.speed.toFixed(1)), d.quality_label+": "+(d.quality==null?"—":d.quality.toFixed(1))], px, py); }).on("pointerleave",()=>tip.hide());
    const ang=rows.map((d,i)=>i*2*Math.PI/rows.length-Math.PI/2); const sp=rows.map(d=>.12+.25*(1-d.score/100));
    const place=()=>pl.attr("transform",(d,i)=>`translate(${Math.cos(ang[i])*dist(d.score)},${Math.sin(ang[i])*dist(d.score)})`);
    const first=!GL.played.orbit&&GL.motionOK(); GL.played.orbit=true;
    if(first){ pl.attr("transform","translate(0,0)").attr("opacity",0).transition().duration(1100).delay((d,i)=>i*150).ease(d3.easeBackOut).attr("opacity",1).attr("transform",(d,i)=>`translate(${Math.cos(ang[i])*dist(d.score)},${Math.sin(ang[i])*dist(d.score)})`); }
    else place();
    if(!GL.motionOK()) return;
    let last=performance.now(); const start=performance.now()+(first?1600:0);
    const loop=(now)=>{ if(st.dead) return; const dt=Math.min(.05,(now-last)/1000); last=now;
      if(now>start&&GL.holdAt==null){ rows.forEach((d,i)=>{ ang[i]+=sp[i]*dt; }); place(); sun.attr("r",r0*(1+.04*Math.sin(now/600))); }
      st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; if(st.raf) cancelAnimationFrame(st.raf); } }
});

/* Capacity heat strip: capacity used by team and month */
dash.draw("capheat",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const T=dash.data("teamm"); if(!GL.wait(el,T,"capacity")){ st.move=null; return; } const months=[...new Set(T.data.map(r=>r.month))].sort(); st.n=months.length; const TM=["Sales","Credit","Operations","Fraud control","Collections"];
    const W=Math.max(300,el.clientWidth), rh=34, mg={t:8,r:46,b:24,l:Math.min(110,W*.28)}, H=mg.t+mg.b+rh*TM.length;
    const x=d3.scaleBand().domain(months).range([mg.l,W-mg.r]).padding(.08), y=d3.scaleBand().domain(TM).range([mg.t,H-mg.b]).padding(.12);
    const col=(u)=>u>=105?"var(--risk)":u>=95?"var(--amber)":u>=70?"var(--accent)":"var(--cds-chart-muted)"; const op=(u)=>Math.min(1,.25+Math.abs(u-80)/40);
    el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Capacity used by team and month: red above 105%, amber 95–105%");
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).tickSize(0)).select(".domain").remove();
    const step=W<520?6:4; svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(months.filter((m,i)=>i%step===0)).tickFormat(GL.mlab).tickSize(0)).select(".domain").remove();
    const first=!GL.played.cap&&GL.motionOK(); GL.played.cap=true; const tip=GL.tip(el);
    const cells=svg.append("g").selectAll("rect").data(T.data.filter(r=>TM.includes(r.team))).join("rect").attr("x",d=>x(d.month)).attr("y",d=>y(d.team)).attr("width",x.bandwidth()).attr("height",y.bandwidth()).attr("rx",3)
      .style("fill",d=>col(d.util_pct)).attr("fill-opacity",d=>first?0:op(d.util_pct));
    if(first) cells.transition().duration(450).delay(d=>months.indexOf(d.month)*30).attr("fill-opacity",d=>op(d.util_pct));
    cells.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.team+" · "+GL.mlab(d.month), "Capacity used "+d.util_pct.toFixed(0)+"%", GL.f0(d.fte)+" people · "+GL.f0(d.cases)+" cases", d.gap_fte>0?"Short of "+d.gap_fte.toFixed(0)+" people at standard pace":"Spare "+Math.abs(d.gap_fte).toFixed(0)+" people"], px, py); }).on("pointerleave",()=>tip.hide());
    const L=months[months.length-1]; svg.append("g").selectAll("text").data(TM).join("text").attr("x",W-mg.r+6).attr("y",d=>y(d)+y.bandwidth()/2).attr("dy","0.35em").style("font-size","11px")
      .text(d=>{ const r=T.data.find(z=>z.team===d&&z.month===L); return r?r.util_pct.toFixed(0)+"%":""; }).style("fill",d=>{ const r=T.data.find(z=>z.team===d&&z.month===L); return r?col(r.util_pct):null; });
    const colr=svg.append("rect").attr("y",mg.t-2).attr("height",H-mg.t-mg.b+4).attr("width",x.bandwidth()+4).attr("rx",3).attr("fill","none").style("stroke","var(--ink)").attr("stroke-width",1.5);
    st.move=(i)=>{ st.li=i; colr.transition().duration(GL.motionOK()?GL.stepMs(months.length)*.8:0).attr("x",x(months[i])-2); }; st.move(GL.idx(months.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

dash.calc("teamactions", {inputs:["teamscore"], title:"Suggested actions for teams", description:"Rule-based cards for every team below its standards.",
fn:(ts)=>{ const TOOLS={"Sales":"Mule Network Explorer · Fraud Alert Tuner","Credit":"Cut-off Studio · Cash-Flow Underwriting Lab · Turnaround Bottleneck Finder","Operations":"AI Document Checker · Turnaround Bottleneck Finder",
    "Fraud control":"AI investigator data assistant · Fraud Alert Tuner","Collections":"Collections Prioritiser · Early-Warning Studio"};
  const ACT={"Sales":"Hold agent and partner pay against 6-month loan performance, and stop sourcing from the agents behind most fraud referrals.",
    "Credit":"Decide the clearest applications automatically to take load off underwriters, and add temporary underwriting capacity for the festive peak.",
    "Operations":"Check documents automatically at upload so cases are right first time, and remove the rework loop that adds a day per case.",
    "Fraud control":"Give investigators the data assistant to cut case time from days to minutes, and re-tune rules so fewer genuine customers are referred.",
    "Collections":"Call the accounts most likely to pay first, and move effort into the first 30 days where a cure is cheapest."};
  return ts.filter(r=>r.status!=="Green").sort((a,b)=>a.score-b.score).map(r=>{ const miss=[]; if(r.util_score<60) miss.push("capacity used "+r.util_pct.toFixed(0)+"% ("+(r.gap_fte>0?"short of "+r.gap_fte.toFixed(0)+" people":"")+")");
    if(r.speed_score<80&&r.speed!=null) miss.push(r.speed_label+" "+r.speed.toFixed(1)+" vs "+r.speed_target); if(r.quality_score<80&&r.quality!=null) miss.push(r.quality_label+" "+r.quality.toFixed(1)+" vs "+r.quality_target);
    return {area:"Team · "+r.team, priority:r.status==="Red"?"High":"Medium", decides:r.team==="Fraud control"?"CRO":r.team==="Sales"?"CEO":"COO", owner:"Head of "+r.team.toLowerCase(),
      signal:r.team+" scores "+r.score+" of 100: "+(miss.join("; ")||"close to its standards")+".", action:ACT[r.team], tools:TOOLS[r.team], gap_fte:r.gap_fte}; }); }});
dash.draw("teamactions",(el)=>{ const A=dash.data("teamactions"); if(!GL.wait(el,A,"the suggested actions")) return; GL.cards(el,A.data,"Every team is at its standards."); });

/* ================= SOLUTIONS ================= */
GL.VERT={"Applications":"var(--accent)","Portfolio":"var(--amber)","Collections":"#8E7CF8","Teams":"#5AA9FF"};
dash.calc("proposals", {inputs:["appactions","portactions","collactions","teamactions","book","coll","fx","orig"], title:"Proposal portfolio", description:"Every suggested action from the four tabs, with a rough yearly value in the chosen currency, effort and review date. Value rules: fraud fixes recover 15–25% of fraud write-offs; credit fixes 5–10% of write-offs; collections fixes 10–20% of the amount left uncollected or 15% of collections cost; time savings at 25 dollars per staff hour (document rework of 1.5 hours avoided on 9% of loans in markets without the AI check; 20% fewer manual credit reviews of 1.5 hours; overtime at time-and-a-half for teams short of people).",
fn:(app, port, colla, team, book, coll, fx, orig)=>{ const k=glFx(fx); const yr=book.slice(-12); const S=(f)=>d3.sum(yr,r=>r[f]||0);
  const fraudWO=S("fraud_written_off_m"), WO=S("written_off_m"), gap=S("due_m")-S("collected_m"); const months=[...new Set(coll.map(r=>r.month))].sort().slice(-12);
  const collCost=d3.sum(coll.filter(r=>months.includes(r.month)),r=>r.cost_usd_k)/1000*k; const hr=25/1e6*k; const o12=orig.slice(-12); const disb12=d3.sum(o12,r=>r.disbursed), man12=d3.sum(o12,r=>r.manual);
  const last=book[book.length-1].month; const [y,m]=last.split("-").map(Number); const d=new Date(Date.UTC(y,m+1,1)); while(d.getUTCDay()!==1) d.setUTCDate(d.getUTCDate()+1);
  const review=d.toISOString().slice(0,10);
  const rule=(a)=>{ const t=a.area;
    if(t.startsWith("Fraud control")) return [.25*fraudWO,"Medium"]; if(t.startsWith("Sales channel")) return [.15*fraudWO,"High"];
    if(t.startsWith("Operations")) return [disb12*.6*.09*1.5*hr,"Medium"]; if(t.startsWith("Credit decisions")) return [man12*.2*1.5*hr,"Low"];
    if(t.startsWith("Credit risk")) return [.1*WO,"Low"]; if(t.startsWith("Early arrears")) return [.05*WO,"Low"]; if(t.startsWith("Fraud losses")) return [.2*fraudWO,"Medium"]; if(t.startsWith("Risk appetite")) return [.05*WO,"Low"];
    if(t.startsWith("Promises to pay")) return [.1*gap,"Medium"]; if(t.startsWith("Cost to collect")) return [.15*collCost,"Medium"]; if(t.startsWith("Markets below target")) return [.2*gap,"High"];
    if(t.startsWith("Team")) return [Math.max(0,a.gap_fte||0)*GLHPM*12*hr*1.5,"Medium"]; return [0,"Medium"]; };
  const tag=(arr,v)=>arr.map(a=>{ const [val,eff]=rule(a); return {vertical:v, area:a.area, priority:a.priority, decides:a.decides, owner:a.owner, signal:a.signal, action:a.action, tools:a.tools, value_m:glR(val), effort:eff, review}; });
  const rank={High:0,Medium:1,Watch:2,Opportunity:3};
  return tag(app,"Applications").concat(tag(port,"Portfolio"),tag(colla,"Collections"),tag(team,"Teams")).sort((a,b)=>rank[a.priority]-rank[b.priority]||b.value_m-a.value_m); }});

dash.draw("propsum",(el)=>{ const P=dash.data("proposals"); if(P.status!=="ok"||!P.data){ el.textContent="—"; return; } const tot=d3.sum(P.data,r=>r.value_m), hi=P.data.filter(r=>r.priority==="High").length;
  const qw=P.data.filter(r=>r.effort==="Low").sort((a,b)=>b.value_m-a.value_m)[0];
  el.replaceChildren(document.createTextNode(P.data.length+" proposals across four verticals, "+hi+" of them high priority, worth roughly "), Object.assign(document.createElement("b"),{textContent:GL.money(tot)}), document.createTextNode(" a year if they deliver. "+(qw?"Best quick win: "+qw.area+" ("+GL.money(qw.value_m)+", low effort).":""))); });

/* Impact–effort matrix */
dash.draw("matrix",{
  mount(el){ return {raf:null}; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const P=dash.data("proposals"); if(!GL.wait(el,P,"the proposals")) return; const rows=P.data.filter(r=>r.value_m>0); if(!rows.length){ el.textContent="No proposals on these filters."; return; }
    const W=Math.max(300,el.clientWidth), H=Math.max(340,Math.min(460,W*.55)), mg={t:30,r:16,b:40,l:64};
    const EF=["Low","Medium","High"]; const x=d3.scaleBand().domain(EF).range([mg.l,W-mg.r]).padding(.08); const y=d3.scaleSqrt().domain([0,d3.max(rows,r=>r.value_m)*1.15]).range([H-mg.b,mg.t]);
    const rad=(p)=>p==="High"?15:p==="Medium"?11:8;
    el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Impact and effort matrix of all proposals: up is more yearly value, right is more effort");
    svg.append("rect").attr("x",x("Low")).attr("y",mg.t).attr("width",x.bandwidth()).attr("height",(H-mg.b-mg.t)/2).style("fill","var(--safe)").attr("fill-opacity",.07);
    svg.append("text").attr("x",x("Low")+8).attr("y",mg.t+14).attr("class","strong").style("fill","var(--safe)").style("font-size","12px").text("Quick wins");
    svg.append("text").attr("x",x("High")+x.bandwidth()-8).attr("y",mg.t+14).attr("text-anchor","end").attr("class","strong").style("font-size","12px").text("Big bets");
    svg.append("g").attr("class","grid").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-mg.l-mg.r)).tickFormat(""));
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d=>GL.money(d)));
    svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickFormat(d=>W<560?d:d+" effort"));
    const pts=rows.map((r,i)=>{ const sib=rows.filter(o=>o.effort===r.effort); const j=sib.indexOf(r); return {...r, cx:x(r.effort)+x.bandwidth()*(.15+.7*(sib.length>1?j/(sib.length-1):.5)), cy:y(r.value_m), ph:Math.random()*6}; });
    const tip=GL.tip(el); const first=!GL.played.mx&&GL.motionOK(); GL.played.mx=true;
    const g=svg.append("g").selectAll("g").data(pts).join("g").style("cursor","pointer");
    g.append("circle").attr("r",d=>rad(d.priority)).style("fill",d=>GL.VERT[d.vertical]).attr("fill-opacity",.85).style("stroke",d=>d.priority==="High"?"var(--risk)":"var(--bg)").attr("stroke-width",2);
    g.append("text").attr("class","strong").attr("x",d=>rad(d.priority)+4).attr("dy","0.35em").style("font-size","10.5px").style("paint-order","stroke").style("stroke","var(--bg)").style("stroke-width","3px")
      .text(d=>{ const s=d.area.replace(/^Team · /,""); return W<560?"":(s.length>22?s.slice(0,21)+"…":s); });
    g.attr("transform",d=>`translate(${d.cx},${first?H-mg.b:d.cy})`); if(first) g.transition().duration(900).delay((d,i)=>i*90).ease(d3.easeBackOut).attr("transform",d=>`translate(${d.cx},${d.cy})`);
    g.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.area+" · "+d.vertical, "About "+GL.money(d.value_m)+" a year · "+d.effort+" effort", "Priority "+d.priority+" · decides "+d.decides, "Tools: "+d.tools], px, py); }).on("pointerleave",()=>tip.hide());
    if(!GL.motionOK()) return; const t0=performance.now()+(first?2000:0);
    const loop=(now)=>{ if(st.dead) return; if(now>t0&&GL.holdAt==null) g.attr("transform",d=>`translate(${d.cx},${d.cy+2.5*Math.sin(now/700+d.ph)})`); st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; if(st.raf) cancelAnimationFrame(st.raf); } }
});

dash.draw("backlog",(tb)=>{ const P=dash.data("proposals"); tb.replaceChildren(); if(P.status!=="ok"||!P.data) return;
  P.data.forEach(r=>{ const tr=document.createElement("tr"); tr.setAttribute("data-key",r.area);
    const rd=new Date(r.review+"T00:00:00Z"); const cells=[r.priority,r.vertical,r.area,r.decides,r.owner,null,GL.money(r.value_m),r.effort,rd.getUTCDate()+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][rd.getUTCMonth()]+" "+rd.getUTCFullYear()];
    cells.forEach((v,i)=>{ const td=document.createElement("td");
      if(i===0){ const sp=document.createElement("span"); sp.className="pill "+(v==="High"?"badc":v==="Opportunity"?"good":"warnc"); sp.textContent=v; td.appendChild(sp); }
      else if(i===1){ const sw=document.createElement("i"); sw.className="sw"; sw.style.background=GL.VERT[v]; td.append(sw,document.createTextNode(v)); }
      else if(i===5){ td.append(...GL.toolEls(r.tools)); td.style.whiteSpace="normal"; td.style.minWidth="180px"; }
      else td.textContent=v; tr.appendChild(td); }); tr.title=r.signal; tb.appendChild(tr); }); });

/* Tool gallery */
GL.TDESC={"AI document verifier":"Checks every application's documents for forgery, tampering and details that do not match the form, so reviewers handle exceptions only.",
  "AI investigator data assistant":"Answers an investigator's questions across data sources in minutes, where a case used to need days of data pulls.",
  "Early-Warning Studio":"Watches monthly loan batches and tests early-warning triggers before accounts fall behind.","Cut-off Studio":"Tests credit score cut-offs: approval rate against bad rate, before a change goes live.",
  "Risk Appetite Builder":"Turns board risk appetite into limits and triggers for each portfolio.","Portfolio Monte Carlo":"Stresses the book across thousands of scenarios to size losses and capital.",
  "Fraud ROI Calculator":"Puts a money value on catching more fraud, net of the cost of checking.","Analyst on Call":"An AI analyst that answers questions on the numbers and drafts the note.",
  "Cash-Flow Underwriting Lab":"Underwrites thin-file customers from their cash flows to approve more of them safely.","AI Document Checker":"Checks uploaded documents automatically on the Workbench.",
  "Fraud Alert Tuner":"Re-tunes fraud rules to catch more fraud with fewer genuine customers referred.","Mule Network Explorer":"Links shared devices, phones and accounts to uncover fraud rings and the agents behind them.",
  "Collections Prioritiser":"Ranks overdue queues by the money a call is likely to bring back — working on this page.","Turnaround Bottleneck Finder":"Finds the slowest step and tests fixes before you make them — working on this page.",
  "Segment Impact Explainer":"Explains which segments moved the book's risk and drafts the note for the CRO — working on this page."};
dash.draw("gallery",(el)=>{ const P=dash.data("proposals"); const used={}; if(P.status==="ok"&&P.data) P.data.forEach(r=>r.tools.split(" · ").forEach(t=>{ used[t]=(used[t]||0)+1; }));
  el.replaceChildren(); const today=new Date().toISOString().slice(0,10);
  Object.keys(GL.TDESC).forEach(n=>{ const t=GL.TOOLS[n]; const here=/Prioritiser|Bottleneck|Explainer/.test(n), own=/^AI (document verifier|investigator)/.test(n);
    const st=here?"On this page":own?"In use in the business":t&&today>=t[1]?"Live on the Workbench":"Coming soon";
    const c=document.createElement("div"); c.className="card glc-tool"; const h=document.createElement("h3"); h.append(...GL.toolEls(n).slice(0,1)); if(!t||today<(t?t[1]:"")) h.firstChild.textContent=n;
    const s=document.createElement("span"); s.className="glc-q "+(here?"q2":own?"q1":st==="Coming soon"?"q3":"q1"); s.textContent=st;
    const p=document.createElement("p"); p.textContent=GL.TDESC[n]; const u=document.createElement("small"); u.textContent=used[n]?"Named in "+used[n]+" proposal"+(used[n]>1?"s":""):"";
    c.append(h,s,p,u); el.appendChild(c); }); });

/* ---------- Tool 1: Collections Prioritiser ---------- */
dash.calc("queues", {inputs:["cube","collections","countries","fx"], title:"Collections queues by market and bucket", description:"Last 3 months per market and DPD bucket (region and market filters): accounts worked, chance a call reaches the customer and leads to a kept promise, the average overdue balance and the cost per account worked; amounts in the chosen currency.",
fn:(cube, collections, countries, fx)=>{ const p=dash.params(); const cm=new Map(countries.map(c=>[c.country_id,c]));
  const fxr=fx.find(r=>r.currency===(p.currency||"USD"))||{per_usd:1}; const per=Number(fxr.per_usd);
  const months=[...new Set(collections.map(r=>r.month))].sort(); const m3=months.slice(-3), L=months[months.length-1];
  const BK={"1–30 DPD":"b1_usd_m","31–60 DPD":"b2_usd_m","61–90 DPD":"b3_usd_m","90+ DPD":"npa_usd_m"}; const pos=new Map();
  cube.forEach(r=>{ if(r.month!==L) return; Object.entries(BK).forEach(([b,f])=>{ const key=r.country_id+"|"+b; pos.set(key,(pos.get(key)||0)+Number(r[f])); }); });
  const acc=new Map(); collections.forEach(r=>{ const c=cm.get(r.country_id); if(!c||(p.region&&c.region!==p.region)||(p.country&&r.country_id!==p.country)) return; const key=r.country_id+"|"+r.bucket;
    const o=acc.get(key)||{country_id:r.country_id,country:c.country,region:c.region,bucket:r.bucket,channel:r.channel,accounts:0,contacted:0,kept:0,cost:0,lastAcc:0};
    if(m3.includes(r.month)){ o.accounts+=Number(r.accounts); o.contacted+=Number(r.contacted); o.kept+=Number(r.kept); o.cost+=Number(r.cost_usd_k); } if(r.month===L) o.lastAcc+=Number(r.accounts); acc.set(key,o); });
  return [...acc.values()].filter(o=>o.accounts>0&&o.lastAcc>0).map(o=>{ const bal=(pos.get(o.country_id+"|"+o.bucket)||0)*1e6/o.lastAcc*per; const pay=o.kept/o.accounts;
    return {country:o.country, country_id:o.country_id, region:o.region, bucket:o.bucket, channel:o.channel, accounts_month:Math.round(o.accounts/3), pay_pct:Math.round(pay*1000)/10, balance:Math.round(bal), cost:Math.round(o.cost*1000/o.accounts*per*100)/100, value:Math.round(pay*bal*100)/100}; }); }});
GL.prio={cap:100, skip:true};
document.querySelectorAll("#pr-cap").forEach(i=>i.addEventListener("input",()=>{ GL.prio.cap=+i.value; document.querySelectorAll("#pr-cap-v").forEach(o=>o.textContent=i.value+"% of today's calls"); dash.draw("prioritiser"); }));
document.querySelectorAll("#pr-skip").forEach(i=>i.addEventListener("change",()=>{ GL.prio.skip=i.checked; dash.draw("prioritiser"); }));
dash.draw("prioritiser",(el)=>{ const Q=dash.data("queues"); if(!GL.wait(el,Q,"the collections queues")) return; const q=Q.data; if(!q.length){ el.textContent="No overdue accounts on these filters."; return; }
  const cur=GL.cur(); const m=(v)=>cur.symbol+(Math.abs(v)>=1e6?d3.format(",.1f")(v/1e6)+"m":d3.format(",.0f")(v));
  const today=d3.sum(q,r=>r.accounts_month), cap=today*GL.prio.cap/100;
  const curVal=d3.sum(q,r=>r.accounts_month*(GL.prio.cap/100)*r.value), curCost=d3.sum(q,r=>r.accounts_month*(GL.prio.cap/100)*r.cost);
  const ranked=[...q].map(r=>({...r,net:r.value-r.cost})).sort((a,b)=>b.net-a.net); let left=cap; const alloc=[];
  ranked.forEach(r=>{ if(left<=0) return; if(GL.prio.skip&&r.net<=0) return; const a=Math.min(left,r.accounts_month*1.5); left-=a; alloc.push({...r,calls:a}); });
  const newVal=d3.sum(alloc,r=>r.calls*r.value), newCost=d3.sum(alloc,r=>r.calls*r.cost), used=cap-left;
  el.replaceChildren();
  const top=document.createElement("div"); top.className="pr-top";
  const box=(lab,val,sub,cls)=>{ const d=document.createElement("div"); d.className="pr-box"; const s=document.createElement("small"); s.textContent=lab; const b=document.createElement("b"); b.textContent=val; if(cls) b.className=cls; const e=document.createElement("em"); e.textContent=sub; d.append(s,b,e); return d; };
  const up=curVal?(newVal/curVal-1)*100:0;
  top.append(box("Balances brought back to current, per month",m(newVal),"vs "+m(curVal)+" with today's spread of calls"), box("Uplift from ranking the queues",(up>=0?"+":"")+up.toFixed(0)+"%","same "+GL.f0(used)+" calls a month",up>=0?"good":"badc"),
    box("Cost of those calls",m(newCost),"vs "+m(curCost)+" today"), box("Queues worked",alloc.length+" of "+q.length,(GL.prio.skip?"queues not worth a call are skipped":"every queue that fits")));
  el.appendChild(top);
  const W=Math.max(300,el.clientWidth), n=Math.min(12,alloc.length), rh=26, lw=Math.min(190,W*.42), H=n*rh+30;
  const x=d3.scaleLinear().domain([0,d3.max(alloc.slice(0,n),r=>r.value)||1]).range([0,W-lw-80]);
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","The twelve collections queues worth calling first, by expected balance brought back per call");
  svg.append("text").attr("x",0).attr("y",12).style("font-size","11px").text("Call first — expected balance brought back per call");
  const tip=GL.tip(el); const anim=GL.motionOK();
  alloc.slice(0,n).forEach((r,i)=>{ const y=22+i*rh; const lab=r.country+" · "+r.bucket.replace(" DPD","");
    svg.append("text").attr("x",lw-6).attr("y",y+13).attr("text-anchor","end").style("font-size","11.5px").attr("class","strong").text(lab);
    const b=svg.append("rect").attr("x",lw).attr("y",y+3).attr("height",rh-8).attr("rx",3).style("fill",r.bucket.startsWith("1")?"var(--safe)":r.bucket.startsWith("31")?"var(--accent)":r.bucket.startsWith("61")?"var(--amber)":"var(--risk)").attr("width",anim?0:x(r.value));
    if(anim) b.transition().duration(500).delay(i*45).attr("width",x(r.value));
    svg.append("text").attr("x",lw+x(r.value)+6).attr("y",y+14).style("font-size","11px").text(m(r.value));
    b.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); tip.show([lab+" · "+r.channel, GL.f0(r.accounts_month)+" accounts a month · "+GL.f0(r.calls)+" calls planned", r.pay_pct.toFixed(1)+"% of calls end in a kept promise", "Average overdue balance "+m(r.balance)+" · cost "+m(r.cost)+" a call"], px, py); }).on("pointerleave",()=>tip.hide()); });
});

/* ---------- Tool 2: Turnaround Bottleneck Finder ---------- */
GL.bn={prod:"SME Loan", auto:0, staff:0, ai:false};
document.querySelectorAll("#bn-seg button").forEach(b=>b.addEventListener("click",()=>{ GL.bn.picked=true; GL.bn.prod=b.dataset.p; document.querySelectorAll("#bn-seg button").forEach(x=>x.classList.toggle("on",x===b)); dash.draw("bottleneck"); }));
[["bn-auto","auto",(v)=>"+"+v+" pp"],["bn-staff","staff",(v)=>"+"+v+"%"]].forEach(([id,k,f])=>document.querySelectorAll("#"+id).forEach(i=>i.addEventListener("input",()=>{ GL.bn[k]=+i.value; document.querySelectorAll("#"+id+"-v").forEach(o=>o.textContent=f(i.value)); dash.draw("bottleneck"); })));
document.querySelectorAll("#bn-ai").forEach(i=>i.addEventListener("change",()=>{ GL.bn.ai=i.checked; dash.draw("bottleneck"); }));
GL.erf=(x)=>{ const s=Math.sign(x); x=Math.abs(x); const t=1/(1+.3275911*x); return s*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x)); };
GL.Phi=(z)=>.5*(1+GL.erf(z/Math.SQRT2));
dash.draw("bottleneck",(el)=>{ const T=dash.data("tatprod"), S=dash.data("teamscore"), A=dash.data("aiimpact"); if(!GL.wait(el,T,"turnaround")||S.status!=="ok"||A.status!=="ok") return;
  if(!GL.bn.picked){ const w=[...T.data].sort((a,b)=>a.sla_pct-b.sla_pct)[0]; if(w){ GL.bn.prod=w.product; document.querySelectorAll("#bn-seg button").forEach(x=>x.classList.toggle("on",x.dataset.p===w.product)); } }
  const r=T.data.find(x=>x.product===GL.bn.prod)||T.data[0]; if(!r){ el.textContent="No disbursals on these filters."; return; }
  const cr=(S.data.find(x=>x.team==="Credit")||{util_pct:90}), ai=A.data.find(a=>a.group==="AI document check markets")||{ops_h_before:1,ops_h_after:1};
  const u0=Math.min(.97,cr.util_pct/100), u1=Math.min(.97,u0/(1+GL.bn.staff/100)), qf=(u1/(1-u1))/(u0/(1-u0));
  const man0=r.manual_pct, man1=Math.max(5,man0-GL.bn.auto); const credit1=r.credit_h*(man1/man0)*(.35+.65*qf);
  const ops1=GL.bn.ai?r.ops_h*(.3+.7*Math.min(1,ai.ops_h_after/ai.ops_h_before)):r.ops_h; const t0=r.kyc_h+r.credit_h+r.ops_h, t1=r.kyc_h+credit1+ops1;
  const p0=Math.min(.995,Math.max(.005,r.sla_pct/100)); const pf=(t,sg)=>GL.Phi((Math.log(r.target_h)-(Math.log(t)-sg*sg/2))/sg); let sg=.6, be=9; for(let v=.05;v<=3;v+=.01){ const e=Math.abs(pf(t0,v)-p0); if(e<be){ be=e; sg=v; } }
  const p1=Math.abs(t1-t0)<1e-6?r.sla_pct:Math.max(0,Math.min(100,r.sla_pct+(pf(t1,sg)-pf(t0,sg))*100));
  const steps=[["KYC",r.kyc_h,r.kyc_h,"Sales"],["Credit decision",r.credit_h,credit1,"Credit"],["Operations & disbursal",r.ops_h,ops1,"Operations"]]; const bott=steps.reduce((a,b)=>b[1]>a[1]?b:a);
  el.replaceChildren();
  const p=document.createElement("p"); p.className="glc-bridge-sum"; p.textContent=GL.bn.prod+": "+t0.toFixed(0)+" hours from application to disbursal against a "+r.target_h+"-hour target; "+r.sla_pct.toFixed(1)+"% of loans on time. The bottleneck is "+bott[0].toLowerCase()+" ("+bott[1].toFixed(0)+" h, run by "+bott[3].toLowerCase()+(bott[3]==="Credit"?", working at "+cr.util_pct.toFixed(0)+"% of capacity":"")+")."; el.appendChild(p);
  const W=Math.max(300,el.clientWidth), H=150, mg={l:86,r:18,t:10,b:28}; const x=d3.scaleLinear().domain([0,Math.max(t0,t1,r.target_h)*1.1]).range([mg.l,W-mg.r]);
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Turnaround by step today and with the changes you picked, against the target");
  svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d=>d+" h"));
  svg.append("line").attr("x1",x(r.target_h)).attr("x2",x(r.target_h)).attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--risk)").attr("stroke-dasharray","4 3");
  svg.append("text").attr("x",x(r.target_h)+(x(r.target_h)>W-70?-4:4)).attr("text-anchor",x(r.target_h)>W-70?"end":"start").attr("y",mg.t+10).style("font-size","10px").style("fill","var(--risk)").text("target "+r.target_h+" h");
  const C=["var(--cds-chart-muted)","var(--amber)","#8E7CF8"]; const tip=GL.tip(el);
  [["Today",1,t0,r.sla_pct],["With changes",2,t1,p1]].forEach(([lab,j,tt,pp],row)=>{ const y=mg.t+16+row*48; let acc=0;
    svg.append("text").attr("class","strong").attr("x",mg.l-8).attr("y",y+15).attr("text-anchor","end").style("font-size","12px").text(lab);
    svg.append("text").attr("x",mg.l-8).attr("y",y+29).attr("text-anchor","end").style("font-size","10px").style("fill",pp>=90?"var(--safe)":"var(--amber)").text(pp.toFixed(1)+"% on time");
    steps.forEach((s,i)=>{ const v=s[j]; const b=svg.append("rect").attr("x",x(acc)).attr("y",y+4).attr("height",24).attr("rx",3).style("fill",C[i]).style("stroke",s===bott?"var(--ink)":null).attr("stroke-width",1.5).attr("width",Math.max(1,x(acc+v)-x(acc)));
      b.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); tip.show([s[0]+" · "+lab, v.toFixed(1)+" hours"], px, py); }).on("pointerleave",()=>tip.hide()); acc+=v; });
    svg.append("text").attr("x",Math.min(W-mg.r,x(acc)+6)).attr("y",y+20).attr("text-anchor",x(acc)+50>W?"end":"start").style("font-size","11px").attr("class","strong").text(tt.toFixed(0)+" h"); });
});

/* ---------- Tool 3: Segment Impact Explainer ---------- */
GL.xdim="segment";
document.querySelectorAll("#ex-seg button").forEach(b=>b.addEventListener("click",()=>{ GL.xdim=b.dataset.d; document.querySelectorAll("#ex-seg button").forEach(x=>x.classList.toggle("on",x===b)); dash.draw("explainer"); }));
dash.draw("explainer",(el)=>{ const D=dash.data("bridgedata"); if(!GL.wait(el,D,"the explainer")) return; const rows=D.data.filter(r=>r.dim===GL.xdim).map(r=>({...r,tot:r.mix_pp+r.rate_pp})); if(!rows.length){ el.textContent="Not enough book on these filters."; return; }
  const up=rows.filter(r=>r.tot>0).sort((a,b)=>b.tot-a.tot), dn=rows.filter(r=>r.tot<0).sort((a,b)=>a.tot-b.tot); const mix=d3.sum(rows,r=>r.mix_pp), rate=d3.sum(rows,r=>r.rate_pp), tot=mix+rate;
  const f=(v)=>(v>=0?"+":"")+v.toFixed(3)+" pp"; const who=(r)=>r.group+" ("+f(r.tot)+": its own 30+ DPD "+r.rate_then.toFixed(2)+"% → "+r.rate_now.toFixed(2)+"%, now "+r.share_now+"% of the book)";
  const paras=["Over the last six months the book's 30+ DPD changed by "+f(tot)+". Lending mix explains "+f(mix)+" and changes in how each "+GL.xdim+" performs explain "+f(rate)+".",
    up.length?"Pushing risk up: "+up.slice(0,3).map(who).join("; ")+".":"No "+GL.xdim+" pushed risk up.",
    dn.length?"Pulling risk down: "+dn.slice(0,3).map(who).join("; ")+".":"No "+GL.xdim+" pulled risk down.",
    up.length?"For the CRO: start with "+up[0].group+". "+(Math.abs(up[0].rate_pp)>=Math.abs(up[0].mix_pp)?"Its own performance is slipping, so look at the newest cohorts and tighten entry rules there before adding volume.":"It is taking a bigger share of the book, so agree a limit on its share in the risk appetite.")
      :"For the CRO: risk is falling across every "+GL.xdim+"; protect the gain by keeping entry rules unchanged as volumes grow."];
  el.replaceChildren(); paras.forEach((t,i)=>{ const p=document.createElement("p"); p.textContent=t; if(i===3) p.className="ex-cro"; el.appendChild(p); }); });
(function(){ function go(){ const h=document.getElementById("seg-note"); if(!h||!window.AkNote) return;
  window.AkNote.mount(h,{tool:"lending-command-centre", facts:function(){ const D=dash.data("bridgedata"); const o={focus:"segment impact on 30+ DPD over six months, split into mix and rate effects", dimension:GL.xdim};
    if(D.status==="ok") D.data.filter(r=>r.dim===GL.xdim).forEach(r=>{ o[r.group]="mix "+r.mix_pp.toFixed(3)+" pp, rate "+r.rate_pp.toFixed(3)+" pp, 30+ DPD "+r.rate_then+"% to "+r.rate_now+"%, "+r.share_now+"% of book"; });
    o.data="synthetic dataset of 1,000,000 applications across 30 markets"; return o; }}); }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",()=>setTimeout(go,80)); else setTimeout(go,80); })();

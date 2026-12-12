
/* Sequence bar, headline words, KPIs, chips, tables */
dash.draw("seq",{
  mount(el){ const wrap=document.createElement("div"); wrap.className="seq"; const btns=GL.STAGES.map(([k,l],i)=>{ const b=document.createElement("button"); b.type="button";
      const trk=document.createElement("div"); trk.className="trk"; const f=document.createElement("div"); f.className="fill"; trk.appendChild(f);
      const lab=document.createElement("span"); lab.className="lab"; lab.textContent=(i+1)+" · "+l; b.append(trk,lab); b.setAttribute("aria-label","Jump to chapter "+(i+1)+": "+l);
      b.addEventListener("click",()=>GL.jump(i)); wrap.appendChild(b); return {b,f}; });
    const note=document.createElement("div"); note.className="seqnote"; el.replaceChildren(wrap,note);
    const st={btns,note,tick:()=>{ const s=GL.stage(); const e=GL.el()%GL.CH; const mv=GL.motionOK();
      btns.forEach((x,i)=>{ x.b.classList.toggle("on",i===s); x.f.style.width=(i<s?100:i===s?(mv?e/GL.CH*100:100):0)+"%"; });
      const months=st.months||[]; const mi=GL.idx(months.length||24);
      note.textContent=(mv?"3-minute loop · ":"Reduced motion: use the month slider · ")+"Showing "+(months[mi]?GL.mlong(months[mi]):"—")+" · chapter "+(s+1)+" of 4"+(GL.holdAt!=null?" · held while you point at a chart":""); }};
    GL.subs.add(st.tick); return st; },
  update(el,st){ const k=dash.data("kseries"); st.months=k.status==="ok"&&k.data?k.data.map(r=>r.month):[]; st.tick(); },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

dash.draw("t-month",(el)=>{ const k=dash.data("kpis"); el.textContent=(k.status==="ok"&&k.data&&k.data[0])?GL.mlong(k.data[0].month):"—"; });
dash.draw("t-disb",(el)=>{ const k=dash.data("kpis"); const r=k.status==="ok"&&k.data?k.data.find(x=>x.metric==="disbursed_m"):null; if(!r){ el.textContent="—"; return; } el.replaceChildren(...GL.moneyEl(r.value,"kpis","value","metric=disbursed_m")); });
dash.draw("t-aum",(el)=>{ const k=dash.data("kpis"); const r=k.status==="ok"&&k.data?k.data.find(x=>x.metric==="aum_m"):null; if(!r){ el.textContent="—"; return; } el.replaceChildren(...GL.moneyEl(r.value,"kpis","value","metric=aum_m")); });
dash.draw("cur-note",(el)=>{ el.textContent="Amounts in "+GL.curName()+"."; });
dash.draw("t-story",(el)=>{ const w=dash.data("watch"); if(w.status!=="ok"||!w.data||!w.data.length){ el.textContent="—"; return; }
  const risk=w.data[0], fast=[...w.data].sort((a,b)=>b.growth_pct-a.growth_pct)[0];
  const mk=(txt,field,row)=>{ const b=document.createElement("b"); b.textContent=txt; b.setAttribute("data-source","watch"); b.setAttribute("data-field",field); b.setAttribute("data-where","country="+encodeURIComponent(row.country)); return b; };
  const n1=document.createElement("b"); n1.textContent=risk.country; const n2=document.createElement("b"); n2.textContent=fast.country;
  el.replaceChildren(n1,document.createTextNode(" carries the highest 30+ DPD at "),mk(risk.dpd30_pct.toFixed(2)+"%","dpd30_pct",risk),document.createTextNode(", while "),n2,document.createTextNode(" is growing fastest, with disbursals up "),mk(fast.growth_pct.toFixed(1)+"%","growth_pct",fast),document.createTextNode(" year on year."));
});

const GKF={applications:(v)=>GL.f0(v), conversion_pct:(v)=>v.toFixed(2)+"%", disbursed_m:(v)=>GL.money(v), aum_m:(v)=>GL.money(v), dpd30_pct:(v)=>v.toFixed(2)+"%", npa_pct:(v)=>v.toFixed(2)+"%"};
const GUP={applications:true, conversion_pct:true, disbursed_m:true, aum_m:true, dpd30_pct:false, npa_pct:false};
function glPrev(m){ const [y,mo]=m.split("-").map(Number); const d=new Date(Date.UTC(y,mo-2,1)); return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"); }
dash.draw("kpi-v",{
  mount(el){ return {last:null}; },
  update(el,st){ const k=dash.data("kpis"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
    const money=r.metric==="disbursed_m"||r.metric==="aum_m"; let tgt=el, fmt=GKF[r.metric];
    if(money){ const parts=GL.moneyEl(r.value,"kpis","value","metric="+r.metric); el.replaceChildren(...parts); tgt=parts[1]; fmt=(v)=>GL.num(v); }
    const from=st.last==null?0:st.last; st.last=r.value;
    if(!GL.motionOK()||from===r.value){ tgt.textContent=fmt(r.value); return; }
    d3.select(tgt).interrupt().transition().duration(1100).ease(d3.easeCubicOut).tween("text",()=>{ const i=d3.interpolateNumber(from,r.value); return (t)=>{ tgt.textContent= t>=1?fmt(r.value):fmt(r.metric==="applications"?Math.round(i(t)):i(t)); }; });
  },
  unmount(el){ d3.select(el).selectAll("*").interrupt(); d3.select(el).interrupt(); }
});
dash.draw("kpi-d",(el)=>{ const k=dash.data("kpis"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
  const good=(r.change>=0)===GUP[r.metric]; el.className="d "+(Math.abs(r.change)<0.005?"":(good?"good":"badc"));
  el.textContent=(r.change>0?"▲ +":r.change<0?"▼ ":"")+(r.unit==="pp"?r.change.toFixed(2)+" pp":r.change.toFixed(1)+"%")+" vs "+GL.mlab(glPrev(r.month)); });
dash.draw("kpi-spark",{
  mount(el){ const st={}; st.tick=()=>{ if(!st.pts) return; const i=GL.idx(st.pts.length); const p=st.pts[i]; if(p&&st.dot){ st.dot.attr("cx",p[0]).attr("cy",p[1]); st.lab.attr("x",Math.min(st.W-2,Math.max(2,p[0]))).text(st.fmt(st.vals[i])); } }; GL.subs.add(st.tick); return st; },
  update(el,st){ const S=dash.data("kseries"); el.replaceChildren(); st.pts=null; if(S.status!=="ok"||!S.data||!S.data.length) return;
    const key=el.dataset.k; const vals=S.data.map(r=>r[key]); const W=Math.max(120,el.clientWidth), H=38;
    const x=d3.scaleLinear().domain([0,vals.length-1]).range([3,W-3]); const ext=d3.extent(vals); const y=d3.scaleLinear().domain(ext[0]===ext[1]?[ext[0]-1,ext[1]+1]:ext).range([H-4,12]);
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","24-month trend");
    svg.append("path").attr("fill","none").style("stroke",key.startsWith("dpd")||key.startsWith("npa")?"var(--cds-chart-status-critical)":dash.colors[0]).attr("stroke-width",1.5).attr("d",d3.line().x((d,i)=>x(i)).y(d=>y(d))(vals));
    st.pts=vals.map((v,i)=>[x(i),y(v)]); st.vals=vals; st.W=W; st.fmt=GKF[key]||((v)=>v);
    st.dot=svg.append("circle").attr("r",3.5).style("fill","var(--color-fg)");
    st.lab=svg.append("text").attr("y",9).attr("text-anchor","middle").style("font-size","10px"); st.tick(); },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});
dash.draw("country-chip",(el)=>{ const p=dash.params(); const c=dash.data("countries"); el.replaceChildren(); if(!p.country) return;
  const row=(c.status==="ok"?c.data:[]).find(r=>r.country_id===p.country); const s=document.createElement("span"); s.textContent="Market: "+(row?row.country:p.country);
  const x=document.createElement("button"); x.type="button"; x.className="btn x"; x.textContent="✕"; x.setAttribute("aria-label","Clear market"); x.addEventListener("click",()=>dash.setParams({country:""})); el.append(s,x); });

dash.draw("regions",(el)=>{ const R=dash.data("regions"), G=dash.data("geo"); if(!GL.wait(el,R,"the region scorecard")) return; el.replaceChildren();
  const months=G.status==="ok"&&G.data?[...new Set(G.data.map(r=>r.month))].sort():[];
  R.data.forEach(r=>{ const c=document.createElement("div"); c.className="card tile"; c.style.borderLeftColor=r.status==="Red"?"var(--color-bad)":r.status==="Amber"?"var(--color-warn)":"var(--color-ok)";
    const nm=document.createElement("div"); nm.className="nm"; const sw=document.createElement("i"); sw.className="sw"; sw.style.background=GL.rcol(r.region); nm.append(sw,document.createTextNode(r.region));
    const sig=document.createElement("div"); sig.className="sig "+(r.status==="Red"?"badc":r.status==="Amber"?"warnc":"good"); sig.textContent=r.status==="Red"?"● Act: CRO review":r.status==="Amber"?"● Watch closely":"● Grow";
    const big=document.createElement("div"); big.className="big"; big.append(...GL.moneyEl(r.disb_12m,"regions","disb_12m","region="+encodeURIComponent(r.region)));
    const r1=document.createElement("div"); r1.className="row"; const a=document.createElement("span"); a.textContent="Disbursed, 12m"; const b=document.createElement("span"); b.textContent=(r.growth_pct>0?"+":"")+r.growth_pct.toFixed(1)+"% YoY"; b.setAttribute("data-source","regions"); b.setAttribute("data-field","growth_pct"); b.setAttribute("data-where","region="+encodeURIComponent(r.region)); r1.append(a,b);
    const r2=document.createElement("div"); r2.className="row"; const c1=document.createElement("span"); c1.textContent="30+ DPD"; const c2=document.createElement("span"); c2.textContent=r.dpd30_pct.toFixed(2)+"% ("+(r.dpd30_chg_pp>0?"+":"")+r.dpd30_chg_pp.toFixed(2)+" pp, 6m)"; c2.setAttribute("data-source","regions"); c2.setAttribute("data-field","dpd30_pct"); c2.setAttribute("data-where","region="+encodeURIComponent(r.region)); r2.append(c1,c2);
    c.append(nm,sig,big,r1,r2);
    if(months.length){ const vals=months.map(m=>d3.sum(G.data.filter(g=>g.region===r.region&&g.month===m),g=>g.disbursed_m)); const W=180,H=30; const sx=d3.scaleLinear().domain([0,vals.length-1]).range([0,W]), sy=d3.scaleLinear().domain([0,d3.max(vals)||1]).range([H-2,2]);
      const svg=d3.select(c).append("svg").attr("viewBox",`0 0 ${W} ${H}`).attr("width","100%").attr("height",H).attr("preserveAspectRatio","none").attr("role","img").attr("aria-label","Monthly disbursals trend");
      svg.append("path").attr("d",d3.area().x((d,i)=>sx(i)).y0(H).y1(d=>sy(d))(vals)).style("fill",GL.rcol(r.region)).attr("fill-opacity",.25);
      svg.append("path").attr("d",d3.line().x((d,i)=>sx(i)).y(d=>sy(d))(vals)).attr("fill","none").style("stroke",GL.rcol(r.region)).attr("stroke-width",1.5).attr("vector-effect","non-scaling-stroke"); }
    c.style.cursor="pointer"; c.title="Filter to "+r.region; c.addEventListener("click",()=>dash.setParams({region: dash.params().region===r.region?"":r.region, country:""}));
    el.appendChild(c); }); });

dash.draw("watch",(tb)=>{ const w=dash.data("watch"); tb.replaceChildren(); if(w.status!=="ok"||!w.data) return; const sel=dash.params().country||"";
  (GL.watchAll?w.data:w.data.slice(0,10)).forEach(r=>{ const tr=document.createElement("tr"); tr.setAttribute("data-key",r.country); if(r.country_id===sel) tr.style.outline="2px solid var(--color-fg)";
    [r.country,r.region,GL.num(r.disb_12m),(r.growth_pct>0?"+":"")+r.growth_pct.toFixed(1),r.dpd30_pct.toFixed(2),(r.dpd30_chg_pp>0?"+":"")+r.dpd30_chg_pp.toFixed(2),r.signal].forEach((v,i)=>{ const td=document.createElement("td");
      if(i===0){ const sw=document.createElement("i"); sw.className="sw"; sw.style.background=GL.rcol(r.region); td.append(sw,document.createTextNode(v)); }
      else if(i===6){ const sp=document.createElement("span"); sp.className="pill "+(v.startsWith("Red")?"badc":v.startsWith("Scale")?"good":v==="Watch"?"warnc":""); sp.textContent=v; td.appendChild(sp); }
      else td.textContent=v; tr.appendChild(td); });
    tr.addEventListener("click",()=>GL.pick(r.country_id)); tb.appendChild(tr); }); });

/* World map synced to the show clock */
dash.draw("map-now",{ mount(el){ const st={}; st.tick=()=>{ const s=GL.stage(); const months=st.months||[]; const m=months[GL.idx(months.length||24)]; el.textContent="Now showing: "+GL.STAGES[s][1]+(m?" · "+GL.mlong(m):""); }; GL.subs.add(st.tick); return st; },
  update(el,st){ const G=dash.data("geo"); st.months=G.status==="ok"&&G.data?[...new Set(G.data.map(r=>r.month))].sort():[]; st.tick(); }, unmount(el,st){ if(st) GL.subs.delete(st.tick); } });
dash.draw("map",{
  mount(el){ const box=document.createElement("div"); box.className="chart map"; el.replaceChildren(box); const st={box,zt:d3.zoomIdentity,li:-1,ls:-1}; st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24), s=GL.stage(); if(i!==st.li||s!==st.ls){ st.render(s!==st.ls?"stage":"month"); } }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const G=dash.data("geo"), Wd=dash.data("world"), box=st.box;
    if(G.status!=="ok"||!G.data||Wd.status!=="ok"||!Wd.data||!Wd.data.features){ st.render=null; box.replaceChildren(); box.textContent=(G.status==="error"||Wd.status==="error")?"Could not load the map data.":"—"; return; }
    const rows=G.data, months=[...new Set(rows.map(r=>r.month))].sort(); st.n=months.length;
    const idx=new Map(rows.map(r=>[r.country_id+"|"+r.month,r])); const sel=dash.params().country||"";
    const W=Math.max(300,box.clientWidth), H=Math.round(Math.max(250,Math.min(520,W*0.52)));
    const proj=d3.geoNaturalEarth1().fitExtent([[4,4],[W-4,H-4]],Wd.data); const path=d3.geoPath(proj);
    const scales={}; GL.STAGES.forEach(([m])=>{ scales[m]=d3.scaleSqrt().domain([0,d3.max(rows,r=>r[m])||1]).range([.12,.95]).clamp(true); });
    const rad=d3.scaleSqrt().domain([0,d3.max(rows,r=>r.disbursed_m)||1]).range([0,Math.max(10,W/40)]);
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","World map of 30 lending markets, cycling through disbursals, live book, conversion and 30-plus DPD by month").style("touch-action","pan-y");
    const wm=svg.append("text").attr("class","wm").attr("x",12).attr("y",H-14).style("font-size",Math.min(72,W/9)+"px");
    const g=svg.append("g"); const feats=Wd.data.features;
    const lands=g.selectAll("path").data(feats).join("path").attr("class",d=>"land"+(d.id===sel?" sel":"")).attr("d",path).style("fill","var(--cds-chart-muted)").attr("fill-opacity",.2);
    const cen=new Map(feats.filter(f=>idx.has(f.id+"|"+months[months.length-1])).map(f=>[f.id,path.centroid(f)]));
    [["840",[-98,39]],["124",[-106,56]],["250",[2.5,46.6]]].forEach(([id,ll])=>{ if(cen.has(id)) cen.set(id,proj(ll)); });
    const bub=g.append("g"), ringG=g.append("g"); const tip=GL.tip(box);
    st.svg=svg; st.zoom=d3.zoom().filter((ev)=>ev.type==="wheel"?(ev.ctrlKey||ev.metaKey):ev.type.startsWith("touch")?((ev.touches&&ev.touches.length>1)||st.zt.k>1):!ev.button).scaleExtent([1,8]).translateExtent([[0,0],[W,H]])
      .on("zoom",(ev)=>{ st.zt=ev.transform; g.attr("transform",ev.transform); lands.attr("stroke-width",d=>(d.id===sel?1.6:.5)/ev.transform.k); });
    svg.call(st.zoom).call(st.zoom.transform,st.zt).on("dblclick.zoom",null);
    const leg=svg.append("g").attr("transform",`translate(${Math.max(8,W-250)},${H-36})`);
    const show=(ev,id)=>{ const mo=months[GL.idx(months.length)]; const r=idx.get(id+"|"+mo); if(!r) return; const [px,py]=d3.pointer(ev,box);
      tip.show([r.country+" · "+GL.mlab(mo),"Disbursed: "+GL.money(r.disbursed_m),"Live book: "+GL.money(r.aum_m),"Conversion: "+r.conversion_pct.toFixed(1)+"%","30+ DPD: "+r.dpd30_pct.toFixed(2)+"%","Tap to "+(id===sel?"clear":"focus")],px,py); };
    lands.on("pointermove",(ev,d)=>show(ev,d.id)).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>{ if(cen.has(d.id)) GL.pick(d.id); });
    const reduce=!GL.motionOK();
    st.render=(why)=>{
      const i=GL.idx(months.length), s=GL.stage(); st.li=i; st.ls=s; const mo=months[i]; const m=GL.STAGES[s][0];
      const fill=m==="dpd30_pct"?"var(--cds-chart-status-critical)":dash.colors[s%dash.colors.length]; const op=scales[m];
      wm.text(GL.mlab(mo)); const dur=reduce||why==="init"?0:GL.stepMs(months.length)*0.9;
      lands.style("fill",d=>idx.has(d.id+"|"+mo)?fill:"var(--cds-chart-muted)").transition().duration(dur).ease(d3.easeLinear).attr("fill-opacity",d=>{ const r=idx.get(d.id+"|"+mo); return r?op(r[m]):.2; });
      const pts=[...cen.entries()].map(([id,c])=>({id,c,r:idx.get(id+"|"+mo)})).filter(d=>d.r&&d.c&&isFinite(d.c[0]));
      bub.selectAll("circle").data(pts,d=>d.id).join(en=>en.append("circle").attr("cx",d=>d.c[0]).attr("cy",d=>d.c[1]).attr("r",0).style("cursor","pointer"))
        .style("fill",d=>GL.rcol(d.r.region)).attr("fill-opacity",.85).style("stroke","var(--color-bg)").attr("stroke-width",1)
        .on("pointermove",(ev,d)=>show(ev,d.id)).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>GL.pick(d.id))
        .transition().duration(dur).ease(d3.easeLinear).attr("r",d=>rad(d.r.disbursed_m));
      const top=[...pts].sort((a,b)=>b.r.disbursed_m-a.r.disbursed_m).slice(0,6);
      ringG.selectAll("circle").data(top,d=>d.id).join("circle").attr("class","ring").style("stroke",d=>GL.rcol(d.r.region)).attr("cx",d=>d.c[0]).attr("cy",d=>d.c[1]).attr("r",d=>Math.max(2,rad(d.r.disbursed_m))).style("transform-box","fill-box").style("transform-origin","center");
      if(why!=="month"){ leg.selectAll("*").remove(); const vmax=op.domain()[1];
        leg.selectAll("rect").data(d3.range(6)).join("rect").attr("x",(d,j)=>j*20).attr("width",19).attr("height",8).style("fill",fill).attr("fill-opacity",d=>op(vmax*(d+.5)/6));
        leg.append("text").attr("y",22).text("low"); leg.append("text").attr("x",126).attr("y",8).text(m.endsWith("_pct")?vmax.toFixed(m==="dpd30_pct"?2:1)+"%":GL.money(vmax)); }
    };
    st.render("init");
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Motion chart (Gapminder style) */
dash.draw("motion",{
  mount(el){ const box=document.createElement("div"); box.className="chart"; box.style.minHeight="400px"; el.replaceChildren(box); const st={box,li:-1}; st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const G=dash.data("geo"), box=st.box; if(G.status!=="ok"||!G.data){ st.render=null; box.replaceChildren(); box.textContent=G.status==="error"?"Could not load the motion chart.":"—"; return; }
    const rows=G.data.filter(r=>r.applications>0); const months=[...new Set(rows.map(r=>r.month))].sort(); st.n=months.length; const sel=dash.params().country||"";
    const byC=d3.group(rows,r=>r.country);
    const W=Math.max(300,box.clientWidth), H=Math.max(360,Math.min(480,W*0.55)), mg={t:16,r:16,b:40,l:60};
    const x=d3.scaleLinear().domain([Math.max(0,d3.min(rows,r=>r.conversion_pct)-3),d3.max(rows,r=>r.conversion_pct)+3]).range([mg.l,W-mg.r]);
    const y=d3.scaleLinear().domain([0,d3.quantile(rows.map(r=>r.dpd30_pct).sort(d3.ascending),.99)*1.15||1]).range([H-mg.b,mg.t]).nice().clamp(true);
    const r=d3.scaleSqrt().domain([0,d3.max(rows,d=>d.aum_m)||1]).range([3,Math.max(16,Math.min(40,W/18))]);
    const mx=d3.median(rows,d=>d.conversion_pct), my=d3.median(rows,d=>d.dpd30_pct);
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Animated bubble chart of 30 markets: conversion against 30-plus DPD, sized by live book, month by month");
    svg.append("g").attr("class","grid").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(Math.max(3,Math.floor(W/90))).tickSize(-(H-mg.t-mg.b)).tickFormat(""));
    svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(Math.max(3,Math.floor(W/90))).tickFormat(d=>d+"%"));
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d=>d.toFixed(1)+"%"));
    svg.append("text").attr("x",W-mg.r).attr("y",H-6).attr("text-anchor","end").text("Application → disbursal conversion →");
    svg.append("text").attr("transform",`translate(12,${mg.t}) rotate(90)`).text("30+ DPD % →");
    svg.append("line").attr("x1",x(mx)).attr("x2",x(mx)).attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--cds-chart-reference)").attr("stroke-dasharray","4 4");
    svg.append("line").attr("x1",mg.l).attr("x2",W-mg.r).attr("y1",y(my)).attr("y2",y(my)).style("stroke","var(--cds-chart-reference)").attr("stroke-dasharray","4 4");
    const nar=W<600; const q=[[mg.l+6,mg.t+14,"start",nar?"Fix":"Slow and risky → fix"],[W-mg.r-6,mg.t+14,"end",nar?"Tighten":"Growing into risk → tighten"],[W-mg.r-6,H-mg.b-8,"end",nar?"Scale":"Sweet spot → scale"],[mg.l+6,H-mg.b-8,"start",nar?"Unlock":"Safe but slow → unlock"]];
    svg.append("g").selectAll("text").data(q).join("text").attr("class","quad").attr("x",d=>d[0]).attr("y",d=>d[1]).attr("text-anchor",d=>d[2]).text(d=>d[3]);
    const wm={text:()=>{}};
    const trail=svg.append("path").attr("fill","none").attr("stroke-width",2).attr("stroke-dasharray","3 3");
    const gB=svg.append("g"), gL=svg.append("g"); const tip=GL.tip(box); const reduce=!GL.motionOK();
    st.render=(init)=>{ const i=GL.idx(months.length); st.li=i; const mo=months[i]; wm.text(GL.mlab(mo));
      const pts=[...byC.values()].map(rs=>rs.find(z=>z.month===mo)).filter(Boolean).sort((a,b)=>b.aum_m-a.aum_m);
      const dur=reduce||init?0:GL.stepMs(months.length);
      gB.selectAll("circle").data(pts,d=>d.country).join(en=>en.append("circle").attr("cx",d=>x(d.conversion_pct)).attr("cy",d=>y(d.dpd30_pct)).attr("r",d=>r(d.aum_m)).style("cursor","pointer"))
        .style("fill",d=>GL.rcol(d.region)).attr("fill-opacity",d=>!sel||d.country_id===sel?.78:.18).style("stroke",d=>d.country_id===sel?"var(--color-fg)":"var(--color-bg)").attr("stroke-width",d=>d.country_id===sel?2:1)
        .on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,box); tip.show([d.country+" · "+GL.mlab(mo),"Conversion: "+d.conversion_pct.toFixed(1)+"%","30+ DPD: "+d.dpd30_pct.toFixed(2)+"%","Live book: "+GL.money(d.aum_m)],px,py); })
        .on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>GL.pick(d.country_id))
        .transition().duration(dur).ease(d3.easeLinear).attr("cx",d=>x(d.conversion_pct)).attr("cy",d=>y(d.dpd30_pct)).attr("r",d=>r(d.aum_m));
      const boxes=q.map(d=>{ const w=d[3].length*6.4+6; return d[2]==="start"?{x0:d[0],x1:d[0]+w,y0:d[1]-12,y1:d[1]+4}:{x0:d[0]-w,x1:d[0],y0:d[1]-12,y1:d[1]+4}; }).concat([{x0:0,x1:mg.l,y0:0,y1:H},{x0:W*0.45,x1:W,y0:H-mg.b,y1:H}]); const lab=[]; (sel?pts.filter(d=>d.country_id===sel):pts).forEach(d=>{ if(lab.length>=(sel?1:4)) return; const w=d.country.length*7.4+10, cx=x(d.conversion_pct)+r(d.aum_m)+4+w/2, cy=y(d.dpd30_pct)+3;
        const b={x0:cx-w/2,x1:cx+w/2,y0:cy-12,y1:cy+6}; if(b.x0<mg.l||b.x1>W-mg.r||b.y0<mg.t) return;
        if(boxes.some(o=>!(b.x1<o.x0||b.x0>o.x1||b.y1<o.y0||b.y0>o.y1))) return; boxes.push(b); lab.push(d); });
      gL.selectAll("text").data(lab,d=>d.country).join(en=>en.append("text").attr("x",d=>x(d.conversion_pct)+r(d.aum_m)+4).attr("y",d=>y(d.dpd30_pct)+4)).attr("class","strong").attr("text-anchor","start").style("pointer-events","none").style("paint-order","stroke").style("stroke","var(--bg)").style("stroke-width","3px").text(d=>d.country)
        .transition().duration(dur).ease(d3.easeLinear).attr("x",d=>x(d.conversion_pct)+r(d.aum_m)+4).attr("y",d=>y(d.dpd30_pct)+4);
      if(sel){ const rs=rows.filter(z=>z.country_id===sel&&z.month<=mo); trail.style("stroke",rs[0]?GL.rcol(rs[0].region):null).attr("d",d3.line().x(d=>x(d.conversion_pct)).y(d=>y(d.dpd30_pct))(rs)); } else trail.attr("d",null);
    };
    st.render(true);
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Bar chart race synced to the clock */
dash.draw("race",{
  mount(el){ const box=document.createElement("div"); box.className="chart"; el.replaceChildren(box); const st={box,li:-1}; st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const G=dash.data("geo"), box=st.box; if(G.status!=="ok"||!G.data){ st.render=null; box.replaceChildren(); box.textContent=G.status==="error"?"Could not load the race.":"—"; return; }
    const months=[...new Set(G.data.map(r=>r.month))].sort(); st.n=months.length; const sel=dash.params().country||"";
    const cum=new Map(); const frames=months.map(mo=>{ G.data.filter(r=>r.month===mo).forEach(r=>{ const o=cum.get(r.country)||{country:r.country,id:r.country_id,region:r.region,v:0}; o.v+=r.disbursed_m; cum.set(r.country,o); }); return [...cum.values()].map(o=>({...o})).sort((a,b)=>b.v-a.v).slice(0,10); });
    const W=Math.max(280,box.clientWidth), bh=28, NW=Math.min(118,Math.max(84,W*.26)), mg={t:6,r:12,b:8,l:NW+6}, H=mg.t+mg.b+bh*10;
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Bar chart race of the ten markets with the most cumulative disbursals");
    const wm=svg.append("text").attr("class","wm").attr("x",W-mg.r).attr("y",H-mg.b-8).attr("text-anchor","end").style("font-size",Math.min(64,W/7)+"px");
    const gb=svg.append("g"); const y=(i)=>mg.t+i*bh; const tip=GL.tip(box); const reduce=!GL.motionOK();
    st.render=(init)=>{ const i=GL.idx(months.length); st.li=i; const fr=frames[i]; wm.text(GL.mlab(months[i]));
      const x=d3.scaleLinear().domain([0,d3.max(fr,d=>d.v)||1]).range([mg.l,W-mg.r-78]); const dur=reduce||init?0:GL.stepMs(months.length);
      const gs=gb.selectAll("g.bar").data(fr,d=>d.country).join(en=>{ const g=en.append("g").attr("class","bar").attr("transform",`translate(0,${y(10)})`).style("cursor","pointer");
          g.append("rect").attr("x",mg.l).attr("y",3).attr("height",bh-6).attr("rx",4).attr("width",0); g.append("text").attr("class","nm strong").attr("dy","0.35em").attr("y",bh/2); g.append("text").attr("class","val").attr("dy","0.35em").attr("y",bh/2); return g; },
        up=>up, ex=>ex.transition().duration(dur).attr("transform",`translate(0,${y(10)})`).style("opacity",0).remove());
      gs.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,box); tip.show([d.country+" · "+d.region,"Cumulative disbursed: "+GL.money(d.v),"Through "+GL.mlab(months[i])],px,py); }).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>GL.pick(d.id));
      gs.transition().duration(dur).ease(d3.easeLinear).attr("transform",(d,j)=>`translate(0,${y(j)})`).style("opacity",1);
      gs.select("rect").style("fill",d=>GL.rcol(d.region)).style("stroke",d=>d.id===sel?"var(--color-fg)":null).attr("stroke-width",2).transition().duration(dur).ease(d3.easeLinear).attr("width",d=>Math.max(2,x(d.v)-mg.l));
      gs.select(".nm").attr("text-anchor","end").attr("x",mg.l-6).text(d=>{ const mx=Math.floor((NW-4)/6.6); return d.country.length>mx?d.country.slice(0,mx-1)+"…":d.country; });
      gs.select(".val").text(d=>GL.money(d.v)).transition().duration(dur).ease(d3.easeLinear).attr("x",d=>x(d.v)+6);
    };
    st.render(true);
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Product mix donut synced to the clock */
dash.draw("mix",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const M=dash.data("mix"); if(!GL.wait(el,M,"the product mix")){ st.render=null; return; }
    const months=[...new Set(M.data.map(r=>r.month))].sort(); st.n=months.length; if(!months.length){ st.render=null; el.replaceChildren(); el.textContent="No disbursals match these filters."; return; }
    const W=Math.max(260,el.clientWidth), H=300, R=Math.min(W,H)/2-10;
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Donut chart of disbursals by product for the show month");
    const g=svg.append("g").attr("transform",`translate(${W/2},${H/2})`);
    const arc=d3.arc().innerRadius(R*.58).outerRadius(R).cornerRadius(4).padAngle(.012);
    const pie=d3.pie().sort(null).value(d=>d.v);
    const t1=g.append("text").attr("text-anchor","middle").attr("class","strong").attr("dy","-0.3em").style("font-size","15px");
    const t2=g.append("text").attr("text-anchor","middle").attr("dy","1.2em");
    const tip=GL.tip(el); const reduce=!GL.motionOK(); let prev=null;
    st.render=(init)=>{ const i=GL.idx(months.length); st.li=i; const mo=months[i];
      const data=GL.P.map(p=>({p,v:(M.data.find(r=>r.month===mo&&r.product===p)||{}).disbursed_m||0}));
      const tot=d3.sum(data,d=>d.v); const arcs=pie(data);
      t1.text(GL.money(tot)); t2.text(GL.mlab(mo)+" disbursals");
      const paths=g.selectAll("path.sl").data(arcs,d=>d.data.p).join(en=>en.append("path").attr("class","sl").each(function(d){ this._c={startAngle:d.startAngle,endAngle:d.startAngle}; }))
        .style("fill",d=>GL.pcol(d.data.p))
        .on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.data.p+" · "+GL.mlab(mo),GL.money(d.data.v),(tot?d.data.v/tot*100:0).toFixed(1)+"% of the month"],px,py); }).on("pointerleave",()=>tip.hide());
      paths.transition().duration(reduce?0:(init?900:GL.stepMs(months.length)*.9)).ease(init?d3.easeCubicOut:d3.easeLinear).attrTween("d",function(d){ const it=d3.interpolate(this._c||d,d); this._c=it(1); return t=>arc(it(t)); });
      g.selectAll("text.pl").data(arcs,d=>d.data.p).join("text").attr("class","pl strong").attr("text-anchor","middle").style("fill","#fff").style("font-size","11px").style("pointer-events","none")
        .attr("transform",d=>`translate(${arc.centroid(d)})`).text(d=>tot&&d.data.v/tot>.07?Math.round(d.data.v/tot*100)+"%":"");
    };
    st.render(true);
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Sankey with flowing particles */
dash.draw("sankey",{
  mount(el){ return {raf:null}; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const S=dash.data("sankey"); if(!GL.wait(el,S,"the application flow")) return;
    const OUT=["Disbursed","Offer declined","Credit declined","Fraud declined","KYC dropped"]; const OC={"Disbursed":"var(--color-ok)","Offer declined":"var(--cds-chart-reference)","Credit declined":"var(--color-warn)","Fraud declined":"var(--color-bad)","KYC dropped":"var(--cds-chart-muted)"};
    const links=S.data.map(l=>({...l}));
    const cols=[GL.R.filter(r=>links.some(l=>l.source===r)),GL.P.filter(p=>links.some(l=>l.source===p)),OUT.filter(o=>links.some(l=>l.target===o))];
    if(!cols[0].length){ el.replaceChildren(); el.textContent="No applications match these filters."; return; }
    const W=Math.max(300,el.clientWidth), H=360, nodeW=12, pad=10, mg={t:6,b:6,l:4,r:4};
    const SHORT={"Middle East & Africa":"ME & Africa","East Asia & Pacific":"E Asia & Pac.","Southeast Asia":"SE Asia","South Asia":"S Asia","Credit declined":"Declined","Offer declined":"Offer no","Fraud declined":"Fraud","KYC dropped":"KYC drop"};
    const nm=(n)=>W<560&&SHORT[n]?SHORT[n]:n;
    const ms=d3.select(el).append("svg").attr("width",10).attr("height",10).style("position","absolute").style("visibility","hidden");
    const tw=(t)=>{ const n=ms.append("text").attr("class","strong").text(t); const w=n.node().getComputedTextLength(); n.remove(); return w; };
    const lblW=Math.min(W*.3, Math.max(...[...GL.R,"Disbursed","Credit declined","Offer declined","Fraud declined","KYC dropped"].map(n=>tw(nm(n)+" 100%")))+10); ms.remove();
    const xs=[mg.l+lblW,W/2-nodeW/2,W-mg.r-lblW-nodeW];
    const val=(n,c)=>c===0?d3.sum(links.filter(l=>l.source===n),l=>l.applications):d3.sum(links.filter(l=>l.target===n),l=>l.applications);
    const total=d3.sum(cols[0],n=>val(n,0)); const k=Math.min(...cols.map(c=>(H-mg.t-mg.b-pad*(c.length-1))/total));
    const nodes=new Map(); cols.forEach((c,ci)=>{ let y0=mg.t; c.forEach(n=>{ const v=val(n,ci),h=v*k; nodes.set(ci+":"+n,{name:n,col:ci,x:xs[ci],y0,y1:y0+h,v,out:y0,inn:y0}); y0+=h+pad; }); });
    const L=[]; links.forEach(l=>{ const a=nodes.get("0:"+l.source)?{s:nodes.get("0:"+l.source),t:nodes.get("1:"+l.target)}:{s:nodes.get("1:"+l.source),t:nodes.get("2:"+l.target)}; if(a.s&&a.t) L.push({...l,s:a.s,t:a.t}); });
    L.sort((a,b)=>a.s.col-b.s.col||a.s.y0-b.s.y0||a.t.y0-b.t.y0); L.forEach(l=>{ l.w=l.applications*k; l.ys=l.s.out+l.w/2; l.s.out+=l.w; });
    [...L].sort((a,b)=>a.t.y0-b.t.y0||a.s.y0-b.s.y0).forEach(l=>{ l.yt=l.t.inn+l.w/2; l.t.inn+=l.w; });
    const color=(n)=>n.col===0?GL.rcol(n.name):n.col===2?OC[n.name]:"var(--color-fg-muted)";
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Sankey diagram of applications flowing from region to product to outcome");
    const tip=GL.tip(el);
    const lp=svg.append("g").attr("fill","none").selectAll("path").data(L).join("path")
      .attr("d",l=>{ const x0=l.s.x+nodeW,x1=l.t.x,xm=(x0+x1)/2; return `M${x0},${l.ys}C${xm},${l.ys} ${xm},${l.yt} ${x1},${l.yt}`; })
      .style("stroke",l=>l.s.col===0?color(l.s):color(l.t)).attr("stroke-opacity",.3).attr("stroke-width",l=>Math.max(1,l.w))
      .on("pointermove",function(ev,l){ d3.select(this).attr("stroke-opacity",.6); const [px,py]=d3.pointer(ev,el); tip.show([l.source+" → "+l.target,GL.f0(l.applications)+" applications",(l.applications/total*100).toFixed(1)+"% of all"],px,py); })
      .on("pointerleave",function(){ d3.select(this).attr("stroke-opacity",.3); tip.hide(); });
    const ng=svg.append("g").selectAll("g").data([...nodes.values()]).join("g");
    ng.append("rect").attr("x",d=>d.x).attr("y",d=>d.y0).attr("width",nodeW).attr("height",d=>Math.max(1,d.y1-d.y0)).attr("rx",2).style("fill",color);
    ng.append("text").attr("class","strong").attr("x",d=>d.col===0?d.x-6:d.x+nodeW+5).attr("y",d=>(d.y0+d.y1)/2).attr("dy","0.35em").attr("text-anchor",d=>d.col===0?"end":"start")
      .text(d=>(d.col===1?d.name:nm(d.name))+((d.y1-d.y0)>22&&d.col!==1?" "+(d.v/total*100).toFixed(0)+"%":"")).style("display",d=>(d.y1-d.y0)<8?"none":null);
    ng.selectAll("text").each(function(d){ const w=this.getComputedTextLength(); const room=d.col===0?d.x-6:W-(d.x+nodeW+5); if(w>room) d3.select(this).style("display","none"); });
    if(!GL.motionOK()) return;
    const pg=svg.insert("g","g:last-of-type").attr("pointer-events","none");
    const nodesP=[]; lp.each(function(l){ const len=this.getTotalLength(); const n=Math.max(1,Math.min(6,Math.round(l.w/8))); for(let j=0;j<n;j++) nodesP.push({el:this,len,off:Math.random(),sp:.10+Math.random()*.08,jit:(Math.random()-.5)*Math.max(0,l.w-4),c:l.s.col===0?color(l.s):color(l.t)}); });
    const dots=pg.selectAll("circle").data(nodesP).join("circle").attr("r",2.2).style("fill",d=>d.c).attr("opacity",.9);
    let last=performance.now(); const step=(now)=>{ const dt=Math.min(.05,(now-last)/1000); last=now; if(GL.holdAt==null){ dots.each(function(d){ d.off=(d.off+d.sp*dt)%1; const p=d.el.getPointAtLength(d.off*d.len); this.setAttribute("cx",p.x); this.setAttribute("cy",p.y+d.jit); }); } st.raf=requestAnimationFrame(step); };
    st.raf=requestAnimationFrame(step);
  },
  unmount(el,st){ if(st&&st.raf) cancelAnimationFrame(st.raf); }
});

/* Sunburst with an automatic tour */
dash.draw("sunburst",{
  mount(el){ const st={focus:null,userUntil:0,tour:0,last:0}; st.tick=()=>{ if(!st.clicked||!GL.motionOK()||GL.holdAt!=null) return; const now=performance.now(); if(now<st.userUntil||now-st.last<7000) return; st.last=now;
      const regs=st.root.children||[]; const seq=[st.root,...regs]; st.tour=(st.tour+1)%seq.length; st.clicked(true,seq[st.tour]); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const S=dash.data("sunburst"); if(!GL.wait(el,S,"the book split")){ st.clicked=null; return; }
    if(!S.data.length){ st.clicked=null; el.replaceChildren(); el.textContent="No live book matches these filters."; return; }
    const tree={name:"All markets",children:[]};
    d3.group(S.data,d=>d.region,d=>d.country).forEach((cs,rg)=>{ tree.children.push({name:rg,region:rg,children:[...cs].map(([c,ps])=>({name:c,region:rg,children:ps.map(p=>({name:p.product,region:rg,value:p.aum_m}))}))}); });
    const root=d3.hierarchy(tree).sum(d=>d.value||0).sort((a,b)=>b.value-a.value); d3.partition().size([2*Math.PI,root.height+1])(root); root.each(d=>d.current=d); st.root=root;
    const EW=Math.max(260,el.clientWidth||340); const size=Math.min(EW,440); const R=size/6;
    const arc=d3.arc().startAngle(d=>d.x0).endAngle(d=>d.x1).padAngle(d=>Math.min((d.x1-d.x0)/2,.005)).padRadius(R*1.5).innerRadius(d=>d.y0*R).outerRadius(d=>Math.max(d.y0*R,d.y1*R-1));
    const vis=(d)=>d.y1<=3&&d.y0>=1&&d.x1>d.x0; const lvis=(d)=>d.y1<=3&&d.y0>=1&&(d.y1-d.y0)*(d.x1-d.x0)>0.06; const fo=(d)=>d.depth===1?.95:d.depth===2?.7:.45;
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",EW).attr("height",size).attr("viewBox",[-EW/2,-size/2,EW,size]).attr("role","img").attr("aria-label","Zoomable sunburst of live book by region, market and product");
    const tip=GL.tip(el);
    const path=svg.append("g").selectAll("path").data(root.descendants().slice(1)).join("path").style("fill",d=>GL.rcol(d.data.region))
      .attr("fill-opacity",d=>vis(d.current)?fo(d):0).attr("pointer-events",d=>vis(d.current)?"auto":"none").attr("d",d=>arc(d.current)).style("cursor",d=>d.children?"pointer":"default")
      .on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.ancestors().map(a=>a.data.name).reverse().slice(1).join(" › "),"Live book: "+GL.money(d.value),(d.value/root.value*100).toFixed(1)+"% of selection"],px,py); }).on("pointerleave",()=>tip.hide());
    const lt=(d)=>{ const x=(d.x0+d.x1)/2*180/Math.PI, y=(d.y0+d.y1)/2*R; return `rotate(${x-90}) translate(${y},0) rotate(${x<180?0:180})`; };
    const label=svg.append("g").attr("pointer-events","none").attr("text-anchor","middle").selectAll("text").data(root.descendants().slice(1)).join("text").attr("dy","0.35em").attr("class","strong").style("font-size","10px")
      .attr("fill-opacity",d=>+lvis(d.current)).attr("transform",d=>lt(d.current)).text(d=>d.data.name.length>14?d.data.name.slice(0,13)+"…":d.data.name);
    const center=svg.append("circle").attr("r",R).attr("fill","transparent").style("cursor","pointer");
    const ct=svg.append("text").attr("text-anchor","middle").attr("class","strong").attr("dy","-0.2em"); const cv=svg.append("text").attr("text-anchor","middle").attr("dy","1.1em");
    const setC=(p)=>{ ct.text(p.data.name.length>16?p.data.name.slice(0,15)+"…":p.data.name); cv.text(GL.money(p.value)); };
    st.clicked=(animate,p)=>{ if(!p) return; center.datum(p.parent||root); st.focus=p.ancestors().map(a=>a.data.name).reverse().join("|"); setC(p);
      root.each(d=>d.target={x0:Math.max(0,Math.min(1,(d.x0-p.x0)/(p.x1-p.x0)))*2*Math.PI,x1:Math.max(0,Math.min(1,(d.x1-p.x0)/(p.x1-p.x0)))*2*Math.PI,y0:Math.max(0,d.y0-p.depth),y1:Math.max(0,d.y1-p.depth)});
      const t=svg.transition().duration(animate&&GL.motionOK()?900:0);
      path.transition(t).tween("data",d=>{ const i=d3.interpolate(d.current,d.target); return tt=>d.current=i(tt); }).filter(function(d){ return +this.getAttribute("fill-opacity")||vis(d.target); })
        .attr("fill-opacity",d=>vis(d.target)?fo(d):0).attr("pointer-events",d=>vis(d.target)?"auto":"none").attrTween("d",d=>()=>arc(d.current));
      label.filter(function(d){ return +this.getAttribute("fill-opacity")||lvis(d.target); }).transition(t).attr("fill-opacity",d=>+lvis(d.target)).attrTween("transform",d=>()=>lt(d.current)); };
    const user=(ev,p)=>{ st.userUntil=performance.now()+30000; st.clicked(true,p); };
    path.filter(d=>d.children).on("click",user); center.on("click",user).datum(root); setC(root);
    if(st.focus){ const f=root.descendants().find(d=>d.ancestors().map(a=>a.data.name).reverse().join("|")===st.focus); if(f&&f!==root) st.clicked(false,f); }
    if(!GL.played.sun&&GL.motionOK()){ GL.played.sun=true; path.attr("transform","scale(0.2)").attr("opacity",0).transition().duration(900).delay(d=>d.depth*150).ease(d3.easeBackOut).attr("transform","scale(1)").attr("opacity",1); }
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Streamgraph with a cursor synced to the clock */
dash.draw("stream",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const S=dash.data("stream"); if(!GL.wait(el,S,"disbursals")){ st.move=null; return; }
    const months=[...new Set(S.data.map(r=>r.month))].sort(); st.n=months.length; const keys=GL.R.filter(r=>S.data.some(d=>d.region===r));
    if(!keys.length){ st.move=null; el.replaceChildren(); el.textContent="No disbursals match these filters."; return; }
    const tab=months.map(m=>{ const o={month:m}; keys.forEach(k=>{ const r=S.data.find(d=>d.month===m&&d.region===k); o[k]=r?r.disbursed_m:0; }); return o; });
    const W=Math.max(300,el.clientWidth), H=320, mg={t:22,r:28,b:26,l:28};
    const stk=d3.stack().keys(keys).offset(keys.length>1?d3.stackOffsetWiggle:d3.stackOffsetNone).order(d3.stackOrderInsideOut)(tab);
    const x=d3.scalePoint().domain(months).range([mg.l,W-mg.r]);
    const y=d3.scaleLinear().domain([d3.min(stk,s=>d3.min(s,d=>d[0])),d3.max(stk,s=>d3.max(s,d=>d[1]))]).range([H-mg.b,mg.t]);
    const area=d3.area().x(d=>x(d.data.month)).y0(d=>y(d[0])).y1(d=>y(d[1])).curve(d3.curveCatmullRom.alpha(.5));
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Streamgraph of monthly disbursals by region");
    const step=W<520?6:3; svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(months.filter((m,i)=>i%step===0)).tickFormat(GL.mlab)).select(".domain").remove();
    const first=!GL.played.stream&&GL.motionOK(); GL.played.stream=true;
    const mid=y((y.domain()[0]+y.domain()[1])/2); const flat=d3.area().x(d=>x(d.data.month)).y0(mid).y1(mid);
    const layers=svg.append("g").selectAll("path").data(stk).join("path").style("fill",d=>GL.rcol(d.key)).attr("fill-opacity",.85).attr("d",first?flat:area);
    if(first) layers.transition().duration(1200).delay((d,i)=>i*120).ease(d3.easeCubicOut).attr("d",area);
    stk.forEach(s=>{ let bi=0,bw=0; s.forEach((d,i)=>{ const w=y(d[0])-y(d[1]); if(w>bw){bw=w;bi=i;} }); if(bw>16&&W>360){ const t=svg.append("text").attr("class","strong").attr("y",(y(s[bi][0])+y(s[bi][1]))/2).attr("dy","0.35em").attr("text-anchor","middle").style("fill","#fff").style("pointer-events","none").text(s.key); const w=t.node().getComputedTextLength();
      if(w>W-20) t.remove(); else t.attr("x",Math.min(W-w/2-6,Math.max(w/2+6,x(s[bi].data.month)))); } });
    const cur=svg.append("line").attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--color-fg)").attr("stroke-width",1.5).attr("opacity",.7);
    const cl=svg.append("text").attr("class","strong").attr("y",14).attr("text-anchor","middle");
    st.move=(i)=>{ st.li=i; const d=tab[i]; const xx=x(d.month); const dur=GL.motionOK()?GL.stepMs(months.length):0; cur.transition().duration(dur).ease(d3.easeLinear).attr("x1",xx).attr("x2",xx);
      cl.text(GL.mlab(d.month)+" · "+GL.money(d3.sum(keys,k=>d[k]))); const w=cl.node().getComputedTextLength()||120; cl.transition().duration(dur).ease(d3.easeLinear).attr("x",Math.min(W-w/2-4,Math.max(w/2+4,xx))); };
    const tip=GL.tip(el);
    svg.append("rect").attr("x",mg.l).attr("y",mg.t).attr("width",W-mg.l-mg.r).attr("height",H-mg.t-mg.b).attr("fill","transparent")
      .on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); const i=Math.max(0,Math.min(months.length-1,Math.round((px-mg.l)/((W-mg.l-mg.r)/(months.length-1))))); const d=tab[i];
        tip.show([GL.mlab(d.month)+" · "+GL.money(d3.sum(keys,k=>d[k])),...keys.map(k=>k+": "+GL.money(d[k]))],px,py); }).on("pointerleave",()=>tip.hide());
    st.move(GL.idx(months.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Risk heatmap with a sweeping month outline */
dash.draw("heat",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const G=dash.data("geo"); if(!GL.wait(el,G,"the risk heatmap")){ st.move=null; return; }
    const months=[...new Set(G.data.map(r=>r.month))].sort(); st.n=months.length; const L=months[months.length-1];
    const latest=new Map(G.data.filter(r=>r.month===L).map(r=>[r.country,r.dpd30_pct]));
    const cs=[...new Set(G.data.map(r=>r.country))].sort((a,b)=>(latest.get(b)||0)-(latest.get(a)||0)); const sel=dash.params().country||"";
    const W=Math.max(300,el.clientWidth), rh=15, mg={t:4,r:50,b:24,l:Math.min(110,W*.28)}, H=mg.t+mg.b+rh*cs.length;
    const x=d3.scaleBand().domain(months).range([mg.l,W-mg.r]).padding(.06), y=d3.scaleBand().domain(cs).range([mg.t,H-mg.b]).padding(.08);
    const op=d3.scaleSqrt().domain([0,d3.max(G.data,r=>r.dpd30_pct)||1]).range([.05,1]);
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Heatmap of 30-plus DPD share by market and month");
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).tickSize(0)).call(g=>g.select(".domain").remove());
    const step=W<520?6:4; svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(months.filter((m,i)=>i%step===0)).tickFormat(GL.mlab).tickSize(0)).select(".domain").remove();
    const first=!GL.played.heat&&GL.motionOK(); GL.played.heat=true;
    const cells=svg.append("g").selectAll("rect").data(G.data).join("rect").attr("x",d=>x(d.month)).attr("y",d=>y(d.country)).attr("width",x.bandwidth()).attr("height",y.bandwidth()).attr("rx",2)
      .style("fill","var(--cds-chart-status-critical)").attr("fill-opacity",d=>first?0:op(d.dpd30_pct)).style("stroke",d=>d.country_id===sel?"var(--color-fg)":null).attr("stroke-width",1).style("cursor","pointer");
    if(first) cells.transition().duration(500).delay(d=>months.indexOf(d.month)*35).attr("fill-opacity",d=>op(d.dpd30_pct));
    svg.append("g").selectAll("text").data(cs).join("text").attr("x",W-mg.r+6).attr("y",d=>y(d)+y.bandwidth()/2).attr("dy","0.35em").text(d=>latest.has(d)?latest.get(d).toFixed(2)+"%":"");
    const col=svg.append("rect").attr("y",mg.t-2).attr("height",H-mg.t-mg.b+4).attr("width",x.bandwidth()+4).attr("rx",3).attr("fill","none").style("stroke","var(--color-fg)").attr("stroke-width",1.5);
    st.move=(i)=>{ st.li=i; col.transition().duration(GL.motionOK()?GL.stepMs(months.length)*.8:0).ease(d3.easeLinear).attr("x",x(months[i])-2); };
    const tip=GL.tip(el);
    cells.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.country+" · "+GL.mlab(d.month),"30+ DPD: "+d.dpd30_pct.toFixed(2)+"%","Live book: "+GL.money(d.aum_m)],px,py); }).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>GL.pick(d.country_id));
    st.move(GL.idx(months.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Pulse ring: eight health measures as breathing spokes around one score */
dash.draw("pulse",{
  mount(el){ const st={raf:null,focus:0,last:0}; return st; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const H=dash.data("health"), HS=dash.data("healthscore");
    if(H.status!=="ok"||!H.data||!H.data.length){ el.replaceChildren(); el.textContent=H.status==="error"?"Could not work out the health measures.":"—"; return; }
    const SH={growth_pct:"Growth",conversion_pct:"Conversion",sla_pct:"On time",fraud_catch_pct:"Fraud caught",fraud_loss_bps:"Fraud loss",dpd30_pct:"30+ DPD",ce_pct:"Collections",cor_pct:"Cost of risk"};
    const rows=H.data, n=rows.length, Wd=Math.max(280,el.clientWidth), nar=Wd<480, size=nar?Math.min(Wd,340):Math.min(Wd,500), R=nar?size/2-8:Math.max(90,Math.min(size/2-40, Wd/2-96)), r0=R*.42;
    const col=(s)=>s==="Green"?"var(--color-ok)":s==="Amber"?"var(--color-warn)":"var(--color-bad)";
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",Wd).attr("height",size).attr("viewBox",[-Wd/2,-size/2,Wd,size]).attr("role","img").attr("aria-label","Pulse ring of eight organisation health measures scored against risk appetite");
    const step=2*Math.PI/n;
    const arc=d3.arc().innerRadius(r0).padAngle(.035).cornerRadius(5);
    svg.append("g").selectAll("path").data(rows).join("path").attr("d",(d,i)=>arc({startAngle:i*step,endAngle:(i+1)*step,outerRadius:R})).style("fill","var(--color-border-line)").attr("fill-opacity",.45);
    [50,100].forEach(v=>svg.append("circle").attr("r",r0+(R-r0)*v/100).attr("fill","none").style("stroke","var(--cds-chart-reference)").attr("stroke-dasharray",v===50?"3 4":null).attr("opacity",.6));
    const first=!GL.played.pulse&&GL.motionOK(); GL.played.pulse=true;
    const spokes=svg.append("g").selectAll("path").data(rows).join("path").style("fill",d=>col(d.status)).attr("fill-opacity",.88).style("cursor","pointer")
      .attr("d",(d,i)=>arc({startAngle:i*step,endAngle:(i+1)*step,outerRadius:first?r0+2:r0+(R-r0)*Math.max(6,d.score)/100}));
    if(first) spokes.transition().duration(1200).delay((d,i)=>i*90).ease(d3.easeElasticOut.amplitude(1).period(.5)).attrTween("d",function(d){ const i=rows.indexOf(d); const it=d3.interpolate(r0+2,r0+(R-r0)*Math.max(6,d.score)/100); return t=>arc({startAngle:i*step,endAngle:(i+1)*step,outerRadius:it(t)}); });
    const lab=svg.append("g").style("display",nar?"none":null).selectAll("g").data(rows).join("g").attr("transform",(d,i)=>{ const a=(i+.5)*step-Math.PI/2; return `translate(${Math.cos(a)*(R+18)},${Math.sin(a)*(R+18)})`; });
    lab.append("text").attr("class","strong").attr("text-anchor",(d,i)=>{ const a=(i+.5)*step; return Math.abs(Math.sin(a))<.2?"middle":Math.sin(a)>0?"start":"end"; }).attr("dy","-0.2em").style("font-size","11px")
      .text(d=>SH[d.key]||d.label.split(",")[0]);
    lab.append("text").attr("text-anchor",(d,i)=>{ const a=(i+.5)*step; return Math.abs(Math.sin(a))<.2?"middle":Math.sin(a)>0?"start":"end"; }).attr("dy","1.0em").style("font-size","11px")
      .text(d=>(d.unit==="bps"?GL.f0(d.value)+" bps":d.value.toFixed(d.unit==="%"&&d.value<10?2:1)+"%")).style("fill",d=>col(d.status));
    const c1=svg.append("text").attr("text-anchor","middle").attr("dy","-0.15em").style("font-family","var(--font-anthropic-serif)").style("font-size",Math.round(r0*.62)+"px").style("fill","var(--color-fg)");
    const c2=svg.append("text").attr("text-anchor","middle").attr("dy","1.4em").style("font-size","11px").text("health score / 100");
    const c3=svg.append("text").attr("text-anchor","middle").attr("dy","2.9em").attr("class","strong").style("font-size","11px");
    const score=HS.status==="ok"&&HS.data!=null?HS.data:null;
    if(score!=null){ if(first) c1.transition().duration(1400).tween("text",function(){ const i=d3.interpolateNumber(0,score); return t=>this.textContent=Math.round(i(t)); }); else c1.text(score); } else c1.text("—");
    if(nar){ const ul=document.createElement("div"); ul.className="glc-plist"; rows.forEach(d=>{ const it=document.createElement("span"); const dot=document.createElement("i"); dot.style.background=col(d.status);
        const t=document.createElement("b"); t.textContent=(SH[d.key]||d.label)+" "; const v=document.createElement("em"); v.textContent=d.unit==="bps"?GL.f0(d.value)+" bps":d.value.toFixed(d.value<10?2:1)+"%"; v.style.color=col(d.status); it.append(dot,t,v); ul.appendChild(it); }); el.appendChild(ul); }
    const tip=GL.tip(el);
    const focus=(i)=>{ st.focus=i; spokes.attr("fill-opacity",(d,j)=>j===i?1:.55); const d=rows[i]; c3.text((SH[d.key]||d.label.split(",")[0])+" "+(d.unit==="bps"?GL.f0(d.value)+" bps":d.value.toFixed(d.value<10?2:1)+"%")).style("fill",col(d.status)); };
    spokes.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); const i=rows.indexOf(d); st.userUntil=performance.now()+8000; focus(i);
        tip.show([d.label, "Now: "+(d.unit==="bps"?GL.f0(d.value)+" bps":d.value.toFixed(2)+"%"), "Good: "+(d.better==="higher"?"≥ ":"≤ ")+d.good+(d.unit==="bps"?" bps":"%")+" · warn: "+d.warn+(d.unit==="bps"?" bps":"%"), "Score "+d.score+" / 100 · "+d.status], px, py); })
      .on("pointerleave",()=>tip.hide());
    focus(rows.findIndex(r=>r.status==="Red")>=0?rows.findIndex(r=>r.status==="Red"):0);
    if(!GL.motionOK()) return;
    const t0=performance.now();
    const loop=(now)=>{ if(st.dead) return; const t=(now-t0)/1000;
      if(GL.holdAt==null){ spokes.attr("d",(d,i)=>{ const base=r0+(R-r0)*Math.max(6,d.score)/100; const amp=d.status==="Red"?6:d.status==="Amber"?3.5:1.5; return arc({startAngle:i*step,endAngle:(i+1)*step,outerRadius:base+amp*Math.sin(t*(d.status==="Red"?3.2:1.6)+i)}); });
        if(now>(st.userUntil||0) && now-st.last>3500){ st.last=now; focus((st.focus+1)%n); } }
      st.raf=requestAnimationFrame(loop); };
    if(!first) st.raf=requestAnimationFrame(loop); else setTimeout(()=>{ st.raf=requestAnimationFrame(loop); }, 1500);
  },
  unmount(el,st){ if(st){ st.dead=true; if(st.raf) cancelAnimationFrame(st.raf); } }
});

dash.draw("now-month",{ mount(el){ const st={}; st.tick=()=>{ const n=st.n||24; const m=st.months&&st.months[GL.idx(n)]; el.textContent=m?"Showing "+GL.mlong(m):"—"; }; GL.subs.add(st.tick); return st; },
  update(el,st){ const K=dash.data("kseries"); st.months=K.status==="ok"&&K.data?K.data.map(r=>r.month):null; st.n=st.months?st.months.length:24; st.tick(); }, unmount(el,st){ if(st) GL.subs.delete(st.tick); } });

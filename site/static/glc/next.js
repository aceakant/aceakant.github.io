/* Command tab, advanced layer: 3D globe, scenario planner and 6-month outlook. */

/* ---------- scoring shared with the pulse ring ---------- */
GL.score=(a,x)=>{ const g=Number(a.good), w=Number(a.warn), hi=a.better==="higher"; const bad=hi?w-(g-w):w+(w-g);
  return Math.round(hi?(x>=g?100:x>=w?50+50*(x-w)/(g-w):Math.max(0,50*(x-bad)/(w-bad))):(x<=g?100:x<=w?50+50*(w-x)/(w-g):Math.max(0,50*(bad-x)/(bad-w)))); };
GL.status=(a,x)=>{ const hi=a.better==="higher"; return hi?(x>=a.good?"Green":x>=a.warn?"Amber":"Red"):(x<=a.good?"Green":x<=a.warn?"Amber":"Red"); };
GL.scn={fraud:0, approval:0, shock:1, ce:0};

/* ---------- 3D globe ---------- */
dash.draw("globe",{
  mount(el){ const box=document.createElement("div"); box.className="chart globe"; el.replaceChildren(box);
    const st={box, rot:[-20,-12], dragging:false, li:-1, ls:-1, raf:null}; st.tick=()=>{ if(!st.recolor) return; const i=GL.idx(st.n||24), s=GL.stage(); if(i!==st.li||s!==st.ls) st.recolor(); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const G=dash.data("geo"), Wd=dash.data("world"), box=st.box;
    if(G.status!=="ok"||!G.data||Wd.status!=="ok"||!Wd.data||!Wd.data.features){ st.recolor=null; box.replaceChildren(); box.textContent=(G.status==="error"||Wd.status==="error")?"Could not load the globe.":"—"; return; }
    const rows=G.data, months=[...new Set(rows.map(r=>r.month))].sort(); st.n=months.length;
    const idx=new Map(rows.map(r=>[r.country_id+"|"+r.month,r])); const sel=dash.params().country||"";
    const W=Math.max(300,box.clientWidth), S=Math.min(W,560), H=S;
    const proj=d3.geoOrthographic().scale(S/2-18).translate([W/2,H/2]).clipAngle(90).rotate(st.rot); const path=d3.geoPath(proj);
    const scales={}; GL.STAGES.forEach(([m])=>{ scales[m]=d3.scaleSqrt().domain([0,d3.max(rows,r=>r[m])||1]).range([.14,.98]).clamp(true); });
    const rad=d3.scaleSqrt().domain([0,d3.max(rows,r=>r.disbursed_m)||1]).range([0,Math.max(9,S/34)]);
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Rotating 3D globe of the 30 lending markets, shaded by the measure of the current chapter").style("touch-action","pan-y").style("cursor","grab");
    const defs=svg.append("defs");
    const og=defs.append("radialGradient").attr("id","glc-ocean").attr("cx","38%").attr("cy","32%");
    og.append("stop").attr("offset","0%").style("stop-color","var(--accent)").style("stop-opacity",.18); og.append("stop").attr("offset","100%").style("stop-color","var(--bg)").style("stop-opacity",.9);
    const ag=defs.append("radialGradient").attr("id","glc-atmo"); ag.append("stop").attr("offset","86%").style("stop-color","var(--accent)").style("stop-opacity",0); ag.append("stop").attr("offset","94%").style("stop-color","var(--accent)").style("stop-opacity",.28); ag.append("stop").attr("offset","100%").style("stop-color","var(--accent)").style("stop-opacity",0);
    svg.append("circle").attr("cx",W/2).attr("cy",H/2).attr("r",S/2-4).attr("fill","url(#glc-atmo)");
    const sphere=svg.append("path").datum({type:"Sphere"}).attr("fill","url(#glc-ocean)").style("stroke","var(--accent)").attr("stroke-opacity",.35);
    const grat=svg.append("path").datum(d3.geoGraticule10()).attr("fill","none").style("stroke","var(--accent)").attr("stroke-opacity",.08);
    const lands=svg.append("g").selectAll("path").data(Wd.data.features).join("path").attr("class",d=>"land"+(d.id===sel?" sel":"")).style("cursor","pointer");
    const cen=new Map(Wd.data.features.filter(f=>idx.has(f.id+"|"+months[months.length-1])).map(f=>[f.id,d3.geoCentroid(f)]));
    [["840",[-98,39]],["124",[-106,56]],["250",[2.5,46.6]]].forEach(([id,ll])=>{ if(cen.has(id)) cen.set(id,ll); });
    const bub=svg.append("g"), ringG=svg.append("g");
    const wm=svg.append("text").attr("class","wm").attr("x",W/2).attr("y",H-8).attr("text-anchor","middle").style("font-size",Math.min(40,S/12)+"px");
    const tip=GL.tip(box); let cur={mo:null,m:null,fill:null,op:null};
    st.recolor=()=>{ const i=GL.idx(months.length), s=GL.stage(); st.li=i; st.ls=s; const m=GL.STAGES[s][0];
      cur={mo:months[i], m, fill:m==="dpd30_pct"?"var(--risk)":dash.colors[s%dash.colors.length], op:scales[m]}; wm.text(GL.mlab(cur.mo)+" · "+GL.STAGES[s][1].split(" · ")[1]);
      lands.style("fill",d=>idx.has(d.id+"|"+cur.mo)?cur.fill:"var(--cds-chart-muted)").attr("fill-opacity",d=>{ const r=idx.get(d.id+"|"+cur.mo); return r?cur.op(r[m]):.22; }); };
    const front=(ll)=>d3.geoDistance(ll,[-st.rot[0],-st.rot[1]])<Math.PI/2-.05;
    const render=()=>{ proj.rotate(st.rot); sphere.attr("d",path); grat.attr("d",path); lands.attr("d",path);
      const pts=[...cen.entries()].map(([id,ll])=>({id,ll,r:idx.get(id+"|"+cur.mo)})).filter(d=>d.r&&front(d.ll));
      bub.selectAll("circle").data(pts,d=>d.id).join("circle").attr("cx",d=>proj(d.ll)[0]).attr("cy",d=>proj(d.ll)[1]).attr("r",d=>rad(d.r.disbursed_m))
        .style("fill",d=>GL.rcol(d.r.region)).attr("fill-opacity",.9).style("stroke","var(--bg)").attr("stroke-width",1).style("cursor","pointer")
        .on("pointermove",(ev,d)=>show(ev,d.id)).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>{ ev.stopPropagation(); GL.pick(d.id); });
      const top=[...pts].sort((a,b)=>b.r.disbursed_m-a.r.disbursed_m).slice(0,6);
      ringG.selectAll("circle").data(top,d=>d.id).join("circle").attr("class","ring").style("stroke",d=>GL.rcol(d.r.region)).attr("cx",d=>proj(d.ll)[0]).attr("cy",d=>proj(d.ll)[1]).attr("r",d=>Math.max(2,rad(d.r.disbursed_m))).style("transform-box","fill-box").style("transform-origin","center"); };
    const show=(ev,id)=>{ const r=idx.get(id+"|"+cur.mo); if(!r) return; const [px,py]=d3.pointer(ev,box);
      tip.show([r.country+" · "+GL.mlab(cur.mo),"Disbursed: "+GL.money(r.disbursed_m),"Live book: "+GL.money(r.aum_m),"Conversion: "+r.conversion_pct.toFixed(1)+"%","30+ DPD: "+r.dpd30_pct.toFixed(2)+"%","Tap to "+(id===sel?"clear":"focus")],px,py); };
    lands.on("pointermove",(ev,d)=>show(ev,d.id)).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>{ if(cen.has(d.id)) GL.pick(d.id); });
    svg.call(d3.drag().filter(ev=>!ev.button&&(ev.type!=="touchstart"||ev.touches.length===1)).on("start",()=>{ st.dragging=true; svg.style("cursor","grabbing"); })
      .on("drag",(ev)=>{ st.rot=[st.rot[0]+ev.dx*.35, Math.max(-60,Math.min(60,st.rot[1]-ev.dy*.35))]; render(); })
      .on("end",()=>{ st.dragging=false; st.resumeAt=performance.now()+2500; svg.style("cursor","grab"); }));
    st.recolor(); render();
    if(!GL.motionOK()) return;
    let last=performance.now();
    const loop=(now)=>{ if(st.dead) return; const dt=Math.min(.05,(now-last)/1000); last=now;
      if(!st.dragging&&GL.holdAt==null&&now>(st.resumeAt||0)){ st.rot=[st.rot[0]+dt*7, st.rot[1]+(-12-st.rot[1])*dt*.6]; render(); }
      st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; GL.subs.delete(st.tick); if(st.raf) cancelAnimationFrame(st.raf); } }
});
document.querySelectorAll("#geo-mode button").forEach(b=>b.addEventListener("click",()=>{ const m=b.dataset.m;
  document.querySelectorAll("#geo-mode button").forEach(x=>x.classList.toggle("on",x===b));
  document.querySelectorAll("#globe-wrap").forEach(x=>{ x.hidden=m!=="globe"; }); document.querySelectorAll("#flat-wrap").forEach(x=>{ x.hidden=m!=="flat"; }); dash.rerun(); }));

/* ---------- 6-month outlook (forecast fan) ---------- */
dash.calc("outlook", {inputs:["kseries"], title:"Six-month outlook", description:"Trend plus month-of-year pattern fitted to the last 24 months, with 50% and 90% ranges from the fit's spread; a statistical projection, not a plan.",
fn:(kseries)=>{
  const out=[]; const n=kseries.length; if(n<13) return out;
  [["disbursed_m",true],["dpd30_pct",false]].forEach(([k,useLog])=>{
    const ys=kseries.map(r=>useLog?Math.log(Math.max(1e-6,r[k])):r[k]); const xs=ys.map((v,i)=>i);
    const mx=d3.mean(xs), my=d3.mean(ys); const b=d3.sum(xs,(x,i)=>(x-mx)*(ys[i]-my))/d3.sum(xs,x=>(x-mx)*(x-mx)); const a=my-b*mx;
    const moy=kseries.map(r=>+r.month.slice(5)); const res=ys.map((y,i)=>y-(a+b*i)); const seas={}; for(let m=1;m<=12;m++){ const v=res.filter((r,i)=>moy[i]===m); seas[m]=v.length?d3.mean(v):0; }
    const sd=Math.sqrt(d3.sum(res.map((r,i)=>(r-seas[moy[i]])**2))/Math.max(1,n-14))||0.01;
    kseries.forEach((r,i)=>out.push({metric:k, month:r.month, kind:"actual", value:r[k]}));
    const [ly,lm]=kseries[n-1].month.split("-").map(Number);
    for(let h=1;h<=6;h++){ const d=new Date(Date.UTC(ly,lm-1+h,1)); const mo=d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0"); const m=d.getUTCMonth()+1;
      const mu=a+b*(n-1+h)+seas[m], s=sd*Math.sqrt(1+.35*h); const f=(z)=>{ const v=mu+z*s; return useLog?Math.exp(v):Math.max(0,v); };
      const r2=(v)=>Math.round(v*100)/100;
      out.push({metric:k, month:mo, kind:"forecast", value:r2(f(0)), lo50:r2(f(-.674)), hi50:r2(f(.674)), lo90:r2(f(-1.645)), hi90:r2(f(1.645))}); }
  });
  return out;
}});
dash.draw("outlook",(el)=>{
  const O=dash.data("outlook"); if(!GL.wait(el,O,"the outlook")) return; el.replaceChildren(); if(!O.data.length){ el.textContent="Not enough history for these filters."; return; }
  const first=!GL.played.outlook&&GL.motionOK(); GL.played.outlook=true;
  const SPEC=[["disbursed_m","Disbursals per month",(v)=>GL.money(v),"var(--accent)"],["dpd30_pct","30+ DPD, % of book",(v)=>v.toFixed(2)+"%","var(--risk)"]];
  const wraps=SPEC.map(()=>{ const w=document.createElement("div"); w.className="glc-fan"; el.appendChild(w); return w; });
  SPEC.forEach(([k,title,fmt,col],pi)=>{
    const rows=O.data.filter(r=>r.metric===k); const act=rows.filter(r=>r.kind==="actual"), fc=rows.filter(r=>r.kind==="forecast");
    const wrap=wraps[pi];
    const h=document.createElement("div"); h.className="glc-fan-h"; const t=document.createElement("b"); t.textContent=title; const v=document.createElement("span");
    const L=act[act.length-1], F=fc[fc.length-1]; v.textContent="Now "+fmt(L.value)+" → in 6 months "+fmt(F.value)+" (90% range "+fmt(F.lo90)+"–"+fmt(F.hi90)+")"; h.append(t,v); wrap.appendChild(h);
    const W=Math.max(260,wrap.clientWidth||el.clientWidth), H=230, mg={t:10,r:14,b:24,l:56};
    const all=act.concat(fc), months=all.map(r=>r.month); const x=d3.scalePoint().domain(months).range([mg.l,W-mg.r]);
    const y=d3.scaleLinear().domain([0,d3.max(all,r=>r.hi90!=null?r.hi90:r.value)*1.08]).nice().range([H-mg.b,mg.t]);
    const svg=d3.select(wrap).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label",title+": last 24 months and a six-month projection with 50% and 90% ranges");
    svg.append("g").attr("class","grid").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W-mg.l-mg.r)).tickFormat(""));
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(k==="dpd30_pct"?(d=>d.toFixed(1)+"%"):(d=>GL.num(d))));
    svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(months.filter((m,i)=>i%6===0)).tickFormat(GL.mlab));
    const fcx=[L].concat(fc).map((r,i)=>i===0?{...r,lo50:r.value,hi50:r.value,lo90:r.value,hi90:r.value}:r);
    const clip=svg.append("defs").append("clipPath").attr("id","glc-fc"+pi).append("rect").attr("x",x(L.month)).attr("y",0).attr("height",H).attr("width",first?0:W);
    const g=svg.append("g").attr("clip-path","url(#glc-fc"+pi+")");
    g.append("path").datum(fcx).style("fill",col).attr("fill-opacity",.13).attr("d",d3.area().x(d=>x(d.month)).y0(d=>y(d.lo90)).y1(d=>y(d.hi90)));
    g.append("path").datum(fcx).style("fill",col).attr("fill-opacity",.26).attr("d",d3.area().x(d=>x(d.month)).y0(d=>y(d.lo50)).y1(d=>y(d.hi50)));
    g.append("path").datum(fcx).attr("fill","none").style("stroke",col).attr("stroke-width",2).attr("stroke-dasharray","5 4").attr("d",d3.line().x(d=>x(d.month)).y(d=>y(d.value)));
    svg.append("path").datum(act).attr("fill","none").style("stroke",col).attr("stroke-width",2.2).attr("d",d3.line().x(d=>x(d.month)).y(d=>y(d.value)));
    svg.append("line").attr("x1",x(L.month)).attr("x2",x(L.month)).attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--cds-chart-reference)").attr("stroke-dasharray","3 3");
    svg.append("text").attr("x",x(L.month)+4).attr("y",mg.t+10).style("font-size","10px").text("outlook →");
    if(first) clip.transition().duration(1400).delay(300+pi*250).ease(d3.easeCubicOut).attr("width",W);
    const tip=GL.tip(wrap); wrap.style.position="relative";
    svg.append("rect").attr("x",mg.l).attr("y",mg.t).attr("width",W-mg.l-mg.r).attr("height",H-mg.t-mg.b).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,wrap);
      const i=Math.max(0,Math.min(months.length-1,Math.round((px-mg.l)/((W-mg.l-mg.r)/(months.length-1))))); const r=all[i];
      tip.show(r.kind==="actual"?[GL.mlab(r.month)+" · actual", fmt(r.value)]:[GL.mlab(r.month)+" · outlook", "Central "+fmt(r.value), "50%: "+fmt(r.lo50)+" – "+fmt(r.hi50), "90%: "+fmt(r.lo90)+" – "+fmt(r.hi90)], px, py); }).on("pointerleave",()=>tip.hide());
  });
});

/* ---------- scenario planner ---------- */
const SCN_IN=[["fraud","sc-fraud",(v)=>"+"+v+" pp"],["approval","sc-approval",(v)=>(v>0?"+":"")+v+" pp"],["shock","sc-shock",(v)=>"×"+(+v).toFixed(2)],["ce","sc-ce",(v)=>(v>0?"+":"")+(+v).toFixed(1)+" pp"]];
SCN_IN.forEach(([k,id,f])=>document.querySelectorAll("#"+id).forEach(inp=>{ const out=document.querySelector("#"+id+"-v"); const set=()=>{ GL.scn[k]=+inp.value; if(out) out.textContent=f(inp.value); dash.draw("scenario"); };
  inp.addEventListener("input",set); if(out) out.textContent=f(inp.value); }));
document.querySelectorAll("#sc-reset").forEach(b=>b.addEventListener("click",()=>{ GL.scn={fraud:0,approval:0,shock:1,ce:0}; SCN_IN.forEach(([k,id,f])=>document.querySelectorAll("#"+id).forEach(inp=>{ inp.value=GL.scn[k]; const o=document.querySelector("#"+id+"-v"); if(o) o.textContent=f(inp.value); })); dash.draw("scenario"); }));
document.querySelectorAll("#sc-presets button").forEach(b=>b.addEventListener("click",()=>{ const p=JSON.parse(b.dataset.p); Object.assign(GL.scn,p);
  SCN_IN.forEach(([k,id,f])=>document.querySelectorAll("#"+id).forEach(inp=>{ inp.value=GL.scn[k]; const o=document.querySelector("#"+id+"-v"); if(o) o.textContent=f(inp.value); })); dash.draw("scenario"); }));
dash.draw("scenario",{
  mount(el){ return {last:null}; },
  update(el,st){
    const H=dash.data("health"), AP=dash.data("appetite"), A=dash.data("appkpi"); if(H.status!=="ok"||!H.data||AP.status!=="ok"||A.status!=="ok"||!A.data){ el.textContent="—"; return; }
    const lim=Object.fromEntries(AP.data.filter(a=>a.type==="limit").map(a=>[a.key,a])); const base=Object.fromEntries(H.data.map(h=>[h.key,h.value]));
    const appr=(A.data.find(a=>a.metric==="approval_pct")||{}).value||55; const sc=GL.scn;
    const v={...base};
    v.fraud_catch_pct=Math.min(97,base.fraud_catch_pct+sc.fraud);
    v.fraud_loss_bps=base.fraud_loss_bps*(100-v.fraud_catch_pct)/Math.max(1,100-base.fraud_catch_pct);
    const convF=(appr+sc.approval)/appr; v.conversion_pct=base.conversion_pct*convF; v.growth_pct=((1+base.growth_pct/100)*convF-1)*100;
    const riskF=sc.shock*(1+Math.max(0,sc.approval)*.035-Math.min(0,sc.approval)*-.02);
    v.dpd30_pct=base.dpd30_pct*riskF; v.cor_pct=base.cor_pct*riskF; v.ce_pct=Math.min(99.9,base.ce_pct+sc.ce-(sc.shock-1)*1.2);
    v.sla_pct=Math.min(100,base.sla_pct+sc.fraud*.08);
    const keys=H.data.map(h=>h.key);
    const sb=keys.map(k=>GL.score(lim[k],base[k])), sa=keys.map(k=>GL.score(lim[k],v[k]));
    const hb=Math.round(d3.mean(sb)), ha=Math.round(d3.mean(sa));
    el.replaceChildren();
    const top=document.createElement("div"); top.className="sc-top";
    const big=document.createElement("div"); big.className="sc-big"; const n=document.createElement("span"); n.className="sc-num"; const lab=document.createElement("small"); lab.textContent="scenario health score";
    const dl=document.createElement("em"); const d=ha-hb; dl.textContent=(d>0?"▲ +":d<0?"▼ ":"± ")+Math.abs(d)+" vs today's "+hb; dl.className=d>0?"good":d<0?"badc":"";
    big.append(n,lab,dl); top.appendChild(big);
    const sum=document.createElement("p"); sum.className="sc-sum";
    const gains=keys.map((k,i)=>({k,d:sa[i]-sb[i],l:lim[k].label})).sort((a,b)=>b.d-a.d);
    sum.textContent=d===0&&gains[0].d===0?"Move a slider, or pick a scenario above, to see how the health score would change.":
      (gains[0].d>0?"Biggest lift: "+gains[0].l+" (+"+gains[0].d+" points). ":"")+(gains[gains.length-1].d<0?"Biggest drag: "+gains[gains.length-1].l+" ("+gains[gains.length-1].d+" points).":"");
    top.appendChild(sum); el.appendChild(top);
    const grid=document.createElement("div"); grid.className="sc-grid"; el.appendChild(grid);
    keys.forEach((k,i)=>{ const a=lim[k]; const row=document.createElement("div"); row.className="sc-row";
      const nm=document.createElement("span"); nm.className="sc-nm"; nm.textContent=a.label;
      const tr=document.createElement("span"); tr.className="sc-tr"; const g1=document.createElement("i"); g1.className="sc-was"; g1.style.width=sb[i]+"%"; const g2=document.createElement("i"); g2.className="sc-now";
      const stt=GL.status(a,v[k]); g2.style.background=stt==="Green"?"var(--safe)":stt==="Amber"?"var(--amber)":"var(--risk)"; g2.style.width=(st.last?st.last[i]:sb[i])+"%"; tr.append(g1,g2);
      const val=document.createElement("span"); val.className="sc-val"; const fm=(x)=>a.unit==="bps"?GL.f0(x)+" bps":x.toFixed(x<10?2:1)+"%"; val.textContent=fm(v[k]);
      if(Math.abs(v[k]-base[k])>1e-9){ const o=document.createElement("s"); o.textContent=fm(base[k]); val.prepend(o," "); }
      row.append(nm,tr,val); grid.appendChild(row); requestAnimationFrame(()=>{ g2.style.width=sa[i]+"%"; }); });
    const from=st.lastScore==null?hb:st.lastScore; st.lastScore=ha; st.last=sa;
    if(GL.motionOK()&&from!==ha) d3.select(n).transition().duration(600).tween("t",()=>{ const it=d3.interpolateNumber(from,ha); return t=>{ n.textContent=Math.round(it(t)); }; }); else n.textContent=ha;
  },
  unmount(){}
});

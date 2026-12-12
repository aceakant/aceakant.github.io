
/* ---------- Applications & decisions tab ---------- */
const AKF={approval_pct:(v)=>v.toFixed(1)+"%", auto_pct:(v)=>v.toFixed(1)+"%", deviation_pct:(v)=>v.toFixed(1)+"%", tat_h:(v)=>v.toFixed(1)+" h", sla_pct:(v)=>v.toFixed(1)+"%", ftr_pct:(v)=>v.toFixed(1)+"%", fraud_catch_pct:(v)=>v.toFixed(1)+"%", fp_pct:(v)=>v.toFixed(1)+"%"};
const AUP={approval_pct:true, auto_pct:true, deviation_pct:false, tat_h:false, sla_pct:true, ftr_pct:true, fraud_catch_pct:true, fp_pct:false};
dash.draw("akpi-v",(el)=>{ const k=dash.data("appkpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); el.textContent=r?AKF[r.metric](r.value):"—"; });
dash.draw("akpi-d",(el)=>{ const k=dash.data("appkpi"); if(k.status!=="ok"||!k.data||!k.data.length){ el.textContent="—"; return; } const r=k.data.find(x=>x.metric===el.dataset.k); if(!r){ el.textContent="—"; return; }
  const good=(r.change>=0)===AUP[r.metric]; el.className="d "+(Math.abs(r.change)<0.05?"":(good?"good":"badc"));
  el.textContent=(r.change>0?"▲ +":r.change<0?"▼ ":"")+(r.unit==="pp"?r.change.toFixed(1)+" pp":r.change.toFixed(1)+"%")+" vs "+GL.mlab(glPrev(r.month)); });

/* Decision river: the month's applications flowing through each stage, with drop-outs peeling away */
dash.draw("river",{
  mount(el){ const box=document.createElement("div"); box.className="chart"; box.style.minHeight="340px"; el.replaceChildren(box); const st={box,li:-1,raf:null};
    st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const O=dash.data("orig"), box=st.box; if(O.status!=="ok"||!O.data||!O.data.length){ st.render=null; box.replaceChildren(); box.textContent=O.status==="error"?"Could not load applications.":"—"; return; }
    const rows=O.data; st.n=rows.length;
    const W=Math.max(300,box.clientWidth), nar=W<560, H=nar?360:340, yc=nar?118:96, mg={l:10,r:10};
    const ST=["Applied","KYC passed","Passed fraud screen","Credit approved","Disbursed"]; const DR=[["kyc_lost","Dropped at KYC","var(--cds-chart-muted)"],["fraud_declined","Stopped as fraud","var(--color-bad)"],["credit_declined","Credit declined","var(--color-warn)"],["offer_declined","Offer not taken","var(--cds-chart-reference)"]];
    const xs=ST.map((s,i)=>mg.l+(W-mg.l-mg.r)*i/(ST.length-1)); const maxA=d3.max(rows,r=>r.applications)||1; const k=(nar?90:120)/maxA;
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Decision river: applications flowing from application to disbursal, with drop-outs at each stage");
    const wm={text:()=>{}};
    const main=svg.append("path").style("fill",dash.colors[0]).attr("fill-opacity",.85);
    const drops=svg.append("g").attr("fill","none"); const pools=svg.append("g"); const labs=svg.append("g"); const pg=svg.append("g").attr("pointer-events","none");
    const tip=GL.tip(box);
    const vols=(r)=>{ const v0=r.applications, v1=v0-r.kyc_lost, v2=v1-r.fraud_declined, v3=v2-r.credit_declined, v4=v3-r.offer_declined; return [v0,v1,v2,v3,v4]; };
    const geom=(r)=>{ const v=vols(r); const pts=[]; ST.forEach((s,i)=>{ pts.push([xs[i],v[i]]); if(i<ST.length-1){ const xm=xs[i]+(xs[i+1]-xs[i])*.42; pts.push([xm,v[i]]); pts.push([xm+(xs[i+1]-xs[i])*.22,v[i+1]]); } });
      const top=pts.map(([x,vv])=>[x,yc-vv*k/2]), bot=pts.map(([x,vv])=>[x,yc+vv*k/2]);
      const d="M"+top.map(p=>p.join(",")).join("L")+"L"+bot.reverse().map(p=>p.join(",")).join("L")+"Z";
      const dp=DR.map(([key,lab,c],i)=>{ const w=Math.max(1,r[key]*k); const x0=xs[i]+(xs[i+1]-xs[i])*.47, y0=yc+v[i]*k/2-w/2, x1=x0+(xs[i+1]-xs[i])*.25, y1=H-70;
        return {key,lab,c,w,val:r[key],share:r.applications?r[key]/r.applications*100:0,d:`M${x0},${y0}C${x0+20},${y0} ${x1},${y0+40} ${x1},${y1}`,px:x1,py:y1}; });
      return {d,dp,v}; };
    const reduce=!GL.motionOK();
    st.render=(init)=>{ const i=GL.idx(rows.length); st.li=i; const r=rows[i]; const g=geom(r); wm.text(GL.mlab(r.month)); const dur=reduce||init?0:GL.stepMs(rows.length)*.9;
      main.transition().duration(dur).ease(d3.easeLinear).attr("d",g.d);
      main.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,box); tip.show([GL.mlab(r.month)+" · "+GL.f0(r.applications)+" applications", ...ST.map((s,j)=>s+": "+GL.f0(g.v[j])+" ("+(g.v[j]/r.applications*100).toFixed(1)+"%)")], px, py); }).on("pointerleave",()=>tip.hide());
      const dps=drops.selectAll("path").data(g.dp,d=>d.key).join("path").style("stroke",d=>d.c).attr("stroke-opacity",.75).attr("stroke-linecap","round");
      dps.transition().duration(dur).ease(d3.easeLinear).attr("d",d=>d.d).attr("stroke-width",d=>d.w);
      dps.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,box); tip.show([d.lab+" · "+GL.mlab(r.month), GL.f0(d.val)+" applications", d.share.toFixed(1)+"% of applications"], px, py); }).on("pointerleave",()=>tip.hide());
      const pl=pools.selectAll("g").data(g.dp,d=>d.key).join(en=>{ const gg=en.append("g"); gg.append("text").attr("class","strong").attr("text-anchor","middle"); gg.append("text").attr("class","v").attr("text-anchor","middle").attr("dy","1.2em"); return gg; });
      pl.attr("transform",(d,j)=>`translate(${Math.min(W-30,Math.max(30,d.px))},${d.py+16+(nar&&j%2?30:0)})`); pl.select("text.strong").text(d=>nar?({kyc_lost:"KYC",fraud_declined:"Fraud",credit_declined:"Credit",offer_declined:"Offer"})[d.key]:d.lab); pl.select("text.v").text(d=>nar?d.share.toFixed(1)+"%":d.share.toFixed(1)+"% · "+GL.f0(d.val));
      const lb=labs.selectAll("g").data(ST.map((s,j)=>({s,j,v:g.v[j]}))).join(en=>{ const gg=en.append("g"); gg.append("text").attr("class","strong"); gg.append("text").attr("class","v").attr("dy","1.2em"); return gg; });
      lb.attr("transform",d=>`translate(${xs[d.j]},${nar&&d.j%2?44:14})`).selectAll("text").attr("text-anchor",function(){ const d=d3.select(this.parentNode).datum(); return d.j===0?"start":d.j===ST.length-1?"end":"middle"; });
      lb.select("text.strong").text(d=>nar?["Applied","KYC","Fraud","Credit","Disbursed"][d.j]:d.s); lb.select("text.v").text(d=>nar?(d.v/r.applications*100).toFixed(0)+"%":GL.f0(d.v)+" · "+(d.v/r.applications*100).toFixed(0)+"%");
      st.g=g; };
    st.render(true);
    if(reduce) return;
    const P=[]; for(let j=0;j<70;j++) P.push({x:Math.random(),o:Math.random()-.5,sp:.06+Math.random()*.05});
    const D=[]; DR.forEach((d,j)=>{ for(let q=0;q<6;q++) D.push({j,t:Math.random(),sp:.18+Math.random()*.1}); });
    const pm=pg.selectAll("circle.m").data(P).join("circle").attr("class","m").attr("r",2).style("fill","#fff").attr("opacity",.75);
    const pd=pg.selectAll("circle.d").data(D).join("circle").attr("class","d").attr("r",2).style("fill","#fff").attr("opacity",.8);
    let last=performance.now();
    const loop=(now)=>{ if(st.dead) return; const dt=Math.min(.05,(now-last)/1000); last=now;
      if(GL.holdAt==null && st.g){ const v=st.g.v; const half=(x)=>{ let j=0; while(j<xs.length-2&&x>xs[j+1]) j++; const f=(x-xs[j])/(xs[j+1]-xs[j]); const vv=f<.42?v[j]:f>.64?v[j+1]:v[j]+(v[j+1]-v[j])*(f-.42)/.22; return vv*k/2; };
        pm.each(function(d){ d.x=(d.x+d.sp*dt)%1; const x=xs[0]+(xs[xs.length-1]-xs[0])*d.x; this.setAttribute("cx",x); this.setAttribute("cy",yc+d.o*2*Math.max(0,half(x)-3)); });
        const paths=drops.selectAll("path").nodes();
        pd.each(function(d){ d.t=(d.t+d.sp*dt)%1; const p=paths[d.j]; if(!p) return; const L=p.getTotalLength(); const pt=p.getPointAtLength(d.t*L); this.setAttribute("cx",pt.x); this.setAttribute("cy",pt.y); }); }
      st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; GL.subs.delete(st.tick); if(st.raf) cancelAnimationFrame(st.raf); } }
});

/* Fraud radar: a sweeping beam over every market and fraud type */
dash.draw("radar",{
  mount(el){ return {raf:null}; },
  update(el,st){
    if(st.raf) cancelAnimationFrame(st.raf); st.raf=null;
    const F=dash.data("fraudmap"); if(!GL.wait(el,F,"the fraud radar")) return;
    if(!F.data.length){ el.replaceChildren(); el.textContent="No fraud attempts match these filters."; return; }
    const TY=["Forged document","Inflated income","Identity / synthetic","First-party"]; const sel=dash.params().country||"";
    const Wd=Math.max(280,el.clientWidth), size=Math.min(Wd,480), R=Math.max(90,Math.min(size/2-34, Wd/2-(Wd<420?70:128)));
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",Wd).attr("height",size).attr("viewBox",[-Wd/2,-size/2,Wd,size]).attr("role","img").attr("aria-label","Fraud radar: each blip is a market and fraud type, further out means more of its fraud got through");
    const rr=(p)=>R*Math.min(1,p/100);
    [25,50,75,100].forEach(v=>{ svg.append("circle").attr("r",rr(v)).attr("fill","none").style("stroke","var(--cds-chart-grid)"); svg.append("text").attr("x",4).attr("y",-rr(v)+11).style("font-size","10px").text(v+"% missed"); });
    TY.forEach((t,i)=>{ const a=i*Math.PI/2; svg.append("line").attr("x2",Math.cos(a-Math.PI/2)*R).attr("y2",Math.sin(a-Math.PI/2)*R).style("stroke","var(--cds-chart-grid)");
      const am=a+Math.PI/4-Math.PI/2; svg.append("text").attr("class","strong").attr("x",Math.cos(am)*(R+16)).attr("y",Math.sin(am)*(R+16)).attr("dy","0.35em").attr("text-anchor",Math.cos(am)>0?"start":"end").style("font-size","11px").text(Wd<420?t.split(" ")[0]:t); });
    const beam=svg.append("path").style("fill","var(--color-ok)").attr("fill-opacity",.14);
    const beamL=svg.append("line").style("stroke","var(--color-ok)").attr("stroke-width",1.5).attr("opacity",.7);
    const mx=d3.max(F.data,d=>d.attempts)||1; const sz=d3.scaleSqrt().domain([0,mx]).range([2.5,Math.max(9,R/12)]);
    const blips=[]; TY.forEach((t,i)=>{ const rs=F.data.filter(d=>d.type===t).sort((a,b)=>a.country<b.country?-1:1); rs.forEach((d,j)=>{ const ang=i*Math.PI/2+(j+1)/(rs.length+1)*Math.PI/2; blips.push({...d,ang}); }); });
    const bg=svg.append("g").selectAll("circle").data(blips).join("circle").attr("cx",d=>Math.cos(d.ang-Math.PI/2)*rr(d.missed_pct)).attr("cy",d=>Math.sin(d.ang-Math.PI/2)*rr(d.missed_pct))
      .attr("r",d=>sz(d.attempts)).style("fill",d=>GL.rcol(d.region)).style("stroke",d=>d.country_id===sel?"var(--color-fg)":"none").attr("stroke-width",2).attr("opacity",.8).style("cursor","pointer");
    const tot=d3.sum(F.data,d=>d.attempts), cau=d3.sum(F.data,d=>d.caught);
    svg.append("circle").attr("r",R*.2).style("fill","var(--color-panel)").style("stroke","var(--color-border-line)");
    svg.append("text").attr("text-anchor","middle").attr("dy","-0.1em").style("font-family","var(--font-anthropic-serif)").style("font-size",Math.round(R*.13)+"px").style("fill","var(--color-fg)").text((tot?cau/tot*100:0).toFixed(0)+"%");
    svg.append("text").attr("text-anchor","middle").attr("dy","1.3em").style("font-size","10px").text("caught · "+GL.f0(tot-cau)+" missed");
    const tip=GL.tip(el);
    bg.on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.country+" · "+d.type, GL.f0(d.attempts)+" attempts in 12 months", GL.f0(d.caught)+" caught before disbursal", d.missed_pct.toFixed(1)+"% got through"], px, py); }).on("pointerleave",()=>tip.hide()).on("click",(ev,d)=>GL.pick(d.country_id));
    const wedge=d3.arc().innerRadius(0).outerRadius(R);
    const draw=(a)=>{ beam.attr("d",wedge({startAngle:a-.5,endAngle:a})); beamL.attr("x2",Math.cos(a-Math.PI/2)*R).attr("y2",Math.sin(a-Math.PI/2)*R);
      bg.attr("opacity",d=>{ let df=a-d.ang; df=((df%(2*Math.PI))+2*Math.PI)%(2*Math.PI); return .28+.72*Math.exp(-df/1.1); }); };
    if(!GL.motionOK()){ draw(.0001); bg.attr("opacity",.8); return; }
    const t0=performance.now(); let held=0, hs=null;
    const loop=(now)=>{ if(st.dead) return; if(GL.holdAt!=null){ if(hs==null) hs=now; } else if(hs!=null){ held+=now-hs; hs=null; }
      if(hs==null) draw((((now-t0-held)/7000)%1)*2*Math.PI); st.raf=requestAnimationFrame(loop); };
    st.raf=requestAnimationFrame(loop);
  },
  unmount(el,st){ if(st){ st.dead=true; if(st.raf) cancelAnimationFrame(st.raf); } }
});

/* Turnaround ladder: hours per step against each product's target */
dash.draw("tat",(el)=>{
  const T=dash.data("tatprod"); if(!GL.wait(el,T,"turnaround")) return;
  if(!T.data.length){ el.replaceChildren(); el.textContent="No disbursals match these filters."; return; }
  const W=Math.max(300,el.clientWidth), rh=52, mg={t:8,r:12,b:24,l:Math.min(120,W*.28)}, H=mg.t+mg.b+rh*T.data.length;
  const x=d3.scaleLinear().domain([0,Math.max(1.05,d3.max(T.data,d=>d.total_h/d.target_h))*1.05]).range([mg.l,W-mg.r]);
  const STP=[["kyc_h","KYC","var(--cds-chart-muted)"],["credit_h","Credit decision",dash.colors[0]],["ops_h","Operations & disbursal",dash.colors[1%dash.colors.length]]];
  el.replaceChildren();
  const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Turnaround ladder: hours in each step as a share of each product's target");
  svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d=>Math.round(d*100)+"%"));
  svg.append("line").attr("x1",x(1)).attr("x2",x(1)).attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--color-bad)").attr("stroke-dasharray","4 3");
  svg.append("text").attr("x",x(1)+4).attr("y",mg.t+10).style("font-size","10px").style("fill","var(--color-bad)").text("target");
  const first=!GL.played.tat&&GL.motionOK(); GL.played.tat=true; const tip=GL.tip(el);
  T.data.forEach((d,i)=>{ const y=mg.t+i*rh; let acc=0;
    svg.append("text").attr("class","strong").attr("x",mg.l-8).attr("y",y+14).attr("text-anchor","end").text(d.product);
    svg.append("text").attr("x",mg.l-8).attr("y",y+30).attr("text-anchor","end").style("font-size","10px").style("fill",d.sla_pct>=90?"var(--color-ok)":"var(--color-bad)").text(d.sla_pct.toFixed(1)+"% on time");
    STP.forEach(([k,l,c],j)=>{ const w=d[k]/d.target_h; const x0=x(acc), x1=x(acc+w); acc+=w;
      const r=svg.append("rect").attr("y",y+6).attr("height",24).attr("rx",3).style("fill",c).attr("x",first?mg.l:x0).attr("width",first?0:Math.max(1,x1-x0));
      if(first) r.transition().duration(700).delay(i*120+j*200).ease(d3.easeCubicOut).attr("x",x0).attr("width",Math.max(1,x1-x0));
      r.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); tip.show([d.product+" · "+l, d[k].toFixed(1)+" hours on average", "Total "+d.total_h.toFixed(1)+" h of a "+d.target_h+" h target", d.manual_pct.toFixed(0)+"% reviewed by hand · "+d.ftr_pct.toFixed(1)+"% first time right"], px, py); }).on("pointerleave",()=>tip.hide()); });
    svg.append("text").attr("x",Math.min(W-mg.r-2,x(acc)+6)).attr("y",y+22).attr("text-anchor",x(acc)+80>W?"end":"start").style("font-size","11px").text(d.total_h.toFixed(0)+" h / "+d.target_h+" h");
  });
});

/* Channel quality: conversion against fraud attempt rate, moving month by month */
dash.draw("chanq",{
  mount(el){ const box=document.createElement("div"); box.className="chart"; el.replaceChildren(box); const st={box,li:-1}; st.tick=()=>{ if(!st.render) return; const i=GL.idx(st.n||24); if(i!==st.li) st.render(false); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const C=dash.data("chan"), box=st.box; if(C.status!=="ok"||!C.data||!C.data.length){ st.render=null; box.replaceChildren(); box.textContent=C.status==="error"?"Could not load channels.":"—"; return; }
    const months=[...new Set(C.data.map(r=>r.month))].sort(); st.n=months.length; const CHS=["Branch","Agent / DSA","Digital","Partner"];
    const W=Math.max(300,box.clientWidth), H=320, mg={t:14,r:16,b:40,l:58};
    const x=d3.scaleLinear().domain([d3.min(C.data,d=>d.conversion_pct)-3,d3.max(C.data,d=>d.conversion_pct)+3]).range([mg.l,W-mg.r]);
    const y=d3.scaleLinear().domain([0,d3.max(C.data,d=>d.fraud_rate_pct)*1.15]).range([H-mg.b,mg.t]).nice();
    const r=d3.scaleSqrt().domain([0,d3.max(C.data,d=>d.applications)]).range([4,Math.min(34,W/14)]);
    box.replaceChildren();
    const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Sales channels: conversion against fraud attempt rate, sized by applications, month by month");
    svg.append("g").attr("class","grid").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W-mg.l-mg.r)).tickFormat(""));
    svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d=>d+"%"));
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d=>d+"%"));
    svg.append("text").attr("x",W-mg.r).attr("y",H-6).attr("text-anchor","end").text("Conversion →");
    svg.append("text").attr("transform",`translate(12,${mg.t}) rotate(90)`).text("Fraud attempts, % of applications →");
    const wm={text:()=>{}};
    const trails=svg.append("g").attr("fill","none"), g=svg.append("g"), gl=svg.append("g"); const tip=GL.tip(box); const reduce=!GL.motionOK();
    st.render=(init)=>{ const i=GL.idx(months.length); st.li=i; const mo=months[i]; wm.text(GL.mlab(mo)); const dur=reduce||init?0:GL.stepMs(months.length);
      const pts=CHS.map(c=>C.data.find(d=>d.channel===c&&d.month===mo)).filter(Boolean);
      trails.selectAll("path").data(CHS).join("path").style("stroke",(c,j)=>dash.colors[j%dash.colors.length]).attr("opacity",.3).attr("stroke-width",1.5)
        .attr("d",c=>d3.line().x(d=>x(d.conversion_pct)).y(d=>y(d.fraud_rate_pct))(C.data.filter(d=>d.channel===c&&d.month<=mo)));
      g.selectAll("circle").data(pts,d=>d.channel).join(en=>en.append("circle").attr("cx",d=>x(d.conversion_pct)).attr("cy",d=>y(d.fraud_rate_pct)).attr("r",d=>r(d.applications)))
        .style("fill",d=>dash.colors[CHS.indexOf(d.channel)%dash.colors.length]).attr("fill-opacity",.8).style("stroke","var(--color-bg)")
        .on("pointermove",(ev,d)=>{ const [px,py]=d3.pointer(ev,box); tip.show([d.channel+" · "+GL.mlab(mo), GL.f0(d.applications)+" applications", "Conversion "+d.conversion_pct.toFixed(1)+"%", "Fraud attempts "+d.fraud_rate_pct.toFixed(1)+"%", "Turnaround "+d.tat_h.toFixed(1)+" h · "+d.sla_pct.toFixed(1)+"% on time"], px, py); }).on("pointerleave",()=>tip.hide())
        .transition().duration(dur).ease(d3.easeLinear).attr("cx",d=>x(d.conversion_pct)).attr("cy",d=>y(d.fraud_rate_pct)).attr("r",d=>r(d.applications));
      const placed=[]; pts.slice().sort((a,b)=>b.applications-a.applications).forEach(d=>{ const cx=Math.min(W-40,Math.max(40,x(d.conversion_pct))), w=d.channel.length*7.2+8; let cy=y(d.fraud_rate_pct)-r(d.applications)-5;
        const hit=(yy)=>placed.some(o=>Math.abs(o.x-cx)<(o.w+w)/2&&Math.abs(o.y-yy)<14); if(hit(cy)) cy=y(d.fraud_rate_pct)+r(d.applications)+14; d._lx=cx; d._ly=cy; placed.push({x:cx,y:cy,w}); });
      gl.selectAll("text").data(pts,d=>d.channel).join("text").attr("class","strong").attr("text-anchor","middle").text(d=>d.channel)
        .transition().duration(dur).ease(d3.easeLinear).attr("x",d=>d._lx).attr("y",d=>d._ly); };
    st.render(true);
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Decision mode: auto approve / auto decline / manual share by month, with the show cursor */
dash.draw("dmode",{
  mount(el){ const st={li:-1}; st.tick=()=>{ if(!st.move) return; const i=GL.idx(st.n||24); if(i!==st.li) st.move(i); }; GL.subs.add(st.tick); return st; },
  update(el,st){
    const O=dash.data("orig"); if(!GL.wait(el,O,"decisions")){ st.move=null; return; } const rows=O.data; st.n=rows.length; if(!rows.length){ st.move=null; return; }
    const K=[["auto_approved","Auto-approved","var(--color-ok)"],["auto_declined","Auto-declined","var(--color-warn)"],["manual","Manual review",dash.colors[0]]];
    const tab=rows.map(r=>{ const o={month:r.month}; K.forEach(([k])=>o[k]=r.credit_assessed?r[k]/r.credit_assessed*100:0); return o; });
    const W=Math.max(300,el.clientWidth), H=260, mg={t:20,r:28,b:26,l:46};
    const x=d3.scalePoint().domain(rows.map(r=>r.month)).range([mg.l,W-mg.r]); const y=d3.scaleLinear().domain([0,100]).range([H-mg.b,mg.t]);
    const stk=d3.stack().keys(K.map(k=>k[0])).value((d,k)=>d[k])(tab);
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Share of credit decisions made automatically or by hand, by month");
    svg.append("g").attr("class","axis").attr("transform",`translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d=>d+"%"));
    const step=W<520?6:4; svg.append("g").attr("class","axis").attr("transform",`translate(0,${H-mg.b})`).call(d3.axisBottom(x).tickValues(rows.map(r=>r.month).filter((m,i)=>i%step===0)).tickFormat(GL.mlab));
    svg.append("g").selectAll("path").data(stk).join("path").style("fill",(d,i)=>K[i][2]).attr("fill-opacity",.8).attr("d",d3.area().x(d=>x(d.data.month)).y0(d=>y(d[0])).y1(d=>y(d[1])));
    const cur=svg.append("line").attr("y1",mg.t).attr("y2",H-mg.b).style("stroke","var(--color-fg)").attr("stroke-width",1.5);
    const cl=svg.append("text").attr("class","strong").attr("y",12).attr("text-anchor","middle");
    st.move=(i)=>{ st.li=i; const d=tab[i], xx=x(d.month); cur.transition().duration(GL.motionOK()?GL.stepMs(rows.length):0).ease(d3.easeLinear).attr("x1",xx).attr("x2",xx);
      cl.text(GL.mlab(d.month)+": "+(d.auto_approved+d.auto_declined).toFixed(0)+"% automatic"); const w=cl.node().getComputedTextLength()||120; cl.attr("x",Math.min(W-w/2-4,Math.max(w/2+4,xx))); };
    const tip=GL.tip(el);
    svg.append("rect").attr("x",mg.l).attr("y",mg.t).attr("width",W-mg.l-mg.r).attr("height",H-mg.t-mg.b).attr("fill","transparent").on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el);
      const i=Math.max(0,Math.min(tab.length-1,Math.round((px-mg.l)/((W-mg.l-mg.r)/(tab.length-1))))); const d=tab[i]; tip.show([GL.mlab(d.month), ...K.map(([k,l])=>l+": "+d[k].toFixed(1)+"%")], px, py); }).on("pointerleave",()=>tip.hide());
    st.move(GL.idx(rows.length));
  },
  unmount(el,st){ if(st) GL.subs.delete(st.tick); }
});

/* Which control caught fraud */
dash.draw("control",(el)=>{ const C=dash.data("control"); if(!GL.wait(el,C,"fraud controls")) return; el.replaceChildren();
  const max=d3.max(C.data,d=>d.share_pct)||1; const first=!GL.played.control&&GL.motionOK(); GL.played.control=true;
  C.data.forEach((d,i)=>{ const row=document.createElement("div"); row.className="lrow";
    const a=document.createElement("div"); a.textContent=d.control;
    const tr=document.createElement("div"); const b=document.createElement("div"); b.className="lbar"; b.style.background=d.control==="Not caught"?"var(--color-bad)":d.control==="AI document check"?"var(--color-ok)":dash.colors[0];
    const w=d.share_pct/max*100; b.style.width=first?"0%":w+"%"; tr.appendChild(b);
    const v=document.createElement("div"); v.className="lval"; v.textContent=d.share_pct.toFixed(1)+"%"; v.setAttribute("data-source","control"); v.setAttribute("data-field","share_pct"); v.setAttribute("data-where","control="+encodeURIComponent(d.control));
    row.append(a,tr,v); el.appendChild(row); if(first) setTimeout(()=>{ b.style.width=w+"%"; }, 60+i*120); }); });

/* AI document check before and after: dumbbells */
dash.draw("aiimpact",(el)=>{ const A=dash.data("aiimpact"); if(!GL.wait(el,A,"the before-and-after view")) return;
  const W=Math.max(300,el.clientWidth), H=230, mg={l:Math.min(170,W*.34),r:Math.min(118,W*.3)};
  el.replaceChildren(); const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Operations hours and first-time-right before and after the AI document check, against other markets");
  const panels=[["Operations hours per loan","ops_h_before","ops_h_after",(v)=>v.toFixed(1)+" h",false],["First time right","ftr_before_pct","ftr_after_pct",(v)=>v.toFixed(1)+"%",true]];
  const first=!GL.played.ai&&GL.motionOK(); GL.played.ai=true;
  panels.forEach(([t,b,a,f,up],pi)=>{ const y0=10+pi*110; const vals=A.data.flatMap(d=>[d[b],d[a]]); const x=d3.scaleLinear().domain([d3.min(vals)*.9,d3.max(vals)*1.05]).range([mg.l,W-mg.r]);
    svg.append("text").attr("class","strong").attr("x",0).attr("y",y0+8).text(t);
    A.data.forEach((d,j)=>{ const y=y0+34+j*30; const good=up?d[a]>d[b]:d[a]<d[b];
      svg.append("text").attr("x",mg.l-10).attr("y",y).attr("dy","0.35em").attr("text-anchor","end").text(d.group);
      svg.append("line").attr("x1",x(d[b])).attr("x2",first?x(d[b]):x(d[a])).attr("y1",y).attr("y2",y).style("stroke",good?"var(--color-ok)":"var(--cds-chart-muted)").attr("stroke-width",4).attr("stroke-linecap","round")
        .transition().duration(first?900:0).delay(300+j*200).attr("x2",x(d[a]));
      svg.append("circle").attr("cx",x(d[b])).attr("cy",y).attr("r",6).style("fill","var(--cds-chart-muted)");
      svg.append("circle").attr("cx",first?x(d[b]):x(d[a])).attr("cy",y).attr("r",7).style("fill",good?"var(--color-ok)":"var(--color-fg-muted)").transition().duration(first?900:0).delay(300+j*200).attr("cx",x(d[a]));
      svg.append("text").attr("x",W-2).attr("y",y).attr("dy","0.35em").attr("text-anchor","end").style("font-size","11px").style("fill",good?"var(--safe)":"var(--muted)").text(f(d[b])+" → "+f(d[a])); }); });
  const lg=svg.append("g").attr("transform",`translate(0,${H-8})`); lg.append("circle").attr("cx",5).attr("cy",-4).attr("r",5).style("fill","var(--cds-chart-muted)"); lg.append("text").attr("x",14).attr("y",0).text("Jan–Jun 2026");
  lg.append("circle").attr("cx",110).attr("cy",-4).attr("r",5).style("fill","var(--color-ok)"); lg.append("text").attr("x",119).attr("y",0).text("Jul–Nov 2026"); });

/* Suggested action cards */
dash.draw("appactions",(el)=>{ const A=dash.data("appactions"); if(!GL.wait(el,A,"the suggested actions")) return; el.replaceChildren();
  if(!A.data.length){ el.textContent="No action needed on these filters: every rule is within its limit."; return; }
  A.data.forEach(a=>{ const c=document.createElement("div"); c.className="card act";
    const h=document.createElement("h3"); h.textContent=a.area;
    const m=document.createElement("div"); m.className="meta"; const p=document.createElement("span"); p.className="pill "+(a.priority==="High"?"badc":"warnc"); p.textContent=a.priority; m.append(p, document.createTextNode("  Decides: "+a.decides+" · Brings the fix: "+a.owner));
    const s=document.createElement("p"); s.className="sig"; s.textContent=a.signal;
    const ac=document.createElement("p"); const b=document.createElement("b"); b.textContent="Action: "; ac.append(b, document.createTextNode(a.action));
    const t=document.createElement("p"); t.className="tools"; const tb=document.createElement("b"); tb.textContent="Tools: "; t.append(tb, document.createTextNode(a.tools));
    c.append(h,m,s,ac,t); el.appendChild(c); }); });

/* Benchmarks: where the lender sits against illustrative peer quartiles, plus the "note for your CRO" button. */
dash.calc("peerbench", {inputs:["health","appkpi","bench"], title:"Peer benchmark", description:"Each measure against the illustrative peer 25th, 50th and 75th percentiles, with the quartile it falls in.",
fn:(health, appkpi, bench)=>{
  const v={}; health.forEach(h=>{ v[h.key]=h.value; }); appkpi.forEach(a=>{ if(v[a.metric]==null) v[a.metric]=a.value; });
  return bench.filter(b=>v[b.key]!=null).map(b=>{ const x=v[b.key], hi=b.better==="higher";
    const q = hi ? (x>=b.high?1:x>=b.median?2:x>=b.low?3:4) : (x<=b.low?1:x<=b.median?2:x<=b.high?3:4);
    return {key:b.key, label:b.label, unit:b.unit, better:b.better, value:Math.round(x*100)/100, low:b.low, median:b.median, high:b.high, quartile:q,
      standing:["","Top quartile","Above median","Below median","Bottom quartile"][q]}; });
}});

/* Peer pinball: each measure on a track from worst to best peer; our dot drops in and settles where we stand */
dash.draw("pinball",{
  mount(el){ return {raf:null}; },
  update(el,st){
    const B=dash.data("peerbench"); if(!GL.wait(el,B,"the benchmark")) return; const rows=B.data; if(!rows.length){ el.textContent="—"; return; }
    const W=Math.max(300,el.clientWidth), nar=W<560, rh=nar?52:38, lw=nar?0:Math.min(220,W*.36), mg={t:26,r:nar?10:18,b:10,l:nar?6:lw}, H=mg.t+mg.b+rh*rows.length;
    const QC=["","var(--safe)","var(--accent)","var(--amber)","var(--risk)"];
    el.replaceChildren();
    const svg=d3.select(el).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label","Peer benchmark: each measure placed between the weakest and strongest peers, with our position marked");
    // a common track: 0 = 25 points below the weak quartile edge, 1 = beyond the strong quartile edge
    const pos=(r,x)=>{ const hi=r.better==="higher"; const lo=hi?r.low:r.high, md=r.median, up=hi?r.high:r.low;
      const span=Math.abs(up-lo)||1; const t=hi?(x-lo)/(up-lo):(lo-x)/(lo-up); return Math.max(-.35,Math.min(1.35,t)); };
    const x=d3.scaleLinear().domain([-.35,1.35]).range([mg.l,W-mg.r]);
    svg.append("text").attr("x",x(-.35)).attr("y",12).style("font-size","11px").text(nar?"← weaker":"← weaker than peers");
    svg.append("text").attr("x",x(1.35)).attr("y",12).attr("text-anchor","end").style("font-size","11px").text(nar?"stronger →":"stronger than peers →");
    const first=!GL.played.pin&&GL.motionOK(); GL.played.pin=true; const tip=GL.tip(el);
    rows.forEach((r,i)=>{ const y=mg.t+i*rh+(nar?rh-14:rh/2); const mdPos=pos(r,r.median);
      if(nar) svg.append("text").attr("class","strong").attr("x",0).attr("y",y-20).style("font-size","12px").text(r.label);
      else svg.append("text").attr("class","strong").attr("x",mg.l-10).attr("y",y).attr("dy","0.35em").attr("text-anchor","end").style("font-size","12px").text(r.label);
      svg.append("line").attr("x1",x(-.35)).attr("x2",x(1.35)).attr("y1",y).attr("y2",y).style("stroke","var(--line)").attr("stroke-width",6).attr("stroke-linecap","round");
      svg.append("line").attr("x1",x(0)).attr("x2",x(1)).attr("y1",y).attr("y2",y).style("stroke","var(--accent)").attr("stroke-opacity",.28).attr("stroke-width",10).attr("stroke-linecap","round");
      svg.append("line").attr("x1",x(mdPos)).attr("x2",x(mdPos)).attr("y1",y-8).attr("y2",y+8).style("stroke","var(--ink)").attr("stroke-opacity",.6).attr("stroke-width",2);
      const p=pos(r,r.value);
      const dot=svg.append("circle").attr("cx",x(p)).attr("cy",first?-10:y).attr("r",7).style("fill",QC[r.quartile]).style("stroke","var(--bg)").attr("stroke-width",2).style("filter","drop-shadow(0 0 6px "+QC[r.quartile]+")");
      if(first) dot.transition().duration(900).delay(i*110).ease(d3.easeBounceOut).attr("cy",y);
      const vt=(r.unit==="bps"?GL.f0(r.value)+" bps":r.unit==="h"?r.value.toFixed(1)+" h":r.value.toFixed(r.value<10?2:1)+"%");
      svg.append("text").attr("x",nar?W-mg.r:Math.min(W-mg.r,x(p)+12)).attr("y",nar?y-20:y-9).attr("text-anchor",nar||x(p)+130>W?"end":"start").style("font-size","11px").style("fill",QC[r.quartile]).text(vt+" · "+r.standing);
      const hit=svg.append("rect").attr("x",mg.l).attr("y",y-rh/2).attr("width",W-mg.l-mg.r).attr("height",rh).attr("fill","transparent");
      hit.on("pointermove",(ev)=>{ const [px,py]=d3.pointer(ev,el); const f=(v)=>r.unit==="bps"?GL.f0(v)+" bps":r.unit==="h"?v+" h":v+"%";
        tip.show([r.label, "Us: "+vt+" · "+r.standing, "Peers: 25th "+f(r.low)+" · median "+f(r.median)+" · 75th "+f(r.high), (r.better==="higher"?"Higher":"Lower")+" is better"], px, py); }).on("pointerleave",()=>tip.hide());
    });
  },
  unmount(){}
});

/* quartile chip on each KPI tile that has a peer benchmark */
dash.draw("bench-chip",(el)=>{ const B=dash.data("peerbench"); el.replaceChildren(); if(B.status!=="ok"||!B.data) return; const r=B.data.find(b=>b.key===el.dataset.k); if(!r) return;
  const s=document.createElement("span"); s.className="glc-q q"+r.quartile; s.textContent=r.standing; s.title=r.standing+" against illustrative peers"; el.appendChild(s); });

/* "Draft a note for your CRO": the site's maker-checker AI note, fed with this page's numbers only */
(function(){ function go(){ const holder=document.getElementById("glc-note"); if(!holder||!window.AkNote) return;
  window.AkNote.mount(holder,{tool:"lending-command-centre", facts:function(){ const o={}; const p=dash.params();
    o.filters=[p.region||"all regions",p.product||"all products",p.segment||"all segments"].join(", "); o.currency=GL.cur().code+" "+GL.cur().unit;
    const H=dash.data("health"), HS=dash.data("healthscore"), K=dash.data("kpis"), A=dash.data("appkpi"), B=dash.data("peerbench"), W=dash.data("watch");
    if(HS.status==="ok") o.health_score=HS.data;
    if(H.status==="ok") H.data.forEach(h=>{ o[h.key]=h.value; o[h.key+"_status"]=h.status; });
    if(K.status==="ok") K.data.forEach(k=>{ o["latest_"+k.metric]=k.value; o["change_"+k.metric]=k.change; });
    if(A.status==="ok") A.data.forEach(a=>{ o[a.metric]=a.value; });
    if(B.status==="ok") B.data.forEach(b=>{ o["peer_"+b.key]=b.standing; });
    if(W.status==="ok") W.data.slice(0,5).forEach((w,i)=>{ o["risk_market_"+(i+1)]=w.country+" "+w.dpd30_pct+"% 30+ DPD, "+w.signal; });
    o.data="synthetic dataset created for an illustrative lender: 1,000,000 applications, 30 markets"; return o; }}); }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",()=>setTimeout(go,50)); else setTimeout(go,50); })();

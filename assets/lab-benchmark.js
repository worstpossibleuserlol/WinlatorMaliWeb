(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  if (!$("lab-benchmark-recorder")) return;
  const KEY = "winlator-mali-lab-benchmark-sessions-v1";
  let saved = [];
  let current = null;
  const clean = (value,max) => String(value == null ? "" : value).slice(0,max).trim();
  const metric = (value) => Number.isFinite(value) ? value.toFixed(2) : "—";
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "[]");
      saved = Array.isArray(data) ? data.filter((item) => item && Array.isArray(item.samples) && item.stats && Number.isFinite(item.stats.mean)).slice(0,50) : [];
    } catch { saved = []; }
  }
  function persist() {
    try { localStorage.setItem(KEY,JSON.stringify(saved.slice(0,50))); return true; }
    catch { return false; }
  }
  function download(name,content,type) {
    try {
      const blob = new Blob([content],{type:type || "text/plain;charset=utf-8"});
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href=url; link.download=name; document.body.append(link); link.click(); link.remove();
      URL.revokeObjectURL(url); return true;
    } catch { return false; }
  }
  function statsFor(samples) {
    const sorted=[...samples].sort((a,b)=>a-b);
    const mean=samples.reduce((sum,v)=>sum+v,0)/samples.length;
    const median=sorted.length%2 ? sorted[(sorted.length-1)/2] : (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
    const variance=samples.reduce((sum,v)=>sum+Math.pow(v-mean,2),0)/samples.length;
    return {min:sorted[0],max:sorted[sorted.length-1],mean,median,range:sorted[sorted.length-1]-sorted[0],stddev:Math.sqrt(variance),below30:samples.filter(v=>v<30).length,below60:samples.filter(v=>v<60).length};
  }
  function renderSummary(record) {
    const box=$("lab-bench-summary"); box.replaceChildren();
    const heading=document.createElement("strong"); heading.className="lab-bench-summary-title";
    heading.textContent="Calculated from "+record.samples.length+" entered samples";
    const grid=document.createElement("dl"); grid.className="lab-bench-metrics";
    [["Average FPS",metric(record.stats.mean)],["Median FPS",metric(record.stats.median)],["Lowest FPS",metric(record.stats.min)],["Highest FPS",metric(record.stats.max)],["Range",metric(record.stats.range)],["Standard deviation",metric(record.stats.stddev)],["Below 30 FPS",record.stats.below30+" / "+record.samples.length],["Below 60 FPS",record.stats.below60+" / "+record.samples.length]].forEach(([label,value])=>{
      const item=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=label; dd.textContent=value; item.append(dt,dd); grid.append(item);
    });
    box.append(heading,grid); box.hidden=false;
  }
  function renderHistory() {
    const list=$("lab-bench-history"),select=$("lab-bench-baseline");
    list.replaceChildren(); select.replaceChildren();
    const emptyOption=document.createElement("option"); emptyOption.value=""; emptyOption.textContent="Select a saved session"; select.append(emptyOption);
    if (!saved.length) {
      const empty=document.createElement("p"); empty.className="lab-engineering-status"; empty.textContent="No saved performance sessions yet."; list.append(empty); return;
    }
    saved.forEach((record)=>{
      const option=document.createElement("option"); option.value=String(record.id);
      option.textContent=(record.app || "Unnamed test")+" · "+new Date(record.createdAt).toLocaleString(); select.append(option);
      const card=document.createElement("article"); card.className="lab-bench-record";
      const top=document.createElement("div"); top.className="lab-bench-record-top";
      const title=document.createElement("strong"),date=document.createElement("span");
      title.textContent=record.app || "Unnamed test"; date.textContent=new Date(record.createdAt).toLocaleString(); top.append(title,date);
      const details=document.createElement("p");
      details.textContent=[record.device || "Device not recorded",record.config || "Configuration not recorded",record.samples.length+" samples · average "+metric(record.stats.mean)+" FPS"].join(" · ");
      const actions=document.createElement("div"); actions.className="lab-engineering-actions";
      const use=document.createElement("button"); use.type="button"; use.className="lab-tool-button lab-tool-button-quiet"; use.textContent="Use as baseline";
      use.addEventListener("click",()=>{select.value=String(record.id);$("lab-bench-comparison").textContent="Baseline selected. Analyze a current sample set, then compare.";});
      const remove=document.createElement("button"); remove.type="button"; remove.className="lab-tool-button lab-tool-button-quiet"; remove.textContent="Delete";
      remove.addEventListener("click",()=>{
        saved=saved.filter(item=>String(item.id)!==String(record.id)); const ok=persist(); renderHistory();
        $("lab-bench-status").textContent=ok?"Saved session deleted.":"Storage unavailable; the deletion may not persist.";
      });
      actions.append(use,remove); card.append(top,details,actions); list.append(card);
    });
  }
  $("lab-bench-analyze").addEventListener("click",()=>{
    const source=clean($("lab-bench-samples").value,12000);
    if (!source) { $("lab-bench-status").textContent="Enter FPS samples first."; return; }
    const tokens=source.split(/[,\s;]+/).filter(Boolean);
    const samples=tokens.map(Number);
    if (tokens.length>2000 || samples.some(v=>!Number.isFinite(v)||v<=0||v>1000)) {
      $("lab-bench-status").textContent="Enter up to 2,000 valid FPS samples. Every value must be greater than 0 and no higher than 1,000."; return;
    }
    const duration=Number($("lab-bench-duration").value);
    if (!Number.isFinite(duration)||duration<1||duration>3600) { $("lab-bench-status").textContent="Duration must be between 1 and 3,600 seconds."; return; }
    current={app:clean($("lab-bench-app").value,100),device:clean($("lab-bench-device").value,140),config:clean($("lab-bench-config").value,180),duration,samples,stats:statsFor(samples),createdAt:new Date().toISOString()};
    renderSummary(current);
    $("lab-bench-report").textContent=[
      "# Winlator Mali FPS session record","",
      "- Application: "+(current.app||"Not recorded"),
      "- Device: "+(current.device||"Not recorded"),
      "- Configuration: "+(current.config||"Not recorded"),
      "- Duration: "+duration+" seconds",
      "- Samples: "+samples.length,
      "- Recorded: "+current.createdAt,"",
      "## Statistics",
      "- Average FPS: "+metric(current.stats.mean),
      "- Median FPS: "+metric(current.stats.median),
      "- Lowest / highest FPS: "+metric(current.stats.min)+" / "+metric(current.stats.max),
      "- Range: "+metric(current.stats.range),
      "- Standard deviation: "+metric(current.stats.stddev),
      "- Samples below 30 FPS: "+current.stats.below30,
      "- Samples below 60 FPS: "+current.stats.below60,"",
      "## Samples",samples.join(", "),"",
      "These are user-entered samples. This tool does not measure FPS or validate the sampling method."
    ].join("\n");
    $("lab-bench-report").hidden=false; $("lab-bench-save").disabled=false;
    $("lab-bench-status").textContent="Analysis complete. Save the session to compare it later.";
  });
  $("lab-bench-save").addEventListener("click",()=>{
    if (!current) { $("lab-bench-status").textContent="Analyze samples before saving."; return; }
    saved=[{...current,id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8)},...saved].slice(0,50);
    const ok=persist(); renderHistory();
    $("lab-bench-status").textContent=ok?"Session saved in this browser.":"Could not save. Exporting requires a saved record, so copy the report before leaving.";
  });
  $("lab-bench-compare").addEventListener("click",()=>{
    if (!current) { $("lab-bench-comparison").textContent="Analyze the current sample set first."; return; }
    const baseline=saved.find(item=>String(item.id)===$("lab-bench-baseline").value);
    if (!baseline) { $("lab-bench-comparison").textContent="Choose a saved baseline session."; return; }
    const delta=current.stats.mean-baseline.stats.mean;
    $("lab-bench-comparison").textContent="Average difference: "+(delta>0?"+":"")+metric(delta)+" FPS versus "+(baseline.app||"the saved session")+". Compare only similar scenes, settings and sampling intervals.";
  });
  $("lab-bench-export").addEventListener("click",()=>{
    if (!saved.length) { $("lab-bench-status").textContent="Save a session before exporting CSV."; return; }
    const rows=[["Application","Device","Configuration","Duration seconds","Sample count","Average FPS","Median FPS","Minimum FPS","Maximum FPS","Range","Std dev","Below 30","Below 60","Created at","Samples"].join(",")];
    saved.forEach(record=>rows.push([record.app,record.device,record.config,record.duration,record.samples.length,metric(record.stats.mean),metric(record.stats.median),metric(record.stats.min),metric(record.stats.max),metric(record.stats.range),metric(record.stats.stddev),record.stats.below30,record.stats.below60,record.createdAt,record.samples.join("|")].map(v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"').join(",")));
    $("lab-bench-status").textContent=download("winlator-mali-benchmark-sessions.csv",rows.join("\n"),"text/csv;charset=utf-8")?"CSV export prepared.":"Could not create the CSV download.";
  });
  load(); renderHistory();
})();
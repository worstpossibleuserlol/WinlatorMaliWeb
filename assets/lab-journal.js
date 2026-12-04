(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  if (!$("lab-change-journal")) return;
  const KEY="winlator-mali-lab-change-journal-v1";
  let records=[];
  const clean=(value,max)=>String(value==null?"":value).slice(0,max).trim();
  function save() {
    try { localStorage.setItem(KEY,JSON.stringify(records.slice(0,100))); return true; }
    catch { return false; }
  }
  function csv(value) { return '"'+String(value==null?"":value).replace(/"/g,'""')+'"'; }
  function download(name,content,type) {
    try {
      const url=URL.createObjectURL(new Blob([content],{type:type||"text/plain;charset=utf-8"}));
      const link=document.createElement("a"); link.href=url; link.download=name; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url); return true;
    } catch { return false; }
  }
  function render() {
    const list=$("lab-journal-history"); list.replaceChildren();
    const query=clean($("lab-journal-search").value,120).toLowerCase();
    const visible=records.filter(entry=>[entry.area,entry.setting,entry.before,entry.after,entry.result,entry.notes].join(" ").toLowerCase().includes(query));
    if (!visible.length) {
      const empty=document.createElement("p"); empty.className="lab-engineering-status";
      empty.textContent=records.length?"No entries match this search.":"No configuration changes recorded yet."; list.append(empty); return;
    }
    visible.forEach(entry=>{
      const card=document.createElement("article"); card.className="lab-journal-entry";
      const top=document.createElement("div"); top.className="lab-bench-record-top";
      const title=document.createElement("strong"),date=document.createElement("span");
      title.textContent=entry.setting; date.textContent=new Date(entry.createdAt).toLocaleString(); top.append(title,date);
      const meta=document.createElement("p"); meta.className="lab-journal-meta";
      meta.textContent=entry.area+" · "+(entry.before||"Previous value not recorded")+" → "+(entry.after||"New value not recorded")+" · "+entry.result;
      const notes=document.createElement("p"); notes.textContent=entry.notes||"No notes recorded.";
      const remove=document.createElement("button"); remove.type="button"; remove.className="lab-tool-button lab-tool-button-quiet"; remove.textContent="Delete entry";
      remove.addEventListener("click",()=>{records=records.filter(item=>item.id!==entry.id);const ok=save();render();$("lab-journal-status").textContent=ok?"Entry deleted.":"Storage unavailable; deletion may not persist.";});
      card.append(top,meta,notes,remove); list.append(card);
    });
  }
  $("lab-journal-add").addEventListener("click",()=>{
    const setting=clean($("lab-journal-setting").value,120);
    if (!setting) { $("lab-journal-status").textContent="Name the setting you changed first."; return; }
    records=[{
      id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),
      createdAt:new Date().toISOString(),area:$("lab-journal-area").value,setting,
      before:clean($("lab-journal-before").value,160),after:clean($("lab-journal-after").value,160),
      result:$("lab-journal-result").value,notes:clean($("lab-journal-notes").value,1200)
    },...records].slice(0,100);
    const ok=save(); render();
    $("lab-journal-status").textContent=ok?"Journal entry saved in this browser.":"Could not save to browser storage.";
    $("lab-journal-setting").value=""; $("lab-journal-before").value=""; $("lab-journal-after").value=""; $("lab-journal-notes").value="";
  });
  $("lab-journal-search").addEventListener("input",render);
  $("lab-journal-export").addEventListener("click",()=>{
    if (!records.length) { $("lab-journal-status").textContent="There are no entries to export."; return; }
    const lines=["# Winlator Mali configuration change journal","","- Exported: "+new Date().toISOString(),"- Entries: "+records.length];
    records.forEach((entry,index)=>lines.push("","## "+(index+1)+". "+entry.setting,"- Date: "+entry.createdAt,"- Area: "+entry.area,"- Previous: "+(entry.before||"Not recorded"),"- New: "+(entry.after||"Not recorded"),"- Result: "+entry.result,"- Notes: "+(entry.notes||"None")));
    lines.push("","This journal stores observations entered by the user; it is not an automated compatibility test.");
    $("lab-journal-status").textContent=download("winlator-mali-change-journal.md",lines.join("\n"))?"Markdown export prepared.":"Could not create the download.";
  });
  $("lab-journal-csv").addEventListener("click",()=>{
    if (!records.length) { $("lab-journal-status").textContent="There are no entries to export."; return; }
    const rows=[["Date","Area","Setting","Previous value","New value","Result","Notes"].join(",")];
    records.forEach(e=>rows.push([e.createdAt,e.area,e.setting,e.before,e.after,e.result,e.notes].map(csv).join(",")));
    $("lab-journal-status").textContent=download("winlator-mali-change-journal.csv",rows.join("\n"),"text/csv;charset=utf-8")?"CSV export prepared.":"Could not create the download.";
  });
  try {
    const data=JSON.parse(localStorage.getItem(KEY)||"[]");
    if (Array.isArray(data)) records=data.filter(e=>e&&typeof e==="object"&&typeof e.setting==="string").slice(0,100);
  } catch { records=[]; }
  render();
})();
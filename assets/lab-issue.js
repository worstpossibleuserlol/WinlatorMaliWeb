(() => {
  "use strict";
  const $=(id)=>document.getElementById(id);
  if (!$("lab-issue-builder")) return;
  let report="";
  const clean=(value,max)=>String(value==null?"":value).slice(0,max).trim();
  function download(name,content) {
    try {
      const url=URL.createObjectURL(new Blob([content],{type:"text/markdown;charset=utf-8"}));
      const link=document.createElement("a"); link.href=url; link.download=name; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url); return true;
    } catch { return false; }
  }
  function buildIssueReport() {
    const title=clean($("lab-issue-title").value,140),actual=clean($("lab-issue-actual").value,1600);
    if (!title||!actual) { $("lab-issue-status").textContent="Add a short title and describe the actual behavior first."; return; }
    let log=clean($("lab-issue-log").value,8000);
    if ($("lab-issue-redact").checked) {
      log=log.replace(/\/(?:data\/(?:user|data)\/\d+|storage\/emulated\/\d+|sdcard)\/[^\s"'<>]*/gi,"/[PRIVATE_ANDROID_PATH]");
    }
    const fields=[
      ["Device / SoC / GPU",clean($("lab-issue-device").value,180)],
      ["Application and version",clean($("lab-issue-app").value,180)],
      ["Winlator build / Android version",clean($("lab-issue-build").value,180)],
      ["Runtime / graphics stack",clean($("lab-issue-runtime").value,240)],
      ["Frequency",$("lab-issue-frequency").value]
    ];
    const fence=String.fromCharCode(96).repeat(3);
    report=[
      "# "+title,"",
      ...fields.map(([label,value])=>"- **"+label+":** "+(value||"Not provided")),
      "","## Expected behavior",clean($("lab-issue-expected").value,1200)||"Not provided",
      "","## Actual behavior",actual,
      "","## Steps to reproduce",clean($("lab-issue-steps").value,2400)||"Not provided",
      "","## Relevant log excerpt",log?fence+"text\n"+log+"\n"+fence:"Not provided",
      "","## Reporter checklist",
      "- [ ] I removed passwords, tokens, account identifiers and private information.",
      "- [ ] I included exact app, device and runtime versions where available.",
      "- [ ] I checked whether the issue also occurs with a clean baseline.",
      "","<!-- Review this draft before posting. It has not been submitted automatically. -->"
    ].join("\n");
    $("lab-issue-report").value=report; $("lab-issue-report").hidden=false;
    $("lab-issue-copy").disabled=false; $("lab-issue-download").disabled=false;
    $("lab-issue-status").textContent="Report generated locally. Review it and remove any remaining private information before sharing.";
  }
  $("lab-issue-generate").addEventListener("click",buildIssueReport);
  $("lab-issue-copy").addEventListener("click",async()=>{
    if (!report) return;
    try { await navigator.clipboard.writeText(report); $("lab-issue-status").textContent="Issue report copied."; }
    catch { $("lab-issue-status").textContent="Clipboard blocked. Select the report text to copy it."; }
  });
  $("lab-issue-download").addEventListener("click",()=>{
    if (report) $("lab-issue-status").textContent=download("winlator-mali-issue-report.md",report)?"Markdown report prepared.":"Could not create the download.";
  });
})();
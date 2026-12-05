(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const ids = [
    "lab-stack-app","lab-stack-windows","lab-stack-architecture","lab-stack-api","lab-stack-wrapper",
    "lab-stack-cpu","lab-stack-driver","lab-stack-device","lab-stack-notes","lab-stack-output",
    "lab-stack-findings","lab-stack-report","lab-stack-status"
  ];
  if (ids.some((id) => !$(id))) return;

  const STORE = {
    profiles: "winlator-mali-lab-stack-profiles-v1",
    runbook: "winlator-mali-lab-test-run-v1",
    lastPlan: "winlator-mali-lab-last-stack-plan-v1"
  };
  const MAX_PROFILES = 20;
  const clean = (v, max = 1000) => String(v == null ? "" : v).slice(0, max).trim();
  let profiles = [];
  let planText = "";
  let logText = "";

  function stackFields() {
    return {
      app: clean($("lab-stack-app").value, 100),
      windows: $("lab-stack-windows").value,
      architecture: $("lab-stack-architecture").value,
      api: $("lab-stack-api").value,
      wrapper: $("lab-stack-wrapper").value,
      cpu: $("lab-stack-cpu").value,
      driver: $("lab-stack-driver").value,
      device: clean($("lab-stack-device").value, 140),
      notes: clean($("lab-stack-notes").value, 1000)
    };
  }

  function applyFields(fields) {
    const map = {
      app: "lab-stack-app", windows: "lab-stack-windows", architecture: "lab-stack-architecture",
      api: "lab-stack-api", wrapper: "lab-stack-wrapper", cpu: "lab-stack-cpu",
      driver: "lab-stack-driver", device: "lab-stack-device", notes: "lab-stack-notes"
    };
    Object.entries(map).forEach(([key,id]) => {
      const node = $(id);
      const value = fields && fields[key] != null ? String(fields[key]) : "";
      if (["app","device","notes"].includes(key)) node.value = clean(value, key === "notes" ? 1000 : key === "device" ? 140 : 100);
      else node.value = [...node.options].some((option) => option.value === value) ? value : node.options[0].value;
    });
  }

  function assess(fields) {
    const notes = [];
    const add = (level,title,detail) => notes.push({level,title,detail});
    const mapping = {
      "Direct3D 7":["D7VK","WineD3D"],
      "Direct3D 8 / 9":["DXVK","WineD3D"],
      "Direct3D 10 / 11":["DXVK","WineD3D"],
      "Direct3D 12":["VKD3D / VKD3D-Proton","WineD3D"],
      "OpenGL":["Host / no wrapper"],
      "Vulkan":["Host / no wrapper"]
    };
    if (mapping[fields.api] && fields.wrapper === "Not selected") {
      add("info","Graphics wrapper not selected","Common paths to investigate for " + fields.api + ": " + mapping[fields.api].join(" or ") + ". Confirm the app's actual API first.");
    } else if (mapping[fields.api] && !mapping[fields.api].includes(fields.wrapper)) {
      add("warning","Review the API / wrapper pairing",fields.api + " is commonly investigated with " + mapping[fields.api].join(" or ") + ". You selected " + fields.wrapper + ". Verify this path against your build documentation.");
    } else if (fields.api === "Not confirmed") {
      add("info","Graphics API is unknown","Identify the application's actual graphics API before switching DXVK, VKD3D, D7VK or WineD3D.");
    } else if (mapping[fields.api]) {
      add("pass","Common graphics pairing selected",fields.wrapper + " is a common path to investigate for " + fields.api + ". This does not prove compatibility.");
    }

    if (fields.architecture === "ARM64EC") {
      add("warning","ARM64EC needs a matching runtime","Support depends on the exact Wine build, translator and application. Record versions and verify the selected build supports ARM64EC.");
    } else if (["Not confirmed","Mixed / installer unknown"].includes(fields.architecture)) {
      add("info","Confirm executable architecture","The installer and the executable it launches may use different architectures. Check the actual game or app executable.");
    } else if (fields.architecture === "ARM64" && fields.cpu === "Box64") {
      add("warning","Review the CPU translator","Box64 targets x86-64 Linux userspace programs. A native ARM64 application generally should not need Box64; confirm what your Winlator build requires.");
    } else if (fields.architecture === "x86-64" && fields.cpu === "Native ARM64 / no translator") {
      add("warning","Check x86-64 translation availability","A native ARM64 path alone does not execute x86-64 instructions. Verify which translator is configured in your exact build.");
    }

    if (fields.driver === "PanVK CSF research path") {
      add("warning","PanVK CSF is a research path","GPU architecture, CSF kernel interface, userspace build, Vulkan extensions and Android integration must match. Keep Android System graphics as a rollback baseline.");
    } else if (fields.driver === "PanVK Job Manager community build") {
      add("info","Verify the PanVK build target","Check the exact Mali GPU generation and matching kernel interface. A community build name is not a compatibility result.");
    } else if (fields.driver === "Android System (baseline)") {
      add("pass","Android System baseline selected","Keep this as the reference configuration before comparing optional drivers or wrappers.");
    }
    if (fields.windows === "Not confirmed") add("info","Windows version not confirmed","Check the application's documented requirements before changing the Wine Windows-version setting.");
    if (!notes.length) add("info","No common mismatch detected","These selections do not trigger a known pairing warning. This planner cannot detect the live device configuration or certify compatibility.");
    return notes;
  }

  function makePlan(fields,notes) {
    return [
      "# Winlator Mali runtime setup plan","",
      "- Generated: " + new Date().toISOString(),
      "- Application / game: " + (fields.app || "Not provided"),
      "- Device / SoC / GPU: " + (fields.device || "Not provided"),
      "- Target Windows version: " + fields.windows,
      "- Application architecture: " + fields.architecture,
      "- Graphics API: " + fields.api,
      "- Graphics translation: " + fields.wrapper,
      "- CPU translation: " + fields.cpu,
      "- Graphics driver: " + fields.driver,"",
      "## Automated consistency notes",
      ...notes.map((n) => "- [" + n.level.toUpperCase() + "] " + n.title + " — " + n.detail),"",
      "## Suggested test order",
      "1. Keep a clean container or a restorable backup.",
      "2. Confirm the executable architecture and app requirements.",
      "3. Start with Android System graphics and required runtime components only.",
      "4. Record exact Wine / Proton and CPU-translator versions.",
      "5. Confirm the app's graphics API before choosing a wrapper.",
      "6. Change one component at a time and keep the last working setup.",
      "7. Test launch, rendering, input, audio, clean exit and repeat launch.",
      "8. Save the first relevant error lines if a test fails.","",
      "## Notes",fields.notes || "No extra notes.","",
      "## Scope",
      "Planning aid only. This does not detect live device settings, install drivers, benchmark performance or guarantee compatibility."
    ].join("\n");
  }

  function renderNotes(notes) {
    const parent = $("lab-stack-findings");
    parent.replaceChildren();
    notes.forEach((note) => {
      const card = document.createElement("article");
      card.className = "lab-stack-finding is-" + note.level;
      const title = document.createElement("strong");
      title.textContent = note.title;
      const detail = document.createElement("p");
      detail.textContent = note.detail;
      card.append(title,detail);
      parent.append(card);
    });
    const warnings = notes.filter((item) => item.level === "warning").length;
    $("lab-stack-assessment").textContent = warnings ? warnings + " ITEM(S) TO REVIEW" : "PLAN GENERATED";
    $("lab-stack-assessment").className = warnings ? "has-warnings" : "is-ready";
  }

  function makeDownload(filename,content,mime = "text/markdown;charset=utf-8") {
    try {
      const url = URL.createObjectURL(new Blob([content],{type:mime}));
      const link = document.createElement("a");
      link.href = url; link.download = filename;
      document.body.append(link); link.click(); link.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch { return false; }
  }

  async function copyText(content) {
    try { await navigator.clipboard.writeText(content); return true; }
    catch {
      const area = document.createElement("textarea");
      area.value = content; area.style.position = "fixed"; area.style.opacity = "0";
      document.body.append(area); area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch {}
      area.remove();
      return ok;
    }
  }

  function generatePlan() {
    const fields = stackFields();
    const notes = assess(fields);
    planText = makePlan(fields,notes);
    $("lab-stack-report").value = planText;
    $("lab-stack-output").hidden = false;
    $("lab-stack-copy").disabled = false;
    $("lab-stack-download").disabled = false;
    renderNotes(notes);
    $("lab-stack-status").textContent = "Plan generated locally. Review the notes before using this configuration.";
    try { localStorage.setItem(STORE.lastPlan,planText); } catch {}
  }

  function persistProfiles() {
    try { localStorage.setItem(STORE.profiles,JSON.stringify(profiles)); return true; }
    catch { return false; }
  }

  function renderProfiles() {
    const parent = $("lab-stack-profile-list");
    parent.replaceChildren();
    if (!profiles.length) {
      const empty = document.createElement("p");
      empty.className = "lab-engineering-status";
      empty.textContent = "No saved setup profiles yet.";
      parent.append(empty); return;
    }
    profiles.forEach((profile) => {
      const row = document.createElement("div");
      row.className = "lab-stack-profile-row";
      const info = document.createElement("div");
      const name = document.createElement("strong"); name.textContent = profile.name;
      const meta = document.createElement("span"); meta.textContent = profile.fields.app || profile.fields.api || "Configuration";
      info.append(name,meta);
      const actions = document.createElement("div"); actions.className = "lab-engineering-actions";
      const load = document.createElement("button"); load.type = "button"; load.className = "lab-tool-button lab-tool-button-quiet"; load.textContent = "Load";
      load.addEventListener("click",() => { applyFields(profile.fields); $("lab-stack-profile-name").value = profile.name; $("lab-stack-status").textContent = "Loaded profile: " + profile.name + ". Generate a plan to refresh its checks."; });
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "lab-tool-button lab-tool-button-quiet"; remove.textContent = "Delete";
      remove.addEventListener("click",() => { profiles = profiles.filter((item) => item.id !== profile.id); const ok = persistProfiles(); renderProfiles(); $("lab-stack-status").textContent = ok ? "Profile deleted from this browser." : "Could not update browser storage."; });
      actions.append(load,remove); row.append(info,actions); parent.append(row);
    });
  }

  try {
    const data = JSON.parse(localStorage.getItem(STORE.profiles) || "[]");
    profiles = Array.isArray(data) ? data.filter((p) => p && typeof p === "object" && p.fields && typeof p.fields === "object").slice(0,MAX_PROFILES).map((p) => ({
      id: clean(p.id,80) || String(Date.now()),
      name: clean(p.name,40) || "Untitled setup",
      fields: p.fields
    })) : [];
  } catch { profiles = []; }
  renderProfiles();

  $("lab-stack-generate").addEventListener("click",generatePlan);
  $("lab-stack-copy").addEventListener("click",async () => {
    if (planText) $("lab-stack-status").textContent = await copyText(planText) ? "Setup plan copied." : "Clipboard blocked. Select the report text to copy it.";
  });
  $("lab-stack-download").addEventListener("click",() => {
    if (planText) $("lab-stack-status").textContent = makeDownload("winlator-mali-runtime-plan.md",planText) ? "Setup plan download prepared." : "Could not create the download.";
  });
  $("lab-stack-save").addEventListener("click",() => {
    if (profiles.length >= MAX_PROFILES) { $("lab-stack-status").textContent = "Profile limit reached (20). Delete an old profile first."; return; }
    const name = clean($("lab-stack-profile-name").value,40).replace(/[<>]/g,"") || "Untitled setup";
    profiles.unshift({id:Date.now()+"-"+Math.random().toString(36).slice(2,8),name,fields:stackFields()});
    const ok = persistProfiles();
    if (!ok) profiles.shift();
    renderProfiles();
    $("lab-stack-status").textContent = ok ? "Saved “"+name+"” in this browser." : "Browser storage is unavailable. Profile was not saved.";
  });
  $("lab-stack-export").addEventListener("click",() => {
    if (!profiles.length) { $("lab-stack-status").textContent = "No profiles to export."; return; }
    const backup = {format:"winlator-mali-lab-stack-profiles",version:1,exportedAt:new Date().toISOString(),profiles};
    $("lab-stack-status").textContent = makeDownload("winlator-mali-stack-profiles.json",JSON.stringify(backup,null,2),"application/json;charset=utf-8") ? "Profile backup prepared." : "Could not create the backup.";
  });
  $("lab-stack-import-file").addEventListener("change",async (event) => {
    const file = event.target.files && event.target.files[0]; if (!file) return;
    try {
      if (file.size > 1024*1024) throw new Error("Backup is larger than 1 MiB.");
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : parsed.profiles;
      if (!Array.isArray(incoming)) throw new Error("No profile list found.");
      const valid = incoming.filter((p) => p && typeof p === "object" && p.fields && typeof p.fields === "object").map((p) => ({
        id:clean(p.id,80)||String(Date.now())+"-"+Math.random().toString(36).slice(2,7),
        name:clean(p.name,40).replace(/[<>]/g,"")||"Untitled setup",
        fields:p.fields
      }));
      const merged = new Map(profiles.map((p) => [p.id,p]));
      valid.forEach((p) => merged.set(p.id,p));
      profiles = [...merged.values()].slice(0,MAX_PROFILES);
      const ok = persistProfiles(); renderProfiles();
      $("lab-stack-status").textContent = "Imported "+valid.length+" profile(s)"+(ok?".":", but browser storage could not be updated.");
    } catch(error) { $("lab-stack-status").textContent = "Import failed: "+error.message; }
    finally { event.target.value = ""; }
  });

  // Recognized log patterns are diagnostic clues, never proof of root cause.
  const signatures = [
    ["Windows DLL dependency","Wine / Windows libraries",/err:module:import_dll|dll not found|failed to load.*\.dll|c0000135/i,"Record the exact DLL name; check documented app dependencies in a separate test prefix."],
    ["Wine core initialization","Wine startup",/wine: could not load kernel32\.dll|failed to initialize wine|wine server.*failed/i,"Check Wine build and prefix architecture; try a clean test prefix with the same Wine version."],
    ["Executable architecture mismatch","Executable / CPU translation",/c000007b|bad exe format|wrong elf class|exec format error|invalid elf/i,"Confirm the actual executable architecture and which translator supports it in this Winlator build."],
    ["Box64 or dynamic-recompiler failure","CPU translation",/box64.{0,100}(segfault|sigsegv|fatal|crash|error)|dynarec.{0,80}(failed|error|fatal)|segmentation fault/i,"Inspect the first Box64 error before the crash; record Box64 build and repeat with a known-good baseline."],
    ["Vulkan initialization","GPU driver / Vulkan",/VK_ERROR_INITIALIZATION_FAILED|vulkan.{0,100}(no device|not found|failed|not available|no driver)|failed to create vulkan instance/i,"Check Vulkan device and extensions; compare against Android System graphics and record the driver build."],
    ["DXVK initialization","Direct3D 8–11 translation",/dxvk.{0,120}(error|failed|unsupported|no vulkan)|failed to create dxgi factory|dxgi.{0,100}(error|failed)/i,"Check app API and DXVK build; verify Vulkan requirements and compare with WineD3D in a copied prefix."],
    ["VKD3D / Direct3D 12 path","Direct3D 12 translation",/vkd3d.{0,120}(error|failed|unsupported|not supported)|d3d12.{0,100}(error|failed|unsupported)/i,"Confirm Direct3D 12 is actually used and check VKD3D build plus required Vulkan capabilities."],
    ["Storage permission","Android storage / access",/permission denied|EACCES|access is denied|operation not permitted/i,"Check Android storage permission, destination folder and whether the file is readable from the container."],
    ["Storage full","Filesystem",/no space left on device|ENOSPC|disk full|not enough space/i,"Check free internal and destination storage; keep a backup before retrying installs or writes."],
    ["Memory allocation","Memory / application",/out of memory|\bOOM\b|failed to allocate|allocation failed|std::bad_alloc/i,"Repeat the same scene with fewer background apps; record memory pressure and whether the failure repeats at the same point."],
    ["Missing file or incorrect path","Application / filesystem",/no such file or directory|file not found|cannot find the path|path not found/i,"Check exact filename, case, working directory and Windows-drive-to-Android-path mapping."],
    ["Audio backend","Audio",/audio.{0,100}(device|output|failed|error)|ALSA.*(fail|error)|wasapi.*(fail|error)/i,"Record the selected audio backend and first audio error; isolate audio without changing graphics settings."],
    ["Graphics device lost","GPU / graphics context",/device lost|device removed|device hung|VK_ERROR_DEVICE_LOST|context lost/i,"Record the scene and graphics API; compare with Android System graphics and note any GPU reset."],
    ["Wine process exception","Wine / application",/unhandled exception|page fault|invalid address|c0000005|wine:.*(crash|fatal)/i,"Capture the first exception and module name; reproduce in a clean prefix before changing several components."],
    ["Mali / PanVK driver reference","Mali / Mesa driver",/panvk|panfrost|pan\.csf|mali.*(ioctl|firmware|gpu fault)/i,"Record exact GPU model and whether the build targets Job Manager or CSF; keep Android System graphics available."]
  ];
  function analyzeLog() {
    const source = clean($("lab-log-input").value,16000);
    const box = $("lab-log-results");
    box.replaceChildren();
    if (!source) { $("lab-log-status").textContent = "Paste a relevant log excerpt first."; box.hidden = true; return; }
    const lines = source.split(/\r?\n/);
    const matches = signatures.filter((sig) => sig[2].test(source));
    const report = ["# Winlator Mali local log triage","", "- Generated: "+new Date().toISOString(),"- Characters scanned: "+source.length,"- Recognized patterns: "+matches.length,"","## Findings"];
    if (!matches.length) {
      report.push("- No known pattern matched. This does not mean the log is clean.","- Inspect the earliest error before the final process exit. Record app, build, runtime versions and device.");
      const card = document.createElement("article"); card.className = "lab-stack-finding is-info";
      const title = document.createElement("strong"); title.textContent = "No known signature found";
      const detail = document.createElement("p"); detail.textContent = "Try a shorter excerpt starting at the first warning or error. The analyzer recognizes common patterns only.";
      card.append(title,detail); box.append(card);
    } else {
      matches.forEach((sig) => {
        const sample = lines.find((line) => sig[2].test(line)) || "";
        const card = document.createElement("article"); card.className = "lab-stack-finding is-warning";
        const title = document.createElement("strong"); title.textContent = sig[0]+" · "+sig[1];
        const detail = document.createElement("p"); detail.textContent = sig[3];
        const excerpt = document.createElement("code"); excerpt.className = "lab-log-excerpt"; excerpt.textContent = sample.slice(0,260);
        const action = document.createElement("p"); action.className = "lab-log-action"; action.textContent = "Next checks: "+sig[4];
        card.append(title,detail,excerpt,action); box.append(card);
        report.push("","### "+sig[0],"- Layer: "+sig[1],"- Clue: "+sig[3],"- Matching line: "+sample,"- Next checks: "+sig[4]);
      });
    }
    report.push("","## Scope","Pattern matching is a triage aid, not a root-cause diagnosis. A later error may be a symptom of an earlier failure. Verify and reproduce one change at a time.");
    logText = report.join("\n");
    $("lab-log-report").value = logText;
    $("lab-log-report").hidden = false;
    box.hidden = false;
    $("lab-log-copy").disabled = false;
    $("lab-log-download").disabled = false;
    $("lab-log-status").textContent = matches.length ? "Found "+matches.length+" recognized pattern(s). Multiple causes can overlap." : "No known pattern matched. Review the report's suggested next steps.";
  }
  $("lab-log-analyze").addEventListener("click",analyzeLog);
  $("lab-log-clear").addEventListener("click",() => {
    $("lab-log-input").value = ""; $("lab-log-results").replaceChildren(); $("lab-log-results").hidden = true;
    $("lab-log-report").value = ""; $("lab-log-report").hidden = true;
    $("lab-log-copy").disabled = true; $("lab-log-download").disabled = true;
    logText = ""; $("lab-log-status").textContent = "Log cleared from this page.";
  });
  $("lab-log-copy").addEventListener("click",async () => {
    if (logText) $("lab-log-status").textContent = await copyText(logText) ? "Triage report copied." : "Clipboard blocked. Select the report text to copy it.";
  });
  $("lab-log-download").addEventListener("click",() => {
    if (logText) $("lab-log-status").textContent = makeDownload("winlator-mali-log-triage.md",logText) ? "Triage report download prepared." : "Could not create the download.";
  });

  // A persistent ten-step checklist for repeatable testing.
  const steps = [
    "Record device, SoC, GPU, Android version and Winlator build.",
    "Confirm executable architecture and application requirements.",
    "Create a clean test container or keep a restorable backup.",
    "Record Wine / Proton and CPU-translator versions.",
    "Start with Android System graphics as the baseline.",
    "Confirm the app graphics API before selecting a wrapper.",
    "Test a clean launch and note startup behavior.",
    "Check rendering, resolution and visible glitches.",
    "Check keyboard, touch / controller input and audio.",
    "Exit cleanly, relaunch once and record the result."
  ];
  let run = {done:[],notes:""};
  try {
    const stored = JSON.parse(localStorage.getItem(STORE.runbook)||"null");
    if (stored && typeof stored === "object") {
      run.done = Array.isArray(stored.done) ? stored.done.filter((i) => Number.isInteger(i)&&i>=0&&i<steps.length) : [];
      run.notes = clean(stored.notes,2000);
    }
  } catch {}
  function updateRunProgress() {
    const n=run.done.length, pct=Math.round(n/steps.length*100);
    $("lab-checklist-count").textContent=n+" / "+steps.length+" complete";
    $("lab-checklist-percent").textContent=pct+"%";
    $("lab-checklist-bar").style.width=pct+"%";
  }
  function saveRunbook() {
    run.notes=clean($("lab-checklist-notes").value,2000);
    try {
      localStorage.setItem(STORE.runbook,JSON.stringify(run));
      $("lab-checklist-status").textContent="Progress saved in this browser.";
      return true;
    } catch {
      $("lab-checklist-status").textContent="Browser storage is unavailable. Export the run report to keep a copy.";
      return false;
    }
  }
  function renderRunbook() {
    const parent=$("lab-checklist-items"); parent.replaceChildren();
    steps.forEach((step,index) => {
      const label=document.createElement("label"); label.className="lab-checklist-item";
      const input=document.createElement("input"); input.type="checkbox"; input.checked=run.done.includes(index);
      input.addEventListener("change",() => {
        run.done=input.checked ? [...new Set([...run.done,index])] : run.done.filter((i)=>i!==index);
        updateRunProgress(); saveRunbook();
      });
      const span=document.createElement("span"); span.textContent=step;
      label.append(input,span); parent.append(label);
    });
    $("lab-checklist-notes").value=run.notes; updateRunProgress();
  }
  $("lab-checklist-notes").addEventListener("input",saveRunbook);
  $("lab-checklist-save").addEventListener("click",saveRunbook);
  $("lab-checklist-reset").addEventListener("click",() => {
    if (!window.confirm("Reset the local test checklist and notes?")) return;
    run={done:[],notes:""}; $("lab-checklist-notes").value=""; saveRunbook(); renderRunbook();
    $("lab-checklist-status").textContent="Checklist reset.";
  });
  $("lab-checklist-export").addEventListener("click",() => {
    const done=new Set(run.done);
    const report=[
      "# Winlator Mali test execution report","",
      "- Exported: "+new Date().toISOString(),
      "- Progress: "+done.size+" / "+steps.length,"",
      "## Checklist",
      ...steps.map((step,i)=>"- ["+(done.has(i)?"x":" ")+"] "+step),
      "","## Notes",run.notes||"No notes recorded.","",
      "## Scope","This report records the checklist state entered by the user. It does not independently verify compatibility or performance."
    ].join("\n");
    $("lab-checklist-status").textContent=makeDownload("winlator-mali-test-run.md",report)?"Run report download prepared.":"Could not create the download.";
  });
  renderRunbook();
})();

// Winlator Lab: searchable phone comparison, backed by the public TechAPI catalogue.
(() => {
  "use strict";
  const root = document.getElementById("lab-phone-comparator");
  if (!root) return;

  const API_ROOT = "https://gettechapi.github.io/TechAPI/v1";
  const SOURCE_REPO_API = "https://api.github.com/repos/GetTechAPI/TechAPI";
  const QUICK_LIST_TARGET = 2238;
  const $ = (id) => document.getElementById(id);
  const loadButton = $("lab-phone-load");
  const compareButton = $("lab-phone-compare");
  const resetButton = $("lab-phone-reset");
  const status = $("lab-phone-status");
  const resultBox = $("lab-phone-results");
  const tableWrap = $("lab-phone-table-wrap");
  const sourceBox = $("lab-phone-sources");
  const countLabel = $("lab-phone-count");

  const pickers = {
    a: {
      input: $("lab-phone-a"),
      results: $("lab-phone-a-results"),
      selected: $("lab-phone-a-selected"),
      chosen: null,
      matches: [],
      activeIndex: -1
    },
    b: {
      input: $("lab-phone-b"),
      results: $("lab-phone-b-results"),
      selected: $("lab-phone-b-selected"),
      chosen: null,
      matches: [],
      activeIndex: -1
    }
  };

  let allPhones = [];
  let phoneBrandDirectories = [];
  const brandPhoneSlugCache = new Map();
  const detailCache = new Map();
  let loaded = false;

  function setStatus(message, state) {
    status.textContent = message;
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
  }

  function pretty(value, suffix) {
    if (value === null || value === undefined || value === "") return "Not listed";
    if (Array.isArray(value)) return value.length ? value.join(", ") : "Not listed";
    return String(value) + (suffix || "");
  }

  function updateCompareButton() {
    const a = pickers.a.chosen;
    const b = pickers.b.chosen;
    compareButton.disabled = !a || !b || a.slug === b.slug;
  }

  function closeSuggestions(picker) {
    picker.results.hidden = true;
    picker.input.setAttribute("aria-expanded", "false");
    picker.input.removeAttribute("aria-activedescendant");
    picker.activeIndex = -1;
  }

  function choosePhone(picker, phone) {
    const displayName = phone.displayName || phone.name;
    picker.chosen = { slug: phone.slug, name: displayName };
    picker.input.value = displayName;
    picker.selected.textContent = "Selected: " + displayName;
    picker.selected.dataset.state = "selected";
    closeSuggestions(picker);
    updateCompareButton();
    const other = picker === pickers.a ? pickers.b.chosen : pickers.a.chosen;
    if (other && other.slug === phone.slug) {
      setStatus("Both slots contain the same phone. Search for a different model in Phone B.", "error");
    } else {
      setStatus(phone.name + " selected. Search for another phone to compare.", "success");
    }
  }

  function scoreMatch(phone, query) {
    const name = String(phone.name || "").toLocaleLowerCase();
    const slug = String(phone.slug || "").replace(/-/g, " ").toLocaleLowerCase();
    if (name === query) return 0;
    if (name.startsWith(query)) return 1;
    if (name.split(/\s+/).some((part) => part.startsWith(query))) return 2;
    if (name.includes(query)) return 3;
    if (slug.includes(query)) return 4;
    return 99;
  }

  function humanizeBrand(slug) {
    return String(slug || "")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function matchingBrandDirectories(query) {
    const normalized = query.trim().toLocaleLowerCase();
    if (normalized.length < 3) return [];
    return phoneBrandDirectories
      .filter((brand) => {
        const slug = String(brand.name || "").toLocaleLowerCase();
        return slug.startsWith(normalized) || normalized.startsWith(slug + " ");
      })
      .sort((left, right) => left.name.length - right.name.length)
      .slice(0, 3);
  }

  async function getBrandPhoneSlugs(brand) {
    if (brandPhoneSlugCache.has(brand.name)) return brandPhoneSlugCache.get(brand.name);
    const request = fetch(
      SOURCE_REPO_API + "/git/trees/" + encodeURIComponent(brand.sha) + "?recursive=1",
      { cache: "force-cache" }
    ).then(async (response) => {
      if (!response.ok) throw new Error("Could not load the " + humanizeBrand(brand.name) + " model index (HTTP " + response.status + ")");
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.tree)) throw new Error("Invalid brand index for " + brand.name);
      const slugs = new Set();
      payload.tree.forEach((entry) => {
        if (entry.type !== "blob" || !String(entry.path || "").endsWith(".json")) return;
        const basename = entry.path.split("/").pop();
        if (basename && basename !== "index.json") slugs.add(basename.slice(0, -5));
      });
      return slugs;
    }).catch((error) => {
      brandPhoneSlugCache.delete(brand.name);
      throw error;
    });
    brandPhoneSlugCache.set(brand.name, request);
    return request;
  }

  function rankPhoneResults(records, query, brandSlug) {
    const normalized = query.trim().toLocaleLowerCase();
    const ranked = [];
    records.forEach((phone) => {
      const score = normalized ? scoreMatch(phone, normalized) : 0;
      if (!normalized || score < 99) {
        const brandName = brandSlug ? humanizeBrand(brandSlug) : "";
        const displayName = brandName && !String(phone.name).toLocaleLowerCase().startsWith(brandName.toLocaleLowerCase())
          ? brandName + " " + phone.name
          : phone.name;
        ranked.push({ phone: { ...phone, displayName }, score });
      }
    });
    ranked.sort((left, right) => left.score - right.score || left.phone.displayName.localeCompare(right.phone.displayName));
    return ranked.slice(0, 14).map((entry) => entry.phone);
  }

  async function searchPhones(query) {
    const normalized = query.trim().toLocaleLowerCase();
    if (normalized.length < 2) return [];

    const matchingBrands = matchingBrandDirectories(normalized);
    if (matchingBrands.length) {
      const brandResults = await Promise.all(matchingBrands.map(async (brand) => {
        const slugs = await getBrandPhoneSlugs(brand);
        const slug = brand.name.toLocaleLowerCase();
        let remainder = normalized;
        if (remainder.startsWith(slug)) remainder = remainder.slice(slug.length).trim();
        const records = allPhones.filter((phone) => slugs.has(phone.slug));
        return rankPhoneResults(records, remainder, brand.name);
      }));
      return brandResults.flat().slice(0, 14);
    }

    return rankPhoneResults(allPhones, normalized, null);
  }

  async function renderSuggestions(picker) {
    const query = picker.input.value.trim();
    const requestId = (picker.searchRequestId || 0) + 1;
    picker.searchRequestId = requestId;
    picker.results.replaceChildren();
    picker.matches = [];
    picker.activeIndex = -1;

    if (!loaded || query.length < 2 || (picker.chosen && query === picker.chosen.name)) {
      closeSuggestions(picker);
      return;
    }

    const loading = document.createElement("p");
    loading.className = "lab-phone-suggestion-empty";
    loading.textContent = "Searching phone models…";
    picker.results.append(loading);
    picker.results.hidden = false;
    picker.input.setAttribute("aria-expanded", "true");

    try {
      picker.matches = await searchPhones(query);
    } catch (error) {
      if (requestId !== picker.searchRequestId) return;
      const failed = document.createElement("p");
      failed.className = "lab-phone-suggestion-empty";
      failed.textContent = "Could not load brand matches. Try searching by the phone model name.";
      picker.results.replaceChildren(failed);
      setStatus(error && error.message ? error.message : "Could not load brand search data.", "error");
      return;
    }

    if (requestId !== picker.searchRequestId || picker.input.value.trim() !== query) return;
    picker.results.replaceChildren();
    if (!picker.matches.length) {
      const empty = document.createElement("p");
      empty.className = "lab-phone-suggestion-empty";
      empty.textContent = "No matching phone models. Try another spelling or search by model name.";
      picker.results.append(empty);
      picker.results.hidden = false;
      picker.input.setAttribute("aria-expanded", "true");
      return;
    }

    picker.matches.forEach((phone, index) => {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "lab-phone-suggestion";
      option.id = "lab-phone-" + (picker === pickers.a ? "a" : "b") + "-option-" + index;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");

      const name = document.createElement("strong");
      name.textContent = phone.displayName || phone.name;
      const slug = document.createElement("span");
      slug.textContent = phone.slug.replace(/-/g, " ");
      option.append(name, slug);
      option.addEventListener("click", () => choosePhone(picker, phone));
      picker.results.append(option);
    });

    picker.results.hidden = false;
    picker.input.setAttribute("aria-expanded", "true");
  }

  function setActiveSuggestion(picker, nextIndex) {
    const buttons = Array.from(picker.results.querySelectorAll(".lab-phone-suggestion"));
    if (!buttons.length) return;
    picker.activeIndex = (nextIndex + buttons.length) % buttons.length;
    buttons.forEach((button, index) => {
      const active = index === picker.activeIndex;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    picker.input.setAttribute("aria-activedescendant", buttons[picker.activeIndex].id);
    buttons[picker.activeIndex].scrollIntoView({ block: "nearest" });
  }

  function bindPicker(picker) {
    picker.input.addEventListener("input", () => {
      if (!loaded) return;
      if (picker.chosen && picker.input.value !== picker.chosen.name) {
        picker.chosen = null;
        picker.selected.textContent = "Choose a result from the suggestions";
        picker.selected.dataset.state = "empty";
        updateCompareButton();
      }
      renderSuggestions(picker);
    });

    picker.input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" && !picker.results.hidden) {
        event.preventDefault();
        setActiveSuggestion(picker, picker.activeIndex + 1);
      } else if (event.key === "ArrowUp" && !picker.results.hidden) {
        event.preventDefault();
        setActiveSuggestion(picker, picker.activeIndex < 0 ? picker.matches.length - 1 : picker.activeIndex - 1);
      } else if (event.key === "Enter" && !picker.results.hidden && picker.matches.length) {
        event.preventDefault();
        choosePhone(picker, picker.matches[picker.activeIndex < 0 ? 0 : picker.activeIndex]);
      } else if (event.key === "Escape") {
        closeSuggestions(picker);
      }
    });

    picker.input.addEventListener("focus", () => {
      if (loaded && picker.input.value.trim().length >= 2 && !picker.chosen) renderSuggestions(picker);
    });
  }

  async function loadCatalogue() {
    if (loaded) return;
    loadButton.disabled = true;
    loadButton.textContent = "Loading catalogue…";
    setStatus("Connecting to TechAPI and loading the complete phone index…");
    try {
      const [response, brandResponse] = await Promise.all([
        fetch(API_ROOT + "/smartphones/index.json", { cache: "force-cache" }),
        fetch(SOURCE_REPO_API + "/contents/data/smartphone?ref=main", { cache: "force-cache" })
      ]);
      if (!response.ok) throw new Error("Phone catalogue request returned HTTP " + response.status);
      const payload = await response.json();
      if (brandResponse.ok) {
        const brandFolders = await brandResponse.json();
        phoneBrandDirectories = Array.isArray(brandFolders)
          ? brandFolders.filter((entry) => entry && entry.type === "dir" && entry.name && entry.sha)
          : [];
      } else {
        phoneBrandDirectories = [];
      }
      if (!payload || !Array.isArray(payload.results) || !payload.results.length) {
        throw new Error("The phone catalogue returned an unexpected format.");
      }
      allPhones = payload.results.filter((phone) =>
        phone && typeof phone.slug === "string" && typeof phone.name === "string"
      );
      if (!allPhones.length) throw new Error("No usable phone records were found.");
      loaded = true;
      Object.values(pickers).forEach((picker) => {
        picker.input.disabled = false;
        picker.selected.textContent = "No phone selected";
        picker.selected.dataset.state = "empty";
      });
      resetButton.disabled = false;
      loadButton.textContent = "Catalogue loaded";
      const sourceCount = Number.isFinite(Number(payload.count)) ? Number(payload.count) : allPhones.length;
      countLabel.textContent = sourceCount.toLocaleString();
      setStatus(
        sourceCount.toLocaleString() + " phone records loaded from the full catalogue. " +
        "Search any phone model, or type a brand name to browse its models. " +
        (phoneBrandDirectories.length ? phoneBrandDirectories.length + " brand indexes are available." : "Brand search is unavailable; model-name search is still available.")
      );
    } catch (error) {
      loadButton.disabled = false;
      loadButton.textContent = "Try loading again";
      setStatus("Could not load the phone catalogue: " + (error && error.message ? error.message : "network error") + ". Check your connection and try again.", "error");
    }
  }

  async function getPhoneDetail(slug) {
    if (detailCache.has(slug)) return detailCache.get(slug);
    const promise = fetch(API_ROOT + "/smartphones/" + encodeURIComponent(slug) + "/index.json", { cache: "force-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load " + slug + " (HTTP " + response.status + ")");
        return response.json();
      })
      .then((record) => {
        if (!record || typeof record !== "object" || !record.name) throw new Error("Invalid specification record for " + slug);
        return record;
      })
      .catch((error) => {
        detailCache.delete(slug);
        throw error;
      });
    detailCache.set(slug, promise);
    return promise;
  }

  function valueFor(phone, key) {
    switch (key) {
      case "brand": return phone.brand && phone.brand.name ? phone.brand.name : phone.brand;
      case "chipset": return phone.soc ? phone.soc.name : null;
      case "chip maker": return phone.soc && phone.soc.manufacturer ? phone.soc.manufacturer.name : null;
      case "GPU": return phone.soc ? phone.soc.gpu_name : null;
      case "process": return phone.soc ? pretty(phone.soc.process_nm, " nm") : null;
      case "RAM": return pretty(phone.ram_gb, " GB");
      case "storage options": return Array.isArray(phone.storage_options_gb) ? phone.storage_options_gb.map((n) => n + " GB") : null;
      case "display": return phone.display ? pretty(phone.display.size_inch, '"') : null;
      case "resolution": return phone.display ? phone.display.resolution : null;
      case "refresh rate": return phone.display ? pretty(phone.display.refresh_hz, " Hz") : null;
      case "display type": return phone.display ? phone.display.type : null;
      case "battery": return pretty(phone.battery_mah, " mAh");
      case "wired charging": return pretty(phone.charging_wired_w, " W");
      case "main camera": {
        const main = Array.isArray(phone.cameras) ? phone.cameras.find((camera) => camera && camera.type === "main") : null;
        return main ? pretty(main.mp, " MP") : null;
      }
      case "operating system": return phone.os ? phone.os + (phone.os_version ? " " + phone.os_version : "") : null;
      case "release date": return phone.release_date;
      case "MSRP (USD)": return pretty(phone.msrp_usd, " USD");
      case "verified record": return phone.verified === true ? "Yes" : phone.verified === false ? "No" : "Not listed";
      default: return null;
    }
  }

  function makeCell(tag, text) {
    const cell = document.createElement(tag);
    cell.textContent = text;
    return cell;
  }

  function renderComparison(a, b) {
    const rows = [
      "brand", "chipset", "chip maker", "GPU", "process", "RAM",
      "storage options", "display", "resolution", "refresh rate",
      "display type", "battery", "wired charging", "main camera",
      "operating system", "release date", "MSRP (USD)", "verified record"
    ];
    const table = document.createElement("table");
    table.className = "lab-phone-table";
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    headRow.append(makeCell("th", "SPECIFICATION"), makeCell("th", a.name), makeCell("th", b.name));
    head.append(headRow);
    table.append(head);
    const body = document.createElement("tbody");
    rows.forEach((key) => {
      const row = document.createElement("tr");
      row.append(makeCell("th", key.toUpperCase()), makeCell("td", pretty(valueFor(a, key))), makeCell("td", pretty(valueFor(b, key))));
      body.append(row);
    });
    table.append(body);
    tableWrap.replaceChildren(table);
    sourceBox.replaceChildren();
    [a, b].forEach((phone) => {
      const url = Array.isArray(phone.source_urls) ? phone.source_urls.find((item) => typeof item === "string" && /^https:\/\//i.test(item)) : null;
      if (!url) return;
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Source: " + phone.name;
      sourceBox.append(link);
    });
    resultBox.hidden = false;
    $("lab-phone-result-meta").textContent = (a.verified && b.verified)
      ? "BOTH RECORDS MARKED VERIFIED BY SOURCE"
      : "CHECK EACH RECORD'S VERIFICATION STATUS";
  }

  async function compare() {
    const aSelection = pickers.a.chosen;
    const bSelection = pickers.b.chosen;
    if (!aSelection || !bSelection) {
      setStatus("Search for and select two phone models first.", "error");
      return;
    }
    if (aSelection.slug === bSelection.slug) {
      setStatus("Choose two different phone models.", "error");
      return;
    }
    compareButton.disabled = true;
    compareButton.textContent = "Loading specs…";
    resultBox.hidden = true;
    setStatus("Loading chipset, GPU, RAM and other specifications for both phones…");
    try {
      const [a, b] = await Promise.all([
        getPhoneDetail(aSelection.slug),
        getPhoneDetail(bSelection.slug)
      ]);
      renderComparison(a, b);
      setStatus("Comparison ready. Values come from linked source records; missing details remain marked as not listed.", "success");
    } catch (error) {
      setStatus("Could not complete this comparison: " + (error && error.message ? error.message : "network error"), "error");
    } finally {
      compareButton.textContent = "Compare phones";
      updateCompareButton();
    }
  }

  function resetComparison() {
    Object.values(pickers).forEach((picker) => {
      picker.chosen = null;
      picker.input.value = "";
      picker.selected.textContent = "No phone selected";
      picker.selected.dataset.state = "empty";
      picker.results.replaceChildren();
      closeSuggestions(picker);
    });
    resultBox.hidden = true;
    tableWrap.replaceChildren();
    sourceBox.replaceChildren();
    updateCompareButton();
    setStatus("Selections cleared. Search any phone brand or model to start a new comparison.");
  }

  bindPicker(pickers.a);
  bindPicker(pickers.b);
  loadButton.addEventListener("click", loadCatalogue);
  compareButton.addEventListener("click", compare);
  resetButton.addEventListener("click", resetComparison);

  document.addEventListener("click", (event) => {
    Object.values(pickers).forEach((picker) => {
      if (!picker.results.contains(event.target) && event.target !== picker.input) closeSuggestions(picker);
    });
  });

  // Keep the original 2,238 target visible until the full source count loads.
  countLabel.textContent = QUICK_LIST_TARGET.toLocaleString();
})();

(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  if (!$("lab-benchmark-recorder")) return;

  const KEY = "winlator-mali-lab-benchmark-sessions-v1";
  const API_LABELS = {
    d3d8: "Direct3D 8",
    d3d9: "Direct3D 9",
    d3d10: "Direct3D 10",
    d3d11: "Direct3D 11",
    d3d12: "Direct3D 12"
  };
  const LAYER_LABELS = {
    dxvk: "DXVK",
    vkd3d: "VKD3D / VKD3D-Proton",
    wined3d: "WineD3D (OpenGL)"
  };
  const DRIVER_LABELS = {
    unknown: "Not confirmed",
    "android-vulkan": "Android System · Vulkan",
    panvk: "PanVK · Vulkan",
    "wined3d-opengl": "WineD3D · OpenGL"
  };

  let saved = [];
  let current = null;
  let sampleTimeline = [];
  let runTimer = null;
  let runStartedAt = 0;
  let runDuration = 0;
  let runActive = false;

  const clean = (value, max) => String(value == null ? "" : value).slice(0, max).trim();
  const metric = (value) => Number.isFinite(value) ? value.toFixed(2) : "—";
  const validNumber = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

  function recommendedLayer(api) {
    return api === "d3d12" ? "vkd3d" : "dxvk";
  }

  function getSetup() {
    const api = $("lab-bench-api").value;
    const selectedLayer = $("lab-bench-translator").value;
    const driver = $("lab-bench-driver").value;
    const layer = selectedLayer === "auto" ? recommendedLayer(api) : selectedLayer;
    return { api, selectedLayer, layer, driver };
  }

  function getGuidance() {
    const setup = getSetup();
    const warnings = [];
    const isVulkanLayer = setup.layer === "dxvk" || setup.layer === "vkd3d";

    if (setup.api === "d3d12" && setup.layer === "dxvk") {
      warnings.push("Mismatch: DXVK translates Direct3D 8–11, not Direct3D 12. Select VKD3D for a D3D12 test.");
    }
    if (setup.api !== "d3d12" && setup.layer === "vkd3d") {
      warnings.push("Mismatch: VKD3D is the Direct3D 12 path. DXVK is the usual Vulkan translation layer for Direct3D 8–11.");
    }
    if (setup.api === "d3d12" && setup.layer === "wined3d") {
      warnings.push("WineD3D is not the Direct3D 12 translation path in this tester. Confirm the runtime's D3D12 support before testing.");
    }
    if (isVulkanLayer && setup.driver === "wined3d-opengl") {
      warnings.push("The selected wrapper requires Vulkan, but the chosen graphics path says OpenGL. Confirm the actual Winlator configuration.");
    }
    if (setup.layer === "wined3d" && setup.driver !== "wined3d-opengl") {
      warnings.push("WineD3D uses an OpenGL path. Confirm that this is the graphics path selected in the container.");
    }
    if (setup.layer === "vkd3d") {
      warnings.push("D3D12 support has demanding Vulkan feature requirements. Selecting VKD3D does not confirm that your phone or driver supports them.");
    }
    if (setup.driver === "panvk") {
      warnings.push("PanVK support is device- and build-dependent. Treat this as an experiment, not a verified result for your phone.");
    }
    if (setup.driver === "unknown") {
      warnings.push("The graphics driver path is not confirmed. Record the driver shown in Winlator before comparing results.");
    }

    const layerName = LAYER_LABELS[setup.layer] || "Unknown layer";
    const mapping = setup.api === "d3d12"
      ? "Direct3D 12 normally pairs with VKD3D / VKD3D-Proton."
      : "Direct3D 8–11 normally pair with DXVK when using a compatible Vulkan driver.";
    return { setup, warnings, layerName, mapping };
  }

  function updateGuidance() {
    const guidance = getGuidance();
    const box = $("lab-bench-guidance");
    box.replaceChildren();
    const heading = document.createElement("strong");
    heading.textContent = guidance.mapping;
    const detail = document.createElement("span");
    const chosen = guidance.setup.selectedLayer === "auto"
      ? "Automatic choice: " + guidance.layerName + "."
      : "Selected layer: " + guidance.layerName + ".";
    detail.textContent = chosen + " " + (guidance.warnings.length ? guidance.warnings.join(" ") : "No API/wrapper mismatch detected from these selections.");
    box.append(heading, detail);
    box.dataset.state = guidance.warnings.length ? "caution" : "info";
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || "[]");
      saved = Array.isArray(data)
        ? data.filter((item) => item && Array.isArray(item.samples) && item.stats && Number.isFinite(item.stats.mean)).slice(0, 50)
        : [];
    } catch {
      saved = [];
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved.slice(0, 50)));
      return true;
    } catch {
      return false;
    }
  }

  function download(name, content, type) {
    try {
      const blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  }

  function statsFor(samples) {
    const sorted = [...samples].sort((a, b) => a - b);
    const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const median = sorted.length % 2
      ? sorted[(sorted.length - 1) / 2]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const variance = samples.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / samples.length;
    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
      mean,
      median,
      range: sorted[sorted.length - 1] - sorted[0],
      stddev: Math.sqrt(variance),
      below30: samples.filter((value) => value < 30).length,
      below60: samples.filter((value) => value < 60).length
    };
  }

  function formatClock(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(safe / 60);
    const remainder = safe % 60;
    return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
  }

  function updateClock(elapsed) {
    $("lab-bench-clock").textContent = formatClock(elapsed) + " / " + formatClock(runDuration);
  }

  function updateTimerControls() {
    $("lab-bench-start").disabled = runActive;
    $("lab-bench-stop").disabled = !runActive;
    $("lab-bench-add-sample").disabled = !runActive;
    $("lab-bench-live-fps").disabled = !runActive;
  }

  function finishTimedRun(message) {
    if (!runActive) return;
    const elapsed = Math.max(0, (performance.now() - runStartedAt) / 1000);
    runActive = false;
    if (runTimer !== null) {
      window.clearInterval(runTimer);
      runTimer = null;
    }
    const actualDuration = Math.max(1, Math.min(3600, Math.ceil(elapsed)));
    $("lab-bench-duration").value = String(actualDuration);
    runDuration = actualDuration;
    updateClock(actualDuration);
    updateTimerControls();
    $("lab-bench-run-status").textContent = message || "Timed test stopped. Analyze the captured readings.";
    $("lab-bench-status").textContent = sampleTimeline.length
      ? "Timed test stopped with " + sampleTimeline.length + " captured FPS readings. Analyze the results."
      : "Timed test stopped. No FPS readings were captured; enter readings manually or run another test.";
  }

  function startTimedRun() {
    const duration = Number($("lab-bench-duration").value);
    if (!validNumber(duration, 1, 3600) || !Number.isInteger(duration)) {
      $("lab-bench-run-status").textContent = "Choose a whole test duration between 1 and 3,600 seconds.";
      return;
    }
    if (runActive) return;

    $("lab-bench-samples").value = "";
    $("lab-bench-live-fps").value = "";
    sampleTimeline = [];
    current = null;
    $("lab-bench-summary").hidden = true;
    $("lab-bench-report").hidden = true;
    $("lab-bench-save").disabled = true;

    runDuration = duration;
    runStartedAt = performance.now();
    runActive = true;
    updateClock(0);
    updateTimerControls();
    $("lab-bench-run-status").textContent = "Test running. Read the Winlator/game FPS counter and add samples at a consistent interval.";
    $("lab-bench-status").textContent = "Timed capture is active. FPS readings still come from the real counter you enter.";
    runTimer = window.setInterval(() => {
      const elapsed = (performance.now() - runStartedAt) / 1000;
      updateClock(Math.min(elapsed, runDuration));
      if (elapsed >= runDuration) finishTimedRun("Time limit reached. Analyze the readings you captured.");
    }, 200);
  }

  function addLiveSample() {
    if (!runActive) return;
    const fps = Number($("lab-bench-live-fps").value);
    if (!validNumber(fps, 0.1, 1000)) {
      $("lab-bench-run-status").textContent = "Enter a valid FPS reading between 0.1 and 1,000.";
      return;
    }
    const elapsed = Math.max(0, (performance.now() - runStartedAt) / 1000);
    sampleTimeline.push({ seconds: Number(elapsed.toFixed(2)), fps: Number(fps.toFixed(2)) });
    const samples = $("lab-bench-samples");
    samples.value = samples.value.trim()
      ? samples.value.trim() + "\n" + fps
      : String(fps);
    $("lab-bench-live-fps").value = "";
    $("lab-bench-run-status").textContent = "Captured " + metric(fps) + " FPS at " + formatClock(elapsed) + " (" + sampleTimeline.length + " readings).";
    $("lab-bench-live-fps").focus();
  }

  function renderSummary(record) {
    const box = $("lab-bench-summary");
    box.replaceChildren();
    const heading = document.createElement("strong");
    heading.className = "lab-bench-summary-title";
    heading.textContent = record.apiLabel + " · " + record.layerLabel + " · " + record.samples.length + " FPS readings";
    const grid = document.createElement("dl");
    grid.className = "lab-bench-metrics";
    [
      ["Average FPS", metric(record.stats.mean)],
      ["Median FPS", metric(record.stats.median)],
      ["Lowest FPS", metric(record.stats.min)],
      ["Highest FPS", metric(record.stats.max)],
      ["Range", metric(record.stats.range)],
      ["Standard deviation", metric(record.stats.stddev)],
      ["Below 30 FPS", record.stats.below30 + " / " + record.samples.length],
      ["Below 60 FPS", record.stats.below60 + " / " + record.samples.length]
    ].forEach(([label, value]) => {
      const item = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value;
      item.append(dt, dd);
      grid.append(item);
    });
    box.append(heading, grid);
    box.hidden = false;
  }

  function renderHistory() {
    const list = $("lab-bench-history");
    const select = $("lab-bench-baseline");
    list.replaceChildren();
    select.replaceChildren();
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "Select a saved session";
    select.append(emptyOption);

    if (!saved.length) {
      const empty = document.createElement("p");
      empty.className = "lab-engineering-status";
      empty.textContent = "No saved performance sessions yet.";
      list.append(empty);
      return;
    }

    saved.forEach((record) => {
      const option = document.createElement("option");
      option.value = String(record.id);
      option.textContent = (record.app || "Unnamed test") + " · " + (API_LABELS[record.api] || "Legacy FPS session") + " · " + new Date(record.createdAt).toLocaleString();
      select.append(option);

      const card = document.createElement("article");
      card.className = "lab-bench-record";
      const top = document.createElement("div");
      top.className = "lab-bench-record-top";
      const title = document.createElement("strong");
      const date = document.createElement("span");
      title.textContent = record.app || "Unnamed test";
      date.textContent = new Date(record.createdAt).toLocaleString();
      top.append(title, date);

      const details = document.createElement("p");
      details.textContent = [
        record.device || "Device not recorded",
        (API_LABELS[record.api] || "API not recorded") + " · " + (record.layerLabel || "Layer not recorded"),
        DRIVER_LABELS[record.driver] || "Graphics path not recorded",
        record.samples.length + " readings · average " + metric(record.stats.mean) + " FPS"
      ].join(" · ");

      const actions = document.createElement("div");
      actions.className = "lab-engineering-actions";
      const use = document.createElement("button");
      use.type = "button";
      use.className = "lab-tool-button lab-tool-button-quiet";
      use.textContent = "Use as baseline";
      use.addEventListener("click", () => {
        select.value = String(record.id);
        $("lab-bench-comparison").textContent = "Baseline selected. Analyze a current sample set, then compare.";
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "lab-tool-button lab-tool-button-quiet";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => {
        saved = saved.filter((item) => String(item.id) !== String(record.id));
        const ok = persist();
        renderHistory();
        $("lab-bench-status").textContent = ok ? "Saved session deleted." : "Storage unavailable; the deletion may not persist.";
      });
      actions.append(use, remove);
      card.append(top, details, actions);
      list.append(card);
    });
  }

  function analyzeSamples() {
    if (runActive) finishTimedRun("Timer stopped for analysis.");
    const source = clean($("lab-bench-samples").value, 12000);
    if (!source) {
      $("lab-bench-status").textContent = "Capture or enter FPS readings first.";
      return;
    }
    const tokens = source.split(/[,\s;]+/).filter(Boolean);
    const samples = tokens.map(Number);
    if (tokens.length > 2000 || samples.some((value) => !Number.isFinite(value) || value <= 0 || value > 1000)) {
      $("lab-bench-status").textContent = "Enter up to 2,000 valid FPS readings. Every value must be greater than 0 and no higher than 1,000.";
      return;
    }
    const duration = Number($("lab-bench-duration").value);
    if (!validNumber(duration, 1, 3600)) {
      $("lab-bench-status").textContent = "Duration must be between 1 and 3,600 seconds.";
      return;
    }

    const guidance = getGuidance();
    const setup = guidance.setup;
    const config = clean($("lab-bench-config").value, 180);
    current = {
      app: clean($("lab-bench-app").value, 100),
      device: clean($("lab-bench-device").value, 140),
      config,
      duration,
      api: setup.api,
      apiLabel: API_LABELS[setup.api] || "Direct3D API not selected",
      translatorChoice: setup.selectedLayer,
      translator: setup.layer,
      layerLabel: LAYER_LABELS[setup.layer] || "Unknown layer",
      driver: setup.driver,
      driverLabel: DRIVER_LABELS[setup.driver] || "Not confirmed",
      warnings: guidance.warnings,
      samples,
      sampleTimeline: [...sampleTimeline],
      stats: statsFor(samples),
      createdAt: new Date().toISOString()
    };

    renderSummary(current);
    const timelineLines = current.sampleTimeline.length
      ? current.sampleTimeline.map((item) => "- " + item.seconds.toFixed(2) + " seconds: " + metric(item.fps) + " FPS")
      : ["- No timed sample timestamps recorded; values were entered manually."];
    $("lab-bench-report").textContent = [
      "# Winlator Mali Direct3D FPS test",
      "",
      "- Application: " + (current.app || "Not recorded"),
      "- Device: " + (current.device || "Not recorded"),
      "- Direct3D API: " + current.apiLabel,
      "- Translation layer: " + current.layerLabel + (current.translatorChoice === "auto" ? " (automatic API pairing)" : ""),
      "- Graphics path: " + current.driverLabel,
      "- Additional configuration: " + (config || "Not recorded"),
      "- Timed test duration: " + duration + " seconds",
      "- FPS readings: " + samples.length,
      "- Recorded (UTC): " + current.createdAt,
      "",
      "## Compatibility notes",
      ...current.warnings.map((warning) => "- WARNING: " + warning),
      ...(current.warnings.length ? [] : ["- No API/wrapper mismatch detected from the selected labels. This does not prove the setup works."]),
      "",
      "## FPS statistics",
      "- Average FPS: " + metric(current.stats.mean),
      "- Median FPS: " + metric(current.stats.median),
      "- Lowest / highest FPS: " + metric(current.stats.min) + " / " + metric(current.stats.max),
      "- Range: " + metric(current.stats.range),
      "- Standard deviation: " + metric(current.stats.stddev),
      "- Samples below 30 FPS: " + current.stats.below30,
      "- Samples below 60 FPS: " + current.stats.below60,
      "",
      "## Timed readings",
      ...timelineLines,
      "",
      "## FPS samples",
      samples.join(", "),
      "",
      "FPS readings are entered by the user from the Winlator/game display. The browser timer does not access the Direct3D renderer, GPU or container. Results describe only the entered readings and test conditions; they are not a compatibility certification."
    ].join("\n");

    $("lab-bench-report").hidden = false;
    $("lab-bench-save").disabled = false;
    $("lab-bench-status").textContent = "Analysis complete. Save the session to compare it later.";
  }

  $("lab-bench-start").addEventListener("click", startTimedRun);
  $("lab-bench-stop").addEventListener("click", () => finishTimedRun("Timed test stopped manually. Analyze the readings you captured."));
  $("lab-bench-add-sample").addEventListener("click", addLiveSample);
  $("lab-bench-live-fps").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addLiveSample();
    }
  });
  $("lab-bench-api").addEventListener("change", updateGuidance);
  $("lab-bench-translator").addEventListener("change", updateGuidance);
  $("lab-bench-driver").addEventListener("change", updateGuidance);
  $("lab-bench-analyze").addEventListener("click", analyzeSamples);

  $("lab-bench-save").addEventListener("click", () => {
    if (!current) {
      $("lab-bench-status").textContent = "Analyze FPS readings before saving.";
      return;
    }
    saved = [{
      ...current,
      id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8)
    }, ...saved].slice(0, 50);
    const ok = persist();
    renderHistory();
    $("lab-bench-status").textContent = ok
      ? "Direct3D FPS session saved in this browser."
      : "Could not save. Copy or download the report before leaving.";
  });

  $("lab-bench-compare").addEventListener("click", () => {
    if (!current) {
      $("lab-bench-comparison").textContent = "Analyze the current FPS readings first.";
      return;
    }
    const baseline = saved.find((item) => String(item.id) === $("lab-bench-baseline").value);
    if (!baseline) {
      $("lab-bench-comparison").textContent = "Choose a saved baseline session.";
      return;
    }
    const delta = current.stats.mean - baseline.stats.mean;
    const apiNote = baseline.api && baseline.api !== current.api
      ? " Warning: the Direct3D API differs, so this is not a like-for-like comparison."
      : "";
    const layerNote = baseline.layerLabel && baseline.layerLabel !== current.layerLabel
      ? " The translation layer also differs."
      : "";
    $("lab-bench-comparison").textContent = "Average difference: " + (delta > 0 ? "+" : "") + metric(delta) + " FPS versus " + (baseline.app || "the saved session") + "." + apiNote + layerNote + " Compare only similar scenes, settings and sampling intervals.";
  });

  $("lab-bench-export").addEventListener("click", () => {
    if (!saved.length) {
      $("lab-bench-status").textContent = "Save a session before exporting CSV.";
      return;
    }
    const rows = [[
      "Application", "Device", "Direct3D API", "Translation layer", "Graphics path",
      "Additional configuration", "Duration seconds", "Sample count", "Average FPS",
      "Median FPS", "Minimum FPS", "Maximum FPS", "Range", "Std dev",
      "Below 30", "Below 60", "Created at", "Timed readings", "Samples"
    ].join(",")];
    saved.forEach((record) => {
      const values = [
        record.app, record.device, API_LABELS[record.api] || "", record.layerLabel || "",
        DRIVER_LABELS[record.driver] || "", record.config, record.duration,
        record.samples.length, metric(record.stats.mean), metric(record.stats.median),
        metric(record.stats.min), metric(record.stats.max), metric(record.stats.range),
        metric(record.stats.stddev), record.stats.below30, record.stats.below60,
        record.createdAt,
        (record.sampleTimeline || []).map((item) => item.seconds + "s:" + item.fps).join("|"),
        record.samples.join("|")
      ];
      rows.push(values.map((value) => '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"').join(","));
    });
    $("lab-bench-status").textContent = download("winlator-mali-direct3d-fps-sessions.csv", rows.join("\n"), "text/csv;charset=utf-8")
      ? "Direct3D FPS session CSV export prepared."
      : "Could not create the CSV download.";
  });

  window.addEventListener("beforeunload", () => {
    if (runTimer !== null) window.clearInterval(runTimer);
  });

  load();
  renderHistory();
  updateGuidance();
  updateClock(0);
  updateTimerControls();
})();